import { BADGE_LABEL, BADGE_SHORT, type ApprovalBadge } from "@/lib/approval";

const TONE: Record<ApprovalBadge, string> = {
  pending: "bg-paper-2 text-ink-soft",
  approved: "bg-risk-low-tint text-risk-low",
  changes_requested: "bg-risk-mid-tint text-risk-mid",
  rejected: "bg-risk-high-tint text-risk-high",
};

/** Client approval state of a report (P12.1). The visible text is short; the full sentence is for screen readers. */
export function ApprovalPill({ badge, short = false }: { badge: ApprovalBadge; short?: boolean }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-meta font-bold ${TONE[badge]}`} title={BADGE_LABEL[badge]}>
      {short ? (
        <>
          <span aria-hidden>{BADGE_SHORT[badge]}</span>
          <span className="sr-only">{BADGE_LABEL[badge]}</span>
        </>
      ) : (
        BADGE_LABEL[badge]
      )}
    </span>
  );
}
