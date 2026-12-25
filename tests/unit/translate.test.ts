import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const jar = new Map<string, string>();
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (k: string) => (jar.has(k) ? { name: k, value: jar.get(k)! } : undefined),
    set: (k: string, v: string) => void jar.set(k, v),
    delete: (k: string) => void jar.delete(k),
  }),
}));
const ai = vi.hoisted(() => ({ provider: null as null | { generateTranslation: (r: { lines: { id: string; text: string }[]; rules: { id: string }[] }) => Promise<unknown> } }));
vi.mock("@/lib/analysis/service", () => ({ getAiProvider: () => ai.provider }));

import { fontForText, shapeArabic, visualLine } from "@/lib/creative/script";
import { buildPlan, LAYOUT_IDS, mirrorPlan, planWarnings, type PlanInput } from "@/lib/creative/layouts";
import { mirrorFrame, type EditorFrame } from "@/lib/creative/editor";
import { loadCreativeFont } from "@/lib/creative/fonts";
import { AD_SIZE_IDS } from "@/lib/creative/sizes";
import { parseCreativeQuery } from "@/lib/creative/request";
import { RULE_CATALOG } from "@/lib/rules/catalog";
import { LANGUAGE_IDS, lineLimit, platformLength } from "@/lib/translate/languages";
import { adsFromLines, linesFromAds, linesFromCopy } from "@/lib/translate/lines";
import { AiTranslationSchema } from "@/lib/translate/schema";
import { checkTranslation, platformCards, translateCopy, type SourceLine } from "@/lib/translate/service";

const rules = RULE_CATALOG.map((r) => ({ ...r, versionId: r.id }));
const cards = platformCards(rules, "meta");
const source: SourceLine[] = [
  { id: "h1", field: "headline", text: "Sabah kahven artık evde" },
  { id: "p1", field: "primaryText", text: "Taze çekilmiş çekirdekler" },
];

describe("translation schema and checks", () => {
  it("accepts only the agreed shape", () => {
    expect(AiTranslationSchema.safeParse({ lines: [{ id: "h1", text: "Morning coffee", rule_ids: [] }] }).success).toBe(true);
    expect(AiTranslationSchema.safeParse({ lines: [{ id: "h1", text: "" , rule_ids: [] }] }).success).toBe(false);
    expect(AiTranslationSchema.safeParse({ lines: [] }).success).toBe(false);
    expect(AiTranslationSchema.safeParse({ lines: [{ id: "h1", text: "x" }] }).success).toBe(false);
  });

  it("uses only platform policy cards, never Turkish law or marketplace cards", () => {
    expect(cards.length).toBeGreaterThan(0);
    expect(cards.every((c) => c.domain === "meta_policy")).toBe(true);
    expect(platformCards(rules, "google_ads").some((c) => c.platform === "tiktok")).toBe(false);
  });

  it("matches lines by id, drops invented rule ids, keeps real ones and marks lines over the limit", () => {
    const active = cards.find((c) => c.status === "active" && c.riskLevel === "high")!;
    const open = cards.find((c) => c.status !== "active")!;
    const long = "Your morning coffee is finally ready at home every day";
    const out = checkTranslation({ lines: [{ id: "p1", text: "Freshly  ground beans", rule_ids: [open.id] }, { id: "h1", text: long, rule_ids: ["UYDURMA-1", active.id, "TR-RY-YZ-KARAKTER"] }, { id: "zz", text: "extra", rule_ids: [] }] }, source, "en", "meta", cards)!;
    expect(out.map((l) => l.id)).toEqual(["h1", "p1"]);
    expect(out[0].issues).toEqual([{ ruleId: active.id, title: active.title, level: "red" }]);
    expect(out[0].length).toBeGreaterThan(out[0].limit);
    expect(out[1]).toMatchObject({ text: "Taze çekilmiş çekirdekler", translation: "Freshly ground beans", limit: 125, issues: [{ level: "info" }] });
  });

  it("rejects missing or repeated lines and text in the wrong script", () => {
    const line = (id: string, text: string) => ({ id, text, rule_ids: [] });
    expect(checkTranslation({ lines: [line("h1", "Coffee")] }, source, "en", "meta", cards)).toBeNull();
    expect(checkTranslation({ lines: [line("h1", "a"), line("h1", "b"), line("p1", "c")] }, source, "en", "meta", cards)).toBeNull();
    expect(checkTranslation({ lines: [line("h1", "Coffee"), line("p1", "Fresh beans")] }, source, "ar", "meta", cards)).toBeNull();
    expect(checkTranslation({ lines: [line("h1", "Кофе"), line("p1", "Свежие зёрна")] }, source, "ru", "meta", cards)).toHaveLength(2);
  });

  it("limits come from the platform; Arabic marks count as letters", () => {
    expect(lineLimit("google_ads", "headline")).toBe(30);
    expect(lineLimit("meta", "primaryText")).toBe(125);
    expect(platformLength("قَهوة")).toBe(5);
    expect(LANGUAGE_IDS).toEqual(["en", "ar", "de", "ru"]);
  });

  it("sends safe versions, leaves out high-risk lines without one, and rebuilds ads in order", () => {
    const l = (text: string, risk: "ok" | "red", safe: string | null = null) => ({ text, risk, safe, framework: null, trimmed: false, issues: [] });
    const lines = linesFromCopy({ source: "ai", headlines: [l("A", "ok"), l("Garantili", "red"), l("Kesin", "red", "Güvenli")], primaryTexts: [l("B", "ok")], descriptions: [], ctas: [l("C", "ok")], limitNote: "" });
    expect(lines.map((x) => [x.id, x.text])).toEqual([["h1", "A"], ["h3", "Güvenli"], ["p1", "B"], ["c1", "C"]]);
    const ads = linesFromAds([{ headline: "Bir", primaryText: "", cta: "Git" }, { headline: "İki", primaryText: "Metin", cta: "" }]);
    expect(ads.map((x) => x.id)).toEqual(["h1", "c1", "h2", "p2"]);
    const back = adsFromLines(2, ads.map((x) => ({ ...x, translation: x.text.toUpperCase(), length: 200, limit: 10, issues: [] })));
    expect(back).toMatchObject([{ headline: "BIR", primaryText: "", cta: "GIT", tooLong: true }, { headline: "İKI", primaryText: "METIN", cta: "" }]);
  });
});

