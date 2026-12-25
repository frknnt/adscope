"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { buttonClass, selectClass } from "@/components/ui";
import { LANGUAGE_IDS, LANGUAGES, TRANSLATION_CREDIT_COST, TRANSLATION_NOTICE, type LanguageId, type LineField } from "@/lib/translate/languages";
import type { TranslatedLine, TranslationStored } from "@/lib/translate/service";
import { CopyButton } from "../forms";
import type { TranslateState } from "./translate-actions";

const GROUPS: { field: LineField; title: string }[] = [
  { field: "headline", title: "Başlıklar" },
  { field: "primaryText", title: "Ana metinler" },
  { field: "description", title: "Açıklamalar" },
  { field: "cta", title: "Harekete geçirici ifadeler" },
];

function Line({ line, language }: { line: TranslatedLine; language: LanguageId }) {
  const over = line.length > line.limit;
  return (
    <li className="flex items-start gap-3 py-3">
      <div className="min-w-0 flex-1">
        <p lang={language} dir={LANGUAGES[language].dir} className="text-body text-ink">{line.translation}</p>
        <p className="mt-1 text-meta text-muted">{line.text}</p>
        <p className={`mt-1 text-meta tabular ${over ? "font-semibold text-risk-high" : "text-muted"}`}>
          {line.length}/{line.limit}
          {over ? " · platform sınırını aşıyor, kısalt" : ""}
        </p>
        {line.issues.map((i) => (
          <p key={i.ruleId} className="mt-1 text-meta text-ink-soft">
            {i.level === "red" ? "Yüksek risk" : i.level === "yellow" ? "Dikkat" : "Bilgi"}: <Link href={`/kurallar#${i.ruleId}`}>{i.title}</Link>
          </p>
        ))}
      </div>
      <CopyButton text={line.translation} />
    </li>
  );
}

/**
 * "Başka dilde" (P14.3). `translations` are the ones already made for this copy; a new one is asked
 * for with `translate`, costs one credit and is charged only when it arrives.
 */
export function TranslateBox({
  translations,
  translate,
  enabled,
  balance,
  visual,
  onChange,
}: {
  translations: { id: string; stored: TranslationStored }[];
  translate: (language: LanguageId, requestId: string) => Promise<TranslateState>;
  enabled: boolean;
  balance: number;
  /** Address of the creative studio for the first translated headline, text and call to action. */
  visual?: { platform: string; brandId: string | null };
  onChange?: (t: { id: string; stored: TranslationStored } | null) => void;
}) {
  const router = useRouter();
  const [made, setMade] = useState(translations);
  const [language, setLanguage] = useState<LanguageId>(translations[0]?.stored.language ?? "en");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null);
  const [requestId, setRequestId] = useState(() => crypto.randomUUID());
  const current = made.find((t) => t.stored.language === language) ?? null;

  function pick(l: LanguageId) {
    setLanguage(l);
    setMessage(null);
    onChange?.(made.find((t) => t.stored.language === l) ?? null);
  }

  async function run() {
    setBusy(true);
    setMessage(null);
    const res = await translate(language, requestId).catch((): TranslateState => ({ ok: false, error: "Bağlantı kurulamadı. İnternet bağlantını kontrol edip yeniden dene." }));
    setBusy(false);
    if (!res.ok) return setMessage({ error: true, text: res.error });
    const t = { id: res.id, stored: res.stored };
    setMade((m) => [t, ...m.filter((x) => x.stored.language !== language)]);
    setRequestId(crypto.randomUUID());
    setMessage({ error: false, text: res.charged ? `${LANGUAGES[language].label} çeviri hazır. ${res.charged} kredi düştü.` : "Bu çeviri daha önce yapılmıştı; kredi düşmedi." });
    onChange?.(t);
    router.refresh();
  }

  const first = (f: LineField) => current?.stored.lines.find((l) => l.field === f && !l.issues.some((i) => i.level === "red"))?.translation ?? "";
  const ready = current && first("headline");
  return (
    <div className="grid gap-4">
      <p className="rounded-xl bg-risk-mid-tint px-4 py-3 text-small text-ink">{TRANSLATION_NOTICE} Yayından önce çeviriyi o dili bilen birine okut.</p>
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex min-w-40 flex-col gap-1.5">
          <label htmlFor="ceviri-dil" className="text-small font-semibold text-ink">Dil</label>
          <select id="ceviri-dil" value={language} disabled={busy} onChange={(e) => pick(e.target.value as LanguageId)} className={selectClass}>
            {LANGUAGE_IDS.map((l) => (
              <option key={l} value={l}>{LANGUAGES[l].label}{made.some((t) => t.stored.language === l) ? " (çevrildi)" : ""}</option>
            ))}
          </select>
        </div>
        {current ? null : (
          <button type="button" onClick={() => void run()} disabled={busy || !enabled || balance < TRANSLATION_CREDIT_COST} className={buttonClass("primary")}>
            {busy ? "Çevriliyor…" : `Çevir · ${TRANSLATION_CREDIT_COST} kredi`}
          </button>
        )}
        {ready && visual ? (
          <Link
            href={`/panel/uret?${new URLSearchParams({ sekme: "gorsel", dil: language, baslik: first("headline"), metin: first("primaryText"), cta: first("cta"), platform: visual.platform, ...(visual.brandId ? { marka: visual.brandId } : {}) }).toString()}#gorseller`}
            className="inline-flex h-11 items-center rounded-xl border border-line-strong bg-card px-5 font-semibold text-ink no-underline hover:border-ink"
          >
            Çeviriyle görsel yap
          </Link>
        ) : null}
      </div>
      {!enabled ? <p className="text-meta text-muted">Çeviri için gereken yapay zekâ bağlantısı bu ortamda kapalı.</p> : !current && balance < TRANSLATION_CREDIT_COST ? <p className="text-small text-risk-high">Çeviri 1 kredi; bakiyen {balance}. <Link href="/panel/krediler">Krediler</Link> sayfasından paket alabilirsin.</p> : null}
      {message ? <p role={message.error ? "alert" : "status"} className={`rounded-xl px-4 py-3 text-small font-medium ${message.error ? "bg-risk-high-tint text-risk-high" : "bg-risk-low-tint text-risk-low"}`}>{message.text}</p> : null}
      {current
        ? GROUPS.map((g) => {
            const lines = current.stored.lines.filter((l) => l.field === g.field);
            return lines.length ? (
              <details key={g.field} open={g.field === "headline"} className="border-t border-line pt-3">
                <summary className="min-h-11 cursor-pointer content-center font-semibold text-ink">{g.title} ({lines.length})</summary>
                <ul className="divide-y divide-line">{lines.map((l) => <Line key={l.id} line={l} language={language} />)}</ul>
              </details>
            ) : null;
          })
        : null}
    </div>
  );
}
