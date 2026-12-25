"use client";

import { useEffect, useImperativeHandle, useRef, useState, type PointerEvent, type Ref } from "react";
import { buttonClass } from "@/components/ui";

type Mark = { kind: "kutu"; x: number; y: number; w: number; h: number } | { kind: "firca"; size: number; points: [number, number][] };

/** Areas that can be picked without a pointer; shares of the picture. */
const PRESETS: { label: string; box: [number, number, number, number] }[] = [
  { label: "Üst şerit", box: [0, 0, 1, 0.25] },
  { label: "Alt şerit", box: [0, 0.75, 1, 0.25] },
  { label: "Sol yarı", box: [0, 0, 0.5, 1] },
  { label: "Sağ yarı", box: [0.5, 0, 0.5, 1] },
  { label: "Orta", box: [0.25, 0.25, 0.5, 0.5] },
];
const BRUSHES = [
  { label: "İnce", size: 0.02 },
  { label: "Orta", size: 0.05 },
  { label: "Kalın", size: 0.1 },
];
/** The mask is a drawing, not a photo: this side length is enough and keeps the upload small. */
const MASK_SIDE = 1024;

export interface AreaHandle {
  /** White marks on black in the picture's ratio. */
  mask(): Promise<Blob | null>;
}

function draw(g: CanvasRenderingContext2D, marks: Mark[], w: number, h: number, color: string) {
  g.fillStyle = color;
  g.strokeStyle = color;
  g.lineCap = "round";
  g.lineJoin = "round";
  for (const m of marks) {
    if (m.kind === "kutu") g.fillRect(m.x * w, m.y * h, m.w * w, m.h * h);
    else {
      g.lineWidth = m.size * Math.min(w, h);
      g.beginPath();
      m.points.forEach(([x, y], i) => (i ? g.lineTo(x * w, y * h) : g.moveTo(x * w, y * h)));
      if (m.points.length === 1) g.lineTo(m.points[0][0] * w + 0.1, m.points[0][1] * h);
      g.stroke();
    }
  }
}

