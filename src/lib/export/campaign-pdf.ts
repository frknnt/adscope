import "server-only";
import { PACKAGE_NOTE, qualityLine, RISK_LABEL, type VariantCheck, type VariantText } from "@/lib/campaign/variants";
import { C, createKit, drawHeader, fmtDate, PDF_DISCLAIMER } from "./pdf-kit";

/**
 * Check report inside the campaign package (P9.1): every suggested ad with its rule-engine result,
 * the matched rule cards, the quality sub-scores and the safe version. Same look as the analysis report.
 */
const RISK_COLOR = { ok: C.low, yellow: C.mid, red: C.high } as const;

export interface CampaignPdfInput {
  productName: string;
  brandName: string | null;
  platformLabel: string;
  sectorLabel: string;
  layoutLabel: string;
  createdAt: string;
  variants: (VariantText & VariantCheck & { n: number; picked: boolean })[];
  notes: string[];
}

export async function buildCampaignPdf(p: CampaignPdfInput): Promise<Buffer> {
  const k = createKit({ title: "AdScope kampanya paketi kontrol raporu" });
  const { doc, left, width } = k;
  drawHeader(k, { name: "AdScope", date: fmtDate(p.createdAt) });
  doc.font("display").fontSize(24).fillColor(C.ink).text("Kampanya paketi kontrol raporu", left, doc.y, { width, characterSpacing: -0.6 });
  doc.moveDown(0.25);
  k.para([p.productName, p.brandName, p.sectorLabel, p.platformLabel, `Yerleşim: ${p.layoutLabel}`].filter(Boolean).join(" · "), { size: 9.5, color: C.muted });
  doc.moveDown(0.8);
  const counts = { red: p.variants.filter((v) => v.risk === "red").length, yellow: p.variants.filter((v) => v.risk === "yellow").length };
  k.para(
    `${p.variants.length} metin kural motorundan geçti: ${counts.red} kırmızı bayraklı, ${counts.yellow} sarı bayraklı. Görsele dönüştürülen metinler "görselde" ile işaretli. Kırmızı bayrak yalnızca doğrulanmış (active) kural kartına dayanır; doğrulanmamış kartlar bu raporda bayrak üretmez.`,
  );
  for (const n of p.notes) {
    doc.moveDown(0.3);
    k.para(n, { size: 9, color: C.muted });
  }
  doc.moveDown(1);

  for (const v of p.variants) {
    k.ensure(120);
    k.rule();
    doc.moveDown(0.8);
    k.para(`${v.n}. metin: ${RISK_LABEL[v.risk]}, ${p.platformLabel} kural puanı ${v.metaScore}${v.picked ? ", görselde" : ""}`, { font: "bold", size: 8.5, color: RISK_COLOR[v.risk] });
    k.para(v.headline, { font: "bold", size: 11.5 });
    if (v.primaryText) k.para(v.primaryText, { size: 9.5 });
    if (v.cta) k.para(`Çağrı: ${v.cta}`, { size: 9, color: C.soft });
    if (v.issues.length) k.para(`Eşleşen kural kartları: ${v.issues.join(" · ")}`, { size: 9, color: RISK_COLOR[v.risk] });
    if (v.safe) k.para(`Güvenli sürüm: ${[v.safe.headline, v.safe.primaryText].filter(Boolean).join(". ")}`, { size: 9 });
    k.para(`Kalite: ${qualityLine(v.quality)}`, { size: 9, color: C.muted });
    doc.moveDown(0.8);
  }

  k.ensure(60);
  k.rule();
  doc.moveDown(1);
  k.para(PACKAGE_NOTE, { size: 9, font: "bold" });
  k.para("Görseldeki ürün iddiaları, fiyatlar ve kampanya koşulları senin sorumluluğundadır; yayından önce açılış sayfasıyla tutarlı olduğunu kontrol et.", { size: 9, color: C.muted });
  return k.finish(`${PDF_DISCLAIMER} Reklamın onaylanacağını garanti etmez.`);
}
