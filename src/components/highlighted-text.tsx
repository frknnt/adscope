import { MARK_OF, Marker } from "./marker";

type Mark = { text: string | null; severity: "red" | "yellow" | "info"; /** Finding id: the mark links to #bulgu-<id>. */ id?: string };

/** Wraps flagged phrases (case-insensitive, Turkish-aware) in AdScope's marker. */
export function HighlightedText({ text, marks, animate = false }: { text: string; marks: Mark[]; animate?: boolean }) {
  const lower = text.toLocaleLowerCase("tr-TR");
  const ranges: { start: number; end: number; severity: Mark["severity"]; id?: string }[] = [];
  for (const m of marks) {
    if (!m.text) continue;
    const needle = m.text.toLocaleLowerCase("tr-TR");
    const idx = lower.indexOf(needle);
    if (idx < 0) continue;
    const end = idx + needle.length;
    if (ranges.some((r) => idx < r.end && end > r.start)) continue;
    ranges.push({ start: idx, end, severity: m.severity, id: m.id });
  }
  ranges.sort((a, b) => a.start - b.start);
  const out: React.ReactNode[] = [];
  let cursor = 0;
  ranges.forEach((r, i) => {
    if (r.start > cursor) out.push(text.slice(cursor, r.start));
    out.push(
      <Marker key={i} level={MARK_OF[r.severity]} draw={animate} delayMs={300 + i * 220} data-finding={r.id}>
        {r.id ? (
          <a href={`#bulgu-${r.id}`} className="text-inherit underline decoration-transparent">
            {text.slice(r.start, r.end)}
          </a>
        ) : (
          text.slice(r.start, r.end)
        )}
      </Marker>,
    );
    cursor = r.end;
  });
  if (cursor < text.length) out.push(text.slice(cursor));
  return <>{out}</>;
}
