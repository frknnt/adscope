import "server-only";
import { getAdminRepo } from "@/lib/data";
import type { DataRepo, GenaiJobView, GenerationRecord, JobRecord } from "@/lib/data/types";
import { stripImageMetadata } from "@/lib/image/metadata";
import { validateImage } from "@/lib/security/file-validation";
import { geminiFromEnv, type GenOutcome, type GenRef, type GeminiProvider } from "./gemini";
import { jobError, jobPrice, opLabel, type GenaiJob, type GenaiPayload, type GenaiState, type InputRole, type StoredInput } from "./jobs";
import { mannequinPrompt } from "./mannequin";
import { stampNotice } from "./notice";
import { asReference, prepareEdit, prepareExpand, type Prepared } from "./pixels";
import { cleanDescription, editPrompt, expandPrompt, imagePrompt, videoPrompt, type RefRole } from "./prompt";

export function getGenaiProvider(): GeminiProvider | null {
  return geminiFromEnv();
}

/** At most this many reference photos go into one picture. */
export const MAX_REFERENCES = 4;
/** Longer than the worker's own time limit (300 s), so a live job is never taken over. */
const LOCK_SECONDS = 330;

export interface StartInput {
  requestId: string;
  job: GenaiJob;
  uploads: { role: InputRole; bytes: Uint8Array; mime: string }[];
  /** Saved brand photos (ids). */
  referenceIds?: string[];
  brandId?: string | null;
  /** "Aynı tarzda 3 tane daha": an own AI picture whose look the new ones follow. */
  approvedId?: string | null;
}
export type StartResult = { ok: true; jobId: string | null } | { ok: false; error: string };

const ENQUEUE_ERROR = {
  insufficient_credits: "Kredin bu işlem için yetmiyor. Süren üretimlerin kredisi ayrılmış olabilir; Krediler sayfasından paket alabilirsin.",
  too_many: "Aynı anda en fazla 5 üretim sürebilir. Birinin bitmesini bekle.",
  budget: "Yapay zekâ üretimi bu ay için doldu ve geçici olarak kapalı. Kredin düşmedi; diğer araçlar çalışmaya devam ediyor.",
  error: "Üretim başlatılamadı. Biraz sonra yeniden dene; kredin düşmedi.",
} as const;

const describe = (job: GenaiJob) => ("description" in job ? cleanDescription(job.description) : "");

/**
 * Checks the files, stores them and queues the job. Nothing is sent to the provider here. The same
 * request id never starts a second job. Credits are held while the job is open and charged with the
 * result; the cost estimate is held against the monthly limit.
 */
