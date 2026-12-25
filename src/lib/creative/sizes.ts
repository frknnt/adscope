export const CREATIVE_SIZES = {
  kare: { w: 1080, h: 1080, label: "Kare 1:1", hint: "Akış (1080×1080)" },
  dikey: { w: 1080, h: 1350, label: "Dikey 4:5", hint: "Akış (1080×1350)" },
  hikaye: { w: 1080, h: 1920, label: "Hikâye 9:16", hint: "Hikâye ve Reels (1080×1920)" },
  yatay: { w: 1200, h: 628, label: "Yatay 1.91:1", hint: "Bağlantı ve görüntülü reklam (1200×628)" },
  "urun-kare": { w: 1500, h: 1500, label: "Ürün görseli 1:1", hint: "Google Alışveriş, Amazon (1500×1500)" },
  "urun-dikey": { w: 1200, h: 1800, label: "Ürün görseli 2:3", hint: "Trendyol (1200×1800)" },
} as const;

export type CreativeSizeId = keyof typeof CREATIVE_SIZES;
/** The four ad sizes: the campaign package and "all sizes" downloads use these. */
export const AD_SIZE_IDS = ["kare", "dikey", "hikaye", "yatay"] as const satisfies readonly CreativeSizeId[];
/** Marketplace product images (P14.1): one product on a clean ground, usually without copy. */
export const PRODUCT_SIZE_IDS = ["urun-kare", "urun-dikey"] as const satisfies readonly CreativeSizeId[];
export const CREATIVE_SIZE_IDS = [...AD_SIZE_IDS, ...PRODUCT_SIZE_IDS] as const;
export const isProductSize = (s: CreativeSizeId) => (PRODUCT_SIZE_IDS as readonly string[]).includes(s);

/** How the sizes are grouped where one is chosen. Marketplace names only say where a size is used. */
export const SIZE_GROUPS: { label: string; note: string; ids: readonly CreativeSizeId[] }[] = [
  { label: "Akış ve bağlantı", note: "", ids: ["kare", "dikey", "yatay"] },
  { label: "Hikâye ve durum", note: "Instagram ve Facebook hikâyesi, Reels, WhatsApp durumu.", ids: ["hikaye"] },
  { label: "Pazaryeri ürün görseli", note: "Google Alışveriş, Amazon ve Trendyol. Hepsiburada'nın görsel kuralları açık bir sayfada bulunmadığı için eklenmedi; satıcı panelinden kontrol et.", ids: PRODUCT_SIZE_IDS },
];

/**
 * 9:16 safe area: profile name, buttons and caption cover the top ~250 px and bottom ~340 px of a
 * 1080×1920 story, so text and logos should stay out of those bands (Meta's published guidance for
 * Stories and Reels; TikTok's interface covers a similar area).
 */
export const STORY_UNSAFE = { top: 250, bottom: 340 } as const;
