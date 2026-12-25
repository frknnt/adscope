import { fold } from "./text";
import type { AdInput, QualityKey, QualityScore, QualitySummary } from "./types";

/**
 * Four explained quality sub-scores: hook, readability, call to action and brand. Every point comes from
 * a check that can be read off the text, so the same ad always gets the same score. An AI review may add a
 * note to a sub-score but never changes a number. This is a craft checklist, not a prediction of results.
 */
export const QUALITY_KEYS: QualityKey[] = ["hook", "readability", "cta", "brand"];

export const QUALITY_META: Record<QualityKey, { label: string; rule: string }> = {
  hook: { label: "Kanca", rule: "İlk cümle kısa, somut ve selamlama ya da genel söz olmadan başlıyor mu; başlık 15-40 karakter mi?" },
  readability: { label: "Okunabilirlik", rule: "Metin 40-300 karakter, cümleler ortalama 14 sözcüğü geçmiyor, büyük harf, ünlem ve emoji ölçülü mü?" },
  cta: { label: "Çağrı", rule: "Tek ve net bir harekete geçirici ifade var mı; başlıkta ya da son cümlede mi?" },
  brand: { label: "Marka", rule: "Marka adı geçiyor, zorunlu ibareler yazıyor ve yasaklı kelime kullanılmıyor mu?" },
};

export interface QualityWeights {
  version: number;
  weights: Record<QualityKey, number>;
}

/** Version 1: equal weights. A later version exists only when an administrator approves a calibration. */
export const DEFAULT_QUALITY_WEIGHTS: QualityWeights = { version: 1, weights: { hook: 25, readability: 25, cta: 25, brand: 25 } };

interface Check {
  points: number;
  /** null: cannot be measured for this ad, left out of the score. */
  ok: boolean | null;
  fix: string;
}

const GENERIC_OPENINGS = ["merhaba", "selam", "degerli", "sayin", "sevgili", "hos geldiniz", "firmamiz", "sirketimiz", "yeni sezon geldi", "sizler icin", "sizlere"];

/** One entry per action, so "sipariş ver, hemen sipariş ver" is one call and "sipariş ver, bizi ara" is two. */
const ACTIONS: { id: string; words: string[] }[] = [
  { id: "satin-al", words: ["siparis ver", "satin al", "hemen al", "sepete ekle", "siparis icin"] },
  { id: "yaz", words: ["whatsapp", "mesaj gonder", "mesaj at", "bize yaz", "dm at", "dm'den"] },
  { id: "ara", words: ["bizi ara", "hemen ara", "telefonla ara"] },
  { id: "randevu", words: ["randevu al", "randevu icin", "randevunu"] },
  { id: "kayit", words: ["basvur", "kaydol", "kayit ol", "uye ol", "on kayit"] },
  { id: "incele", words: ["incele", "kesfet", "goz at", "goruntule", "detayli bilgi", "bilgi al", "daha fazla bilgi"] },
  { id: "dene", words: ["ucretsiz dene", "hemen dene", "denemeye basla"] },
];

function firstSentence(text: string) {
  const line = text.trim().split("\n")[0] ?? "";
  return (line.match(/^.*?[.!?…](?=\s|$)/)?.[0] ?? line).trim();
}

const sentences = (text: string) => text.split(/[.!?…]+(?:\s|$)|\n+/).map((s) => s.trim()).filter(Boolean);

function score(key: QualityKey, checks: Check[], unmeasured: string, note?: string | null): QualityScore {
  const measured = checks.filter((c) => c.ok !== null);
  const max = measured.reduce((s, c) => s + c.points, 0);
  const base = { key, label: QUALITY_META[key].label, rule: QUALITY_META[key].rule, note: note ?? null };
  if (!max) return { ...base, score: null, fix: unmeasured };
  const got = measured.filter((c) => c.ok).reduce((s, c) => s + c.points, 0);
  const worst = measured.filter((c) => !c.ok).sort((a, b) => b.points - a.points)[0];
  return { ...base, score: Math.round((got / max) * 100), fix: worst?.fix ?? null };
}

export interface QualityInput {
  headline: string;
  primaryText: string;
  description?: string;
  /** A separate call-to-action line (campaign package). */
  cta?: string;
  brandName?: string | null;
  requiredPhrases?: string[];
  bannedWords?: string[];
  /** What is said in the first three seconds of a video, when the speech was transcribed. */
  spokenOpening?: string | null;
  /** Words drawn on the creative, when AdScope drew it. */
  textOnImage?: string;
  notes?: Partial<Record<QualityKey, string | null>>;
}

