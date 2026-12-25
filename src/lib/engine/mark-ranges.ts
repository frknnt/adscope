export type MarkSeverity = "red" | "yellow" | "info";

/**
 * Where to draw the marks in a text: first occurrence of each phrase (Turkish-aware, case-insensitive),
 * no overlaps, in reading order. A rule can match a word stem; the stroke still runs under the whole word.
 */
export function markRanges<T extends { text: string | null; severity: MarkSeverity }>(text: string, marks: T[]): { start: number; end: number; mark: T }[] {
  const lower = text.toLocaleLowerCase("tr-TR");
  const out: { start: number; end: number; mark: T }[] = [];
  for (const mark of marks) {
    const needle = mark.text?.toLocaleLowerCase("tr-TR");
    const start = needle ? lower.indexOf(needle) : -1;
    if (!needle || start < 0) continue;
    let end = start + needle.length;
    while (end < text.length && /\p{L}/u.test(text[end])) end++;
    if (out.some((r) => start < r.end && end > r.start)) continue;
    out.push({ start, end, mark });
  }
  return out.sort((a, b) => a.start - b.start);
}
