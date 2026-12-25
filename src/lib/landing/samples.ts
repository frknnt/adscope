import "server-only";
import { catalogRules } from "@/lib/data/memory-repo";
import { runPipeline } from "@/lib/engine/pipeline";
import type { AnalysisResult } from "@/lib/engine/types";
import { GUIDE_SLUGS, type GuideSlug } from "@/lib/guides/guides";
import { SECTOR_INFO, type Sector } from "@/lib/sectors";
import { SECTOR_AD, type SampleAdId } from "./ads";

/** Made-up ad texts for the before/after section. Marks, rules and the safe version come from the engine. */
const TEXTS: { sector: Sector; label: string; text: string }[] = [
  { sector: "takviye_gida", label: "Takviye gıda", text: "Sadece 7 günde 5 kilo ver! Tek kutuda 60 kapsül, garantili sonuç." },
  { sector: "kozmetik", label: "Kozmetik", text: "Yeni gece kremimiz: kesin sonuç, %40 indirimle. Parfümsüz, 50 ml." },
  { sector: "estetik_klinik", label: "Klinik", text: "Ağrısız ve risksiz dudak dolgusu. Randevunu hemen al, bu hafta %40 indirim." },
  { sector: "kurs_egitim", label: "Kurs", text: "Sınavı kazanma garantisi! Haftada iki akşam canlı ders, iş garantili sertifika." },
  { sector: "emlak", label: "Emlak", text: "Garantili kira getirisi! Metroya yakın 3+1 daireler, şehrin en iyi projesi." },
  { sector: "finans", label: "Finans", text: "Birikimini tek ekrandan takip et. Garantili kazanç, risksiz yatırım!" },
  { sector: "genel", label: "E-ticaret", text: "En iyi kulaklık burada! Kutusu çevre dostu, bugün %70 indirim." },
];

export interface LandingSample {
  sector: Sector;
  label: string;
  slug: GuideSlug | null;
  ad: SampleAdId;
  text: string;
  safe: string;
  marks: { text: string; severity: "red" | "yellow" | "info" }[];
  score: number;
  /** The rule behind the most important mark. `verified` is false for cards that only give a note. */
  rule: { id: string; title: string; phrase: string; org: string; verified: boolean; severity: "red" | "yellow" | "info" } | null;
}

export const versionMap = () => new Map(catalogRules().map((r) => [r.versionId, r]));

export async function engineRun(sector: Sector, primaryText: string, headline = ""): Promise<AnalysisResult> {
  const rules = catalogRules().filter((r) => r.sector === "genel" || r.sector === sector);
  const { result } = await runPipeline({
    input: { sector, headline, primaryText, description: "", flags: { influencerPost: false, aiHumanCharacter: false, aiRealPersonCopy: false } },
    rules,
  });
  return result;
}

const SLUG_OF = Object.fromEntries(Object.entries(GUIDE_SLUGS).map(([slug, sector]) => [sector, slug])) as Record<string, GuideSlug>;

async function build(): Promise<LandingSample[]> {
  const byVersion = versionMap();
  return Promise.all(
    TEXTS.map(async (t) => {
      const r = await engineRun(t.sector, t.text);
      const quoted = r.findings.filter((f) => f.matched_text && f.rule_version_id);
      const top = quoted[0];
      const rule = top ? byVersion.get(top.rule_version_id!) : undefined;
      return {
        sector: t.sector,
        label: t.label,
        slug: SLUG_OF[t.sector] ?? null,
        ad: SECTOR_AD[t.sector],
        text: t.text,
        safe: r.safe_text,
        marks: quoted.map((f) => ({ text: f.matched_text!, severity: f.severity })),
        score: r.meta_risk_score,
        rule: top && rule ? { id: rule.id, title: top.title, phrase: top.matched_text!, org: rule.sourceOrg, verified: rule.status === "active", severity: top.severity } : null,
      };
    }),
  );
}

let cached: Promise<LandingSample[]> | null = null;
/** Computed once per process: the texts and the catalogue are part of the build. */
export function landingSamples(): Promise<LandingSample[]> {
  return (cached ??= build().catch((e) => {
    cached = null;
    throw e;
  }));
}

/** Two risk types flagged most often in a sector's own cards, for the sector cards. Active cards first. */
export function sectorRisks(sector: Sector): { id: string; title: string; verified: boolean }[] {
  const seen = new Set<string>();
  return catalogRules()
    .filter((r) => r.sector === sector && r.domain !== "creative_quality" && (r.status === "active" || r.status === "requires_review"))
    .sort((a, b) => Number(b.status === "active") - Number(a.status === "active") || b.riskyExamples.length - a.riskyExamples.length || a.id.localeCompare(b.id))
    .filter((r) => !seen.has(r.title) && seen.add(r.title))
    .slice(0, 2)
    .map((r) => ({ id: r.id, title: r.title, verified: r.status === "active" }));
}

export const sectorLong = (s: Sector) => SECTOR_INFO[s].long;