describe("translateCopy (memory backend)", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    vi.stubEnv("APP_MODE", "demo");
    ai.provider = null;
  });
  afterEach(() => void vi.unstubAllEnvs());

  it("charges one credit on success only, once per request id", async () => {
    const { MemoryRepo, __resetMemoryStoreForTests } = await import("@/lib/data/memory-repo");
    __resetMemoryStoreForTests();
    const repo = new MemoryRepo();
    const r = await repo.signUp({ email: `t-${Math.random()}@ornek.com`, password: "Test-sifre-123", consents: { terms: "v", kvkk: "v", privacy: "v", marketing: false } });
    if (!r.ok) throw new Error("signup failed");
    const start = await repo.getBalance();
    const job = { requestId: crypto.randomUUID(), language: "de" as const, platform: "meta" as const, sector: "genel" as const, brandId: null, productName: "Kahve", sourceId: null, lines: source };
    expect(await translateCopy(repo, job)).toMatchObject({ ok: false });
    const seen: { rules: { id: string }[] }[] = [];
    let answer: unknown = { ok: false, reason: "api_error" };
    ai.provider = { generateTranslation: async (q) => (seen.push(q), answer) };
    expect(await translateCopy(repo, job)).toMatchObject({ ok: false, error: expect.stringContaining("Kredin düşmedi") });
    answer = { ok: true, data: { lines: [{ id: "h1", text: "Kaffee", rule_ids: [] }] } };
    expect(await translateCopy(repo, job)).toMatchObject({ ok: false });
    expect(await repo.getBalance()).toBe(start);
    answer = { ok: true, data: { lines: source.map((l) => ({ id: l.id, text: `DE ${l.id}`, rule_ids: [] })) } };
    expect(await translateCopy(repo, job)).toMatchObject({ ok: true, charged: 1, stored: { language: "de" } });
    expect(await translateCopy(repo, job)).toMatchObject({ ok: true, charged: 0 });
    expect(await repo.getBalance()).toBe(start - 1);
    expect(seen[0].rules.every((x) => !x.id.startsWith("TR-"))).toBe(true);
  });
});

