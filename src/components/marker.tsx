import type { CSSProperties, ReactNode } from "react";

/**
 * AdScope's signature: a hand-drawn stroke under a flagged phrase (see `.marker` in globals.css). The
 * same mark is used on the landing page, in the report, the live check and the editor. Colour is never
 * the only signal: screen readers hear "Yüksek risk: <ifade>" and a MarginNote or a pill names the level.
 */
export type MarkLevel = "high" | "mid" | "info";
export type Severity = "red" | "yellow" | "info";

export const MARK_LABEL: Record<MarkLevel, string> = { high: "Yüksek risk", mid: "Orta risk", info: "Bilgi" };
export const MARK_OF: Record<Severity, MarkLevel> = { red: "high", yellow: "mid", info: "info" };
export const MARK_CLASS: Record<MarkLevel, string> = { high: "marker marker-high", mid: "marker marker-mid", info: "marker marker-info" };

const LEVEL_TEXT: Record<MarkLevel, string> = { high: "text-risk-high", mid: "text-risk-mid", info: "text-info" };

export function Marker({ level, children, draw = false, delayMs = 0, silent = false, className = "", ...rest }: {
  level: MarkLevel;
  children: ReactNode;
  /** Draws the stroke in (240 ms) when the visitor allows motion. */
  draw?: boolean;
  delayMs?: number;
  /** The level is already written next to the phrase, so do not repeat it to screen readers. */
  silent?: boolean;
  className?: string;
  id?: string;
  "data-rule"?: string;
  /** Finding this mark belongs to (report canvas). */
  "data-finding"?: string;
  "data-active"?: boolean;
}) {
  const style: CSSProperties | undefined = draw && delayMs ? { animationDelay: `${delayMs}ms` } : undefined;
  return (
    <mark className={`${MARK_CLASS[level]} ${draw ? "draw-mark" : ""} ${className}`} style={style} {...rest}>
      {silent ? null : <span className="sr-only select-none">{MARK_LABEL[level]}: </span>}
      {children}
    </mark>
  );
}

/** The note in the margin of a mark: level in words, a short reason and the rule id in mono. */
export function MarginNote({ level, children, ruleId, className = "" }: { level: MarkLevel; children?: ReactNode; ruleId?: string; className?: string }) {
  return (
    <span className={`block text-meta leading-snug ${className}`}>
      <strong className={`font-semibold ${LEVEL_TEXT[level]}`}>{MARK_LABEL[level]}</strong>
      {children ? <span className="block text-ink-soft">{children}</span> : null}
      {ruleId ? <span className="mt-0.5 block font-mono text-fine text-muted">{ruleId}</span> : null}
    </span>
  );
}