/** The photo with a drawing layer: brush, box and ready-made areas; several areas can be marked. */
export function AreaCanvas({ src, handle, onMarked, onDraw }: { src: string; handle: Ref<AreaHandle>; onMarked: (has: boolean) => void; /** Any change to the marks. */ onDraw: () => void }) {
  const [marks, setMarks] = useState<Mark[]>([]);
  const [tool, setTool] = useState<"kutu" | "firca">("kutu");
  const [brush, setBrush] = useState(BRUSHES[1].size);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const layer = useRef<HTMLCanvasElement>(null);
  const start = useRef<[number, number] | null>(null);

  // Pointer events can arrive faster than React renders, so the handlers read and write this copy.
  const live = useRef<Mark[]>([]);
  const put = (next: Mark[]) => {
    live.current = next;
    setMarks(next);
  };
  const change = (next: Mark[]) => {
    put(next);
    onMarked(next.length > 0);
    onDraw();
  };

  useEffect(() => {
    const c = layer.current;
    if (!c || !size) return;
    const g = c.getContext("2d")!;
    g.clearRect(0, 0, c.width, c.height);
    // One flat layer (the canvas itself is translucent), so overlapping marks do not get darker.
    draw(g, marks, c.width, c.height, getComputedStyle(c).color);
  }, [marks, size]);

  useImperativeHandle(handle, () => ({
    mask: async () => {
      if (!size || !marks.length) return null;
      const k = Math.min(1, MASK_SIDE / Math.max(size.w, size.h));
      const c = document.createElement("canvas");
      c.width = Math.max(16, Math.round(size.w * k));
      c.height = Math.max(16, Math.round(size.h * k));
      const g = c.getContext("2d")!;
      g.fillStyle = "#000000";
      g.fillRect(0, 0, c.width, c.height);
      draw(g, marks, c.width, c.height, "#ffffff");
      return new Promise((r) => c.toBlob(r, "image/png"));
    },
  }));

  function at(e: PointerEvent<HTMLCanvasElement>): [number, number] {
    const r = e.currentTarget.getBoundingClientRect();
    const clamp = (n: number) => Math.min(1, Math.max(0, n));
    return [clamp((e.clientX - r.left) / r.width), clamp((e.clientY - r.top) / r.height)];
  }
  const box = (a: [number, number], b: [number, number]): Mark => ({ kind: "kutu", x: Math.min(a[0], b[0]), y: Math.min(a[1], b[1]), w: Math.abs(a[0] - b[0]), h: Math.abs(a[1] - b[1]) });

  const pick = (on: boolean) => `min-h-11 rounded-lg px-3 text-small font-semibold ${on ? "bg-ink text-paper" : "text-ink-soft hover:bg-paper-2 hover:text-ink"}`;
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <div role="group" aria-label="İşaretleme aracı" className="inline-flex rounded-xl border border-line p-1">
          <button type="button" aria-pressed={tool === "kutu"} onClick={() => setTool("kutu")} className={pick(tool === "kutu")}>Kutu</button>
          <button type="button" aria-pressed={tool === "firca"} onClick={() => setTool("firca")} className={pick(tool === "firca")}>Fırça</button>
        </div>
        {tool === "firca" ? (
          <div role="group" aria-label="Fırça kalınlığı" className="inline-flex rounded-xl border border-line p-1">
            {BRUSHES.map((b) => <button key={b.label} type="button" aria-pressed={brush === b.size} onClick={() => setBrush(b.size)} className={pick(brush === b.size)}>{b.label}</button>)}
          </div>
        ) : null}
        <button type="button" disabled={!marks.length} onClick={() => change(marks.slice(0, -1))} className={buttonClass("quiet", "px-3")}>Geri al</button>
        <button type="button" disabled={!marks.length} onClick={() => change([])} className={buttonClass("quiet", "px-3")}>Temizle</button>
      </div>
      <div className="relative mx-auto w-fit max-w-full overflow-hidden rounded-2xl border border-line bg-paper-2">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt="Düzenlenecek görsel" className="block max-h-[60vh] max-w-full" onLoad={(e) => setSize({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })} />
        {size ? (
          <canvas
            ref={layer}
            width={Math.min(1200, size.w)}
            height={Math.round((Math.min(1200, size.w) * size.h) / size.w)}
            aria-label="Değişecek alanı işaretle"
            role="img"
            className="absolute inset-0 size-full text-accent cursor-crosshair touch-none opacity-50"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              const p = at(e);
              start.current = p;
              change([...live.current, tool === "kutu" ? box(p, p) : { kind: "firca", size: brush, points: [p] }]);
            }}
            onPointerMove={(e) => {
              if (!start.current) return;
              const p = at(e);
              const from = start.current;
              const last = live.current[live.current.length - 1];
              put([...live.current.slice(0, -1), last.kind === "kutu" ? box(from, p) : { ...last, points: [...last.points, p] }]);
            }}
            onPointerUp={() => {
              start.current = null;
              // A click without a drag leaves no area.
              change(live.current.filter((m) => m.kind !== "kutu" || (m.w > 0.005 && m.h > 0.005)));
            }}
            onPointerCancel={() => {
              start.current = null;
            }}
          />
        ) : null}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-meta text-muted">Hazır alan ekle:</span>
        {PRESETS.map((p) => (
          <button key={p.label} type="button" onClick={() => change([...marks, { kind: "kutu", x: p.box[0], y: p.box[1], w: p.box[2], h: p.box[3] }])} className="min-h-11 rounded-xl border border-line px-3 text-small font-semibold text-ink hover:border-line-strong hover:bg-paper-2">
            {p.label}
          </button>
        ))}
      </div>
      <p role="status" className="text-meta text-muted">{marks.length ? `${marks.length} alan işaretli.` : "Henüz alan işaretlenmedi."}</p>
    </div>
  );
}
