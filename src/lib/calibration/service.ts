import "server-only";
import { z } from "zod";
import { istanbulToday } from "@/lib/calendar/season";
import { getAdminRepo } from "@/lib/data";
import type { AdminRepo } from "@/lib/data/types";
import { DEFAULT_QUALITY_WEIGHTS, type QualityWeights } from "@/lib/engine/quality";
import { calibrate, type CalibrationSample } from "./calc";

const num = z.coerce.number().finite().nonnegative();
const score = z.number().min(0).max(100).nullable().optional();
const sampleSchema = z.object({
  account: z.coerce.number().int(),
  currency: z.string().max(3),
  risk: z.enum(["low", "medium", "high"]).nullable(),
  spend: num,
  impressions: num,
  clicks: num,
  conversions: num,
  revenue: num,
  scores: z.object({ hook: score, readability: score, cta: score, brand: score }),
});

/** Stored reports are user data: a line that does not fit the shape is dropped, not trusted. */
export const cleanSamples = (raw: unknown[]): CalibrationSample[] =>
  raw.flatMap((r) => {
    const p = sampleSchema.safeParse(r);
    return p.success ? [p.data] : [];
  });

/** Monthly run. A finished month is left alone; a month without enough data is tried again. */
export async function runCalibration(repo: AdminRepo = getAdminRepo(), today = istanbulToday()) {
  const period = today.toISOString().slice(0, 7);
  const existing = (await repo.listCalibrationRuns(24)).find((r) => r.period === period);
  if (existing?.status === "ok") return { period, status: "ok" as const, skipped: true };
  const c = calibrate(cleanSamples(await repo.calibrationSamples()));
  const saved = await repo.saveCalibrationRun({
    period,
    status: c.status,
    adCount: c.ads,
    accountCount: c.accounts,
    results: c.status === "ok" ? c.results : null,
    suggestedWeights: c.status === "ok" ? c.suggestedWeights : null,
  });
  return { period, status: saved ? c.status : ("error" as const), skipped: false };
}

const TTL = 5 * 60_000;
let cached: { at: number; value: QualityWeights } | null = null;
export const forgetQualityWeights = () => {
  cached = null;
};

/** The weights in force: the latest approved version, or equal weights. A failed read never stops an analysis. */
export async function currentQualityWeights(): Promise<QualityWeights> {
  if (cached && Date.now() - cached.at < TTL) return cached.value;
  try {
    const value = (await getAdminRepo().latestQualityWeights()) ?? DEFAULT_QUALITY_WEIGHTS;
    cached = { at: Date.now(), value };
    return value;
  } catch {
    return cached?.value ?? DEFAULT_QUALITY_WEIGHTS;
  }
}
