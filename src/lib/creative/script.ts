import type { BrandFontId } from "@/lib/brand/kit";

/**
 * Writing systems on creatives (P14.3). The image renderer draws characters one by one from left to
 * right, so Arabic is prepared here: letters become their joined forms and every line is put into
 * drawing order. Text stays in reading order everywhere else.
 */

/** Families the renderer may use: the brand typefaces and Cairo, which carries Arabic. */
export type CreativeFontId = BrandFontId | "cairo";

const ARABIC = /[\u0600-\u06ff\ufe70-\ufefc]/;
const CYRILLIC = /[\u0400-\u04ff]/;

export const isRtl = (text: string) => ARABIC.test(text);

export const isLatin = (text: string) => !ARABIC.test(text) && !CYRILLIC.test(text);

/** The family that can draw the text: Cairo for Arabic, Manrope when the brand typeface has no Cyrillic. */
export function fontForText(font: BrandFontId, text: string): CreativeFontId {
  if (ARABIC.test(text)) return "cairo";
  if (font === "poppins" && CYRILLIC.test(text)) return "manrope";
  return font;
}

interface Forms {
  isolated: string;
  final?: string;
  initial?: string;
  medial?: string;
}

/** Joined forms from the Unicode block "Arabic Presentation Forms-B": isolated, final, initial, medial in that order. */
const FORMS = new Map<string, Forms>();
/** lam + alef ligatures: [isolated, final]. */
const LAM_ALEF = new Map<string, [string, string]>();
{
  const groups = new Map<string, string[]>();
  for (let cp = 0xfe80; cp <= 0xfefc; cp++) {
    const ch = String.fromCharCode(cp);
    const base = ch.normalize("NFKC");
    groups.set(base, [...(groups.get(base) ?? []), ch]);
  }
  for (const [base, f] of groups) {
    if (base.length === 2) LAM_ALEF.set(base[1], [f[0], f[1]]);
    else FORMS.set(base, { isolated: f[0], final: f[1], initial: f[2], medial: f[3] });
  }
}

const TATWEEL = "\u0640";
const joinsNext = (ch: string | undefined) => ch === TATWEEL || Boolean(ch && FORMS.get(ch)?.initial);
const joinsPrev = (ch: string | undefined) => ch === TATWEEL || Boolean(ch && FORMS.get(ch)?.final);

/** Letters in their joined forms, still in reading order. Vowel marks are left out: they need positioning. */
export function shapeArabic(text: string): string {
  const chars = [...text.normalize("NFC").replace(/[\u064b-\u065f\u0670]/g, "")];
  let out = "";
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const forms = FORMS.get(ch);
    if (!forms) {
      out += ch;
      continue;
    }
    const before = Boolean(forms.final) && joinsNext(chars[i - 1]);
    const lig = ch === "\u0644" ? LAM_ALEF.get(chars[i + 1]) : undefined;
    if (lig) {
      out += lig[before ? 1 : 0];
      i++;
      continue;
    }
    const after = Boolean(forms.initial) && joinsPrev(chars[i + 1]);
    out += before && after ? forms.medial! : before ? forms.final! : after ? forms.initial! : forms.isolated;
  }
  return out;
}

const MIRROR: Record<string, string> = { "(": ")", ")": "(", "[": "]", "]": "[", "«": "»", "»": "«", "<": ">", ">": "<", "→": "←", "←": "→" };
const LTR = "\\p{Script=Latin}\\p{Script=Cyrillic}\\p{Nd}";
/**
 * Runs that keep their left-to-right order inside an Arabic line: words in Latin or Cyrillic (with the
 * numbers and signs inside them) and plain numbers. As in the Unicode bidirectional rules, "%" after a
 * number that follows Arabic goes to its left.
 */
const LTR_RUN = new RegExp(`[${LTR}]*[\\p{Script=Latin}\\p{Script=Cyrillic}](?:[${LTR}.,:/&'’@+_-]*[${LTR}])?|\\p{Nd}+(?:[.,:/]\\p{Nd}+)*`, "gu");
const hasLetter = (s: string) => /[\p{Script=Latin}\p{Script=Cyrillic}]/u.test(s);

/** One line in drawing order. Lines without Arabic are returned unchanged. */
export function visualLine(line: string): string {
  if (!isRtl(line)) return line;
  const shaped = shapeArabic(line);
  const reversed = (s: string) => [...s].reverse().map((c) => MIRROR[c] ?? c).join("");
  const parts: { text: string; ltr: boolean }[] = [];
  let last = 0;
  for (const m of shaped.matchAll(LTR_RUN)) {
    const gap = shaped.slice(last, m.index);
    const prev = parts.at(-1);
    // "AdScope Pro 3" stays one run: only spaces between it and the word before.
    if (prev?.ltr && hasLetter(prev.text) && /^ +$/.test(gap)) prev.text += gap + m[0];
    else {
      if (gap) parts.push({ text: reversed(gap), ltr: false });
      parts.push({ text: m[0], ltr: true });
    }
    last = m.index + m[0].length;
  }
  if (last < shaped.length) parts.push({ text: reversed(shaped.slice(last)), ltr: false });
  return parts
    .reverse()
    .map((p) => p.text)
    .join("");
}
