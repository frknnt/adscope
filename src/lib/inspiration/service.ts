import "server-only";
import { getAiProvider } from "@/lib/analysis/service";
import { audienceForGeneration } from "@/lib/audience/service";
import type { DataRepo } from "@/lib/data/types";
import { stripBannedWords } from "@/lib/engine/brand-voice";
import { templateBrief, type Brief } from "./brief";

export type BriefResult = { ok: true; brief: Brief; source: "ai" | "template" } | { ok: false; error: string };

/** Builds a brief from the chosen cards. Only the user's notes, tags and brand are used; free of charge. */
export async function buildBrief(repo: DataRepo, p: { pinIds: string[]; brandId: string | null; audienceId: string | null }): Promise<BriefResult> {
  const pins = (await repo.listPins()).filter((x) => p.pinIds.includes(x.id));
  if (!pins.length) return { ok: false, error: "Önce panodan en az bir kayıt seç." };
  const notes = pins.map((x) => ({ note: x.note, tags: x.tags }));
  if (!notes.some((n) => n.note || n.tags.length)) return { ok: false, error: "Seçtiğin kayıtlarda not ya da etiket yok. Brif senin notlarından yazılır; önce kısa bir not ekle." };
  const b = p.brandId ? ((await repo.listBrands()).find((x) => x.id === p.brandId) ?? null) : null;
  if (p.brandId && !b) return { ok: false, error: "Marka bulunamadı." };
  const audience = p.audienceId ? await audienceForGeneration(repo, p.audienceId, p.brandId) : null;
  if (p.audienceId && !audience) return { ok: false, error: "Seçilen hedef kitle bu markaya ait değil." };
  const brand = b ? { name: b.name, tagline: b.tagline, audienceNote: b.audienceNote, bannedWords: b.bannedWords } : null;

  const clean = (x: Brief): Brief => (brand?.bannedWords.length ? { angle: stripBannedWords(x.angle, brand.bannedWords), hook: stripBannedWords(x.hook, brand.bannedWords), audience: x.audience } : x);
  const ai = getAiProvider();
  if (ai?.generateBrief) {
    const r = await ai.generateBrief({ notes, brand, audience: audience ? { name: audience.name, ageMin: audience.ageMin, ageMax: audience.ageMax, need: audience.need } : null });
    if (r.ok) return { ok: true, brief: clean(r.data), source: "ai" };
  }
  return { ok: true, brief: clean(templateBrief({ notes, brand, audience })), source: "template" };
}
