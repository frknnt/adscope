import { DEFAULT_QUALITY_WEIGHTS, QUALITY_KEYS, type QualityWeights } from "@/lib/engine/quality";
import type { QualityKey, Level } from "@/lib/engine/types";

/**
 * How the quality sub-scores relate to real results (P13.2). Input is one line per opted-in ad with an
 * account number instead of an id; output is correlations and averages over many accounts. Nothing below
 * the thresholds is computed, so a single account can never be read from the result.
 */
export const MIN_ADS = 30;
export const MIN_ACCOUNTS = 5;
/** A click rate from a handful of views is noise. */
export const MIN_IMPRESSIONS = 100;

export interface CalibrationSample {
  account: number;
  currency: string;
  risk: Level | null;
  spend: number;
  impressions: number;
  clicks: number;
  conversions: number;
  revenue: number;
  scores: Partial<Record<QualityKey, number | null>>;
}

export type Metric = "ctr" | "cpa" | "roas";
export const METRICS: Metric[] = ["ctr", "cpa", "roas"];
export const METRIC_LABEL: Record<Metric, string> = { ctr: "Tıklama oranı", cpa: "Dönüşüm başına maliyet", roas: "Reklam getirisi (ROAS)" };

export interface Correlation {
  metric: Metric;
  key: QualityKey;
  /** Spearman rank correlation; for cost per result a negative value is the good direction. */
  r: number;
  low: number;
  high: number;
  ads: number;
  accounts: number;
}
export interface RiskAverage {
  risk: Level;
  ads: number;
  ctr: number;
}
export interface CalibrationResults {
  correlations: Correlation[];
  risk: RiskAverage[];
}
export type Calibration =
  | { status: "insufficient"; ads: number; accounts: number }
  | { status: "ok"; ads: number; accounts: number; results: CalibrationResults; suggestedWeights: QualityWeights["weights"] };

const round = (n: number, d = 3) => Math.round(n * 10 ** d) / 10 ** d;
const accountsIn = (rows: { account: number }[]) => new Set(rows.map((r) => r.account)).size;

/** Ranks with ties sharing their average rank. */
function ranks(v: number[]) {
  const order = v.map((x, i) => [x, i] as const).sort((a, b) => a[0] - b[0]);
  const out = new Array<number>(v.length);
  for (let i = 0; i < order.length; ) {
    let j = i;
    while (j < order.length && order[j][0] === order[i][0]) j++;
    for (let k = i; k < j; k++) out[order[k][1]] = (i + j - 1) / 2 + 1;
    i = j;
  }
  return out;
}

/** Spearman correlation; null when one side never changes. */
export function spearman(x: number[], y: number[]): number | null {
  const a = ranks(x);
  const b = ranks(y);
  const mean = (x.length + 1) / 2;
  let ab = 0;
  let aa = 0;
  let bb = 0;
  for (let i = 0; i < a.length; i++) {
    ab += (a[i] - mean) * (b[i] - mean);
    aa += (a[i] - mean) ** 2;
    bb += (b[i] - mean) ** 2;
  }
  return aa && bb ? ab / Math.sqrt(aa * bb) : null;
}

/** 95 % interval with Fisher's transformation and the usual rank-correlation correction (1.06). */
export function interval(r: number, n: number): [number, number] {
  const z = Math.atanh(Math.min(0.999999, Math.max(-0.999999, r)));
  const half = 1.96 * Math.sqrt(1.06 / (n - 3));
  return [Math.tanh(z - half), Math.tanh(z + half)];
}

function metricOf(m: Metric, s: CalibrationSample): number | null {
  if (m === "ctr") return s.clicks / s.impressions;
  // Money amounts are compared inside one currency only.
  if (m === "cpa") return s.currency === "TRY" && s.conversions > 0 && s.spend > 0 ? s.spend / s.conversions : null;
  return s.revenue > 0 && s.spend > 0 ? s.revenue / s.spend : null;
}

const measured = (s: CalibrationSample) => s.impressions >= MIN_IMPRESSIONS && QUALITY_KEYS.some((k) => typeof s.scores[k] === "number");

/**
 * Suggested weights: equal weights moved by the relations that are clearly different from zero, kept between
 * 10 and 40 and summing to 100. It is only a proposal; an administrator decides.
 */
export function suggestWeights(correlations: Correlation[]): QualityWeights["weights"] {
  const raw = QUALITY_KEYS.map((key) => {
    const clear = correlations.filter((c) => c.key === key && (c.low > 0 || c.high < 0)).map((c) => (c.metric === "cpa" ? -c.r : c.r));
    const shift = clear.length ? clear.reduce((a, b) => a + b, 0) / clear.length : 0;
    return Math.min(40, Math.max(10, DEFAULT_QUALITY_WEIGHTS.weights[key] * (1 + shift)));
  });
  const sum = raw.reduce((a, b) => a + b, 0);
  const whole = raw.map((w) => Math.round((w / sum) * 100));
  whole[whole.indexOf(Math.max(...whole))] += 100 - whole.reduce((a, b) => a + b, 0);
  return Object.fromEntries(QUALITY_KEYS.map((k, i) => [k, whole[i]])) as QualityWeights["weights"];
}

export function calibrate(samples: CalibrationSample[]): Calibration {
  const rows = samples.filter(measured);
  const accounts = accountsIn(rows);
  if (rows.length < MIN_ADS || accounts < MIN_ACCOUNTS) return { status: "insufficient", ads: rows.length, accounts };

  const correlations: Correlation[] = [];
  for (const metric of METRICS) {
    for (const key of QUALITY_KEYS) {
      const pairs = rows.flatMap((s) => {
        const y = metricOf(metric, s);
        const x = s.scores[key];
        return y === null || typeof x !== "number" ? [] : [{ x, y, account: s.account }];
      });
      const n = accountsIn(pairs);
      if (pairs.length < MIN_ADS || n < MIN_ACCOUNTS) continue;
      const r = spearman(pairs.map((p) => p.x), pairs.map((p) => p.y));
      if (r === null) continue;
      const [low, high] = interval(r, pairs.length);
      correlations.push({ metric, key, r: round(r), low: round(low), high: round(high), ads: pairs.length, accounts: n });
    }
  }
  const risk = (["low", "medium", "high"] as const).flatMap((level) => {
    const g = rows.filter((s) => s.risk === level);
    if (g.length < MIN_ADS / 3 || accountsIn(g) < MIN_ACCOUNTS) return [];
    return [{ risk: level, ads: g.length, ctr: round(g.reduce((a, s) => a + s.clicks / s.impressions, 0) / g.length, 5) }];
  });
  return { status: "ok", ads: rows.length, accounts, results: { correlations, risk }, suggestedWeights: suggestWeights(correlations) };
}
