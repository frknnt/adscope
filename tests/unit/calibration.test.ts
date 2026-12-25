import { beforeEach, describe, expect, it, vi } from "vitest";
import { calibrate, interval, spearman, suggestWeights, type CalibrationSample } from "@/lib/calibration/calc";

vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined, set: () => {}, delete: () => {} }) }));

/** `n` ads over `accounts` accounts whose click rate rises with the hook score. */
const ads = (n: number, accounts: number): CalibrationSample[] =>
  Array.from({ length: n }, (_, i) => ({
    account: (i % accounts) + 1,
    currency: "TRY",
    risk: i % 2 ? "low" : "high",
    spend: 100,
    impressions: 10_000,
    clicks: 50 + i * 5,
    conversions: 5,
    revenue: 0,
    scores: { hook: 10 + i * 2, readability: (i * 37) % 100, cta: 60, brand: null },
  }));

describe("calibration maths", () => {
  it("spearman ranks with ties and reports nothing when one side is constant", () => {
    expect(spearman([1, 2, 3, 4], [10, 20, 30, 400])).toBeCloseTo(1);
    expect(spearman([1, 2, 3, 4], [4, 3, 2, 1])).toBeCloseTo(-1);
    expect(spearman([1, 2, 2, 3], [1, 2, 3, 4])).toBeCloseTo(0.9487, 3);
    expect(spearman([1, 1, 1], [1, 2, 3])).toBeNull();
  });

  it("the interval narrows with more ads and stays inside -1..1", () => {
    const [a, b] = interval(0.4, 30);
    const [c, d] = interval(0.4, 300);
    expect(a).toBeLessThan(0.1);
    expect(d - c).toBeLessThan(b - a);
    expect(interval(1, 30)[1]).toBeLessThanOrEqual(1);
  });

  it("needs 30 matched ads and 5 accounts; ads with few views do not count", () => {
    expect(calibrate(ads(29, 6))).toEqual({ status: "insufficient", ads: 29, accounts: 6 });
    expect(calibrate(ads(40, 4))).toEqual({ status: "insufficient", ads: 40, accounts: 4 });
    expect(calibrate(ads(40, 6).map((s) => ({ ...s, impressions: 50, clicks: 1 }))).status).toBe("insufficient");
    expect(calibrate(ads(30, 5)).status).toBe("ok");
  });

  it("finds the relation, leaves constant and unmeasured scores out, and names no account", () => {
    const c = calibrate(ads(40, 8));
    if (c.status !== "ok") throw new Error("expected a result");
    const hook = c.results.correlations.find((x) => x.metric === "ctr" && x.key === "hook")!;
    expect(hook.r).toBe(1);
    expect(hook.low).toBeGreaterThan(0.9);
    expect(c.results.correlations.some((x) => x.key === "cta" || x.key === "brand" || x.metric === "roas")).toBe(false);
    expect(c.results.risk.map((r) => r.risk)).toEqual(["low", "high"].filter((r) => c.results.risk.some((x) => x.risk === r)));
    expect(JSON.stringify(c)).not.toMatch(/"account"|user/);
    expect(c.suggestedWeights.hook).toBeGreaterThan(25);
  });

  it("suggests weights that sum to 100, stay within limits and ignore unclear relations", () => {
    const base = { ads: 40, accounts: 6 };
    expect(suggestWeights([])).toEqual({ hook: 25, readability: 25, cta: 25, brand: 25 });
    expect(suggestWeights([{ metric: "ctr", key: "hook", r: 0.2, low: -0.1, high: 0.45, ...base }])).toEqual({ hook: 25, readability: 25, cta: 25, brand: 25 });
    const w = suggestWeights([
      { metric: "cpa", key: "cta", r: -0.9, low: -0.95, high: -0.8, ...base },
      { metric: "ctr", key: "brand", r: -0.9, low: -0.95, high: -0.8, ...base },
    ]);
    expect(Object.values(w).reduce((a, b) => a + b, 0)).toBe(100);
    expect(w.cta).toBeGreaterThan(w.hook);
    expect(w.brand).toBeLessThan(w.hook);
    expect(w.brand).toBeGreaterThanOrEqual(10);
  });
});

