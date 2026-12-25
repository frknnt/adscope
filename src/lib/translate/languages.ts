import type { Platform } from "@/lib/platforms";
import { COPY_LIMITS } from "@/lib/copy/limits";

/** Target languages of "Başka dilde" (P14.3). */
export const LANGUAGES = {
  en: { label: "İngilizce", name: "English", dir: "ltr", script: null },
  ar: { label: "Arapça", name: "Arabic (Modern Standard Arabic)", dir: "rtl", script: /\p{Script=Arabic}/u },
  de: { label: "Almanca", name: "German", dir: "ltr", script: null },
  ru: { label: "Rusça", name: "Russian", dir: "ltr", script: /\p{Script=Cyrillic}/u },
} as const;
export type LanguageId = keyof typeof LANGUAGES;
export const LANGUAGE_IDS = Object.keys(LANGUAGES) as [LanguageId, ...LanguageId[]];

export const TRANSLATION_CREDIT_COST = 1;
/** Shown wherever translated copy appears. */
export const TRANSLATION_NOTICE = "AdScope hedef ülkenin mevzuatını kontrol etmez, yalnızca platform politikası kartları uygulanır.";

export type LineField = "headline" | "primaryText" | "description" | "cta";

/** Letters the platform counts. Arabic vowel marks are separate characters, so they count too. */
export const platformLength = (text: string) => [...text.normalize("NFC")].length;

/** The platform's limits are the same in these four languages; none of them uses double-width characters. */
export function lineLimit(platform: Platform, field: LineField): number {
  return COPY_LIMITS[platform][field];
}
