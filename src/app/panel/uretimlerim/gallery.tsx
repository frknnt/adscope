"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useState, useTransition } from "react";
import { CheckButton } from "@/app/panel/araclar/gen-results";
import { IconDoc, IconDots, IconStar, IconVideo } from "@/components/icons";
import { Dialog, useToast } from "@/components/interactive";
import { Menu, type MenuItem } from "@/components/panel-client";
import { Button, inputClass } from "@/components/ui";
import type { GalleryItem } from "@/lib/panel/gallery";
import { deleteGenerationAction, updateGenerationAction } from "./actions";

const PAGE = 24;
const COMPARE_MAX = 4;
const dateFmt = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Istanbul" });
const day = (iso: string) => dateFmt.format(new Date(iso));
const picture = (i: GalleryItem) => i.files.findIndex((f) => f.mime.startsWith("image/"));

function Cover({ item }: { item: GalleryItem }) {
  const at = picture(item);
  if (at >= 0)
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={`${item.files[at].href}?boy=kucuk`} alt="" loading="lazy" className="size-full object-contain" />;
  if (item.type === "video" && item.files[0]) return <video src={item.files[0].href} preload="metadata" muted playsInline controls aria-label={item.title} className="size-full bg-ink object-contain" />;
  const Icon = item.type === "video" ? IconVideo : IconDoc;
  return (
    <span className="grid size-full place-items-center text-muted">
      <Icon className="size-8" />
    </span>
  );
}

