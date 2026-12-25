"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { handOffFile } from "@/lib/panel/handoff";
import type { GenaiState } from "@/lib/genai/jobs";
import { ownPicture } from "./files";

type Done = Extract<GenaiState, { status: "done" }>;
const action = "flex min-h-11 items-center justify-center px-2 text-center text-small font-semibold";

/** Opens Yeni analiz with one of the user's own pictures already chosen. */
export function CheckButton({ href, name, className = action, children = "Kontrol et" }: { href: string; name: string; className?: string; children?: ReactNode }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      className={className}
      onClick={async () => {
        setBusy(true);
        const file = await ownPicture(href, name);
        setBusy(false);
        if (!file) return setFailed(true);
        handOffFile(file);
        router.push("/panel/yeni");
      }}
    >
      {failed ? "Görsel açılamadı" : busy ? "Açılıyor…" : children}
      <span className="sr-only">: {name}</span>
    </button>
  );
}

/** Finished pictures or video of a tool, in their real ratio, with the next steps. */
export function GenResults({ result, op, note, extra }: { result: Done; op: string; note?: ReactNode; extra?: ReactNode }) {
  return (
    <section aria-labelledby={`sonuc-${op}`}>
      <h3 id={`sonuc-${op}`} className="text-lg font-bold">Sonuçlar</h3>
      <p className="text-small text-muted">
        {result.charged} kredi düştü.{result.partial ? " İstenen sonuçların bir kısmı üretilemedi; yalnızca gelenler için kredi düştü." : ""} Dosyalar 90 gün boyunca <Link href="/panel/uretimlerim">Üretimlerim</Link> sayfasında durur.
      </p>
      {note}
      <ul className={`mt-3 grid gap-4 ${result.files.length > 1 ? "grid-cols-2" : "max-w-md"}`}>
        {result.files.map((r, i) => {
          const video = r.mime === "video/mp4";
          return (
            <li key={r.href} className="overflow-hidden rounded-2xl border border-line bg-card">
              {video ? (
                <video src={r.href} controls playsInline muted className="w-full bg-ink" aria-label={`Üretilen video ${i + 1}`} />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={r.href} alt={`Üretilen görsel ${i + 1}`} className="w-full bg-paper-2 object-contain" />
              )}
              <div className={`grid border-t border-line ${video ? "" : "grid-cols-1 sm:grid-cols-3"}`}>
                <a href={r.href} download={r.name} className={action}>
                  İndir<span className="sr-only">: sonuç {i + 1}</span>
                </a>
                {video ? null : (
                  <>
                    <CheckButton href={r.href} name={r.name} />
                    <Link href={`/panel/araclar?arac=duzenle&uretim=${result.id}&dosya=${i}`} className={action}>
                      Düzelt<span className="sr-only">: sonuç {i + 1}</span>
                    </Link>
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      {extra}
    </section>
  );
}

/** Shared bottom of every AI form: button, waiting text, credit note and error. */
export function GenSubmit({ label, busyLabel, busy, waiting, elapsed, cost, balance, disabled, error }: { label: string; busyLabel: string; busy: string; waiting: boolean; elapsed: number; cost: number; balance: number; disabled?: boolean; error: string | null }) {
  const noCredit = balance < cost;
  return (
    <>
      <button type="submit" disabled={waiting || noCredit || disabled} className="inline-flex h-11 w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-ink px-5 text-body font-semibold text-paper transition-[background,opacity] duration-150 hover:bg-ink-2 disabled:cursor-not-allowed disabled:opacity-55 sm:w-auto">
        {waiting ? `${busyLabel} ${elapsed} sn` : `${label} · ${cost} kredi`}
      </button>
      {waiting ? (
        <p role="status" className="text-small text-ink-soft">
          {busy} Sayfayı kapatabilirsin; üretim sürer ve sonuç <Link href="/panel/uretimlerim">Üretimlerim</Link> sayfasına gelir.
        </p>
      ) : null}
      {noCredit ? (
        <p className="text-small text-risk-high">
          Bu işlem {cost} kredi; bakiyen {balance}. <Link href="/panel/krediler">Krediler</Link> sayfasından paket alabilirsin.
        </p>
      ) : (
        <p className="text-meta text-muted">Kredi yalnızca gelen sonuçlar için ve sonuç hazır olunca düşer.</p>
      )}
      {error ? <p role="alert" className="rounded-xl bg-risk-high-tint px-4 py-3 text-body font-medium text-risk-high">{error}</p> : null}
    </>
  );
}

/** Radio group drawn as cards; the shared look of every option in these forms. */
export function Options({ name, legend, options, value, onChange, defaultValue, columns = "grid-cols-2 sm:grid-cols-4", hint }: {
  name: string;
  legend: string;
  options: readonly { id: string; label: string; hint?: string }[];
  value?: string;
  onChange?: (id: string) => void;
  defaultValue?: string;
  columns?: string;
  hint?: string;
}) {
  return (
    <fieldset>
      <legend className="text-small font-semibold text-ink">{legend}</legend>
      <div className={`mt-2 grid gap-2 ${columns}`}>
        {options.map((o, i) => (
          <label key={o.id} className="flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl border border-line px-2 py-1.5 text-center text-small font-semibold has-[:checked]:border-ink has-[:checked]:bg-paper-2">
            <input
              type="radio"
              name={name}
              value={o.id}
              {...(value === undefined ? { defaultChecked: defaultValue ? o.id === defaultValue : i === 0 } : { checked: o.id === value, onChange: () => onChange?.(o.id) })}
              className="accent-ink"
            />
            <span>
              {o.label}
              {o.hint ? <span className="block text-meta font-normal text-muted">{o.hint}</span> : null}
            </span>
          </label>
        ))}
      </div>
      {hint ? <p className="mt-1.5 text-meta text-muted">{hint}</p> : null}
    </fieldset>
  );
}
