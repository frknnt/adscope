import { after, NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getCurrentUser, getRepo } from "@/lib/data";
import { EXPAND_POSITIONS, IMAGE_ASPECTS, IMAGE_SIZES, VIDEO_SECONDS, type VideoSeconds } from "@/lib/genai/costs";
import type { GenaiJob, InputRole } from "@/lib/genai/jobs";
import { MANNEQUIN_IDS } from "@/lib/genai/mannequin";
import { genaiState, getGenaiProvider, jobState, MAX_REFERENCES, runGenaiJobs, startGenai } from "@/lib/genai/service";
import { limit } from "@/lib/security/limiter";

export const runtime = "nodejs";
// The answer is sent at once; the generation runs in after() within this limit. A video can take minutes.
export const maxDuration = 300;

const json = (status: number, body: Record<string, unknown>) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
const ids = <T extends string>(list: readonly { id: T }[]) => list.map((x) => x.id) as [T, ...T[]];

const description = z.string().trim().min(10, "Ne görmek istediğini en az birkaç kelimeyle anlat.").max(600, "Açıklama en fazla 600 karakter olabilir.");
const size = z.enum(ids(IMAGE_SIZES)).default("1K");
const common = {
  requestId: z.uuid(),
  brandId: z.preprocess((v) => v || null, z.uuid().nullable()).default(null),
  referenceIds: z.preprocess((v) => (typeof v === "string" && v ? v.split(",") : []), z.array(z.uuid()).max(MAX_REFERENCES, `En fazla ${MAX_REFERENCES} referans seçebilirsin.`)),
};
const schema = z.discriminatedUnion("op", [
  z.object({
    op: z.literal("ai_image"),
    ...common,
    description,
    aspect: z.enum(ids(IMAGE_ASPECTS)),
    size,
    count: z.coerce.number().int().min(1).max(4),
    from: z.coerce.number().int().min(0).max(40).default(0),
    approvedId: z.preprocess((v) => v || null, z.uuid().nullable()).default(null),
  }),
  z.object({
    op: z.literal("ai_model"),
    ...common,
    look: z.enum(MANNEQUIN_IDS.look),
    age: z.enum(MANNEQUIN_IDS.age),
    body: z.enum(MANNEQUIN_IDS.body),
    pose: z.enum(MANNEQUIN_IDS.pose),
    scene: z.enum(MANNEQUIN_IDS.scene),
    aspect: z.enum(["1:1", "4:5", "9:16"]),
    count: z.coerce.number().int().min(1).max(2),
    notice: z.enum(["1", "0"]).default("1"),
  }),
  z.object({
    op: z.literal("ai_video"),
    ...common,
    description,
    aspect: z.enum(["9:16", "16:9"]),
    seconds: z.coerce.number().refine((n): n is VideoSeconds => (VIDEO_SECONDS as readonly number[]).includes(n), "Süreyi listeden seç."),
  }),
  z.object({ op: z.literal("ai_edit"), ...common, description: z.string().trim().min(5, "Seçtiğin alanda ne değişsin, kısaca yaz.").max(400, "Açıklama en fazla 400 karakter olabilir."), size }),
  z.object({
    op: z.literal("ai_expand"),
    ...common,
    description: z.string().trim().max(400, "Açıklama en fazla 400 karakter olabilir.").default(""),
    aspect: z.enum(ids(IMAGE_ASPECTS)),
    position: z.enum(ids(EXPAND_POSITIONS)).default("orta"),
    size,
  }),
]);

function toJob(d: z.infer<typeof schema>): GenaiJob {
  switch (d.op) {
    case "ai_image":
      return { op: d.op, description: d.description, aspect: d.aspect, size: d.size, count: d.count, from: d.from };
    case "ai_model":
      return { op: d.op, options: { look: d.look, age: d.age, body: d.body, pose: d.pose, scene: d.scene }, aspect: d.aspect, count: d.count, notice: d.notice === "1" };
    case "ai_video":
      return { op: d.op, description: d.description, aspect: d.aspect, seconds: d.seconds };
    case "ai_edit":
      return { op: d.op, description: d.description, size: d.size };
    case "ai_expand":
      return { op: d.op, description: d.description, aspect: d.aspect, position: d.position, size: d.size };
  }
}

async function upload(form: FormData, name: string, role: InputRole) {
  const f = form.get(name);
  return f instanceof File && f.size > 0 ? [{ role, bytes: new Uint8Array(await f.arrayBuffer()), mime: f.type }] : [];
}

/**
 * Starts an AI picture or video (Google Gemini) in the background and answers at once with its state;
 * GET /api/genai/<requestId> follows it. The same request id never starts a second generation.
 */
export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return json(401, { ok: false, message: "Oturumunun süresi doldu. Lütfen yeniden giriş yap." });
  const provider = getGenaiProvider();
  if (!provider) return json(503, { ok: false, message: "Yapay zekâ üretimi bu ortamda bağlı değil; bu araç kapalı." });
  if (Number(request.headers.get("content-length") ?? 0) > 6 * 1024 * 1024) return json(413, { ok: false, message: "Dosya 5 MB sınırını aşıyor." });

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return json(400, { ok: false, message: "Form okunamadı. Yeniden dene." });
  }
  const fields = Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === "string"));
  const parsed = schema.safeParse(fields);
  if (!parsed.success) return json(400, { ok: false, message: parsed.error.issues[0]?.message ?? "Form alanlarını kontrol et." });
  const d = parsed.data;
  const lim = await limit(`genai:${d.op}:${user.id}`, d.op === "ai_video" ? 10 : 30, 60 * 60_000);
  if (!lim.ok) return json(429, { ok: false, message: d.op === "ai_video" ? "Bir saatte en fazla 10 video üretilebilir. Biraz sonra yeniden dene." : "Bir saatte en fazla 30 üretim isteği gönderilebilir. Biraz sonra yeniden dene." });

  const area = d.op === "ai_edit" || d.op === "ai_expand";
  const repo = getRepo();
  try {
    const uploads = [...(await upload(form, "image", area ? "kaynak" : "urun")), ...(d.op === "ai_edit" ? await upload(form, "mask", "maske") : [])];
    const res = await startGenai(repo, provider, { requestId: d.requestId, job: toJob(d), uploads, referenceIds: d.referenceIds, brandId: d.brandId, approvedId: d.op === "ai_image" ? d.approvedId : null });
    if (!res.ok) return json(400, { ok: false, message: res.error });
    // If this server stops first, the five-minute worker takes the job from the queue.
    if (res.jobId) after(() => runGenaiJobs({ jobId: res.jobId! }));
    return json(202, { ok: true, state: await genaiState(repo, d.requestId) });
  } catch {
    console.error("[genai] start_failed");
    return json(500, { ok: false, message: "Üretim başlatılamadı. Biraz sonra yeniden dene; kredin düşmedi." });
  }
}

/** The user's open generations and the ones that failed in the last day. */
export async function GET() {
  if (!(await getCurrentUser())) return json(401, { ok: false });
  const jobs = (await getRepo().listGenaiJobs()).map(jobState).filter(Boolean);
  return json(200, { ok: true, jobs });
}