export async function startGenai(repo: DataRepo, provider: Pick<GeminiProvider, "imageModel" | "videoModel">, p: StartInput): Promise<StartResult> {
  const known = await genaiState(repo, p.requestId);
  if (known) return known.op === p.job.op ? { ok: true, jobId: null } : { ok: false, error: "İstek kimliği başka bir işte kullanılmış." };

  const { job } = p;
  const files: { role: InputRole; bytes: Uint8Array; mime: StoredInput["mime"] }[] = [];
  for (const u of p.uploads) {
    const check = validateImage(u.bytes, u.mime, u.role === "maske" ? 16 : 100);
    if (!check.ok) return { ok: false, error: check.message };
    // Area tools read the photo's rotation first; prepareEdit and prepareExpand drop the metadata.
    const own = u.role === "kaynak";
    files.push({ role: u.role, bytes: own ? u.bytes : stripImageMetadata(u.bytes, check.meta.mime), mime: check.meta.mime });
  }
  const has = (role: InputRole) => files.some((f) => f.role === role);
  if (job.op === "ai_model" && !has("urun")) return { ok: false, error: "Önce kıyafetin fotoğrafını ekle." };
  if ((job.op === "ai_edit" || job.op === "ai_expand") && !has("kaynak")) return { ok: false, error: "Önce bir görsel seç." };
  if (job.op === "ai_edit" && !has("maske")) return { ok: false, error: "Önce değişecek alanı işaretle." };

  const keep: StoredInput[] = [];
  const ids = [...new Set(p.referenceIds ?? [])];
  if (ids.length && job.op !== "ai_image" && job.op !== "ai_video") return { ok: false, error: "Bu araçta kayıtlı referans kullanılamaz." };
  for (const id of ids) {
    const r = await repo.readBrandReference(id);
    if (!r) return { ok: false, error: "Seçtiğin kayıtlı fotoğraf bulunamadı. Sayfayı yenileyip yeniden seç." };
    keep.push({ role: r.ref.role, path: r.path, mime: r.ref.mime as StoredInput["mime"], keep: true });
  }
  if (p.approvedId && job.op === "ai_image") {
    const g = await repo.getGeneration(p.approvedId);
    const path = g?.kind === "ai_image" ? (g.output.files as { path?: string }[] | undefined)?.[0]?.path : undefined;
    const bytes = path ? await repo.readStoredFile(path) : null;
    const small = bytes ? await asReference(bytes) : null;
    if (!small) return { ok: false, error: "Beğendiğin görsel bulunamadı. Açıklamayla yeniden üretebilirsin." };
    files.push({ role: "stil", ...small });
  }
  if (job.op === "ai_video" && files.length + keep.length > 1) return { ok: false, error: "Videoda tek bir başlangıç görseli kullanılabilir." };
  if (job.op === "ai_video" && keep.some((k) => k.role !== "urun" && k.role !== "sahne")) return { ok: false, error: "Videoda yalnızca ürün ya da sahne fotoğrafı başlangıç olabilir." };
  if (files.length + keep.length > MAX_REFERENCES) return { ok: false, error: `Bir görselde en fazla ${MAX_REFERENCES} referans kullanılabilir.` };

  // Area edits are prepared once here so that a wrong mask or ratio is refused before anything is queued.
  if (job.op === "ai_edit" || job.op === "ai_expand") {
    const ready = await prepare(job, files);
    if (!ready.ok) return ready;
  }

  const price = jobPrice(job);
  if ((await repo.getBalance()) < price.credits) return { ok: false, error: `Bu işlem ${price.credits} kredi. Krediler sayfasından paket alabilirsin.` };

  const inputs: StoredInput[] = [];
  for (const f of files) {
    const path = await repo.saveGenerationFile(`girdi.${f.mime.split("/")[1]}`, f.bytes, f.mime);
    if (!path) {
      await repo.removeGenerationFiles(inputs.map((i) => i.path));
      return { ok: false, error: jobError("save_failed") };
    }
    inputs.push({ role: f.role, path, mime: f.mime });
  }
  const text = describe(job);
  const payload: GenaiPayload = {
    label: text ? [...text].slice(0, 60).join("") : opLabel(job.op),
    job: "description" in job ? { ...job, description: text } : job,
    brandId: p.brandId ?? null,
    referenceIds: ids,
    inputs: [...inputs, ...keep],
  };
  const res = await repo.enqueueGenai({
    requestId: p.requestId,
    op: job.op,
    model: job.op === "ai_video" ? provider.videoModel : provider.imageModel,
    creditCost: price.credits,
    usd: price.usd,
    payload: payload as unknown as Record<string, unknown>,
  });
  if (res.status === "created") return { ok: true, jobId: res.jobId };
  await repo.removeGenerationFiles(inputs.map((i) => i.path));
  return res.status === "exists" ? { ok: true, jobId: null } : { ok: false, error: ENQUEUE_ERROR[res.status] };
}

const fileViews = (g: GenerationRecord) => ((g.output.files as { name: string; mime: string }[] | undefined) ?? []).map((f, i) => ({ name: f.name, mime: f.mime, href: `/api/generations/${g.id}/files/${i}` }));

export function jobState(j: GenaiJobView): Exclude<GenaiState, { status: "done" }> | null {
  const base = { requestId: j.requestId, op: j.op, label: j.label || opLabel(j.op), createdAt: j.createdAt };
  if (j.status === "failed") return { ...base, status: "failed", message: jobError(j.error) };
  if (j.status === "succeeded") return null;
  return { ...base, status: j.status, creditCost: j.creditCost };
}

/** Where a request stands; null when it is unknown. */
export async function genaiState(repo: DataRepo, requestId: string): Promise<GenaiState | null> {
  const [g, j] = await Promise.all([repo.getGenerationByRequest(requestId), repo.getGenaiJob(requestId)]);
  if (g) return { status: "done", requestId, op: String(g.output.op ?? g.kind), id: g.id, files: fileViews(g), charged: g.creditCost, partial: Boolean(j?.result?.partial) };
  if (!j) return null;
  // Finished, but the user has deleted the result since.
  return jobState(j) ?? { status: "failed", requestId, op: j.op, label: j.label, message: "Bu üretim silinmiş. Yeniden üretmek için yeni bir istek başlat.", createdAt: j.createdAt };
}

