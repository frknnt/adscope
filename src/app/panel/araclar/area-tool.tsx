"use client";

import { useEffect, useRef, useState } from "react";
import { inputClass } from "@/components/ui";
import { EXPAND_POSITIONS, IMAGE_ASPECTS, IMAGE_SIZES, unitPrice, type ExpandPosition, type ImageAspect, type ImageSize } from "@/lib/genai/costs";
import { AreaCanvas, type AreaHandle } from "./area-canvas";
import { fitUpload, ownPicture } from "./files";
import { GenResults, GenSubmit, Options } from "./gen-results";
import { UploadField } from "./upload-field";
import { useGenai } from "./use-genai";

/** Picture the tool opens with: an own generation or the creative of a report. */
export type AreaSource = { href: string; name: string } | null;

/** "Bölgesel düzenleme" (mark an area, say what changes) and "Tuval genişletme" (grow to another ratio). */
export function AreaTool({ op, balance, source, findings = [], resume }: { op: "ai_edit" | "ai_expand"; balance: number; source: AreaSource; /** Notes of the report about the picture. */ findings?: { title: string; suggestion: string }[]; resume: string | null }) {
  const edit = op === "ai_edit";
  const gen = useGenai(resume);
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(Boolean(source));
  const [text, setText] = useState("");
  const [marked, setMarked] = useState(false);
  const [aspect, setAspect] = useState<ImageAspect>("9:16");
  const [position, setPosition] = useState<ExpandPosition>("orta");
  const [size, setSize] = useState<ImageSize>("1K");
  const [requestId, setRequestId] = useState(() => crypto.randomUUID());
  const area = useRef<AreaHandle>(null);
  const fresh = () => setRequestId(crypto.randomUUID());
  const { setError } = gen;

  useEffect(() => {
    if (!source) return;
    let live = true;
    void ownPicture(source.href, source.name).then((f) => {
      if (!live) return;
      setFile(f);
      setLoading(false);
      if (!f) setError("Görsel açılamadı. Dosyayı bilgisayarından seçebilirsin.");
    });
    return () => {
      live = false;
    };
    // Only when another picture is opened; the object itself is new on every server render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [source?.href]);

  useEffect(() => {
    if (!file) return;
    const u = URL.createObjectURL(file);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- object URL tied to the selected file
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);

  async function submit() {
    if (!file) return;
    const upload = await fitUpload(file);
    if (!upload) return setError("Görsel okunamadı. Başka bir dosyayla dene.");
    const data = new FormData();
    data.set("op", op);
    data.set("requestId", requestId);
    data.set("image", upload);
    data.set("description", text);
    data.set("size", size);
    if (edit) {
      const mask = await area.current?.mask();
      if (!mask) return setError("Önce değişecek alanı işaretle.");
      data.set("mask", new File([mask], "alan.png", { type: "image/png" }));
    } else {
      data.set("aspect", aspect);
      data.set("position", position);
    }
    if (await gen.start(data)) fresh();
  }

  const cost = unitPrice(op, { size }).credits;
  return (
    <div className="mt-4 grid grid-cols-[minmax(0,1fr)] items-start gap-6 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
      <p className="rounded-xl bg-risk-mid-tint px-4 py-3 text-small text-ink xl:col-span-2">
        {edit
          ? "İşaretlemediğin yerler senin fotoğrafından piksel piksel geri konur; yalnızca seçtiğin alan değişir. Ürünü olduğundan iyi gösteren bir düzeltme tüketiciyi yanıltabilir: kusuru gizleme, etiketi ya da içeriği değiştirme."
          : "Fotoğrafın olduğu gibi kalır; yalnızca çevresine yeni alan eklenir (birleşme çizgisindeki ince şerit yumuşatılır). Eklenen alan gerçek bir çekim değildir; yayından önce kontrol et."}
      </p>
      <form
        className="grid gap-4 rounded-2xl border border-line bg-card p-4 sm:p-5"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        {file && url && edit ? (
          <AreaCanvas key={url} src={url} handle={area} onMarked={setMarked} onDraw={fresh} />
        ) : file && url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt="Genişletilecek görsel" className="mx-auto max-h-[45vh] max-w-full rounded-2xl border border-line bg-paper-2 object-contain" />
        ) : loading ? (
          <p role="status" className="text-small text-ink-soft">Görsel açılıyor…</p>
        ) : null}
        <UploadField
          id={`yukle-${op}`}
          label="Görsel seç"
          file={file}
          onFile={(f, err) => {
            if (f || err) setFile(f);
            setMarked(false);
            setError(err);
            fresh();
          }}
        />
        {findings.length ? (
          <div className="rounded-xl border border-line px-4 py-3">
            <p className="text-small font-semibold text-ink">Raporun görselle ilgili notları</p>
            <ul className="mt-1 grid gap-2">
              {findings.map((f) => (
                <li key={`${f.title}-${f.suggestion}`} className="text-small text-ink-soft">
                  <span className="font-medium text-ink">{f.title}.</span> {f.suggestion}{" "}
                  <button
                    type="button"
                    onClick={() => {
                      setText([...f.suggestion].slice(0, 400).join(""));
                      fresh();
                    }}
                    className="min-h-11 font-semibold text-accent"
                  >
                    Açıklamaya yaz<span className="sr-only">: {f.title}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        {edit ? null : (
          <>
            <Options name="aspect" legend="Yeni oran" options={IMAGE_ASPECTS} value={aspect} onChange={(v) => { setAspect(v as ImageAspect); fresh(); }} columns="grid-cols-2 sm:grid-cols-3" />
            <Options name="position" legend="Fotoğraf nerede kalsın?" options={EXPAND_POSITIONS} value={position} onChange={(v) => { setPosition(v as ExpandPosition); fresh(); }} columns="grid-cols-1 sm:grid-cols-3" />
          </>
        )}
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`aciklama-${op}`} className="text-sm font-semibold text-ink">{edit ? "Seçtiğin alanda ne değişsin?" : "Yeni alanda ne olsun? (isteğe bağlı)"}</label>
          <textarea
            id={`aciklama-${op}`}
            required={edit}
            minLength={edit ? 5 : undefined}
            maxLength={400}
            rows={3}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              fresh();
            }}
            className={inputClass}
            placeholder={edit ? "ör. İndirim rozetini kaldır, yerine arka planın devamı gelsin" : "ör. Ahşap masa ve bulanık mutfak devam etsin"}
          />
        </div>
        <Options name="size" legend="Çözünürlük" options={IMAGE_SIZES.slice(0, 2).map((s) => ({ id: s.id, label: s.label, hint: `${s.hint}, ${s.credits} kredi` }))} value={size} onChange={(v) => { setSize(v as ImageSize); fresh(); }} columns="grid-cols-1 sm:grid-cols-2" hint="Büyük fotoğraflarda yüksek çözünürlük, yeni alanın fotoğrafla aynı netlikte görünmesini sağlar." />
        <p className="text-meta text-muted">Görsel ve açıklama, dosya bilgileri silinerek Google Gemini API&apos;ye gönderilir; ad, e-posta ya da hesap bilgisi gönderilmez.</p>
        <GenSubmit label={edit ? "Seçili alanı değiştir" : "Tuvali genişlet"} busyLabel="Çalışıyor…" busy="Görsel hazırlanıyor, yarım dakika kadar sürebilir." waiting={gen.waiting} elapsed={gen.elapsed} cost={cost} balance={balance} disabled={!file || (edit && !marked)} error={gen.error} />
      </form>
      {gen.result ? <GenResults result={gen.result} op={op} /> : <p className="rounded-2xl border border-dashed border-line-strong px-6 py-12 text-center text-small text-ink-soft">Sonuç burada görünür. İlk görselin değişmeden kalır.</p>}
    </div>
  );
}
