"use client";

import { useState, useTransition } from "react";
import { buttonClass } from "@/components/ui";
import type { SceneIdea, SceneMedium, SceneMode } from "@/lib/genai/ideas";
import { sceneIdeasAction } from "./idea-actions";

/** "3 fikir öner" and "Açıklamamı güçlendir": suggestions the user picks from; nothing changes by itself. */
export function SceneIdeas({ note, medium, brandId, onPick }: { note: string; medium: SceneMedium; brandId: string | null; onPick: (scene: string) => void }) {
  const [pending, begin] = useTransition();
  const [mode, setMode] = useState<SceneMode | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [shown, setShown] = useState<{ ideas: SceneIdea[]; source: "ai" | "sablon" } | null>(null);

  function ask(m: SceneMode) {
    setMode(m);
    setError(null);
    begin(async () => {
      const r = await sceneIdeasAction({ mode: m, medium, note, brandId }).catch(() => ({ ok: false as const, error: "Bağlantı kurulamadı. Yeniden dene." }));
      if (r.ok) setShown({ ideas: r.ideas, source: r.source });
      else setError(r.error);
    });
  }

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={pending} onClick={() => ask("fikir")} className={buttonClass("ghost")}>
          {pending && mode === "fikir" ? "Düşünülüyor…" : "3 fikir öner"}
        </button>
        <button type="button" disabled={pending} onClick={() => ask("guclendir")} className={buttonClass("ghost")}>
          {pending && mode === "guclendir" ? "Yazılıyor…" : "Açıklamamı güçlendir"}
        </button>
      </div>
      {error ? <p role="alert" className="mt-2 text-small font-medium text-risk-high">{error}</p> : null}
      {shown ? (
        <div className="mt-3" role="status">
          <p className="text-meta text-muted">
            {shown.source === "ai" ? "Yapay zekâ önerisi. " : "Hazır çekim kalıplarından hazırlandı. "}Birini seçince açıklama alanına yazılır; istediğin gibi değiştir.
          </p>
          <ul className="mt-2 grid gap-2">
            {shown.ideas.map((i) => (
              <li key={i.scene}>
                <button
                  type="button"
                  onClick={() => {
                    onPick(i.scene);
                    setShown(null);
                  }}
                  className="w-full rounded-xl border border-line px-4 py-3 text-left hover:border-line-strong hover:bg-paper-2"
                >
                  <span className="block text-small font-semibold text-ink">{i.title}</span>
                  <span className="mt-0.5 block text-small text-ink-soft">{i.scene}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