export function qualityScores(i: QualityInput): QualityScore[] {
  const all = [i.headline, i.primaryText, i.description ?? "", i.cta ?? ""].filter(Boolean).join("\n");
  const folded = fold(all);
  const opening = (i.spokenOpening?.trim() || firstSentence(i.primaryText) || i.headline).trim();
  const openFold = fold(opening);
  const h = i.headline.trim().length;

  const hook = score(
    "hook",
    [
      { points: 30, ok: opening.length > 0 && opening.length <= 90, fix: "İlk cümleyi 90 karakterin altına indir; asıl fikir ilk bakışta okunsun." },
      { points: 30, ok: /\d|\?/.test(opening) || /\b(sen|senin|sana|siz|sizin|size)\b/.test(openFold), fix: "İlk cümleye somut bir ayrıntı, soru ya da doğrudan hitap ekle (ölçü, süre, kime uygun olduğu)." },
      { points: 20, ok: opening.length > 0 && !GENERIC_OPENINGS.some((g) => openFold.startsWith(g)), fix: "Selamlama ya da genel sözle başlama; ürünü ya da faydayı ilk sözcüklerde söyle." },
      { points: 20, ok: h >= 15 && h <= 40, fix: h ? "Başlığı 15-40 karakter aralığına getir." : "Kısa bir başlık ekle (15-40 karakter)." },
    ],
    "Metin olmadan ölçülemez.",
    i.notes?.hook,
  );

  const body = i.primaryText.trim();
  const list = sentences(body);
  const avg = list.length ? list.reduce((s, x) => s + x.split(/\s+/).length, 0) / list.length : 0;
  const letters = all.replace(/[^\p{L}]/gu, "");
  const upper = letters.replace(/[^\p{Lu}]/gu, "").length;
  const calm = (letters.length ? upper / letters.length : 0) <= 0.35 && (all.match(/!/g) ?? []).length <= 2 && (all.match(/\p{Extended_Pictographic}/gu) ?? []).length <= 4;
  const readability = score(
    "readability",
    [
      { points: 35, ok: body.length >= 40 && body.length <= 300, fix: body.length < 40 ? "Ana metni bir cümle uzat; ürünün ne olduğunu ve kime uygun olduğunu söyle." : "Ana metni 300 karakterin altına indir." },
      { points: 35, ok: list.length > 0 && avg <= 14, fix: "Uzun cümleleri ikiye böl; cümle başına en fazla 14 sözcük hedefle." },
      { points: 30, ok: calm, fix: "Büyük harf, ünlem ve emoji sayısını azalt." },
      { points: 20, ok: i.textOnImage === undefined ? null : i.textOnImage.trim().length <= 70, fix: "Görseldeki yazıyı 70 karakterin altına indir." },
    ],
    "Metin olmadan ölçülemez.",
    i.notes?.readability,
  );

  const used = ACTIONS.filter((a) => a.words.some((w) => folded.includes(w)));
  const last = fold(i.cta?.trim() || list.at(-1) || "");
  const placed = used.some((a) => a.words.some((w) => last.includes(w) || fold(i.headline).includes(w)));
  const cta = score(
    "cta",
    [
      { points: 50, ok: used.length > 0, fix: "Tek ve net bir çağrı ekle; örneğin “Sipariş için WhatsApp'tan yaz”." },
      { points: 25, ok: used.length === 1 || used.length === 2, fix: used.length ? "Çağrı sayısını azalt; okuyan tek bir adımı bilsin." : "Çağrıyı tek adımla sınırla." },
      { points: 25, ok: placed, fix: "Çağrıyı başlığa ya da son cümleye taşı." },
    ],
    "Metin olmadan ölçülemez.",
    i.notes?.cta,
  );

  const name = i.brandName?.trim();
  const required = (i.requiredPhrases ?? []).filter(Boolean);
  const banned = (i.bannedWords ?? []).filter(Boolean);
  const missing = required.find((p) => !folded.includes(fold(p)));
  const hit = banned.find((w) => folded.includes(fold(w)));
  const brand = score(
    "brand",
    [
      { points: 40, ok: name ? folded.includes(fold(name)) : null, fix: `Marka adını (${name}) metinde bir kez geçir.` },
      { points: 30, ok: required.length ? !missing : null, fix: `Zorunlu ibareyi ekle: “${missing}”.` },
      { points: 30, ok: name || banned.length ? !hit : null, fix: `Markanın kullanmadığı “${hit}” kelimesini çıkar.` },
    ],
    "Marka seçilmedi. Bir marka seçersen ad, zorunlu ibare ve yasaklı kelimeler de puanlanır.",
    i.notes?.brand,
  );

  return [hook, readability, cta, brand];
}

/** Weighted average of the measured sub-scores. A sub-score that could not be measured is left out. */
export function qualityTotal(items: Pick<QualityScore, "key" | "score">[], w: QualityWeights = DEFAULT_QUALITY_WEIGHTS): number | null {
  const m = items.filter((q): q is { key: QualityKey; score: number } => q.score !== null);
  const sum = m.reduce((s, q) => s + w.weights[q.key], 0);
  if (!sum) return null;
  return Math.round(m.reduce((s, q) => s + q.score * w.weights[q.key], 0) / sum);
}

export function qualitySummary(i: QualityInput, w: QualityWeights = DEFAULT_QUALITY_WEIGHTS): QualitySummary {
  const items = qualityScores(i);
  return { items, total: qualityTotal(items, w), weightsVersion: w.version };
}

/** Quality of an analysed ad; the AI's visual notes only enrich the wording. */
export function adQuality(input: AdInput, w: QualityWeights = DEFAULT_QUALITY_WEIGHTS, notes: QualityInput["notes"] = {}): QualitySummary {
  const spoken = input.speech?.segments.filter((s) => s.start < 3).map((s) => s.text).join(" ").trim();
  return qualitySummary(
    {
      headline: input.headline,
      primaryText: input.primaryText,
      description: input.description,
      brandName: input.brandName,
      requiredPhrases: input.brandVoice?.requiredPhrases,
      bannedWords: input.brandVoice?.bannedWords,
      spokenOpening: input.video ? spoken : null,
      notes,
    },
    w,
  );
}
