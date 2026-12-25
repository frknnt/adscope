"use client";

import Link from "next/link";
import { useActionState, useMemo, useState, useTransition } from "react";
import { IconExternal, IconTrash } from "@/components/icons";
import { Dialog } from "@/components/interactive";
import { formatDateTr } from "@/components/rule-status";
import { buttonClass, Field, inputClass, selectClass } from "@/components/ui";
import type { InspirationPin } from "@/lib/data/types";
import { BRIEF_LABEL, BRIEF_MAX, briefHref, type Brief } from "@/lib/inspiration/brief";
import { PIN_PLATFORM_LABEL } from "@/lib/inspiration/link";
import { briefAction, deletePinAction, updatePinAction, type PinState } from "./actions";

export type BoardPin = InspirationPin & { countryLabel: string | null; signal: { red: number; yellow: number } | null };
type BrandOpt = { id: string; name: string };
type AudienceOpt = { id: string; brandId: string; name: string };

const idle: PinState = { status: "idle" };
const host = (u: string) => new URL(u).hostname.replace(/^www\./, "");
const nameOf = (p: BoardPin) => p.pageName || (p.sourceUrl ? host(p.sourceUrl) : "Sayfa adı yok");

function EditForm({ pin, folders, onDone }: { pin: BoardPin; folders: string[]; onDone: () => void }) {
  const [state, action, pending] = useActionState(async (prev: PinState, form: FormData) => {
    const r = await updatePinAction(prev, form);
    if (r.status === "saved") onDone();
    return r;
  }, idle);
  return (
    <form action={action} className="mt-3 grid gap-3 rounded-xl bg-paper-2 p-4 sm:grid-cols-2">
      <input type="hidden" name="id" value={pin.id} />
      <div className="sm:col-span-2">
        <Field label="Notun" htmlFor={`not-${pin.id}`} hint="Neyi beğendin? Brif bu nottan yazılır.">
          <textarea id={`not-${pin.id}`} name="note" rows={2} maxLength={300} defaultValue={pin.note} className={inputClass} />
        </Field>
      </div>
      <Field label="Klasör" htmlFor={`klasor-${pin.id}`}>
        <input id={`klasor-${pin.id}`} name="folder" list={`klasorler-${pin.id}`} maxLength={60} defaultValue={pin.folder} className={inputClass} />
      </Field>
      <datalist id={`klasorler-${pin.id}`}>{folders.map((f) => <option key={f} value={f} />)}</datalist>
      <Field label="Etiketler" htmlFor={`etiket-${pin.id}`} hint="Virgülle ayır, en fazla 8.">
        <input id={`etiket-${pin.id}`} name="tags" maxLength={400} defaultValue={pin.tags.join(", ")} className={inputClass} />
      </Field>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <button type="submit" disabled={pending} className={buttonClass("primary")}>{pending ? "Kaydediliyor" : "Kaydet"}</button>
        <button type="button" onClick={onDone} className={buttonClass("ghost")}>Vazgeç</button>
        {state.status === "error" ? <p role="alert" className="text-small text-risk-high">{state.message}</p> : null}
      </div>
    </form>
  );
}

