import { z } from "zod";
import { fold } from "@/lib/engine/text";
import { liveCheck } from "@/lib/engine/live";
import type { Sector } from "@/lib/rules/catalog";
import { cleanDescription } from "./prompt";

/**
 * Scene ideas for AI pictures and videos: three different directions from one product note, or a
 * fuller version of the user's own description. The model writes them when it is connected; otherwise
 * ready-made frames are used and labelled as such. Every scene passes the rule engine first.
 */
export interface SceneIdea {
  title: string;
  scene: string;
}
export type SceneMode = "fikir" | "guclendir";
export type SceneMedium = "image" | "video";

export const AiScenesSchema = z.object({ ideas: z.array(z.object({ title: z.string().min(3).max(50), scene: z.string().min(20).max(450) })).min(1).max(3) });
export type AiScenes = z.infer<typeof AiScenesSchema>;

const FRAMES: Record<SceneMedium, { title: string; tail: string }[]> = {
  image: [
    { title: "Sade stüdyo", tail: "açık renkli düz bir zeminde tek başına, yumuşak yan ışıkla ve net; çevresinde bol boşluk" },
    { title: "Günlük kullanım", tail: "aydınlık bir evde, masanın üstünde, sabah gün ışığında; çevresinde kullanımını anlatan birkaç sade eşya" },
    { title: "Yakın plan", tail: "yakın planda, dokusu ve ayrıntıları görünür; arka plan bulanık, renkler sıcak" },
  ],
  video: [
    { title: "Yavaş yaklaşma", tail: "sade bir masada; kamera ürüne yavaşça yaklaşıyor, yumuşak gün ışığı, arka plan bulanık" },
    { title: "Çevresinde tur", tail: "açık renkli bir zeminde; kamera ürünün çevresinde yavaşça dönüyor, ışık parlak ve dengeli" },
    { title: "Kullanım anı", tail: "aydınlık bir evde; bir el ürünü rahatça masadan alıyor, kamera sabit, hareket sakin" },
  ],
};

/** Ready-made frames around the user's own words. */
export function templateIdeas(note: string, medium: SceneMedium): SceneIdea[] {
  const subject = cleanDescription(note, 200).replace(/[.,;:!?\s]+$/, "") || "Ürün";
  return FRAMES[medium].map((f) => ({ title: f.title, scene: `${subject}, ${f.tail}` }));
}

/** Adds what a scene description usually lacks (light, angle, background) and leaves the rest as written. */
export function templateEnhance(note: string, medium: SceneMedium): SceneIdea {
  const text = cleanDescription(note, 400).replace(/[.,;:!?\s]+$/, "");
  const f = fold(text);
  const missing = [
    !/isi[kg]|gunes|aydinlik|golge/.test(f) ? "yumuşak ve doğal gün ışığı" : "",
    !/yakin|plan|aci|kamera|kadraj/.test(f) ? (medium === "video" ? "kamera yavaşça yaklaşıyor" : "ürün kadrajın ortasında ve net") : "",
    !/arka plan|arkada|zemin|fon\b/.test(f) ? "arka plan sade ve hafif bulanık" : "",
    !/ren[kg]|sicak|soguk|pastel|ton/.test(f) ? "dengeli, doğal renkler" : "",
  ].filter(Boolean);
  return { title: "Güçlendirilmiş açıklama", scene: [text, ...missing].join(", ") };
}

/** Keeps scenes the rule engine has nothing red or yellow to say about, without duplicates. */
export function safeScenes(ideas: SceneIdea[], sector: Sector, bannedWords: string[]): SceneIdea[] {
  const banned = bannedWords.map(fold).filter(Boolean);
  const seen = new Set<string>();
  return ideas
    .map((i) => ({ title: i.title.replace(/\s+/g, " ").trim(), scene: cleanDescription(i.scene, 500) }))
    .filter((i) => {
      const f = fold(`${i.title} ${i.scene}`);
      if (i.scene.length < 10 || seen.has(fold(i.scene)) || banned.some((b) => f.includes(b))) return false;
      seen.add(fold(i.scene));
      return !liveCheck(`${i.title}. ${i.scene}`, sector, "meta").some((x) => x.severity !== "info");
    });
}