const prepare = (job: Extract<GenaiJob, { op: "ai_edit" | "ai_expand" }>, files: { role: InputRole; bytes: Uint8Array }[]) => {
  const source = files.find((f) => f.role === "kaynak")!.bytes;
  return job.op === "ai_edit" ? prepareEdit(source, files.find((f) => f.role === "maske")!.bytes) : prepareExpand(source, job.aspect, job.position);
};

/**
 * Takes open jobs and runs them. Called right after the response that queued the job and by the cron
 * worker, so closing the page or losing one server does not lose the work.
 */
export async function runGenaiJobs(o: { limit?: number; jobId?: string; provider?: GeminiProvider | null } = {}): Promise<{ claimed: number; succeeded: number; failed: number }> {
  const jobs = await getAdminRepo().claimGenaiJobs(o.limit ?? 1, LOCK_SECONDS, o.jobId);
  const provider = o.provider === undefined ? getGenaiProvider() : o.provider;
  const done = await Promise.all(jobs.map((j) => runOne(j, provider)));
  return { claimed: jobs.length, succeeded: done.filter(Boolean).length, failed: done.filter((x) => !x).length };
}

async function runOne(record: JobRecord, provider: GeminiProvider | null): Promise<boolean> {
  const admin = getAdminRepo();
  const p = record.payload as unknown as GenaiPayload & { requestId: string; actorId?: string | null };
  const repo = admin.repoForUser({ id: record.userId!, email: "" }, p.actorId ? { actorId: p.actorId } : undefined);
  const price = jobPrice(p.job);
  const model = p.job.op === "ai_video" ? provider?.videoModel : provider?.imageModel;
  const own = p.inputs.filter((i) => !i.keep).map((i) => i.path);
  const fail = async (code: string, spend: { status: "spent" | "uncertain" | "released"; usd: number }) => {
    await admin.settleJobSpend(record.id, { ...spend, model: model ?? null, credits: 0 });
    await admin.finishJob(record.id, { ok: false, error: code, retryAt: null });
    await repo.removeGenerationFiles(own);
    return false;
  };

  // The server that sent this request died before it could save the answer. The provider may have
  // billed it, so it is closed instead of being paid for a second time.
  if (record.dispatchedAt) return fail("uncertain", { status: "uncertain", usd: price.usd });
  if (!provider) return fail("provider_off", { status: "released", usd: 0 });

  let sent = false;
  try {
    const files: { role: InputRole; bytes: Uint8Array; mime: StoredInput["mime"] }[] = [];
    for (const i of p.inputs) {
      const bytes = await repo.readStoredFile(i.path);
      if (!bytes) return await fail("input_missing", { status: "released", usd: 0 });
      files.push({ role: i.role, bytes, mime: i.mime });
    }
    let prepared: Prepared | null = null;
    if (p.job.op === "ai_edit" || p.job.op === "ai_expand") {
      const ready = await prepare(p.job, files);
      if (!ready.ok) return await fail("input_missing", { status: "released", usd: 0 });
      prepared = ready.value;
    }
    if (!(await admin.markJobDispatched(record.id))) return false;
    sent = true;
    const outcomes = await callProvider(provider, p.job, files, prepared, price.count);
    const good = outcomes.filter((o): o is Extract<GenOutcome, { ok: true }> => o.ok);
    const billed = outcomes.filter((o) => o.ok || o.maybeBilled).length;
    const spend = { status: good.length ? ("spent" as const) : billed ? ("uncertain" as const) : ("released" as const), usd: Number((price.unitUsd * billed).toFixed(4)) };
    if (!good.length) return await fail(outcomes.find((o): o is Extract<GenOutcome, { ok: false }> => !o.ok)!.reason, spend);

    const saved = await deliver(repo, p, good, price);
    if (!saved.ok) return await fail(saved.error, spend);
    await admin.settleJobSpend(record.id, { ...spend, model: good[0].model, credits: saved.charged });
    await admin.finishJob(record.id, { ok: true, result: { generationId: saved.id, partial: good.length < price.count } });
    await repo.removeGenerationFiles(own);
    return true;
  } catch {
    console.error("[genai] job_failed");
    if (sent) return fail("uncertain", { status: "uncertain", usd: price.usd });
    // Nothing was sent yet, so trying again is safe.
    if (record.attempts < record.maxAttempts) {
      await admin.finishJob(record.id, { ok: false, error: "retry", retryAt: new Date(Date.now() + 60_000).toISOString() });
      return false;
    }
    return fail("unavailable", { status: "released", usd: 0 });
  }
}

