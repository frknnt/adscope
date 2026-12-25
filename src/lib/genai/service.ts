import "server-only";
import type { DataRepo, GenerationRecord } from "@/lib/data/types";
import { stripImageMetadata } from "@/lib/image/metadata";
import { validateImage } from "@/lib/security/file-validation";
import { GENAI_OPS, type GenaiOp } from "./costs";
import { geminiFromEnv, type GenAspect, type GenOutcome, type GenRef, type GeminiProvider } from "./gemini";
import { mannequinPrompt, type MannequinOptions } from "./mannequin";
import { stampNotice } from "./notice";
import { imagePrompt, videoPrompt } from "./prompt";

export function getGenaiProvider(): GeminiProvider | null {
  return geminiFromEnv();
}

export type GenaiJob =
  | { op: "ai_model"; options: MannequinOptions; aspect: "1:1" | "4:5" | "9:16"; count: number; notice: boolean }
  | { op: "ai_image"; description: string; aspect: "1:1" | "4:5" | "9:16"; count: number }
  | { op: "ai_video"; description: string; aspect: "9:16" | "16:9" };
export type GenaiResult = { ok: true; generation: GenerationRecord; charged: number; partial: boolean } | { ok: false; error: string };

const FAIL: Record<Exclude<GenOutcome, { ok: true }>["reason"], string> = {
  rate_limited: "Üretim hizmeti şu an yoğun. Bir dakika sonra yeniden dene; kredin düşmedi.",
  rejected: "Üretim hizmeti bu açıklamayı ya da görseli işlemedi (güvenlik filtresi olabilir). Açıklamayı değiştirip yeniden dene; kredin düşmedi.",
  unavailable: "Üretim hizmetine ulaşılamadı ya da sonuç gelmedi. Biraz sonra yeniden dene; kredin düşmedi.",
};

/**
 * Validates the optional product photo, strips its metadata, generates, stores the results in the
 * caller's private folder and records the generation. Credits are charged per delivered result,
 * together with the record and only after the files are saved; a repeated request id returns the
 * earlier result without charging again.
 */
export async function runGenaiJob(repo: DataRepo, provider: GeminiProvider, p: { requestId: string; job: GenaiJob; reference: { bytes: Uint8Array; mime: string } | null }): Promise<GenaiResult> {
  const existing = await repo.getGenerationByRequest(p.requestId);
  if (existing) return existing.output.op === p.job.op ? { ok: true, generation: existing, charged: 0, partial: false } : { ok: false, error: "İstek kimliği başka bir işte kullanılmış." };

  let ref: GenRef | null = null;
  if (p.reference) {
    const check = validateImage(p.reference.bytes, p.reference.mime, 100);
    if (!check.ok) return { ok: false, error: check.message };
    ref = { bytes: stripImageMetadata(p.reference.bytes, check.meta.mime), mime: check.meta.mime };
  }
  const job = p.job;
  if (job.op === "ai_model" && !ref) return { ok: false, error: "Önce kıyafetin fotoğrafını ekle." };
  const count = job.op === "ai_video" ? 1 : Math.min(Math.max(1, Math.trunc(job.count)), GENAI_OPS[job.op].maxResults);
  const per = GENAI_OPS[job.op].creditsPerResult;
  if ((await repo.getBalance()) < per * count) return { ok: false, error: `Bu işlem ${per * count} kredi. Krediler sayfasından paket alabilirsin.` };

  const outcomes: GenOutcome[] =
    job.op === "ai_video"
      ? [await provider.video({ prompt: videoPrompt(job.description, Boolean(ref)), start: ref, aspect: job.aspect })]
      : await Promise.all(
          Array.from({ length: count }, async (_, i): Promise<GenOutcome> => {
            const prompt = job.op === "ai_model" ? mannequinPrompt(job.options, i) : imagePrompt(job.description, Boolean(ref), i);
            const out = await provider.image({ prompt, refs: ref ? [ref] : [], aspect: job.aspect as GenAspect });
            if (!out.ok || job.op !== "ai_model" || !job.notice || out.mime === "video/mp4") return out;
            // The notice was asked for, so a file without it is not delivered (and not charged).
            const stamped = await stampNotice(out.bytes, out.mime);
            return stamped ? { ok: true, bytes: stamped, mime: "image/png" } : { ok: false, reason: "unavailable" };
          }),
        );
  const good = outcomes.filter((o): o is Extract<GenOutcome, { ok: true }> => o.ok);
  if (!good.length) {
    const failed = outcomes.find((o): o is Extract<GenOutcome, { ok: false }> => !o.ok)!;
    return { ok: false, error: FAIL[failed.reason] };
  }

  const files: { path: string; name: string; mime: string }[] = [];
  for (const [i, o] of good.entries()) {
    const ext = o.mime === "video/mp4" ? "mp4" : o.mime === "image/png" ? "png" : o.mime === "image/webp" ? "webp" : "jpg";
    const name = `adscope-${job.op === "ai_video" ? "yz-video" : job.op === "ai_model" ? "yz-manken" : "yz-gorsel"}${good.length > 1 ? `-${i + 1}` : ""}.${ext}`;
    const path = await repo.saveGenerationFile(name, o.bytes, o.mime);
    if (!path) {
      await repo.removeGenerationFiles(files.map((f) => f.path));
      return { ok: false, error: "Sonuç kaydedilemedi. Biraz sonra yeniden dene; kredin düşmedi." };
    }
    files.push({ path, name, mime: o.mime });
  }
  const cost = per * good.length;
  const res = await repo.recordGeneration({
    clientRequestId: p.requestId,
    kind: job.op === "ai_model" ? "ai_image" : job.op,
    creditCost: cost,
    brandId: null,
    platform: null,
    output: { op: job.op, aspect: job.aspect, provider: provider.name, model: job.op === "ai_video" ? provider.videoModel : provider.imageModel, withProduct: Boolean(ref), requested: count, files, ...(job.op === "ai_model" ? { options: job.options, notice: job.notice } : {}) },
  });
  if (res.status === "created") return { ok: true, generation: res.generation, charged: cost, partial: good.length < count };
  await repo.removeGenerationFiles(files.map((f) => f.path));
  if (res.status === "exists") return { ok: true, generation: res.generation, charged: 0, partial: false };
  return { ok: false, error: res.status === "insufficient_credits" ? `Bu işlem ${cost} kredi.` : "İşlem kaydedilemedi." };
}