function Row({ pin, selected, onSelect, folders }: { pin: BoardPin; selected: boolean; onSelect: (on: boolean) => void; folders: string[] }) {
  const [editing, setEditing] = useState(false);
  const name = nameOf(pin);
  const href = pin.sourceUrl ?? `https://www.facebook.com/ads/library/?id=${pin.adArchiveId}`;
  return (
    <li className="grid grid-cols-[1.25rem_1fr] gap-x-3 border-t border-line py-4">
      <input type="checkbox" checked={selected} onChange={(e) => onSelect(e.target.checked)} aria-label={`${name} kaydını brif için seç`} className="mt-1 size-5 accent-ink" />
      <div className="min-w-0">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <p className="min-w-0 break-words font-semibold">{name}</p>
          <p className="text-meta text-muted">
            {PIN_PLATFORM_LABEL[pin.platform]}
            {pin.countryLabel ? `, ${pin.countryLabel}` : ""}, {formatDateTr(pin.createdAt)}
          </p>
        </div>
        {pin.note ? <p className="mt-1 whitespace-pre-line text-body">{pin.note}</p> : <p className="mt-1 text-small text-muted">Not eklenmemiş.</p>}
        {pin.folder || pin.tags.length ? (
          <p className="mt-1.5 text-small text-ink-soft">
            {pin.folder ? <span className="font-semibold">{pin.folder}</span> : null}
            {pin.folder && pin.tags.length ? ": " : ""}
            {pin.tags.join(", ")}
          </p>
        ) : null}
        {pin.title || pin.body ? (
          <details className="mt-2">
            <summary className="w-fit cursor-pointer py-1 text-small font-semibold">Reklamın metni</summary>
            <blockquote className="mt-1 max-w-3xl border-t border-line pt-2 text-small text-ink-soft">
              {pin.title ? <p className="font-semibold">{pin.title}</p> : null}
              <p className="whitespace-pre-line">{pin.body}</p>
              {pin.signal && (pin.signal.red || pin.signal.yellow) ? (
                <p className="mt-2 font-semibold text-ink">
                  AdScope sinyali: {[pin.signal.red ? `${pin.signal.red} kırmızı` : "", pin.signal.yellow ? `${pin.signal.yellow} sarı` : ""].filter(Boolean).join(", ")} bayrak
                </p>
              ) : (
                <p className="mt-2">AdScope kural setinde eşleşme yok.</p>
              )}
            </blockquote>
          </details>
        ) : null}
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-small font-semibold">
          <a href={href} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex min-h-9 items-center gap-1">
            {pin.sourceUrl ? "Bağlantıyı aç" : "Kütüphanede aç"} <IconExternal className="size-3.5" aria-hidden />
            <span className="sr-only">(yeni sekmede açılır)</span>
          </a>
          <button type="button" onClick={() => setEditing((v) => !v)} aria-expanded={editing} className="min-h-9 underline underline-offset-4">Notu ve klasörü düzenle</button>
          <Link href="/panel/yeni#platform=meta&kaynak=ilham" className="inline-flex min-h-9 items-center">
            Benzerini kontrol et<span className="sr-only"> (kendi metninle)</span>
          </Link>
          <form action={deletePinAction}>
            <input type="hidden" name="id" value={pin.id} />
            <button type="submit" className="inline-flex min-h-9 items-center gap-1 text-risk-high" aria-label={`${name} kaydını panodan kaldır`}>
              <IconTrash className="size-4" aria-hidden /> Kaldır
            </button>
          </form>
        </div>
        {editing ? <EditForm pin={pin} folders={folders} onDone={() => setEditing(false)} /> : null}
      </div>
    </li>
  );
}

