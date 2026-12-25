"use client";

import Link from "next/link";
import { useActionState, useEffect, useId, useRef, useState } from "react";
import { HighlightedText } from "@/components/highlighted-text";
import { IconExternal } from "@/components/icons";
import { MARK_LABEL, MARK_OF, Marker, MarginNote } from "@/components/marker";
import { LevelPill } from "@/components/risk";
import { Button, buttonClass } from "@/components/ui";
import { PLATFORM_IDS, PLATFORM_SHORT } from "@/lib/platforms";
import { SECTOR_IDS, SECTOR_INFO } from "@/lib/sectors";
import { quickCheckAction, type QuickCheckState, type QuickFinding } from "./actions";

const initial: QuickCheckState = { status: "idle" };
const SELECT = "select min-h-11 w-full min-w-0 rounded-xl border border-line bg-paper-2 px-3 text-small font-medium text-ink focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30";

/**
 * The working, no-signup check. One box for the text, the platform and the sector; the result opens
 * right under it. `full` (own page and sector guides) also takes a headline and lists every finding.
 */
export function QuickCheck({ defaultSector = "genel", full = false }: { defaultSector?: string; full?: boolean } = {}) {
  const [state, action, pending] = useActionState(quickCheckAction, initial);
  const id = useId();
  const result = useRef<HTMLDivElement>(null);
  // Controlled fields: React resets uncontrolled forms after an action, which would make the
  // result look like it belongs to the default sector.
  const [v, setV] = useState({ platform: "meta", sector: defaultSector, headline: "", primaryText: "" });
  const bind = (k: keyof typeof v) => ({ value: v[k], onChange: (e: { target: { value: string } }) => setV((o) => ({ ...o, [k]: e.target.value })) });

  // On a phone the result opens below the fold of the box; bring its first line into view.
  useEffect(() => {
    if (state.status === "done") result.current?.scrollIntoView({ block: "nearest" });
  }, [state]);

  return (
    <div className="min-w-0">
      <form action={action} className="rounded-3xl border border-line-strong bg-card p-3 focus-within:border-muted" aria-describedby={`${id}-not`}>
        {full ? (
          <>
            <label htmlFor={`${id}-headline`} className="block px-2 pt-1.5 text-small font-semibold text-ink">
              Başlık (isteğe bağlı)
            </label>
            <input id={`${id}-headline`} name="headline" {...bind("headline")} maxLength={255} className="block min-h-11 w-full rounded-xl bg-transparent px-2 text-base text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/30" />
            <div className="mx-2 border-t border-line" />
          </>
        ) : null}
        <label htmlFor={`${id}-text`} className="block px-2 pt-1.5 text-small font-semibold text-ink">
          Reklam metni
        </label>
        <textarea
          id={`${id}-text`}
          name="primaryText"
          {...bind("primaryText")}
          rows={full ? 6 : 3}
          required
          minLength={10}
          maxLength={2200}
          className="block w-full resize-y rounded-xl bg-transparent px-2 py-1.5 text-base leading-relaxed text-ink placeholder:text-placeholder focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/30"
          placeholder="Reklam metnini yapıştır. ör. 7 günde 5 kilo verdiren çay, garantili sonuç!"
        />
        <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
          <label htmlFor={`${id}-website`}>Web sitesi</label>
          <input id={`${id}-website`} name="website" tabIndex={-1} autoComplete="off" />
        </div>
        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-[1fr_1.15fr_auto]">
          <select aria-label="Platform" name="platform" {...bind("platform")} className={SELECT}>
            {PLATFORM_IDS.map((p) => (
              <option key={p} value={p}>
                {PLATFORM_SHORT[p]}
              </option>
            ))}
          </select>
          <select aria-label="Sektör" name="sector" {...bind("sector")} className={SELECT}>
            {SECTOR_IDS.map((s) => (
              <option key={s} value={s}>
                {SECTOR_INFO[s].label}
              </option>
            ))}
          </select>
          <Button type="submit" variant="accent" disabled={pending} className="col-span-2 sm:col-span-1">
            {pending ? "Kontrol ediliyor…" : "Ücretsiz kontrol et"}
          </Button>
        </div>
      </form>
      <p id={`${id}-not`} className="mt-3 text-meta leading-relaxed text-muted">
        Kayıt gerekmez, metnin saklanmaz. Risk değerlendirmesidir, hukuki görüş değildir.
      </p>

      <div aria-live="polite" ref={result} className="scroll-mt-24">
        {state.status === "error" ? (
          <p role="alert" className="mt-4 rounded-xl bg-risk-high-tint px-4 py-3 font-medium text-risk-high">
            {state.message}
          </p>
        ) : null}
        {state.status === "done" ? <Result state={state} full={full} /> : null}
      </div>
    </div>
  );
}

