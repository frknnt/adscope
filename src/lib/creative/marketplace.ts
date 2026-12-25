import type { Plan } from "./layouts";
import type { CreativeSizeId } from "./sizes";

/**
 * Marketplace product image checks (P14.1). Each message comes from a `requires_review` rule card, so it is
 * a "dikkat" note and never a violation. Only rules that could be read on an official page are here.
 */
export interface MarketplaceNote {
  ruleId: string;
  message: string;
}

export function marketplaceNotes(plan: Plan, size: CreativeSizeId): MarketplaceNote[] {
  if (size !== "urun-kare") return [];
  const out: MarketplaceNote[] = [];
  const added = new Set<string>();
  for (const e of plan.elements) {
    if (e.kind === "text") added.add("yazı");
    if (e.kind === "logo") added.add("logo");
  }
  if (added.size) out.push({ ruleId: "MP-GOOGLE-URUN-GORSELI", message: `Görsele ${[...added].join(" ve ")} eklenmiş. Google Alışveriş, ürün görselinin üzerine sonradan eklenen tanıtım yazısı, logo ve çerçeveyi kabul etmediğini yazıyor.` });
  const images = plan.elements.filter((e) => e.kind === "image");
  const ground = images.find((e) => e.w >= plan.w && e.h >= plan.h && e.fit === "cover");
  const product = images.filter((e) => e !== ground).sort((a, b) => b.w * b.h - a.w * a.h)[0];
  if (plan.background.toLowerCase() !== "#ffffff" || ground || plan.elements.some((e) => e.kind === "rect" || e.kind === "circle"))
    out.push({ ruleId: "MP-AMAZON-URUN-GORSELI", message: "Zemin düz beyaz değil. Amazon ürün fotoğrafının beyaz zeminde (RGB 255, 255, 255) çekilmesini istiyor." });
  if (!product) out.push({ ruleId: "MP-GOOGLE-URUN-GORSELI", message: "Görselde ürün fotoğrafı yok. Düzenleyicide ürün görseli ekle." });
  else {
    const share = Math.max(product.w / plan.w, product.h / plan.h);
    if (share < 0.75 || share > 0.9) out.push({ ruleId: "MP-GOOGLE-URUN-GORSELI", message: `Ürün alanı görselin yaklaşık %${Math.round(share * 100)} kadarı. Google Alışveriş ürünün görselin %75 ile %90 arasını kaplamasını istiyor.` });
  }
  return out;
}
