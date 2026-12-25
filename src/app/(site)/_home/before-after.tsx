"use client";

import Image from "next/image";
import Link from "next/link";
import { useId, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { HighlightedText } from "@/components/highlighted-text";
import { MarginNote, MARK_OF, Marker } from "@/components/marker";
import { adById } from "@/lib/landing/ads";
import type { LandingSample } from "@/lib/landing/samples";

const MIN = 30;
const MAX = 70;
const clamp = (n: number) => Math.min(MAX, Math.max(MIN, n));

/** The same ad before and after the check. The divider gives either side more room; both stay readable. */
export function BeforeAfter({ samples }: { samples: LandingSample[] }) {
  const [active, setActive] = useState(0);
  const [split, setSplit] = useState(50);
  const id = useId();
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const box = useRef<HTMLDivElement>(null);
  const s = samples[active];
  const ad = adById(s.ad);

  function onTabKey(e: KeyboardEvent) {
    const last = samples.length - 1;
    const next = e.key === "ArrowRight" ? (active === last ? 0 : active + 1) : e.key === "ArrowLeft" ? (active === 0 ? last : active - 1) : e.key === "Home" ? 0 : e.key === "End" ? last : null;
    if (next === null) return;
    e.preventDefault();
    setActive(next);
    tabs.current[next]?.focus();
  }

  function onSliderKey(e: KeyboardEvent) {
    const next = e.key === "ArrowLeft" || e.key === "ArrowDown" ? split - 5 : e.key === "ArrowRight" || e.key === "ArrowUp" ? split + 5 : e.key === "Home" ? MIN : e.key === "End" ? MAX : null;
    if (next === null) return;
    e.preventDefault();
    setSplit(clamp(next));
  }

  function drag(e: PointerEvent) {
    if (!e.currentTarget.hasPointerCapture(e.pointerId) || !box.current) return;
    const r = box.current.getBoundingClientRect();
    setSplit(clamp(Math.round(((e.clientX - r.left) / r.width) * 100)));
  }

  return (
    <div>
      <div role="tablist" aria-label="Sektör seç" onKeyDown={onTabKey} className="flex flex-wrap gap-2">
        {samples.map((x, i) => (
          <button
            key={x.sector}
            ref={(el) => {
              tabs.current[i] = el;
            }}
            type="button"
            role="tab"
            id={`${id}-t${i}`}
            aria-selected={i === active}
            aria-controls={`${id}-p`}
            tabIndex={i === active ? 0 : -1}
            onClick={() => setActive(i)}
            className={`min-h-11 rounded-full border px-4 text-small font-semibold transition-colors ${i === active ? "border-ink bg-ink text-paper" : "border-line-strong text-ink hover:border-muted hover:bg-paper-2"}`}
          >
            {x.label}
          </button>
        ))}
      </div>

      <div role="tabpanel" id={`${id}-p`} aria-labelledby={`${id}-t${active}`} tabIndex={0} className="mt-6 grid gap-6 lg:grid-cols-[17rem_minmax(0,1fr)]">
        <Image src={ad.src} alt={ad.alt} width={ad.width} height={ad.height} unoptimized className="hidden h-auto max-h-[24rem] w-full rounded-3xl object-cover object-top lg:block" />
        <div className="flex flex-col">
          <div ref={box} className="relative grid overflow-hidden rounded-3xl border border-line sm:min-h-[15rem] sm:grid-cols-[var(--a)_minmax(0,1fr)]" style={{ "--a": `${split}%` } as React.CSSProperties}>
            <div className="p-5 sm:p-7">
              <h3 className="text-small font-semibold text-risk-high">Önce</h3>
              <p className="mt-3 text-lg leading-relaxed text-ink sm:text-xl sm:leading-relaxed">
                <HighlightedText key={s.sector} text={s.text} marks={s.marks} animate delayMs={80} />
              </p>
            </div>
            <div className="border-t border-line bg-paper-2 p-5 sm:border-l sm:border-t-0 sm:p-7">
              <h3 className="text-small font-semibold text-risk-low">Sonra</h3>
              <p className="mt-3 text-lg leading-relaxed text-ink sm:text-xl sm:leading-relaxed">{s.safe}</p>
            </div>
            <div
              role="slider"
              tabIndex={0}
              aria-label="Önce ve sonra ayracı"
              aria-orientation="horizontal"
              aria-valuemin={MIN}
              aria-valuemax={MAX}
              aria-valuenow={split}
              aria-valuetext={`Önce yüzde ${split}, sonra yüzde ${100 - split}`}
              onKeyDown={onSliderKey}
              onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
              onPointerMove={drag}
              className="absolute inset-y-0 hidden w-11 -translate-x-1/2 cursor-col-resize touch-none items-center justify-center sm:flex"
              style={{ left: `${split}%` }}
            >
              <span className="flex h-11 w-6 items-center justify-center rounded-full border border-line-strong bg-card text-muted" aria-hidden>
                <svg width="10" height="16" viewBox="0 0 10 16" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round">
                  <path d="M3 3v10M7 3v10" />
                </svg>
              </span>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap items-start justify-between gap-x-8 gap-y-2">
            {s.rule ? (
              <div className="max-w-xl">
                <MarginNote level={MARK_OF[s.rule.severity]}>
                  <Marker level={MARK_OF[s.rule.severity]} silent>
                    {s.rule.phrase}
                  </Marker>{" "}
                  {s.rule.title}. Kaynak: {s.rule.org}.{s.rule.verified ? "" : " Bu kart henüz doğrulanmadı; ihlal değil, dikkat notudur."}
                </MarginNote>
                <Link href={`/kurallar#${s.rule.id}`} className="inline-flex min-h-11 items-center font-mono text-meta text-ink">
                  {s.rule.id}
                </Link>
              </div>
            ) : null}
            {s.slug ? (
              <Link href={`/rehber/${s.slug}`} className="inline-flex min-h-11 items-center text-body font-semibold text-accent">
                {s.label} rehberinin tamamı
              </Link>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
