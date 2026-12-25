import type { ExpandPosition, GenaiOp, ImageAspect, ImageSize, VideoSeconds } from "./costs";
import { GENAI_OPS, unitPrice } from "./costs";
import type { MannequinOptions } from "./mannequin";
import type { RefRole } from "./prompt";

/** What the user asked for. Stored in the job and, with the result, in the generation. */
export type GenaiJob =
  | { op: "ai_model"; options: MannequinOptions; aspect: "1:1" | "4:5" | "9:16"; count: number; notice: boolean }
  | { op: "ai_image"; description: string; aspect: ImageAspect; size: ImageSize; count: number; /** First variation number, for "3 more like this". */ from: number }
  | { op: "ai_video"; description: string; aspect: "9:16" | "16:9"; seconds: VideoSeconds }
  | { op: "ai_edit"; description: string; size: ImageSize }
  | { op: "ai_expand"; description: string; aspect: ImageAspect; position: ExpandPosition; size: ImageSize };

export type InputRole = RefRole | "kaynak" | "maske";
export interface StoredInput {
  role: InputRole;
  path: string;
  mime: "image/jpeg" | "image/png" | "image/webp";
  /** A saved brand photo: read, never deleted with the job. */
  keep?: true;
}
export interface GenaiPayload {
  label: string;
  job: GenaiJob;
  brandId: string | null;
  referenceIds: string[];
  inputs: StoredInput[];
}

export function jobPrice(job: GenaiJob): { count: number; credits: number; unit: number; usd: number; unitUsd: number } {
  const count = "count" in job ? Math.min(Math.max(1, Math.trunc(job.count)), GENAI_OPS[job.op].maxResults) : 1;
  const p = unitPrice(job.op, { size: "size" in job ? job.size : undefined, seconds: "seconds" in job ? job.seconds : undefined });
  return { count, unit: p.credits, credits: p.credits * count, unitUsd: p.usd, usd: Number((p.usd * count).toFixed(4)) };
}

export const opLabel = (op: string) => GENAI_OPS[op as GenaiOp]?.label ?? "Yapay zekâ üretimi";

/** Why a job ended without a result, in the user's words. Codes come from the worker. */
export const JOB_ERRORS: Record<string, string> = {
  rate_limited: "Üretim hizmeti şu an yoğun. Bir dakika sonra yeniden dene; kredin düşmedi.",
  rejected: "Üretim hizmeti bu açıklamayı ya da görseli işlemedi (güvenlik filtresi olabilir). Açıklamayı değiştirip yeniden dene; kredin düşmedi.",
  unavailable: "Üretim hizmetine ulaşılamadı ya da sonuç gelmedi. Biraz sonra yeniden dene; kredin düşmedi.",
  uncertain: "Üretim yarıda kesildi ve sonuç bize ulaşmadı. İki kez ücret çıkmasın diye aynı istek kendiliğinden tekrarlanmadı; kredin düşmedi. İstersen yeniden başlat.",
  save_failed: "Sonuç kaydedilemedi. Biraz sonra yeniden dene; kredin düşmedi.",
  input_missing: "Yüklediğin dosya okunamadı. Dosyayı yeniden seçip dene; kredin düşmedi.",
  provider_off: "Yapay zekâ üretimi şu an kapalı. Kredin düşmedi.",
  insufficient_credits: "Üretim bittiğinde kredin yetmedi; sonuç kaydedilmedi ve kredin düşmedi.",
};
export const jobError = (code: string | null) => JOB_ERRORS[code ?? ""] ?? "İşlem tamamlanamadı. Biraz sonra yeniden dene; kredin düşmedi.";

export interface GenaiFile {
  name: string;
  mime: string;
  href: string;
}
/** What the browser gets while it waits. */
export type GenaiState =
  | { status: "queued" | "running"; requestId: string; op: string; label: string; creditCost: number; createdAt: string }
  | { status: "failed"; requestId: string; op: string; label: string; message: string; createdAt: string }
  | { status: "done"; requestId: string; op: string; id: string; files: GenaiFile[]; charged: number; partial: boolean };
