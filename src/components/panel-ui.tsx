import Link from "next/link";
import type { ComponentType, SVGProps } from "react";
import { LEVEL_LABEL } from "@/components/risk";
import type { Level } from "@/lib/engine/types";

/* ---------- RiskBadge: colour + number + level name (colour never stands alone). ---------- */

const BADGE: Record<Level, string> = {
  low: "bg-risk-low-tint text-risk-low",
  medium: "bg-risk-mid-tint text-risk-mid",
  high: "bg-risk-high-tint text-risk-high",
};

export function RiskBadge({ level, score, label = "Ret riski", className = "" }: { level: Level | null; score?: number | null; label?: string; className?: string }) {
  if (!level) return null;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-meta font-bold ${BADGE[level]} ${className}`}>
      <span className="size-1.5 rounded-full bg-current" aria-hidden />
      <span className="sr-only">{label}: </span>
      {score !== null && score !== undefined ? <span className="tabular">{score}</span> : null}
      {LEVEL_LABEL[level]}
    </span>
  );
}

/* ---------- SegmentedControl: a small set of mutually exclusive links (e.g. grid / list). ---------- */

export function SegmentedLinks({ label, items }: { label: string; items: { href: string; label: string; active: boolean; Icon?: ComponentType<SVGProps<SVGSVGElement>> }[] }) {
  return (
    <div role="group" aria-label={label} className="inline-flex max-w-full flex-wrap rounded-xl border border-line bg-card p-1">
      {items.map((it) => (
        <Link
          key={it.href}
          href={it.href}
          aria-current={it.active ? "true" : undefined}
          className={`inline-flex h-11 items-center gap-1.5 rounded-lg px-3 text-small font-semibold no-underline ${it.active ? "bg-ink text-paper" : "text-ink-soft hover:bg-paper-2 hover:text-ink"}`}
        >
          {it.Icon ? <it.Icon className="size-4" aria-hidden /> : null}
          {it.label}
        </Link>
      ))}
    </div>
  );
}