function Source({ f }: { f: QuickFinding }) {
  if (!f.source) return null;
  return (
    <p className="mt-2 flex flex-wrap items-center gap-x-4 text-meta text-muted">
      <Link href={`/kurallar#${f.source.ruleId}`} className="inline-flex min-h-11 items-center font-mono text-fine text-ink">
        {f.source.ruleId}
      </Link>
      <span>{f.verified ? "Resmî kaynakta doğrulandı" : "Doğrulanmadı, bilgi amaçlı"}</span>
      <a href={f.source.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1 font-semibold text-accent">
        {f.source.org} <IconExternal className="size-3" />
        <span className="sr-only">(yeni sekmede açılır)</span>
      </a>
    </p>
  );
}

function Finding({ f }: { f: QuickFinding }) {
  const level = MARK_OF[f.severity];
  return (
    <li className="py-5">
      <MarginNote level={level} />
      <h3 className="mt-1 font-semibold leading-snug text-ink">
        {f.matchedText ? (
          <>
            <Marker level={level} silent>
              {f.matchedText}
            </Marker>{" "}
          </>
        ) : null}
        {f.title}
      </h3>
      <p className="mt-1.5 text-body leading-relaxed text-ink-soft">{f.explanation}</p>
      <p className="mt-1.5 text-body leading-relaxed">
        <span className="font-semibold">Düzeltme: </span>
        {f.suggestion}
      </p>
      <Source f={f} />
    </li>
  );
}

function Result({ state, full }: { state: Extract<QuickCheckState, { status: "done" }>; full: boolean }) {
  const top = state.findings[0];
  const rest = state.findings.length - 1 + state.hiddenCount;
  return (
    <section aria-label="Kontrol sonucu" className="mt-4 rounded-3xl border border-line bg-card">
      <div className="p-5 sm:p-6">
        <p className="text-lg leading-relaxed text-ink">
          <HighlightedText text={state.text} marks={state.marks} animate />
        </p>
        <dl className="mt-5 flex flex-wrap gap-x-8 gap-y-3">
          <div>
            <dt className="text-meta text-muted">{PLATFORM_SHORT[state.platform]} ret riski (metin)</dt>
            <dd className="mt-1 flex items-center gap-2.5">
              <span className="font-mono text-2xl tabular text-ink">{state.platformScore}</span>
              <LevelPill level={state.platformLevel} />
            </dd>
          </div>
          <div>
            <dt className="text-meta text-muted">Türk mevzuatı riski</dt>
            <dd className="mt-1 flex items-center gap-2.5">
              <span className="font-mono text-2xl tabular text-ink">{state.legalCount}</span>
              <LevelPill level={state.legalLevel} />
            </dd>
          </div>
        </dl>
      </div>

      {!top ? (
        <p className="border-t border-line p-5 text-body leading-relaxed text-ink-soft sm:px-6">
          Kural kartlarıyla eşleşen bir ifade bulunmadı. Bu, reklamın onaylanacağı anlamına gelmez; görsel, hedefleme ve açılış sayfası ayrıca incelenir.
        </p>
      ) : full ? (
        <div className="border-t border-line px-5 sm:px-6">
          <h2 className="pt-5 font-semibold text-ink">Bulgular</h2>
          <ul className="divide-y divide-line">
            {state.findings.map((f, i) => (
              <Finding key={i} f={f} />
            ))}
          </ul>
          {state.hiddenCount ? <p className="pb-5 text-small text-ink-soft">{state.hiddenCount} bulgu daha var; tam raporda görünür.</p> : null}
        </div>
      ) : (
        <div className="border-t border-line px-5 sm:px-6">
          <h2 className="pt-5 text-small font-semibold text-ink-soft">Önce bunu düzelt</h2>
          <ul>
            <Finding f={top} />
          </ul>
        </div>
      )}

      <div className="border-t border-line p-5 sm:p-6">
        <h2 className="text-small font-semibold text-risk-low">Güvenli metin önerisi</h2>
        <p className="mt-1.5 text-lg leading-relaxed text-ink">{state.safeText}</p>
        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2">
          <Link href="/kayit" className={buttonClass("primary")}>
            Ücretsiz hesap aç
          </Link>
          <p className="max-w-sm text-small text-ink-soft">
            {!full && rest > 0 ? `${rest} bulgu daha var. ` : ""}Görsel, video ve açılış sayfası kontrolü hesapla yapılır; ilk 3 analiz ücretsiz.
          </p>
        </div>
      </div>
      <p className="border-t border-line px-5 py-4 text-meta text-muted sm:px-6">
        Risk değerlendirmesidir, hukuki görüş değildir. Reklamın onaylanacağını ya da reddedileceğini garanti etmez.
        <span className="sr-only"> En yüksek düzey: {top ? MARK_LABEL[MARK_OF[top.severity]] : "bulgu yok"}.</span>
      </p>
    </section>
  );
}
