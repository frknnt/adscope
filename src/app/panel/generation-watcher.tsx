"use client";

import { useEffect, useRef } from "react";
import { useToast } from "@/components/interactive";
import type { GenaiState } from "@/lib/genai/jobs";
import { GENAI_EVENT } from "./araclar/use-genai";

type Job = Exclude<GenaiState, { status: "done" }>;

/** Follows running generations on every panel page and says when one is ready, wherever the user is. */
export function GenerationWatcher() {
  const toast = useToast();
  const open = useRef(new Map<string, string>());

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    const ask = async () => {
      clearTimeout(timer);
      try {
        const res = await fetch("/api/genai", { cache: "no-store" });
        if (res.ok && !stopped) {
          const { jobs = [] } = (await res.json()) as { jobs?: Job[] };
          const running = new Map(jobs.filter((j) => j.status !== "failed").map((j) => [j.requestId, j.label]));
          for (const [id, label] of open.current) {
            if (running.has(id)) continue;
            const failed = jobs.some((j) => j.requestId === id && j.status === "failed");
            toast(failed ? `${label}: tamamlanamadı, kredin düşmedi.` : `${label}: hazır. Üretimlerim sayfasında bulabilirsin.`, failed ? "error" : "success");
          }
          open.current = running;
        }
      } catch {
        /* offline for a moment; asked again below */
      }
      if (!stopped && open.current.size) timer = setTimeout(ask, 5000);
    };
    const started = () => void ask();
    void ask();
    window.addEventListener(GENAI_EVENT, started);
    return () => {
      stopped = true;
      clearTimeout(timer);
      window.removeEventListener(GENAI_EVENT, started);
    };
  }, [toast]);
  return null;
}
