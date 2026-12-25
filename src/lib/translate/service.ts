import "server-only";
import type { AiTranslationRequest } from "@/lib/ai/provider";
import { getAiProvider } from "@/lib/analysis/service";
import { runRuleEngine, severityFor } from "@/lib/engine/rule-engine";
import type { RuleRecord } from "@/lib/engine/types";
import type { DataRepo, GenerationRecord } from "@/lib/data/types";
import { ruleAppliesTo, type Platform } from "@/lib/platforms";
import type { Sector } from "@/lib/rules/catalog";
import { LANGUAGES, lineLimit, platformLength, TRANSLATION_CREDIT_COST, type LanguageId, type LineField } from "./languages";
import type { AiTranslation } from "./schema";

export interface SourceLine {
  id: string;
  field: LineField;
  text: string;
}

export interface TranslatedLine extends SourceLine {
  /** Text in the target language; `text` stays the Turkish source. */
  translation: string;
  length: number;
  limit: number;
  /** Platform policy cards the line may conflict with. `info` cards are unverified or low risk. */
  issues: { ruleId: string; title: string; level: "red" | "yellow" | "info" }[];
}

export interface TranslationStored {
  language: LanguageId;
  /** The copy result this belongs to; null for a campaign package. */
  sourceId: string | null;
  productName: string;
  lines: TranslatedLine[];
}

export type TranslationResult = { ok: true; generation: GenerationRecord; stored: TranslationStored; charged: number } | { ok: false; error: string };

const NO_FLAGS = { influencerPost: false, aiHumanCharacter: false, aiRealPersonCopy: false };
const RANK = { red: 0, yellow: 1, info: 2 } as const;

/** Only the platform's own policy cards: Turkish advertising law does not describe another country's market. */
export const platformCards = (rules: RuleRecord[], platform: Platform) => rules.filter((r) => r.domain === "meta_policy" && ruleAppliesTo(r, platform));

/**
 * Matches the model's answer with the requested lines. Null when a line is missing, repeated, or not
 * written in the target script; unknown line ids and unknown rule ids are dropped.
 */
export function checkTranslation(ai: AiTranslation, source: SourceLine[], language: LanguageId, platform: Platform, cards: RuleRecord[]): TranslatedLine[] | null {
  const byId = new Map<string, AiTranslation["lines"][number]>();
  for (const l of ai.lines) {
    if (byId.has(l.id)) return null;
    byId.set(l.id, l);
  }
  const script = LANGUAGES[language].script;
  const out: TranslatedLine[] = [];
  for (const s of source) {
    const hit = byId.get(s.id);
    const translation = hit?.text.replace(/\s+/g, " ").trim();
    if (!hit || !translation) return null;
    // A headline can be nothing but a brand name, so only longer lines must be in the target script.
    if (script && s.field === "primaryText" && !script.test(translation)) return null;
    const issues = new Map<string, TranslatedLine["issues"][number]>();
    for (const id of hit.rule_ids) {
      const card = cards.find((c) => c.id === id);
      if (card) issues.set(id, { ruleId: id, title: card.title, level: severityFor(card) });
    }
    for (const f of runRuleEngine({ headline: "", primaryText: translation, description: "", flags: NO_FLAGS }, cards))
      if (f.matchedText && f.ruleId) issues.set(f.ruleId, { ruleId: f.ruleId, title: f.title, level: f.severity });
    out.push({ ...s, translation, length: platformLength(translation), limit: lineLimit(platform, s.field), issues: [...issues.values()].sort((a, b) => RANK[a.level] - RANK[b.level]) });
  }
  return out;
}

/** Translates ad copy, checks it and charges one credit once the result is stored. A repeated request id is free. */
export async function translateCopy(
  repo: DataRepo,
  p: { requestId: string; language: LanguageId; platform: Platform; sector: Sector; brandId: string | null; productName: string; sourceId: string | null; lines: SourceLine[] },
): Promise<TranslationResult> {
  const existing = await repo.getGenerationByRequest(p.requestId);
  if (existing) return existing.kind === "translation" ? { ok: true, generation: existing, stored: existing.output as unknown as TranslationStored, charged: 0 } : { ok: false, error: "İstek kimliği başka bir işte kullanılmış." };
  const ai = getAiProvider();
  if (!ai?.generateTranslation) return { ok: false, error: "Çeviri için gereken yapay zekâ bağlantısı bu ortamda kapalı." };
  if (!p.lines.length) return { ok: false, error: "Çevrilecek metin yok." };
  if ((await repo.getBalance()) < TRANSLATION_CREDIT_COST) return { ok: false, error: "Kredin yetersiz. Çeviri 1 kredi; Krediler sayfasından paket alabilirsin." };
  const brand = p.brandId ? (await repo.listBrands()).find((b) => b.id === p.brandId) : null;
  if (p.brandId && !brand) return { ok: false, error: "Marka bulunamadı." };
  const cards = platformCards(await repo.getRules(brand?.sector ?? p.sector), p.platform);
  const req: AiTranslationRequest = {
    language: LANGUAGES[p.language].name,
    platform: p.platform,
    keep: [brand?.name ?? "", p.productName].filter(Boolean),
    lines: p.lines.map((l) => ({ ...l, limit: lineLimit(p.platform, l.field) })),
    rules: cards.map((r) => ({ id: r.id, title: r.title, description: r.description })),
  };
  const res = await ai.generateTranslation(req);
  const lines = res.ok ? checkTranslation(res.data, p.lines, p.language, p.platform, cards) : null;
  if (!lines) return { ok: false, error: "Çeviri tamamlanamadı. Kredin düşmedi; biraz sonra yeniden dene." };
  const stored: TranslationStored = { language: p.language, sourceId: p.sourceId, productName: p.productName, lines };
  const rec = await repo.recordGeneration({ clientRequestId: p.requestId, kind: "translation", creditCost: TRANSLATION_CREDIT_COST, brandId: brand?.id ?? null, platform: p.platform, output: stored as unknown as Record<string, unknown> });
  if (rec.status === "insufficient_credits") return { ok: false, error: "Kredin yetersiz. Çeviri kaydedilmedi ve kredi düşmedi." };
  if (rec.status !== "created" && rec.status !== "exists") return { ok: false, error: "Çeviri kaydedilemedi. Kredin düşmedi; yeniden dene." };
  return { ok: true, generation: rec.generation, stored: rec.generation.output as unknown as TranslationStored, charged: rec.status === "created" ? TRANSLATION_CREDIT_COST : 0 };
}
