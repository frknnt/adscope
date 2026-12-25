import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getCurrentUser, getRepo } from "@/lib/data";
import { stripImageMetadata } from "@/lib/image/metadata";
import { validateImage } from "@/lib/security/file-validation";
import { limit } from "@/lib/security/limiter";

const schema = z.object({
  brandId: z.uuid(),
  role: z.enum(["urun", "kisi", "stil", "sahne"]),
  name: z.string().trim().min(2, "Fotoğrafa en az 2 harflik bir ad ver.").max(60, "Ad en fazla 60 karakter olabilir."),
  consent: z.enum(["1", "0"]).default("0"),
});

const reply = (status: number, body: Record<string, unknown>) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

/** Saves a reference photo to one of the caller's own brands. File details (EXIF, GPS) are removed first. */
export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return reply(401, { ok: false, message: "Oturumunun süresi doldu. Lütfen yeniden giriş yap." });
  if (Number(request.headers.get("content-length") ?? 0) > 6 * 1024 * 1024) return reply(413, { ok: false, message: "Dosya 5 MB sınırını aşıyor." });
  if (!(await limit(`refs:${user.id}`, 60, 60 * 60_000)).ok) return reply(429, { ok: false, message: "Kısa sürede çok fazla fotoğraf ekledin. Biraz sonra yeniden dene." });
  const form = await request.formData().catch(() => null);
  const file = form?.get("image");
  if (!form || !(file instanceof File)) return reply(400, { ok: false, message: "Bir fotoğraf seç." });
  const parsed = schema.safeParse(Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === "string")));
  if (!parsed.success) return reply(400, { ok: false, message: parsed.error.issues[0]?.message ?? "Form alanlarını kontrol et." });
  const d = parsed.data;
  if (d.role === "kisi" && d.consent !== "1") return reply(400, { ok: false, message: "Kişi fotoğrafı için kişinin yetişkin olduğunu ve izin verdiğini onaylamalısın." });
  const bytes = new Uint8Array(await file.arrayBuffer());
  const check = validateImage(bytes, file.type, 200);
  if (!check.ok) return reply(400, { ok: false, message: check.message });
  const r = await getRepo().addBrandReference({ brandId: d.brandId, role: d.role, name: d.name, bytes: stripImageMetadata(bytes, check.meta.mime), mime: check.meta.mime, ext: check.ext, consent: d.consent === "1" });
  if (r.status === "created") return reply(201, { ok: true, id: r.id });
  return reply(400, { ok: false, message: r.status === "limit" ? "Bir markaya en fazla 20 fotoğraf kaydedilebilir. Önce birini sil." : r.status === "brand_not_found" ? "Marka bulunamadı." : "Fotoğraf kaydedilemedi. Yeniden dene." });
}
