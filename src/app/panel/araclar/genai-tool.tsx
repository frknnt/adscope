"use client";

import Link from "next/link";
import { useState } from "react";
import { buttonClass, inputClass, selectClass } from "@/components/ui";
import type { BrandReference } from "@/lib/data/types";
import { IMAGE_SIZES, unitPrice, VIDEO_SECONDS, type ImageSize, type VideoSeconds } from "@/lib/genai/costs";
import { MANNEQUIN_NOTICE, MANNEQUIN_RULE_ID, MODEL_AGES, MODEL_BODIES, MODEL_LOOKS, MODEL_POSES, MODEL_SCENES } from "@/lib/genai/mannequin";
import { GenResults, GenSubmit, Options } from "./gen-results";
import { ReferencePicker } from "./reference-picker";
import { SceneIdeas } from "./scene-ideas";
import { UploadField } from "./upload-field";
import { useGenai } from "./use-genai";

type Op = "ai_image" | "ai_model" | "ai_video";

const COPY: Record<Op, { upload: string; uploadHint: string; placeholder: string; busy: string }> = {
  ai_image: {
    upload: "Ürün fotoğrafı ekle (isteğe bağlı)",
    uploadHint: "Eklersen ürün olduğu gibi korunur, sahne çevresine kurulur. JPG, PNG ya da WebP, en fazla 5 MB.",
    placeholder: "ör. Mermer tezgâhta sabah ışığında duran cam şişe, yanında taze nane yaprakları, sade ve ferah",
    busy: "Görseller üretiliyor, yarım dakika kadar sürebilir.",
  },
  ai_model: {
    upload: "Kıyafet fotoğrafı",
    uploadHint: "Düz zeminde, tek kıyafetin tamamı görünen bir fotoğraf en iyi sonucu verir. JPG, PNG ya da WebP, en fazla 5 MB.",
    placeholder: "",
    busy: "Mankenli görsel üretiliyor, yarım dakika kadar sürebilir.",
  },
  ai_video: {
    upload: "Başlangıç görseli ekle (isteğe bağlı)",
    uploadHint: "Video bu görselden başlar; ürün olduğu gibi korunur. JPG, PNG ya da WebP, en fazla 5 MB.",
    placeholder: "ör. Kamera ürüne yavaşça yaklaşıyor, arkada bulanık bir kafe, sıcak gün ışığı",
    busy: "Video üretiliyor. Bu birkaç dakika sürebilir.",
  },
};

/** Settings of an earlier generation, for "Yeniden üret". */
export interface GenaiInitial {
  description?: string;
  aspect?: string;
  size?: ImageSize;
  seconds?: VideoSeconds;
  count?: number;
  brandId?: string | null;
  referenceIds?: string[];
}