/** Cards of the user's outputs: star, name, folder, compare, download and the next step for each. */
export function Gallery({ items, folders, canDelete }: { items: GalleryItem[]; folders: string[]; canDelete: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const listId = useId();
  const [shown, setShown] = useState(PAGE);
  const [picked, setPicked] = useState<string[]>([]);
  const [comparing, setComparing] = useState(false);
  const [editing, setEditing] = useState<GalleryItem | null>(null);
  const [removing, setRemoving] = useState<GalleryItem | null>(null);
  const [pending, start] = useTransition();
  const chosen = picked.flatMap((id) => items.find((i) => i.id === id) ?? []);

  const star = (i: GalleryItem) =>
    start(async () => {
      const r = await updateGenerationAction({ id: i.id, favorite: !i.favorite });
      if (!r.ok) toast(r.message ?? "Kaydedilemedi.", "error");
      router.refresh();
    });

  const menu = (i: GalleryItem): MenuItem[] => [
    { label: "Adlandır ve klasörle", onSelect: () => setEditing(i) },
    ...(i.again ? [{ label: "Yeniden üret", href: i.again }] : []),
    ...(picture(i) >= 0 ? [{ label: "Bir bölümünü düzelt", href: `/panel/araclar?arac=duzenle&uretim=${i.id}&dosya=${picture(i)}` }, { label: "Tuvali genişlet", href: `/panel/araclar?arac=genislet&uretim=${i.id}&dosya=${picture(i)}` }] : []),
    ...i.files.slice(0, 10).map((f, n) => ({ label: i.files.length > 1 ? `${n + 1}. dosyayı indir` : "İndir", href: f.href, download: true })),
    ...(canDelete ? [{ label: "Sil", danger: true, onSelect: () => setRemoving(i) }] : []),
  ];

  return (
    <div>
      {chosen.length ? (
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-card px-4 py-2">
          <p role="status" className="text-small font-semibold text-ink">{chosen.length} görsel seçildi (en fazla {COMPARE_MAX})</p>
          <Button type="button" variant="ghost" disabled={chosen.length < 2} onClick={() => setComparing(true)}>Yan yana karşılaştır</Button>
          <Button type="button" variant="quiet" onClick={() => setPicked([])}>Seçimi kaldır</Button>
        </div>
      ) : null}
      <ul className="mt-4 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4">
        {items.slice(0, shown).map((i) => {
          const at = picture(i);
          const on = picked.includes(i.id);
          return (
            <li key={i.id}>
              <article aria-label={i.title} className="flex h-full flex-col rounded-2xl border border-line bg-card">
                <div className="relative aspect-square overflow-hidden rounded-t-2xl bg-paper-2">
                  <Cover item={i} />
                  {i.files.length > 1 && at >= 0 ? <span className="absolute bottom-2 left-2 rounded-full bg-ink px-2 py-0.5 text-meta font-semibold text-paper">{i.files.length} dosya</span> : null}
                </div>
                <div className="flex flex-1 flex-col gap-1 p-3 sm:p-4">
                  <p className="text-meta text-muted">{i.kindLabel}</p>
                  <h2 className="line-clamp-2 text-small font-semibold text-ink">{i.title}</h2>
                  {i.folder ? <p className="text-meta text-ink-soft">Klasör: {i.folder}</p> : null}
                  <p className="mt-auto pt-1 text-meta text-muted">
                    <time dateTime={i.createdAt}>{day(i.createdAt)}</time> · {i.creditCost} kredi
                    <span className="block">{day(i.expiresAt)} tarihinde silinir</span>
                  </p>
                </div>
                <div className="flex flex-wrap items-center border-t border-line px-1">
                  <button type="button" aria-pressed={i.favorite} aria-label={`Favori: ${i.title}`} title={i.favorite ? "Favorilerden çıkar" : "Favorilere ekle"} disabled={pending} onClick={() => star(i)} className={`inline-flex size-11 items-center justify-center rounded-xl hover:bg-paper-2 ${i.favorite ? "text-accent" : "text-ink-soft"}`}>
                    <IconStar className="size-5" fill={i.favorite ? "currentColor" : "none"} />
                  </button>
                  {at >= 0 ? (
                    <label className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 px-1 text-meta text-ink-soft" title="Karşılaştırmak için seç">
                      <input type="checkbox" className="size-5 accent-[var(--color-accent)]" checked={on} disabled={!on && picked.length >= COMPARE_MAX} onChange={() => setPicked(on ? picked.filter((x) => x !== i.id) : [...picked, i.id])} aria-label={`Karşılaştırmak için seç: ${i.title}`} />
                      <span aria-hidden>Seç</span>
                    </label>
                  ) : null}
                  <span className="ml-auto">
                    <Menu label={`İşlemler: ${i.title}`} trigger={<IconDots className="size-5" />} items={menu(i)} />
                  </span>
                  {at >= 0 ? (
                    <CheckButton href={i.files[at].href} name={i.files[at].name} className="min-h-11 w-full border-t border-line px-2 text-small font-semibold text-ink" />
                  ) : i.open ? (
                    <Link href={i.open} className="flex min-h-11 w-full items-center justify-center border-t border-line px-2 text-small font-semibold text-ink no-underline">
                      Aç<span className="sr-only">: {i.title}</span>
                    </Link>
                  ) : i.files[0] ? (
                    <a href={i.files[0].href} download={i.files[0].name} className="flex min-h-11 w-full items-center justify-center border-t border-line px-2 text-small font-semibold text-ink no-underline">
                      İndir<span className="sr-only">: {i.title}</span>
                    </a>
                  ) : null}
                </div>
              </article>
            </li>
          );
        })}
      </ul>
      {items.length > shown ? (
        <div className="mt-6 text-center">
          <Button type="button" variant="ghost" onClick={() => setShown(shown + PAGE)}>Daha fazla göster ({items.length - shown})</Button>
        </div>
      ) : null}

      <Dialog open={comparing} onClose={() => setComparing(false)} title="Yan yana karşılaştır" wide footer={<Button type="button" variant="quiet" onClick={() => setComparing(false)}>Kapat</Button>}>
        <ul className="grid max-h-[65dvh] grid-cols-2 gap-3 overflow-y-auto">
          {comparing
            ? chosen.map((i) => (
                <li key={i.id}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={i.files[picture(i)].href} alt={i.title} className="w-full rounded-xl border border-line bg-paper-2 object-contain" />
                  <p className="mt-1 line-clamp-2 text-small text-ink">{i.title}</p>
                  <a href={i.files[picture(i)].href} download={i.files[picture(i)].name} className="inline-flex min-h-11 items-center text-small font-semibold">
                    İndir<span className="sr-only">: {i.title}</span>
                  </a>
                </li>
              ))
            : null}
        </ul>
      </Dialog>

      <Dialog open={editing !== null} onClose={() => setEditing(null)} title="Adlandır ve klasörle">
        {editing ? (
          <form
            className="grid gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              start(async () => {
                const r = await updateGenerationAction({ id: editing.id, title: String(f.get("title") ?? ""), folder: String(f.get("folder") ?? "") });
                if (!r.ok) return toast(r.message ?? "Kaydedilemedi.", "error");
                setEditing(null);
                toast("Kaydedildi.", "success");
                router.refresh();
              });
            }}
          >
            <label className="grid gap-1.5 text-small font-semibold text-ink">
              Ad
              <input name="title" defaultValue={editing.ownTitle} maxLength={80} className={inputClass} placeholder={editing.title} />
            </label>
            <label className="grid gap-1.5 text-small font-semibold text-ink">
              Klasör (isteğe bağlı)
              <input name="folder" defaultValue={editing.folder ?? ""} maxLength={40} list={listId} className={inputClass} placeholder="ör. Bahar kampanyası" />
              <datalist id={listId}>{folders.map((f) => <option key={f} value={f} />)}</datalist>
            </label>
            <div className="flex flex-wrap justify-end gap-2">
              <Button type="button" variant="quiet" onClick={() => setEditing(null)}>Vazgeç</Button>
              <Button type="submit" disabled={pending}>Kaydet</Button>
            </div>
          </form>
        ) : null}
      </Dialog>

      <Dialog
        open={removing !== null}
        onClose={() => setRemoving(null)}
        title="Bu üretim silinsin mi?"
        footer={
          <>
            <Button type="button" variant="quiet" onClick={() => setRemoving(null)}>Vazgeç</Button>
            <Button
              type="button"
              variant="danger"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const { ok } = await deleteGenerationAction(removing!.id);
                  setPicked((p) => p.filter((x) => x !== removing!.id));
                  setRemoving(null);
                  toast(ok ? "Üretim ve dosyaları silindi." : "Silinemedi. Biraz sonra yeniden dene.", ok ? "success" : "error");
                  router.refresh();
                })
              }
            >
              Kalıcı olarak sil
            </Button>
          </>
        }
      >
        <p>“{removing?.title}” ve dosyaları kalıcı olarak silinir. Düşülen kredi geri yüklenmez.</p>
      </Dialog>
    </div>
  );
}

/** Keeps the page fresh while something is still being made. */
export function RefreshWhileRunning() {
  const router = useRouter();
  useEffect(() => {
    const t = setInterval(() => router.refresh(), 4000);
    return () => clearInterval(t);
  }, [router]);
  return null;
}
