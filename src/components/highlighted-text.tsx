import { markRanges, type MarkSeverity } from "@/lib/engine/mark-ranges";
import { MARK_OF, Marker } from "./marker";

export type TextMark = { text: string | null; severity: MarkSeverity; /** Finding id: the mark links to #bulgu-<id>. */ id?: string };

/** Wraps flagged phrases in AdScope's marker. `delayMs` is when the first stroke is drawn. */
export function HighlightedText({ text, marks, animate = false, delayMs = 300 }: { text: string; marks: TextMark[]; animate?: boolean; delayMs?: number }) {
  const out: React.ReactNode[] = [];
  let cursor = 0;
  markRanges(text, marks).forEach(({ start, end, mark }, i) => {
    if (start > cursor) out.push(text.slice(cursor, start));
    out.push(
      <Marker key={i} level={MARK_OF[mark.severity]} draw={animate} delayMs={delayMs + i * 220} data-finding={mark.id}>
        {mark.id ? (
          <a href={`#bulgu-${mark.id}`} className="text-inherit underline decoration-transparent">
            {text.slice(start, end)}
          </a>
        ) : (
          text.slice(start, end)
        )}
      </Marker>,
    );
    cursor = end;
  });
  if (cursor < text.length) out.push(text.slice(cursor));
  return <>{out}</>;
}