describe("calibration run", () => {
  beforeEach(() => {
    vi.stubEnv("APP_MODE", "demo");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
  });

  it("records 'not enough data', retries the same month, then approves one version per run", async () => {
    const { MemoryAdminRepo, __resetMemoryStoreForTests } = await import("@/lib/data/memory-repo");
    const { currentQualityWeights, forgetQualityWeights, runCalibration } = await import("@/lib/calibration/service");
    __resetMemoryStoreForTests();
    forgetQualityWeights();
    const repo = new MemoryAdminRepo();
    const day = new Date("2026-12-02T09:00:00Z");
    const samples = vi.spyOn(repo, "calibrationSamples");
    samples.mockResolvedValueOnce([]);
    expect(await runCalibration(repo, day)).toMatchObject({ period: "2026-12", status: "insufficient", skipped: false });
    // One malformed line is dropped instead of breaking the run.
    samples.mockResolvedValueOnce([...ads(40, 8), { account: "x", scores: { hook: 900 } }]);
    expect(await runCalibration(repo, day)).toMatchObject({ status: "ok", skipped: false });
    expect(await runCalibration(repo, day)).toMatchObject({ status: "ok", skipped: true });
    const [run, ...rest] = await repo.listCalibrationRuns();
    expect(rest).toHaveLength(0);
    expect(run).toMatchObject({ adCount: 40, accountCount: 8, approvedVersion: null });
    // Nothing changes without an approval.
    expect((await currentQualityWeights()).version).toBe(1);
    expect(await repo.approveCalibration({ adminId: "a", runId: run.id })).toEqual({ ok: true, version: 2 });
    expect(await repo.approveCalibration({ adminId: "a", runId: run.id })).toEqual({ ok: false, reason: "exists" });
    forgetQualityWeights();
    expect(await currentQualityWeights()).toEqual({ version: 2, weights: run.suggestedWeights });
    expect((await repo.listAudit()).map((a) => a.action)).toContain("quality_weights");
  });

  it("samples carry only opted-in reports and no ids", async () => {
    const { MemoryAdminRepo, __resetMemoryStoreForTests } = await import("@/lib/data/memory-repo");
    __resetMemoryStoreForTests();
    const store = (globalThis as unknown as { __adscopeStore: { analyses: unknown[]; perfImports?: unknown[] } }).__adscopeStore;
    const result = { meta_risk_level: "low", score_breakdown: { quality: { items: [{ key: "hook", score: 80 }] } } };
    store.analyses.push({ id: "an-1", userId: "u1", status: "completed", result }, { id: "an-2", userId: "u2", status: "completed", result });
    const row = (analysisId: string | null) => ({ id: "r", adName: "Gizli ad", analysisId, spend: 10, impressions: 500, clicks: 5, conversions: 1, revenue: 0 });
    store.perfImports = [
      { id: "i1", userId: "u1", currency: "TRY", shareConsent: true, rows: [row("an-1"), row("an-1"), row(null)] },
      { id: "i2", userId: "u2", currency: "TRY", shareConsent: false, rows: [row("an-2")] },
    ];
    const s = await new MemoryAdminRepo().calibrationSamples();
    expect(s).toEqual([{ account: 1, currency: "TRY", risk: "low", spend: 20, impressions: 1000, clicks: 10, conversions: 2, revenue: 0, scores: { hook: 80 } }]);
  });

  it("the cron route rejects a wrong secret", async () => {
    vi.stubEnv("CRON_SECRET", "s".repeat(24));
    const { GET } = await import("@/app/api/cron/calibration/route");
    const { NextRequest } = await import("next/server");
    expect((await GET(new NextRequest("http://x/api/cron/calibration"))).status).toBe(401);
    expect((await GET(new NextRequest("http://x/api/cron/calibration", { headers: { authorization: `Bearer ${"s".repeat(24)}` } }))).status).toBe(200);
  });
});
