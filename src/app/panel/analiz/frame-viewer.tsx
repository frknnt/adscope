"use client";

import { useState } from "react";

export type ViewerFrame = { index: number; src: string; seconds: string; width: number | null; height: number | null };

/** Video frames: one large, the rest as a strip that switches it. */
export function FrameViewer({ frames }: { frames: ViewerFrame[] }) {
  const [on, setOn] = useState(0);
  const f = frames[Math.min(on, frames.length - 1)];
  return (
    <figure className="grid justify-items-center gap-3">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={f.src} alt={`Videonun ${f.seconds}. saniyesindeki kare`} className="max-h-[68vh] w-auto max-w-full rounded-3xl border border-line object-contain" width={f.width ?? undefined} height={f.height ?? undefined} />
      {frames.length > 1 ? (
        <ul className="flex max-w-full gap-2 overflow-x-auto pb-1" aria-label="Video kareleri">
          {frames.map((x, i) => (
            <li key={x.index}>
              <button type="button" aria-pressed={i === on} onClick={() => setOn(i)} className={`block w-14 overflow-hidden rounded-xl border-2 ${i === on ? "border-accent" : "border-transparent hover:border-line-strong"}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={x.src} alt={`${x.seconds}. saniye`} loading="lazy" className="aspect-[9/16] w-full object-cover" />
              </button>
              <span className="mt-1 block text-center font-mono text-fine text-muted">{x.seconds} sn</span>
            </li>
          ))}
        </ul>
      ) : null}
      <figcaption className="text-fine text-muted">Video yüklenmedi; tarayıcıda alınan {frames.length} kare incelendi.</figcaption>
    </figure>
  );
}
