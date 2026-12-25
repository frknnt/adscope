"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Dialog } from "@/components/interactive";
import { Button, Field, inputClass, selectClass } from "@/components/ui";
import type { BrandReference, ReferenceRole } from "@/lib/data/types";
import { REF_ROLES } from "@/lib/genai/prompt";
import { UploadField } from "../araclar/upload-field";

const ROLE = Object.fromEntries(REF_ROLES.map((r) => [r.id, r.label]));

/** Reference photos of one brand: saved once with a role, then picked in Yapay zekâ görseli and videosu. */
export function ReferencesDialogButton({ brandId, brandName, references }: { brandId: string; brandName: string; references: BrandReference[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [name, setName] = useState("");
  const [role, setRole] = useState<ReferenceRole>("urun");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send(url: string, init: RequestInit) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(url, init);
      const body = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string };
      if (!body.ok) setError(body.message ?? "İşlem tamamlanamadı. Yeniden dene.");
      else router.refresh();
      return Boolean(body.ok);
    } catch {
      setError("Bağlantı kurulamadı. Yeniden dene.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function add() {
    if (!file) return setError("Bir fotoğraf seç.");
    const data = new FormData();
    data.set("image", file);
    data.set("brandId", brandId);
    data.set("name", name);
    data.set("role", role);
    data.set("consent", role === "kisi" && consent ? "1" : "0");
    if (await send("/api/brand-references", { method: "POST", body: data })) {
      setFile(null);
      setName("");
      setConsent(false);
    }
  }

  return (
    <>
      <Button type="button" variant="quiet" className="h-10 px-3" onClick={() => setOpen(true)}>
        Fotoğraflar ({references.length})<span className="sr-only">: {brandName}</span>
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title={`${brandName}: kayıtlı fotoğraflar`} wide>
        <div className="max-h-[70dvh] overflow-y-auto pr-1">
          <p className="text-small">Ürün, kişi, stil ve sahne fotoğraflarını bir kez kaydet; yapay zekâ görseli ve videosu üretirken yeniden yüklemeden seç. En fazla 20 fotoğraf.</p>
          {references.length ? (
            <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {references.map((r) => (
                <li key={r.id} className="overflow-hidden rounded-xl border border-line">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/api/brand-references/${r.id}`} alt="" className="aspect-square w-full bg-paper-2 object-cover" />
                  <div className="flex items-center justify-between gap-2 px-3 py-1.5">
                    <span className="min-w-0 text-small">
                      <span className="block truncate font-semibold text-ink">{r.name}</span>
                      <span className="block text-meta text-muted">{ROLE[r.role]}</span>
                    </span>
                    <button type="button" disabled={busy} onClick={() => void send(`/api/brand-references/${r.id}`, { method: "DELETE" })} className="min-h-11 px-1 text-small font-semibold text-risk-high">
                      Sil<span className="sr-only">: {r.name}</span>
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          ) : null}
          <form
            className="mt-5 grid gap-4 border-t border-line pt-5"
            onSubmit={(e) => {
              e.preventDefault();
              void add();
            }}
          >
            <UploadField
              id={`ref-dosya-${brandId}`}
              label="Fotoğraf seç"
              file={file}
              onFile={(f, err) => {
                setFile(f);
                setError(err);
              }}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Fotoğrafın adı" htmlFor={`ref-ad-${brandId}`}>
                <input id={`ref-ad-${brandId}`} value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={60} className={inputClass} placeholder="ör. Mavi şişe, önden" />
              </Field>
              <Field label="Ne için kullanılacak?" htmlFor={`ref-rol-${brandId}`} hint={REF_ROLES.find((r) => r.id === role)!.hint}>
                <select id={`ref-rol-${brandId}`} value={role} onChange={(e) => setRole(e.target.value as ReferenceRole)} className={selectClass}>
                  {REF_ROLES.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
                </select>
              </Field>
            </div>
            {role === "kisi" ? (
              <label className="flex min-h-11 cursor-pointer items-start gap-3 text-small text-ink">
                <input type="checkbox" required checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1 h-5 w-5 accent-ink" />
                <span>
                  Fotoğraftaki kişi yetişkin; görüntüsünün bu markanın reklamlarında ve yapay zekâ ile üretilen görsellerde kullanılmasına açık rıza verdi.
                  <span className="mt-1 block text-meta text-muted">Yazılı izni sakla. Kişi iznini geri alırsa fotoğrafı buradan sil. Fotoğraf yalnızca üretimde seçtiğinde Google Gemini API&apos;ye gönderilir.</span>
                </span>
              </label>
            ) : null}
            {error ? <p role="alert" className="text-small font-medium text-risk-high">{error}</p> : null}
            <Button type="submit" variant="accent" disabled={busy || !file} className="w-full sm:w-auto sm:justify-self-start">{busy ? "Kaydediliyor…" : "Fotoğrafı kaydet"}</Button>
          </form>
        </div>
        <div className="mt-4 flex justify-end">
          <Button type="button" variant="quiet" onClick={() => setOpen(false)}>Kapat</Button>
        </div>
      </Dialog>
    </>
  );
}