export function GenaiTool(props: {
  op: Op;
  maxResults: number;
  maxReferences: number;
  balance: number;
  aspects: { id: string; label: string }[];
  brands: { id: string; name: string }[];
  references: BrandReference[];
  activeBrand: string | null;
  resume: string | null;
  initial?: GenaiInitial;
}) {
  const { op, balance, initial } = props;
  const gen = useGenai(props.resume);
  const [file, setFile] = useState<File | null>(null);
  const [description, setDescription] = useState(initial?.description ?? "");
  // One picture first: the look is approved before the rest is paid for.
  const [count, setCount] = useState(Math.min(initial?.count ?? 1, props.maxResults));
  const [size, setSize] = useState<ImageSize>(initial?.size ?? "1K");
  const [seconds, setSeconds] = useState<VideoSeconds>(initial?.seconds ?? VIDEO_SECONDS[0]);
  const [aspect, setAspect] = useState(initial?.aspect && props.aspects.some((a) => a.id === initial.aspect) ? initial.aspect : props.aspects[0].id);
  const [brandId, setBrandId] = useState(initial?.brandId ?? props.activeBrand ?? "");
  const [refs, setRefs] = useState<string[]>(initial?.referenceIds?.filter((id) => props.references.some((r) => r.id === id)) ?? []);
  const [notice, setNotice] = useState(true);
  const [stamped, setStamped] = useState(true);
  const [requestId, setRequestId] = useState(() => crypto.randomUUID());
  /** What the shown result was made with, so "3 tane daha" repeats exactly that. */
  const [made, setMade] = useState<FormData | null>(null);
  const fresh = () => setRequestId(crypto.randomUUID());
  const unit = unitPrice(op, { size: op === "ai_image" ? size : undefined, seconds: op === "ai_video" ? seconds : undefined }).credits;
  const cost = unit * (op === "ai_video" ? 1 : count);
  // A video starts from one product or location photo; pictures take several photos with roles.
  const usable = props.references.filter((r) => r.brandId === brandId && (op === "ai_image" || (op === "ai_video" && (r.role === "urun" || r.role === "sahne"))));
  const maxRefs = Math.max(0, (op === "ai_video" ? 1 : props.maxReferences) - (file ? 1 : 0));
  const more = props.maxResults - 1;
  const moreCost = unit * more;

  function submit(form: HTMLFormElement) {
    const data = new FormData(form);
    if (file) data.set("image", file);
    else data.delete("image");
    data.set("op", op);
    data.set("requestId", requestId);
    data.set("aspect", aspect);
    data.set("brandId", brandId);
    data.set("referenceIds", refs.slice(0, maxRefs).join(","));
    if (op !== "ai_video") data.set("count", String(count));
    if (op === "ai_model") data.set("notice", notice ? "1" : "0");
    setMade(data);
    setStamped(notice);
    // After a dropped connection the same id is sent again, so a job that did start is not paid twice.
    void gen.start(data).then((accepted) => accepted && fresh());
  }

  function moreLikeThis(id: string) {
    const data = new FormData();
    for (const [k, v] of made!) data.set(k, v);
    data.set("requestId", crypto.randomUUID());
    data.set("count", String(more));
    data.set("from", "1");
    // The approved picture takes one reference place; a full set of references goes on without it.
    const used = (file ? 1 : 0) + String(made!.get("referenceIds") ?? "").split(",").filter(Boolean).length;
    if (used < props.maxReferences) data.set("approvedId", id);
    setMade(null);
    void gen.start(data);
  }

  return (
    <div className="mt-4 grid grid-cols-[minmax(0,1fr)] items-start gap-6 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
      <p className="rounded-xl xl:col-span-2 bg-risk-mid-tint px-4 py-3 text-small text-ink">
        {op === "ai_model" ? "Manken gerçek bir kişi değildir; bu araç yalnızca yetişkin manken üretir. İç giyim, mayo ve çocuk giysisi için kullanılamaz. " : ""}Üretilen {op === "ai_video" ? "video" : "görsel"} gerçek bir çekim değildir. Ürününün gerçeğinden farklı görünen (rengi, etiketi, içeriği, sonucu) bir kreatif tüketiciyi yanıltabilir. Yayından önce ürünle karşılaştır, reklam metnini Yeni analiz ile kontrol et ve gerçekçi insan içeriyorsa platformun yapay zekâ etiketini kullan.
      </p>
      <form
        className="grid gap-4 rounded-2xl border border-line bg-card p-4 sm:p-5"
        onSubmit={(e) => {
          e.preventDefault();
          submit(e.currentTarget);
        }}
        onChange={fresh}
      >
        {op === "ai_model" ? null : (
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`aciklama-${op}`} className="text-sm font-semibold text-ink">Ne görmek istiyorsun?</label>
            <textarea id={`aciklama-${op}`} name="description" required minLength={10} maxLength={600} rows={4} value={description} onChange={(e) => setDescription(e.target.value)} className={inputClass} placeholder={COPY[op].placeholder} />
            <p className="text-meta text-muted">Sahneyi, ışığı ve havayı anlat. Görsele yazı, fiyat, indirim ya da sağlık iddiası eklenmez; metni kreatif stüdyosunda ya da reklam aracında kendin ekle. Kişi adı, telefon ve adres gönderilmeden silinir.</p>
            <SceneIdeas note={description} medium={op === "ai_video" ? "video" : "image"} brandId={brandId || null} onPick={(scene) => {
                setDescription(scene);
                fresh();
              }} />
          </div>
        )}
        <UploadField
          id={`yukle-${op}`}
          label={COPY[op].upload}
          hint={COPY[op].uploadHint}
          file={file}
          onFile={(f, err) => {
            setFile(f);
            gen.setError(err);
            fresh();
          }}
        />
        {op !== "ai_model" && props.brands.length ? (
          <>
            <div className="flex flex-col gap-1.5">
              <label htmlFor={`marka-${op}`} className="text-sm font-semibold text-ink">Marka (isteğe bağlı)</label>
              <select
                id={`marka-${op}`}
                value={brandId}
                onChange={(e) => {
                  setBrandId(e.target.value);
                  setRefs([]);
                }}
                className={selectClass}
              >
                <option value="">Markasız</option>
                {props.brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </div>
            {brandId ? <ReferencePicker references={usable} selected={refs} onChange={setRefs} max={maxRefs} /> : null}
          </>
        ) : null}
        {op === "ai_model" ? (
          <>
            <Options name="look" legend="Manken" options={MODEL_LOOKS} />
            <Options name="age" legend="Yaş aralığı" options={MODEL_AGES} />
            <Options name="body" legend="Beden" options={MODEL_BODIES} />
            <Options name="pose" legend="Poz" options={MODEL_POSES} />
            <Options name="scene" legend="Sahne" options={MODEL_SCENES} />
          </>
        ) : null}
        <Options name="aspect" legend="Oran" options={props.aspects} value={aspect} onChange={setAspect} columns={props.aspects.length > 3 ? "grid-cols-2 sm:grid-cols-3" : props.aspects.length > 2 ? "grid-cols-3" : "grid-cols-2"} />
        {op === "ai_image" ? <Options name="size" legend="Çözünürlük" options={IMAGE_SIZES.map((s) => ({ id: s.id, label: s.label, hint: `${s.hint}, ${s.credits} kredi` }))} value={size} onChange={(v) => setSize(v as ImageSize)} columns="grid-cols-1 sm:grid-cols-3 xl:grid-cols-1 2xl:grid-cols-3" /> : null}
        {op === "ai_video" ? (
          <Options name="seconds" legend="Süre" options={VIDEO_SECONDS.map((s) => ({ id: String(s), label: `${s} saniye`, hint: `${unitPrice("ai_video", { seconds: s }).credits} kredi` }))} value={String(seconds)} onChange={(v) => setSeconds(Number(v) as VideoSeconds)} hint="Video 720p ve seslidir (yalnızca müzik ve ortam sesi istenir)." />
        ) : null}
        {op !== "ai_video" ? (
          <Options
            name="count"
            legend="Kaç görsel?"
            options={Array.from({ length: props.maxResults }, (_, i) => ({ id: String(i + 1), label: String(i + 1) }))}
            value={String(count)}
            onChange={(v) => setCount(Number(v))}
            columns="grid-cols-4"
            hint={op === "ai_image" ? "Önce bir görsel üret; beğenirsen aynı tarzda devamını istersin." : undefined}
          />
        ) : null}
        {op === "ai_model" ? (
          <label className="flex min-h-11 cursor-pointer items-start gap-3 text-small text-ink">
            <input type="checkbox" checked={notice} onChange={(e) => setNotice(e.target.checked)} className="mt-1 h-5 w-5 accent-ink" />
            <span>
              Görselin köşesine “{MANNEQUIN_NOTICE}” yaz.
              {notice ? null : <span className="mt-1 block text-risk-mid">Bildirimi kapatırsan aynı bilgiyi reklam metninde açıkça vermen gerekir.</span>}
            </span>
          </label>
        ) : null}
        <p className="text-meta text-muted">
          {op === "ai_model" ? "Fotoğraf ve yukarıdaki seçimler" : "Açıklama ve seçtiğin fotoğraflar"}, dosya bilgileri silinerek Google Gemini API&apos;ye gönderilir; ad, e-posta ya da hesap bilgisi gönderilmez. Google, ürettiği görsellere görünmez SynthID filigranı ekler.
        </p>
        <GenSubmit
          label={op === "ai_video" ? "Video üret" : `${count} görsel üret`}
          busyLabel="Üretiliyor…"
          busy={COPY[op].busy}
          waiting={gen.waiting}
          elapsed={gen.elapsed}
          cost={cost}
          balance={balance}
          disabled={op === "ai_model" && !file}
          error={gen.error}
        />
      </form>

      {gen.result ? (
        <GenResults
          result={gen.result}
          op={op}
          note={
            op === "ai_model" ? (
              <p className="mt-3 rounded-xl bg-risk-mid-tint px-4 py-3 text-small text-ink">
                <strong>{MANNEQUIN_NOTICE}.</strong> {stamped ? "Bildirim dosyanın köşesinde yer alıyor." : "Dosyada bildirim yok; reklam metninde belirt."} İnsandan ayırt edilemeyen yapay zekâ karakterinin reklamda açıkça belirtilmesi gerekir. <Link href={`/kurallar#${MANNEQUIN_RULE_ID}`}>Kural kartını oku</Link>. Kıyafetin rengini, desenini ve kesimini gerçek ürünle karşılaştır.
              </p>
            ) : null
          }
          extra={
            op === "ai_image" && made && gen.result.files.length === 1 ? (
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <button type="button" disabled={gen.waiting || balance < moreCost} onClick={() => moreLikeThis(gen.result!.id)} className={buttonClass("ghost")}>
                  Aynı tarzda {more} tane daha · {moreCost} kredi
                </button>
                <span className="text-meta text-muted">Işık ve renk bu görselden alınır, kompozisyon değişir.</span>
              </div>
            ) : null
          }
        />
      ) : (
        <p className="rounded-2xl border border-dashed border-line-strong px-6 py-12 text-center text-small text-ink-soft">{op === "ai_video" ? "Ürettiğin video" : "Ürettiğin görseller"} burada, gerçek oranında görünür.</p>
      )}
    </div>
  );
}