describe("right-to-left creatives", () => {
  it("joins Arabic letters and puts mixed lines into drawing order", () => {
    // lam + alef becomes one ligature; an isolated letter also gets its presentation form.
    expect([...shapeArabic("لا")]).toHaveLength(1);
    expect(shapeArabic("كتاب")).toBe("\ufedb\ufe98\ufe8e\ufe8f");
    expect(shapeArabic("كِتاب")).toBe(shapeArabic("كتاب"));
    expect(visualLine("Merhaba dünya")).toBe("Merhaba dünya");
    const v = visualLine("مع AdScope Pro (20%)");
    expect(v.startsWith("(%20) AdScope Pro ")).toBe(true);
    expect(visualLine("تسوق →").startsWith("← ")).toBe(true);
    expect(visualLine("24.5 ساعة").endsWith(" 24.5")).toBe(true);
  });

  it("picks a family that has the letters", async () => {
    expect(fontForText("poppins", "قهوة")).toBe("cairo");
    expect(fontForText("poppins", "Кофе")).toBe("manrope");
    expect(fontForText("inter", "Кофе")).toBe("inter");
    expect(fontForText("poppins", "Kahve")).toBe("poppins");
    const cairo = await loadCreativeFont("cairo");
    for (const f of [cairo.regular, cairo.bold]) {
      for (let cp = 0xfe80; cp <= 0xfefc; cp++) expect(f.m.has(cp), cp.toString(16)).toBe(true);
      for (const ch of "ğüşıöçİĞÜŞÖÇ0123456789٠١٢،؟%→←…") expect(f.m.has(ch.codePointAt(0)!), ch).toBe(true);
    }
    expect((await loadCreativeFont("manrope")).bold.m.has("ж".codePointAt(0)!)).toBe(true);
  });

  it("all eight layouts mirror without leaving the canvas or overflowing", async () => {
    const f = await loadCreativeFont("cairo");
    const input: PlanInput = { headline: "قهوة الصباح الآن في منزلك", body: "حبوب مطحونة طازجة بنكهة متوازنة", cta: "تسوق الآن", brandName: "Vita Plus", tagline: null, note: "", primary: "#0b1b3f", secondary: "#ff6a4d", hasLogo: true, regular: f.regular.m, bold: f.bold.m, leading: 1.22 };
    for (const layout of LAYOUT_IDS)
      for (const size of AD_SIZE_IDS) {
        const plan = buildPlan(layout, size, input);
        const rtl = mirrorPlan(plan);
        expect(planWarnings(rtl, size), `${layout}/${size}`).toEqual([]);
        for (const e of rtl.elements) if (e.kind === "text") expect(e.x >= -0.5 && e.x + e.w <= rtl.w + 1, `${layout}/${size}`).toBe(true);
        expect(rtl.elements.some((e) => e.kind === "text" && e.align === "left" && e.role === "headline")).toBe(false);
        const back = mirrorPlan(rtl);
        plan.elements.forEach((e, i) => {
          const o = back.elements[i];
          if ("x" in e && "x" in o) expect(o.x).toBeCloseTo(e.x, 6);
        });
      }
  });

  it("the editor mirrors a frame and back; the language survives the studio address", () => {
    const frame: EditorFrame = { background: { color: "#ffffff" }, layers: [{ id: "a", type: "text", x: 100, y: 10, w: 300, h: 50, text: "x", align: "left" }, { id: "b", type: "logo", x: 900, y: 10, w: 80, h: 80 }] };
    const m = mirrorFrame(frame, "kare");
    expect(m.layers[0]).toMatchObject({ x: 680, align: "right" });
    expect(m.layers[1]).toMatchObject({ x: 100 });
    expect(mirrorFrame(m, "kare")).toEqual(frame);
    expect(parseCreativeQuery((k) => ({ dil: "ar" })[k]).dil).toBe("ar");
    expect(parseCreativeQuery((k) => ({ dil: "fr" })[k]).dil).toBeNull();
  });
});
