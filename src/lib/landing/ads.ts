import type { Sector } from "@/lib/sectors";

/**
 * Pictures of the public site's ad wall and sector cards. Made by scripts/sample-ads.ts; products and
 * texts are made up. `alt` always starts with "Örnek reklam" so nobody takes them for a real brand.
 */
export type AdRatio = "kare" | "dikey" | "hikaye";
export const AD_HEIGHT: Record<AdRatio, number> = { kare: 640, dikey: 800, hikaye: 1138 };

const ad = <T extends string>(id: T, ratio: AdRatio, what: string) => ({ id, ratio, src: `/ornek/${id}.webp`, alt: `Örnek reklam: ${what}`, width: 640, height: AD_HEIGHT[ratio] });

export const SAMPLE_ADS = [
  ad("cay", "dikey", "bitki çayı"),
  ad("kulaklik", "kare", "kablosuz kulaklık"),
  ad("krem", "hikaye", "bakım kremi"),
  ad("konut", "dikey", "konut projesi"),
  ad("kurs", "kare", "akşam kursu"),
  ad("serum", "dikey", "yüz serumu"),
  ad("butce", "hikaye", "bütçe uygulaması"),
  ad("kupa", "kare", "seramik kupa"),
  ad("koltuk", "dikey", "tekli koltuk"),
  ad("vitamin", "kare", "takviye edici gıda"),
  ad("klinik", "dikey", "klinik ön görüşmesi"),
  ad("canta", "hikaye", "omuz çantası"),
  ad("anahtar", "kare", "anahtar teslimi konut"),
] as const;

export type SampleAdId = (typeof SAMPLE_ADS)[number]["id"];
export const adById = (id: SampleAdId) => SAMPLE_ADS.find((a) => a.id === id)!;

/** The picture that stands for a sector on the landing page and the guides index. */
export const SECTOR_AD = {
  genel: "kulaklik",
  takviye_gida: "vitamin",
  estetik_klinik: "klinik",
  kozmetik: "krem",
  kurs_egitim: "kurs",
  emlak: "konut",
  finans: "butce",
} as const satisfies Record<Sector, SampleAdId>;
