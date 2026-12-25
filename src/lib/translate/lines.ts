import type { CopyLine, CopyOutput } from "@/lib/copy/generate";
import type { LineField } from "./languages";
import type { SourceLine, TranslatedLine } from "./service";

/** Lines worth translating: the safe version where there is one; a high-risk line without one is left out. */
export function linesFromCopy(copy: CopyOutput): SourceLine[] {
  const group = (lines: CopyLine[], field: LineField, key: string) =>
    lines.flatMap((l, i) => (l.risk === "red" && !l.safe ? [] : [{ id: `${key}${i + 1}`, field, text: l.safe ?? l.text }]));
  return [...group(copy.headlines, "headline", "h"), ...group(copy.primaryTexts, "primaryText", "p"), ...group(copy.descriptions, "description", "d"), ...group(copy.ctas, "cta", "c")];
}

type Ad = { headline: string; primaryText: string; cta: string };
const PARTS = [
  ["h", "headline"],
  ["p", "primaryText"],
  ["c", "cta"],
] as const;

export function linesFromAds(ads: Ad[]): SourceLine[] {
  return ads.flatMap((a, i) => PARTS.flatMap(([k, field]) => (a[field].trim() ? [{ id: `${k}${i + 1}`, field, text: a[field].trim() }] : [])));
}

/** The translated ads in the original order; empty fields stay empty. */
export function adsFromLines(count: number, lines: TranslatedLine[]): (Ad & { issues: TranslatedLine["issues"]; tooLong: boolean })[] {
  const byId = new Map(lines.map((l) => [l.id, l]));
  return Array.from({ length: count }, (_, i) => {
    const own = PARTS.map(([k]) => byId.get(`${k}${i + 1}`));
    const issues = new Map(own.flatMap((l) => l?.issues ?? []).map((x) => [x.ruleId, x]));
    return {
      headline: own[0]?.translation ?? "",
      primaryText: own[1]?.translation ?? "",
      cta: own[2]?.translation ?? "",
      issues: [...issues.values()],
      tooLong: own.some((l) => l && l.length > l.limit),
    };
  });
}
