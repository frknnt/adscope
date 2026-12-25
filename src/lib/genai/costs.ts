/**
 * Credit price and provider cost estimate of generative creatives (Google Gemini API). Safe to import
 * in the browser. Prices are list prices from secondary sources (25.12.2026, see docs/SOURCES.md) and
 * must be re-checked against https://ai.google.dev/gemini-api/docs/pricing before going live: Nano
 * Banana 0.0336 / 0.0504 / 0.113 $ per 1K / 2K / 4K image, Omni Flash about 0.07 $ per second at 720p.
 * One credit nets about 2.95 TL in the cheapest package; at 45 TL/$ every option below stays above
 * its provider cost. Failed generations are not charged.
 */
export const IMAGE_SIZES = [
  { id: "1K", label: "Standart", hint: "1000 piksel", credits: 1, usd: 0.0336 },
  { id: "2K", label: "Yüksek", hint: "2000 piksel", credits: 2, usd: 0.0504 },
  { id: "4K", label: "Çok yüksek", hint: "4000 piksel", credits: 4, usd: 0.113 },
] as const;
export type ImageSize = (typeof IMAGE_SIZES)[number]["id"];

export const VIDEO_SECONDS = [4, 6, 8, 10] as const;
export type VideoSeconds = (typeof VIDEO_SECONDS)[number];
export const VIDEO_CREDITS_PER_SECOND = 2;
export const VIDEO_USD_PER_SECOND = 0.07;

export const GENAI_OPS = {
  ai_image: { creditsPerResult: 1, maxResults: 4, label: "Yapay zekâ görseli" },
  // Same model and output size as ai_image; the garment photo adds only input tokens.
  ai_model: { creditsPerResult: 1, maxResults: 2, label: "Mankende göster" },
  ai_video: { creditsPerResult: VIDEO_SECONDS[0] * VIDEO_CREDITS_PER_SECOND, maxResults: 1, label: "Yapay zekâ videosu" },
  ai_edit: { creditsPerResult: 1, maxResults: 1, label: "Bölgesel düzenleme" },
  ai_expand: { creditsPerResult: 1, maxResults: 1, label: "Tuval genişletme" },
} as const;
export type GenaiOp = keyof typeof GENAI_OPS;

/** Price of one result and our cost estimate for it. */
export function unitPrice(op: GenaiOp, o: { size?: ImageSize; seconds?: number } = {}): { credits: number; usd: number } {
  if (op === "ai_video") {
    const s = o.seconds ?? VIDEO_SECONDS[0];
    return { credits: s * VIDEO_CREDITS_PER_SECOND, usd: s * VIDEO_USD_PER_SECOND };
  }
  const size = IMAGE_SIZES.find((x) => x.id === (o.size ?? "1K"))!;
  return { credits: size.credits, usd: size.usd };
}

export const IMAGE_ASPECTS = [
  { id: "1:1", label: "Kare 1:1" },
  { id: "4:5", label: "Dikey 4:5" },
  { id: "9:16", label: "Hikâye 9:16" },
  { id: "3:4", label: "Dikey 3:4" },
  { id: "4:3", label: "Yatay 4:3" },
  { id: "16:9", label: "Geniş 16:9" },
] as const;
export type ImageAspect = (typeof IMAGE_ASPECTS)[number]["id"];
export const VIDEO_ASPECTS = [
  { id: "9:16", label: "Dikey 9:16 (Reels, TikTok)" },
  { id: "16:9", label: "Yatay 16:9" },
] as const;

/** Where the original photo stays when the canvas grows. */
export const EXPAND_POSITIONS = [
  { id: "orta", label: "Ortada" },
  { id: "bas", label: "Üstte ya da solda" },
  { id: "son", label: "Altta ya da sağda" },
] as const;
export type ExpandPosition = (typeof EXPAND_POSITIONS)[number]["id"];
