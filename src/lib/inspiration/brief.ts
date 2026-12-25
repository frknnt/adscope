import { z } from "zod";
import { fold } from "@/lib/engine/text";

/**
 * A short brief for the campaign package, written from the user's own notes and brand (P13.3).
 * The other advertiser's text never reaches this module: callers pass notes, tags and platforms only.
 */
export interface Brief {
  angle: string;
  hook: string;
  audience: string;
}
export const BRIEF_MAX = { angle: 300, hook: 240, audience: 240 } as const;

export const BRIEF_LABEL = { angle: "Açı", hook: "Kanca fikri", audience: "Kitle" } as const;

export interface BriefNote {
  note: string;
  tags: string[];
}
export interface BriefBrand {
  name: string;
  tagline: string | null;
  audienceNote: string | null;
  bannedWords: string[];
}
export interface BriefAudience {
  name: string;
  ageMin: number;
  ageMax: number;
  need: string;
}

/** What the model must return; anything else is rejected. */
export const AiBriefSchema = z.object({
  angle: z.string().min(10).max(BRIEF_MAX.angle),
  hook: z.string().min(10).max(BRIEF_MAX.hook),
  audience: z.string().min(5).max(BRIEF_MAX.audience),
});

export type AiBrief = z.infer<typeof AiBriefSchema>;

/** Sent back by the browser after editing; empty fields are allowed. */
export const briefInputSchema = z.object({
  angle: z.string().trim().max(BRIEF_MAX.angle).default(""),
  hook: z.string().trim().max(BRIEF_MAX.hook).default(""),
  audience: z.string().trim().max(BRIEF_MAX.audience).default(""),
});

const clip = (s: string, max: number) => {
  const chars = [...s.replace(/\s+/g, " ").trim()];
  return chars.length <= max ? chars.join("") : `${chars.slice(0, max - 1).join("").replace(/\s+\S*$/, "")}…`;
};

/** Ways to open an ad that the notes point to, in order of how specific they are. */
const HOOKS: { words: string[]; idea: string }[] = [
  { words: ["soru", "merak"], idea: "Müşterinin en sık sorduğu soruyla başla ve cevabı hemen ver." },
  { words: ["fiyat", "indirim", "kampanya", "ucuz"], idea: "Fiyatı ya da kampanyayı ilk cümlede, koşulu ve bitiş tarihiyle birlikte söyle." },
  { words: ["kullanim", "nasil", "adim", "gosteri", "demo"], idea: "Ürünü ilk saniyede kullanılırken göster ve tek bir adımı anlat." },
  { words: ["yorum", "musteri", "deneyim"], idea: "İzin aldığın gerçek bir müşteri cümlesiyle başla." },
  { words: ["mizah", "komik", "espri"], idea: "Günlük hayattan tanıdık, hafif komik bir anla başla." },
  { words: ["sorun", "dert", "sikayet"], idea: "Ürünün çözdüğü küçük bir günlük sorunu tek cümleyle anlatarak başla." },
];

export function templateBrief(p: { notes: BriefNote[]; brand: BriefBrand | null; audience: BriefAudience | null }): Brief {
  const notes = p.notes.map((n) => n.note.trim()).filter(Boolean);
  const count = new Map<string, number>();
  for (const n of p.notes) for (const t of n.tags) count.set(t, (count.get(t) ?? 0) + 1);
  const top = [...count].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([t]) => t);
  const text = fold([...notes, ...top].join(" "));
  const who = p.brand?.name ?? "Markan";
  const angle = [notes.length ? `Notlarında öne çıkan: ${notes.join("; ")}.` : "", top.length ? `Ortak konu: ${top.join(", ")}.` : "", `${who} bunu kendi ürünüyle ve kendi cümleleriyle anlatmalı.`].filter(Boolean).join(" ").replace(/\.\.+/g, ".");
  const hook = HOOKS.find((h) => h.words.some((w) => text.includes(w)))?.idea ?? "Ürünün en somut ayrıntısıyla başla: ne olduğu, kime uyduğu ya da nasıl kullanıldığı.";
  const audience = p.audience ? `${p.audience.name}, ${p.audience.ageMin}-${p.audience.ageMax} yaş. İhtiyacı: ${p.audience.need}` : p.brand?.audienceNote || "Hedef kitleni bir cümleyle yaz: kim, ne arıyor?";
  return { angle: clip(angle, BRIEF_MAX.angle), hook: clip(hook, BRIEF_MAX.hook), audience: clip(audience, BRIEF_MAX.audience) };
}

/** Address of the campaign package with the brief in the fragment, so notes stay out of request logs. */
export function briefHref(b: Brief, brandId: string, audienceId: string) {
  const p = new URLSearchParams();
  if (brandId) p.set("marka", brandId);
  if (audienceId) p.set("kitle", audienceId);
  p.set("aci", b.angle);
  p.set("kanca", b.hook);
  p.set("hedef", b.audience);
  return `/panel/uret#${p}`;
}

export function briefFromHash(hash: string): { brief: Brief; brandId: string; audienceId: string } | null {
  const p = new URLSearchParams(hash.replace(/^#/, ""));
  if (!p.has("aci") && !p.has("kanca")) return null;
  const b = briefInputSchema.safeParse({ angle: p.get("aci") ?? "", hook: p.get("kanca") ?? "", audience: p.get("hedef") ?? "" });
  return b.success ? { brief: b.data, brandId: p.get("marka") ?? "", audienceId: p.get("kitle") ?? "" } : null;
}
