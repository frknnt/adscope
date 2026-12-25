import type { ProviderSpendRow } from "@/lib/data/types";

export interface SpendGroup {
  op: string;
  model: string | null;
  calls: number;
  usd: number;
  credits: number;
}
export interface SpendSummary {
  /** Spent and uncertain together: an uncertain call may have been billed, so it counts. */
  usd: number;
  /** Held for generations that are still running. */
  reservedUsd: number;
  uncertain: number;
  credits: number;
  groups: SpendGroup[];
}

/** Month totals by tool and model, most expensive first. */
export function summarizeSpend(rows: ProviderSpendRow[]): SpendSummary {
  const groups = new Map<string, SpendGroup>();
  const s: SpendSummary = { usd: 0, reservedUsd: 0, uncertain: 0, credits: 0, groups: [] };
  for (const r of rows) {
    if (r.status === "released") continue;
    if (r.status === "reserved") {
      s.reservedUsd += r.usd;
      continue;
    }
    s.usd += r.usd;
    s.credits += r.credits;
    if (r.status === "uncertain") s.uncertain += 1;
    const key = `${r.op}|${r.model ?? ""}`;
    const g = groups.get(key) ?? { op: r.op, model: r.model, calls: 0, usd: 0, credits: 0 };
    groups.set(key, { ...g, calls: g.calls + 1, usd: g.usd + r.usd, credits: g.credits + r.credits });
  }
  s.groups = [...groups.values()].sort((a, b) => b.usd - a.usd);
  return s;
}
