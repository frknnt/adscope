"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import type { GenaiState } from "@/lib/genai/jobs";

type Reply = { ok?: boolean; message?: string; state?: GenaiState };
const OFFLINE = "Bağlantı kurulamadı. İnternet bağlantını kontrol et; üretim başladıysa Üretimlerim sayfasında görünür.";
/** Tells the panel's watcher that a generation has started. */
export const GENAI_EVENT = "adscope:uretim";

/**
 * Starts an AI generation and follows it. The work runs on the server: closing the page changes
 * nothing, and `resume` picks up a job that was already running when the page was opened.
 */
export function useGenai(resume: string | null) {
  const router = useRouter();
  const [requestId, setRequestId] = useState<string | null>(resume);
  const [state, setState] = useState<GenaiState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const waiting = sending || (requestId !== null && (state === null || state.status === "queued" || state.status === "running"));

  const startedAt = state && state.status !== "done" ? state.createdAt : null;

  const settle = useCallback(
    (s: GenaiState) => {
      setState(s);
      if (s.status === "failed") setError(s.message);
      if (s.status === "failed" || s.status === "done") {
        setRequestId(null);
        router.refresh();
      }
    },
    [router],
  );

  useEffect(() => {
    if (!requestId) return;
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    const began = Date.now();
    const ask = async () => {
      try {
        const res = await fetch(`/api/genai/${requestId}`, { cache: "no-store" });
        const body = (await res.json().catch(() => ({}))) as Reply;
        if (stop) return;
        if (body.state) settle(body.state);
        else if (res.status === 404 || res.status === 401) {
          setError(body.message ?? "Bu üretim bulunamadı.");
          return setRequestId(null);
        }
      } catch {
        /* offline for a moment: the job goes on, ask again */
      }
      if (!stop) timer = setTimeout(ask, Date.now() - began < 30_000 ? 1500 : 4000);
    };
    timer = setTimeout(ask, resume === requestId ? 0 : 1000);
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [requestId, resume, settle]);

  useEffect(() => {
    if (!waiting) return;
    const from = startedAt ? Date.parse(startedAt) : Date.now();
    const t = setInterval(() => setElapsed(Math.max(0, Math.round((Date.now() - from) / 1000))), 1000);
    return () => clearInterval(t);
  }, [waiting, startedAt]);

  /** True when the server took the request. */
  async function start(data: FormData): Promise<boolean> {
    setSending(true);
    setElapsed(0);
    setError(null);
    setState(null);
    try {
      const res = await fetch("/api/genai", { method: "POST", body: data });
      const body = (await res.json().catch(() => ({}))) as Reply;
      if (!res.ok || !body.ok || !body.state) {
        setError(body.message ?? "Üretim başlatılamadı. Biraz sonra yeniden dene; kredin düşmedi.");
        return false;
      }
      window.dispatchEvent(new Event(GENAI_EVENT));
      settle(body.state);
      if (body.state.status === "queued" || body.state.status === "running") setRequestId(body.state.requestId);
      return true;
    } catch {
      setError(OFFLINE);
      return false;
    } finally {
      setSending(false);
    }
  }

  return { start, waiting, elapsed, error, setError, result: state?.status === "done" ? state : null, clear: () => setState(null) };
}
