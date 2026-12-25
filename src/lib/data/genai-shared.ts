import type { GenaiJobView } from "./types";

/** Limits both backends enforce; the Supabase side repeats them in 20261226080000_generation_studio.sql. */
export const OPEN_GENAI_LIMIT = 5;
export const REFERENCE_LIMIT = 20;

/** 00:00 on the first day of the current month in Türkiye (UTC+3 all year). */
export function monthStartIso(now = new Date()): string {
  const tr = new Date(now.getTime() + 3 * 3600_000);
  return new Date(Date.UTC(tr.getUTCFullYear(), tr.getUTCMonth(), 1) - 3 * 3600_000).toISOString();
}

type JobInput = { path?: unknown; keep?: unknown };

/** Uploaded input files that belong to the job alone (saved brand references are marked `keep`). */
export function jobInputPaths(payload: unknown): string[] {
  const inputs = (payload as { inputs?: JobInput[] } | null)?.inputs;
  return (Array.isArray(inputs) ? inputs : []).filter((i) => !i.keep && typeof i.path === "string").map((i) => i.path as string);
}

export function genaiJobView(j: { payload: Record<string, unknown>; status: GenaiJobView["status"]; creditCost: number; error: string | null; result: Record<string, unknown> | null; createdAt: string }): GenaiJobView {
  const text = (v: unknown) => (typeof v === "string" ? v : "");
  return { requestId: text(j.payload.requestId), op: text(j.payload.op), label: text(j.payload.label), status: j.status, creditCost: j.creditCost, error: j.error, result: j.result, createdAt: j.createdAt };
}