function BriefDialog({ pins, brands, audiences, initialBrand, onClose }: { pins: BoardPin[]; brands: BrandOpt[]; audiences: AudienceOpt[]; initialBrand: string; onClose: () => void }) {
  const [brandId, setBrandId] = useState(initialBrand);
  const [audienceId, setAudienceId] = useState("");
  const [result, setResult] = useState<{ brief: Brief; source: "ai" | "template" } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const own = audiences.filter((a) => a.brandId === brandId);
  const make = () =>
    start(async () => {
      setError(null);
      const r = await briefAction({ pinIds: pins.map((p) => p.id), brandId, audienceId });
      if (r.ok) setResult({ brief: r.brief, source: r.source });
      else setError(r.error);
    });
  return (
    <Dialog
      open
      wide
      onClose={onClose}
      title="Brif oluştur"
      footer={
        result ? (
          <Link href={briefHref(result.brief, brandId, audienceId)} className={buttonClass("accent")}>Kampanya paketine gönder</Link>
        ) : (
          <button type="button" onClick={make} disabled={pending} className={buttonClass("accent")}>{pending ? "Yazılıyor" : "Brifi yaz"}</button>
        )
      }
    >
      <div className="grid gap-4">
        <p className="text-small text-ink-soft">
          {pins.length} kayıttaki notlarından ve seçtiğin markadan kısa bir brif yazılır. Kaydettiğin reklamların metni brife girmez.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Marka" htmlFor="brif-marka">
            <select id="brif-marka" value={brandId} onChange={(e) => { setBrandId(e.target.value); setAudienceId(""); setResult(null); }} className={selectClass}>
              <option value="">Markasız</option>
              {brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </Field>
          <Field label="Hedef kitle" htmlFor="brif-kitle">
            <select id="brif-kitle" value={audienceId} disabled={!own.length} onChange={(e) => { setAudienceId(e.target.value); setResult(null); }} className={selectClass}>
              <option value="">Markanın genel kitlesi</option>
              {own.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </Field>
        </div>
        {error ? <p role="alert" className="text-small font-semibold text-risk-high">{error}</p> : null}
        {result ? (
          <div className="grid gap-3" role="group" aria-label="Brif">
            {(["angle", "hook", "audience"] as const).map((k) => (
              <Field key={k} label={BRIEF_LABEL[k]} htmlFor={`brif-${k}`}>
                <textarea id={`brif-${k}`} rows={k === "angle" ? 3 : 2} maxLength={BRIEF_MAX[k]} value={result.brief[k]} onChange={(e) => setResult({ ...result, brief: { ...result.brief, [k]: e.target.value } })} className={inputClass} />
              </Field>
            ))}
            <p className="text-small text-muted">{result.source === "ai" ? "Yapay zekâ yazdı." : "Notlarından şablonla hazırlandı."} Göndermeden önce düzenleyebilirsin.</p>
          </div>
        ) : null}
      </div>
    </Dialog>
  );
}

/** The saved cards with folder and tag filters; chosen cards become a brief. */
export function PinBoard({ pins, brands, audiences, activeBrand }: { pins: BoardPin[]; brands: BrandOpt[]; audiences: AudienceOpt[]; activeBrand: string }) {
  const [folder, setFolder] = useState("");
  const [tag, setTag] = useState("");
  const [chosen, setChosen] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  const folders = useMemo(() => [...new Set(pins.map((p) => p.folder).filter(Boolean))].sort((a, b) => a.localeCompare(b, "tr")), [pins]);
  const tags = useMemo(() => [...new Set(pins.flatMap((p) => p.tags))].sort((a, b) => a.localeCompare(b, "tr")), [pins]);
  const shown = pins.filter((p) => (!folder || p.folder === folder) && (!tag || p.tags.includes(tag)));
  const selected = pins.filter((p) => chosen.includes(p.id));

  return (
    <>
      <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap gap-3">
          {folders.length ? (
            <label className="grid gap-1 text-small font-semibold">
              Klasör
              <select value={folder} onChange={(e) => setFolder(e.target.value)} className={`${selectClass} min-w-44`}>
                <option value="">Tümü</option>
                {folders.map((f) => <option key={f}>{f}</option>)}
              </select>
            </label>
          ) : null}
          {tags.length ? (
            <label className="grid gap-1 text-small font-semibold">
              Etiket
              <select value={tag} onChange={(e) => setTag(e.target.value)} className={`${selectClass} min-w-44`}>
                <option value="">Tümü</option>
                {tags.map((t) => <option key={t}>{t}</option>)}
              </select>
            </label>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-small text-ink-soft" aria-live="polite">{selected.length ? `${selected.length} kayıt seçili` : "Brif için kayıt seç"}</p>
          <button type="button" disabled={!selected.length} onClick={() => setOpen(true)} className={buttonClass("primary")}>Brif oluştur</button>
        </div>
      </div>
      {shown.length ? (
        <ul className="mt-4 border-b border-line">
          {shown.map((p) => (
            <Row key={p.id} pin={p} folders={folders} selected={chosen.includes(p.id)} onSelect={(on) => setChosen((c) => (on ? [...c, p.id] : c.filter((x) => x !== p.id)))} />
          ))}
        </ul>
      ) : (
        <p className="mt-4 text-ink-soft">Bu klasör ve etikette kayıt yok.</p>
      )}
      {open ? <BriefDialog pins={selected} brands={brands} audiences={audiences} initialBrand={brands.some((b) => b.id === activeBrand) ? activeBrand : ""} onClose={() => setOpen(false)} /> : null}
    </>
  );
}
