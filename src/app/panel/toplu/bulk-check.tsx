"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { LevelPill } from "@/components/risk";
import { Button, Field, inputClass, selectClass } from "@/components/ui";
import { toCsv } from "@/lib/export/csv";
import { PLATFORM_IDS, PLATFORM_INFO, PLATFORM_SHORT } from "@/lib/platforms";
import { SECTOR_IDS, SECTOR_INFO } from "@/lib/sectors";
import { bulkCheckAction, type BulkState } from "./actions";
import { CopyButton } from "../forms";

const initial: BulkState = { status: "idle" };
const DISCLAIMER = "Risk değerlendirmesidir, hukuki görüş değildir. Reklamın onaylanacağını garanti etmez.";

export function BulkCheck({ brands, defaultSector, activeBrand = null }: { brands: { id: string; name: string }[]; defaultSector: string; activeBrand?: string | null }) {
  const [state, action, pending] = useActionState(bulkCheckAction, initial);
  const [v, setV] = useState({ platform: "meta", sector: defaultSector, brandId: activeBrand ?? "", texts: "" });
  const form = useRef<HTMLFormElement>(null);
  const [autoRun, setAutoRun] = useState(false);
  const bind = (k: keyof typeof v) => ({ value: v[k], onChange: (e: { target: { value: string } }) => setV((o) => ({ ...o, [k]: e.target.value })) });
  const count = v.texts.split(/\n\s*(?:-{3,}\s*)?\n/).map((t) => t.trim()).filter((t) => t.length >= 10).length;

  // Text pasted on the "Oluştur" page arrives in the URL fragment (never sent to the server) and is checked right away.
  useEffect(() => {
    if (!window.location.hash.startsWith("#metin=")) return;
    const text = (new URLSearchParams(window.location.hash.slice(1)).get("metin") ?? "").slice(0, 2200);
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
    if (text.trim().length < 10) return;
    /* eslint-disable react-hooks/set-state-in-effect -- one-time read of browser-only state */
    setV((o) => ({ ...o, texts: text }));
    setAutoRun(true);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);
  useEffect(() => {
    if (autoRun) form.current?.requestSubmit();
  }, [autoRun]);

  function download() {
    if (state.status !== "done") return;
    const rows = [
      ["Sıra", "Reklam metni", `${PLATFORM_SHORT[state.platform]} ret riski`, "Mevzuat riski", "Kırmızı", "Sarı", "Bilgi", "Öne çıkan bulgular", "Güvenli metin", "Not"],
      ...state.rows.map((r) => [r.n, r.text, r.platformScore, r.legalLevel, r.red, r.yellow, r.info, r.top.map((t) => (t.matched ? `"${t.matched}": ${t.title}` : t.title)).join(" | "), r.safeText, DISCLAIMER]),
    ];
    const blob = new Blob([toCsv(rows)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `adscope-toplu-kontrol-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="grid gap-8 xl:grid-cols-[minmax(0,24rem)_minmax(0,1fr)] xl:items-start">
      <form ref={form} action={action} className="grid gap-5 rounded-2xl border border-line bg-card p-5 shadow-card sm:p-6 xl:sticky xl:top-24">
        <div className="grid gap-4 sm:grid-cols-3 xl:grid-cols-1">
          <Field label="Platform" htmlFor="b-platform">
            <select id="b-platform" name="platform" {...bind("platform")} className={selectClass}>
              {PLATFORM_IDS.map((p) => <option key={p} value={p}>{PLATFORM_INFO[p].label}</option>)}
            </select>
          </Field>
          <Field label="Marka (isteğe bağlı)" htmlFor="b-brand" hint="Seçilirse markanın sektörü ve yasaklı kelimeleri kullanılır.">
            <select id="b-brand" name="brandId" {...bind("brandId")} className={selectClass}>
              <option value="">Marka seçme</option>
              {brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </Field>
          <Field label="Sektör" htmlFor="b-sector">
            <select id="b-sector" name="sector" {...bind("sector")} disabled={Boolean(v.brandId)} className={selectClass}>
              {SECTOR_IDS.map((s) => <option key={s} value={s}>{SECTOR_INFO[s].label}</option>)}
            </select>
          </Field>
        </div>
        <Field label="Reklam metinleri" htmlFor="b-texts" hint={`Her reklamı boş bir satırla (veya --- satırıyla) ayır. En fazla 20 reklam. Şu an: ${count}`}>
          <textarea id="b-texts" name="texts" {...bind("texts")} rows={12} required className={inputClass} placeholder={"Yazın en hafif desteği! 7 günde fark gör.\n\nSon gün %50 indirim, kaçırma.\n\nCildine doğal bakım, dermatolog önerisi."} />
        </Field>
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" variant="accent" disabled={pending}>{pending ? "Kontrol ediliyor…" : `${count || ""} reklamı kontrol et`.trim()}</Button>
          <p className="text-meta text-muted">Kredi harcamaz. Yalnızca metin kontrol edilir; metinler kaydedilmez.</p>
        </div>
      </form>

      <div aria-live="polite" className="min-w-0">
        {state.status === "idle" ? (
          <div className="hidden rounded-2xl border border-dashed border-line-strong px-6 py-16 text-center xl:block">
            <p className="font-display text-xl">Sonuçlar burada listelenir.</p>
            <p className="mt-2 text-ink-soft">En riskli reklam en üstte; her satırda risk düzeyi, ilk bulgu ve güvenli metin önerisi.</p>
          </div>
        ) : null}
        {state.status === "error" ? <p role="alert" className="rounded-xl bg-risk-high-tint px-4 py-3 font-medium text-risk-high">{state.message}</p> : null}
        {state.status === "done" ? (
          <section aria-labelledby="toplu-sonuc">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="toplu-sonuc" className="font-display text-xl">
                {state.rows.length} reklam · {state.rows.filter((r) => r.red).length} kırmızı bayraklı
              </h2>
              <button type="button" onClick={download} className="rounded-full border border-line-strong px-4 py-2 text-small font-semibold hover:bg-paper-2">Tabloyu indir (CSV)</button>
            </div>
            <ol className="mt-4 grid gap-3">
              {[...state.rows].sort((a, b) => b.red - a.red || b.yellow - a.yellow || a.n - b.n).map((r) => (
                <li key={r.n} className={`rounded-2xl border bg-card p-4 ${r.red ? "border-risk-high/45" : r.yellow ? "border-risk-mid/60" : "border-line"}`}>
                  <div className="flex flex-wrap items-center gap-2 text-meta">
                    <span className="font-bold tabular">#{r.n}</span>
                    <span className="text-muted">{PLATFORM_SHORT[state.platform]} ret riski</span>
                    <span className="font-semibold tabular">{r.platformScore}</span>
                    <LevelPill level={r.platformLevel} />
                    <span className="ml-2 text-muted">Mevzuat</span>
                    <LevelPill level={r.legalLevel} />
                    <span className="ml-auto text-muted tabular">{r.red} kırmızı · {r.yellow} sarı · {r.info} bilgi</span>
                  </div>
                  <p className="mt-2 line-clamp-3 whitespace-pre-line text-body">{r.text}</p>
                  {r.top.length ? (
                    <ul className="mt-2 grid gap-1 text-small text-ink-soft">
                      {r.top.map((t, i) => <li key={i}>{t.matched ? <strong className="text-ink">“{t.matched}”</strong> : null} {t.title}{t.ruleId ? <span className="text-muted"> · {t.ruleId}</span> : null}</li>)}
                    </ul>
                  ) : <p className="mt-2 text-small text-muted">Kural kartlarıyla eşleşen ifade yok.</p>}
                  {r.red || r.yellow ? (
                    <details className="mt-3 rounded-xl bg-paper px-3 py-2 text-small">
                      <summary className="cursor-pointer font-semibold">Güvenli metin önerisi</summary>
                      <p className="mt-2">{r.safeText}</p>
                      <div className="mt-2"><CopyButton text={r.safeText} /></div>
                    </details>
                  ) : null}
                  <Link href={`/panel/yeni#metin=${encodeURIComponent(r.text)}&platform=${state.platform}`} className="mt-2 inline-flex min-h-11 items-center text-small font-medium">
                    Görselle birlikte analiz et<span className="sr-only">: {r.n}. reklam</span>
                  </Link>
                </li>
              ))}
            </ol>
            <p className="mt-4 text-meta text-muted">{DISCLAIMER} Görsel, video ve açılış sayfası kontrolü için tek tek analiz başlat.</p>
          </section>
        ) : null}
      </div>
    </div>
  );
}