async function callProvider(provider: GeminiProvider, job: GenaiJob, files: { role: InputRole; bytes: Uint8Array; mime: StoredInput["mime"] }[], prepared: Prepared | null, count: number): Promise<GenOutcome[]> {
  const refs: GenRef[] = files.map(({ bytes, mime }) => ({ bytes, mime }));
  if (job.op === "ai_video") return [await provider.video({ prompt: videoPrompt(job.description, refs.length > 0, job.seconds), start: refs[0] ?? null, aspect: job.aspect, seconds: job.seconds })];
  if (job.op === "ai_edit" || job.op === "ai_expand") {
    const out = await provider.image({
      prompt: job.op === "ai_edit" ? editPrompt(job.description) : expandPrompt(job.description),
      refs: [
        { bytes: prepared!.image, mime: "image/png" },
        { bytes: prepared!.mask, mime: "image/png" },
      ],
      aspect: prepared!.aspect,
      size: job.size,
    });
    if (!out.ok) return [out];
    const done = await prepared!.finish(out.bytes).catch(() => null);
    return [done ? { ok: true, bytes: done.bytes, mime: "image/png", model: out.model } : { ok: false, reason: "unavailable", maybeBilled: true }];
  }
  const roles = files.map((f) => f.role as RefRole);
  return Promise.all(
    Array.from({ length: count }, async (_, i): Promise<GenOutcome> => {
      if (job.op === "ai_image") return provider.image({ prompt: imagePrompt(job.description, roles, job.from + i), refs, aspect: job.aspect, size: job.size });
      const out = await provider.image({ prompt: mannequinPrompt(job.options, i), refs, aspect: job.aspect });
      if (!out.ok || !job.notice || out.mime === "video/mp4") return out;
      // The notice was asked for, so a file without it is not delivered (and not charged).
      const stamped = await stampNotice(out.bytes, out.mime);
      return stamped ? { ok: true, bytes: stamped, mime: "image/png", model: out.model } : { ok: false, reason: "unavailable", maybeBilled: true };
    }),
  );
}

const FILE_BASE: Record<GenaiJob["op"], string> = { ai_image: "yz-gorsel", ai_model: "yz-manken", ai_video: "yz-video", ai_edit: "duzenlenmis", ai_expand: "genisletilmis" };

/** Saves the files, then stores the generation and charges its credits in one step. */
async function deliver(repo: DataRepo, p: GenaiPayload & { requestId: string }, good: Extract<GenOutcome, { ok: true }>[], price: ReturnType<typeof jobPrice>): Promise<{ ok: true; id: string; charged: number } | { ok: false; error: string }> {
  const { job } = p;
  const files: { path: string; name: string; mime: string }[] = [];
  const drop = () => repo.removeGenerationFiles(files.map((f) => f.path));
  for (const [i, o] of good.entries()) {
    const ext = o.mime === "video/mp4" ? "mp4" : o.mime === "image/png" ? "png" : o.mime === "image/webp" ? "webp" : "jpg";
    const name = `adscope-${FILE_BASE[job.op]}${good.length > 1 ? `-${i + 1}` : ""}.${ext}`;
    const path = await repo.saveGenerationFile(name, o.bytes, o.mime);
    if (!path) {
      await drop();
      return { ok: false, error: "save_failed" };
    }
    files.push({ path, name, mime: o.mime });
  }
  const { op, ...settings } = job;
  const charged = price.unit * good.length;
  const record = (brandId: string | null) =>
    repo.recordGeneration({
      clientRequestId: p.requestId,
      kind: op === "ai_video" ? "ai_video" : "ai_image",
      creditCost: charged,
      brandId,
      platform: null,
      output: { op, ...settings, provider: "Google Gemini", model: good[0].model, withProduct: p.inputs.some((i) => i.role === "urun"), requested: price.count, files, ...(p.referenceIds.length ? { referenceIds: p.referenceIds } : {}) },
    });
  let res = await record(p.brandId);
  // The brand was deleted while the job ran: the paid result is kept without it.
  if (res.status === "brand_not_found") res = await record(null);
  if (res.status === "created") return { ok: true, id: res.generation.id, charged };
  await drop();
  if (res.status === "exists") return { ok: true, id: res.generation.id, charged: 0 };
  return { ok: false, error: res.status === "insufficient_credits" ? "insufficient_credits" : "save_failed" };
}

