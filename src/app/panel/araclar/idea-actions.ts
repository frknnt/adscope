"use server";

import { z } from "zod";
import { getAiProvider } from "@/lib/analysis/service";
import { getCurrentUser, getRepo } from "@/lib/data";
import { safeScenes, templateEnhance, templateIdeas, type SceneIdea } from "@/lib/genai/ideas";
import { hashKey } from "@/lib/security/rate-limit";
import { limit } from "@/lib/security/limiter";

const schema = z.object({
  mode: z.enum(["fikir", "guclendir"]),
  medium: z.enum(["image", "video"]),
  note: z.string().trim().min(3, "Önce ürünü ya da istediğin sahneyi birkaç kelimeyle yaz.").max(600),
  brandId: z.uuid().nullable(),
});
export type IdeasState = { ok: true; ideas: SceneIdea[]; source: "ai" | "sablon" } | { ok: false; error: string };

/** Three scene ideas, or a fuller version of the description. Costs no credit; nothing is stored. */
export async function sceneIdeasAction(raw: unknown): Promise<IdeasState> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Oturumun kapanmış. Lütfen yeniden giriş yap." };
  const parsed = schema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Açıklama okunamadı." };
  if (!(await limit(`ideas:${await hashKey("ideas", user.id)}`, 20, 60 * 60_000)).ok) return { ok: false, error: "Bir saatte en fazla 20 kez fikir istenebilir. Biraz sonra yeniden dene." };
  const d = parsed.data;
  const repo = getRepo();
  const [brands, profile] = await Promise.all([repo.listBrands(), repo.getProfile()]);
  const brand = d.brandId ? (brands.find((b) => b.id === d.brandId) ?? null) : null;
  const sector = brand?.sector ?? profile?.defaultSector ?? "genel";
  const banned = brand?.bannedWords ?? [];
  const want = d.mode === "fikir" ? 3 : 1;

  let ideas: SceneIdea[] = [];
  const ai = getAiProvider();
  if (ai?.generateScenes) {
    const res = await ai.generateScenes({ mode: d.mode, medium: d.medium, note: d.note, sector, brand: brand ? { name: brand.name, tagline: brand.tagline, bannedWords: banned } : null });
    if (res.ok) ideas = safeScenes(res.data.ideas, sector, banned).slice(0, want);
  }
  if (ideas.length === want) return { ok: true, ideas, source: "ai" };
  ideas = safeScenes(d.mode === "fikir" ? templateIdeas(d.note, d.medium) : [templateEnhance(d.note, d.medium)], sector, banned);
  if (!ideas.length) return { ok: false, error: "Açıklamanda kural kartlarına takılan bir ifade var. İddia ya da sonuç vaadi içermeyen bir sahne anlat." };
  return { ok: true, ideas, source: "sablon" };
}
