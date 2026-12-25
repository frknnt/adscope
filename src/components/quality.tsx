import type { QualitySummary } from "@/lib/engine/types";

/** Four explained sub-scores. `compact` shows only names and numbers (campaign variant cards). */
export function QualityList({ quality, compact = false }: { quality: QualitySummary; compact?: boolean }) {
  if (compact) {
    return (
      <dl className="flex flex-wrap gap-x-4 gap-y-1 text-meta text-muted" aria-label="Kalite alt puanları">
        {quality.items.map((q) => (
          <div key={q.key} className="flex gap-1.5" title={q.fix ?? q.rule}>
            <dt>{q.label}</dt>
            <dd className="font-mono text-ink">{q.score ?? "yok"}</dd>
          </div>
        ))}
      </dl>
    );
  }
  return (
    <ul className="divide-y divide-line">
      {quality.items.map((q) => (
        <li key={q.key} className="py-3 first:pt-0 last:pb-0">
          <p className="flex items-baseline justify-between gap-3">
            <span className="text-body font-medium text-ink">{q.label}</span>
            <span className="font-mono text-small text-ink">{q.score === null ? "ölçülmedi" : `${q.score} / 100`}</span>
          </p>
          {q.score === null ? null : (
            <div className="mt-1.5 h-1 rounded-full bg-line" role="meter" aria-label={`${q.label} alt puanı`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={q.score}>
              <div className="h-full rounded-full bg-ink-soft" style={{ width: `${q.score}%` }} />
            </div>
          )}
          <p className="mt-2 text-small text-ink-soft">{q.fix ?? "Bu ölçütlerin hepsini karşılıyor."}</p>
          {q.note ? <p className="mt-1 text-small text-ink-soft">Yapay zekâ notu: {q.note}</p> : null}
          <p className="mt-1 text-meta text-muted">Ölçüt: {q.rule}</p>
        </li>
      ))}
    </ul>
  );
}
