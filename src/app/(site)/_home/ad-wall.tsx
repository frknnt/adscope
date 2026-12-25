"use client";

import Image from "next/image";
import { useState, type ReactNode } from "react";
import { SAMPLE_ADS } from "@/lib/landing/ads";

const COLUMNS = [
  ["cay", "kulaklik", "canta", "konut"],
  ["butce", "serum", "kupa", "koltuk"],
  ["kurs", "krem", "klinik", "anahtar"],
] as const;

/**
 * Slowly drifting wall of made-up ads with one ad under inspection in front (children). The visitor can
 * pause it; with reduced motion it never moves (see .wall in globals.css).
 */
export function AdWall({ children }: { children: ReactNode }) {
  const [paused, setPaused] = useState(false);
  return (
    <div className="relative">
      <div className="wall relative h-[34rem] overflow-hidden rounded-3xl bg-paper-2 lg:h-[44rem]" data-paused={paused}>
        <div className="absolute inset-0 grid grid-cols-3 gap-3 px-3 sm:gap-4 sm:px-4">
          {COLUMNS.map((ids, c) => (
            <div key={c} className={`wall-col ${c === 1 ? "wall-up" : "wall-down"}`} style={{ animationDuration: `${[95, 120, 105][c]}s` }}>
              {[0, 1].map((copy) => (
                <ul key={copy} aria-hidden={copy === 1} className="grid gap-3 pb-3 sm:gap-4 sm:pb-4">
                  {ids.map((id) => {
                    const ad = SAMPLE_ADS.find((a) => a.id === id)!;
                    return (
                      <li key={id}>
                        <Image src={ad.src} alt={copy === 1 ? "" : ad.alt} width={ad.width} height={ad.height} unoptimized loading="lazy" className="block h-auto w-full rounded-xl" />
                      </li>
                    );
                  })}
                </ul>
              ))}
            </div>
          ))}
        </div>
        <div className="absolute inset-0 flex items-center justify-center p-4">{children}</div>
      </div>
      <button
        type="button"
        aria-pressed={paused}
        onClick={() => setPaused((p) => !p)}
        className="wall-toggle absolute bottom-3 right-3 min-h-11 items-center rounded-xl border border-line bg-card px-4 text-small font-semibold text-ink hover:border-muted"
      >
        {paused ? "Duvarı oynat" : "Duvarı duraklat"}
      </button>
    </div>
  );
}
