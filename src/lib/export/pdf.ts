import "server-only";
import type { AnalysisDetail, ReportBranding } from "@/lib/data/types";
import { PLATFORM_SHORT } from "@/lib/platforms";
import { fixFirst, resultSentence } from "@/lib/report/summary";
import { SECTOR_LABEL } from "@/lib/sectors";
import { C, createKit, drawHeader, embeddable, fmtDate, PDF_DISCLAIMER, SEV } from "./pdf-kit";

export { PDF_DISCLAIMER };

const LEVEL = { low: "Düşük", medium: "Orta", high: "Yüksek" } as const;
const LEVEL_COLOR = { low: C.low, medium: C.mid, high: C.high } as const;
const DOMAIN = { meta_policy: "Platform politikası", tr_law: "Türk reklam mevzuatı", creative_quality: "Kreatif kalite" } as const;
const STATUS = { active: "Doğrulandı", requires_review: "Doğrulanmadı (bilgi amaçlı)", draft: "Taslak", retired: "Kullanımdan kalktı" } as const;

/** Server-side branded PDF report. */
export async function buildReportPdf(
  a: AnalysisDetail,
  branding: ReportBranding | null,
  opts: { creative?: { bytes: Uint8Array; mime: string } | null } = {},
): Promise<Buffer> {
  const k = createKit({ title: "AdScope reklam ön kontrol raporu", author: branding?.agencyName || undefined });
  const { doc, left, width } = k;
  const { logoDrawn } = drawHeader(k, { logo: branding?.logo, name: branding?.brandName || "AdScope", date: fmtDate(a.completedAt ?? a.createdAt) });

  doc.font("display").fontSize(24).fillColor(C.ink).text("Reklam ön kontrol raporu", left, doc.y, { width, characterSpacing: -0.6 });
  doc.moveDown(0.25);
  k.para(
    [
      a.headline || a.primaryText.slice(0, 80),
      SECTOR_LABEL[a.sector],
      PLATFORM_SHORT[a.platform],
      branding?.brandName && logoDrawn ? branding.brandName : null,
      branding?.agencyName ? `Hazırlayan: ${branding.agencyName}` : null,
    ]
      .filter(Boolean)
      .join(" · "),
    { size: 9.5, color: C.muted },
  );
  doc.moveDown(0.8);
  k.para(resultSentence(a), { font: "bold", size: 12 });

  // Scores -------------------------------------------------------------------------
  doc.moveDown(1);
  k.rule();
  const colW = width / 3;
  const y0 = doc.y + 12;
  const scores: [string, string, string, string][] = [
    [`${PLATFORM_SHORT[a.platform]} ret riski`, String(a.metaRiskScore ?? "yok"), a.metaRiskLevel ? LEVEL[a.metaRiskLevel] : "", a.metaRiskLevel ? LEVEL_COLOR[a.metaRiskLevel] : C.soft],
    ["Türk mevzuatı riski", String(a.legalFindingCount ?? 0), a.legalRiskLevel ? `${LEVEL[a.legalRiskLevel]}, doğrulanmış bulgu` : "", a.legalRiskLevel ? LEVEL_COLOR[a.legalRiskLevel] : C.soft],
    ["Kreatif skoru", `${a.creativeScore ?? "yok"}`, "100 üzerinden", C.soft],
  ];
  scores.forEach(([label, value, note, color], i) => {
    const x = left + i * colW;
    doc.font("body").fontSize(8.5).fillColor(C.muted).text(label, x, y0, { width: colW - 12 });
    doc.font("mono").fontSize(26).fillColor(C.ink).text(value, x, y0 + 13, { width: colW - 12, characterSpacing: -1 });
    doc.font("bold").fontSize(9).fillColor(color).text(note, x, y0 + 46, { width: colW - 12 });
  });
  doc.y = y0 + 68;
  k.rule();
  doc.moveDown(0.6);
  if (a.scoreBreakdown?.legal.reason) k.para(a.scoreBreakdown.legal.reason, { size: 8.5, color: C.soft });

  // Fix first ------------------------------------------------------------------------
  const first = fixFirst(a.findings);
  const safe = a.variants.find((v) => v.kind === "safe");
  if (first) {
    const lines = [first.matchedText ? `“${first.matchedText}” ${first.title}` : first.title, first.suggestion ? `Düzeltme: ${first.suggestion}` : ""].filter(Boolean).join("\n");
    const h = k.height(lines, width - 28) + 40;
    doc.moveDown(0.6);
    k.ensure(h);
    const y = doc.y;
    doc.roundedRect(left, y, width, h, 8).fill(C.layer);
    doc.font("bold").fontSize(9).fillColor(C.ink).text("Önce bunu düzelt", left + 14, y + 12, { width: width - 28 });
    doc.font("body").fontSize(10).fillColor(C.ink).text(lines, left + 14, doc.y + 3, { width: width - 28, lineGap: 2 });
    doc.y = y + h + 2;
  }

  // Ad -------------------------------------------------------------------------------
  const marks = a.findings.map((f) => ({ text: f.matchedText, severity: f.severity }));
  k.heading("İncelenen reklam");
  const adText = (x: number, w: number) => {
    if (a.headline) k.marked(a.headline, marks, { font: "bold", size: 11.5, x, width: w });
    k.marked(a.primaryText, marks, { size: 10.5, x, width: w });
    if (a.description) k.para(a.description, { size: 9, color: C.soft, x, width: w });
  };
  if (opts.creative && embeddable(opts.creative.mime)) {
    k.ensure(170);
    const y = doc.y;
    let drawn = false;
    try {
      doc.image(Buffer.from(opts.creative.bytes), left, y, { fit: [150, 150] });
      drawn = true;
    } catch {
      /* unreadable image: text only */
    }
    doc.y = y;
    if (drawn) {
      adText(left + 168, width - 168);
      doc.y = Math.max(doc.y, y + 156);
    } else adText(left, width);
  } else {
    adText(left, width);
    if (a.mediaType === "video") k.para("Video analizi: kareler raporun web sürümünde.", { size: 8.5, color: C.muted });
  }
  if (a.transcript) {
    doc.moveDown(0.5);
    k.para("Videodaki konuşma ve ekran yazıları", { font: "bold", size: 9 });
    k.marked(a.transcript, marks, { size: 9.5 });
  }
  if (a.landingUrl) {
    doc.moveDown(0.3);
    k.para(`Açılış sayfası: ${a.landingUrl}`, { size: 8.5, color: C.muted });
  }

  // Findings -------------------------------------------------------------------------
  k.heading(`Bulgular (${a.findings.length})`);
  if (!a.findings.length) k.para("Aktif kural kartlarına göre işaretlenen bir ifade bulunmadı. Bu, reklamın onaylanacağı anlamına gelmez.", { color: C.soft });
  for (const [i, fd] of a.findings.entries()) {
    const sev = SEV[fd.severity];
    const body = [fd.explanation, fd.suggestion ? `Öneri: ${fd.suggestion}` : ""].filter(Boolean).join("\n");
    k.ensure(Math.min(k.height(body, width, { size: 9.5 }) + 70 + (fd.matchedText ? 16 : 0) + (fd.rule ? 14 : 0), 260));
    if (i) {
      k.rule();
      doc.moveDown(0.8);
    }
    k.para(`${sev.label}, ${DOMAIN[fd.domain].toLocaleLowerCase("tr-TR").replace("türk", "Türk")}`, { font: "bold", size: 8.5, color: sev.color });
    k.para(fd.title, { font: "bold", size: 11 });
    if (fd.matchedText) k.marked(`“${fd.matchedText}”`, [{ text: fd.matchedText, severity: fd.severity }], { size: 10 });
    k.para(body, { size: 9.5, color: C.soft });
    if (fd.rule) {
      doc.moveDown(0.2);
      k.para(`${fd.rule.id} v${fd.rule.version} · ${STATUS[fd.rule.status]} · ${fd.rule.sourceOrg}: ${fd.rule.sourceTitle}`, { font: "mono", size: 7, color: C.muted });
    }
    doc.moveDown(0.8);
  }

  // Quality --------------------------------------------------------------------------
  const quality = a.scoreBreakdown?.quality;
  if (quality) {
    k.heading("Kalite alt puanları");
    k.para("Metindeki sabit ölçütlerden hesaplanır; performans tahmini değildir.", { size: 9, color: C.muted });
    doc.moveDown(0.4);
    for (const q of quality.items) {
      k.ensure(40);
      const y = doc.y;
      doc.font("bold").fontSize(10).fillColor(C.ink).text(q.label, left, y, { width: 110 });
      doc.font("mono").fontSize(10).text(q.score === null ? "yok" : String(q.score), left + 110, y, { width: 40 });
      doc.y = y;
      k.para(q.fix ?? "Bu ölçütlerin hepsini karşılıyor.", { size: 9.5, color: C.soft, x: left + 156, width: width - 156 });
      doc.moveDown(0.4);
    }
  }

  // Safe text and variants ---------------------------------------------------------------
  if (safe) {
    k.heading("Güvenli metin önerisi");
    // Before and after side by side, like the web report.
    const w = (width - 12) / 2;
    const before = [a.headline, a.primaryText].filter(Boolean).join("\n");
    const after = [safe.headline, safe.primaryText, safe.description].filter(Boolean).join("\n");
    const h = Math.max(k.height(before, w - 28, { size: 10 }), k.height(after, w - 28, { size: 10 })) * 1.12 + 44;
    k.ensure(Math.min(h, 400));
    const y = doc.y;
    doc.roundedRect(left, y, w, h, 8).lineWidth(0.8).strokeColor(C.line).stroke();
    doc.roundedRect(left + w + 12, y, w, h, 8).fill(C.layer);
    doc.font("bold").fontSize(9).fillColor(C.high).text("Önce", left + 14, y + 12, { width: w - 28 });
    doc.y = y + 28;
    k.marked(before, marks, { size: 10, x: left + 14, width: w - 28 });
    doc.font("bold").fontSize(9).fillColor(C.low).text("Sonra", left + w + 26, y + 12, { width: w - 28 });
    doc.y = y + 28;
    k.para(after, { size: 10, x: left + w + 26, width: w - 28 });
    doc.y = Math.max(doc.y, y + h) + 6;
    k.para(`Aynı kural kartlarıyla yeniden tarandı: ${safe.recheckRed} kırmızı, ${safe.recheckYellow} sarı bayrak.`, { size: 8.5, color: C.muted });
  }
  const variants = a.variants.filter((v) => v.kind === "variant");
  if (variants.length) {
    k.heading("Türkçe varyantlar");
    for (const v of variants) {
      const text = [v.primaryText, v.description].filter(Boolean).join("\n");
      k.ensure(k.height(text, width, { size: 9.5 }) + 46);
      k.para(v.tone, { size: 8.5, color: C.muted });
      if (v.headline) k.para(v.headline, { font: "bold", size: 10.5 });
      k.para(text, { size: 9.5 });
      k.para(`Yeniden tarama: ${v.recheckRed === 0 && v.recheckYellow === 0 ? "bayrak yok" : `${v.recheckRed} kırmızı, ${v.recheckYellow} sarı`}`, { size: 8, color: C.muted });
      doc.moveDown(0.8);
    }
  }

  const dm = a.scoreBreakdown?.dm;
  if (dm) {
    k.heading("WhatsApp / DM şablonları");
    const rows: [string, string][] = [
      ["Müşterinin ilk mesajı", dm.first_message],
      ["Hazır sorular", dm.starter_questions.join(" · ")],
      ["Otomatik karşılama", dm.auto_greeting],
      ["Mesai dışı yanıt", dm.away_message],
    ];
    for (const [label, v] of rows) {
      k.ensure(k.height(v, width, { size: 9.5 }) + 24);
      k.para(label, { font: "bold", size: 9 });
      k.para(v, { size: 9.5, color: C.soft });
      doc.moveDown(0.5);
    }
  }

  if (a.appeal) {
    k.heading("İtiraz asistanı");
    k.para(a.appeal.recommendation === "new_ad" ? "Öneri: itiraz yerine düzeltilmiş yeni reklam" : "Öneri: itiraz edilebilir", { font: "bold" });
    k.para(a.appeal.explanation_tr, { size: 9.5, color: C.soft });
    doc.moveDown(0.5);
    k.para("Türkçe taslak", { font: "bold", size: 9 });
    k.para(a.appeal.draft_tr, { size: 9.5 });
  }

  return k.finish(`${PDF_DISCLAIMER} Reklamın onaylanacağını garanti etmez. · Rapor ${a.id.slice(0, 8)} · ${a.engineVersion ?? ""}`);
}
