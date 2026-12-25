import Link from "next/link";
import { requirePanelUser } from "@/app/panel/guard";
import { IconSearch } from "@/components/icons";
import { SegmentedLinks } from "@/components/panel-ui";
import { ButtonLink, EmptyState, inputClass, selectClass } from "@/components/ui";
import { getRepo, getWorkspace } from "@/lib/data";
import { jobState } from "@/lib/genai/service";
import { filterGallery, galleryFolders, galleryHref, galleryItem, parseGalleryFilters, TYPE_LABEL, type GalleryType } from "@/lib/panel/gallery";
import { Gallery, RefreshWhileRunning } from "./gallery";

export const metadata = { title: "Üretimlerim" };

const LIMIT = 500;
const timeFmt = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Istanbul" });

export default async function GalleryPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requirePanelUser();
  const repo = getRepo();
  const [records, jobs, ws, sp] = await Promise.all([repo.listGallery(LIMIT), repo.listGenaiJobs(), getWorkspace(), searchParams]);
  const all = records.map(galleryItem);
  const f = parseGalleryFilters(sp);
  const items = filterGallery(all, f);
  const folders = galleryFolders(all);
  const states = jobs.map(jobState).filter((j) => j !== null);
  const running = states.filter((j) => j.status !== "failed");
  const failed = states.filter((j) => j.status === "failed").slice(0, 5);
  const filtered = Boolean(f.q || f.type || f.favorite || f.folder);

  return (
    <div>
      <h1 className="font-display text-title">Üretimlerim</h1>
      <p className="mt-2 max-w-2xl text-ink-soft">
        Kredi harcayarak ürettiğin her şey burada durur: görseller, videolar, metinler ve sesler. Dosyalar üretimden 90 gün sonra kendiliğinden silinir; saklamak istediğini indir.
      </p>

      {running.length ? (
        <section aria-labelledby="suren" className="mt-6 rounded-2xl border border-line bg-card px-4 py-3">
          <h2 id="suren" className="text-small font-semibold text-ink">Şu an üretiliyor</h2>
          <ul role="status" className="mt-1 divide-y divide-line">
            {running.map((j) => (
              <li key={j.requestId} className="flex flex-wrap justify-between gap-x-4 py-2 text-small text-ink-soft">
                <span>{j.label}</span>
                <span>{j.status === "queued" ? "Sırada" : "Hazırlanıyor"} · {timeFmt.format(new Date(j.createdAt))}</span>
              </li>
            ))}
          </ul>
          <RefreshWhileRunning />
        </section>
      ) : null}
      {failed.length ? (
        <section aria-labelledby="tamamlanamayan" className="mt-4 rounded-2xl border border-line bg-card px-4 py-3">
          <h2 id="tamamlanamayan" className="text-small font-semibold text-ink">Son 24 saatte tamamlanamayanlar</h2>
          <ul className="mt-1 divide-y divide-line">
            {failed.map((j) => (
              <li key={j.requestId} className="py-2 text-small text-ink-soft">
                <span className="font-medium text-ink">{j.label}</span> ({timeFmt.format(new Date(j.createdAt))}): {j.status === "failed" ? j.message : ""}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {all.length ? (
        <>
          <div className="mt-6">
            <SegmentedLinks
              label="Tür"
              items={[
                { href: galleryHref(f, { type: null, favorite: false }), label: "Tümü", active: !f.type && !f.favorite },
                ...(Object.keys(TYPE_LABEL) as GalleryType[]).map((t) => ({ href: galleryHref(f, { type: t, favorite: false }), label: TYPE_LABEL[t], active: f.type === t && !f.favorite })),
                { href: galleryHref(f, { type: null, favorite: true }), label: "Favoriler", active: f.favorite },
              ]}
            />
          </div>
          <form method="get" action="/panel/uretimlerim" role="search" aria-label="Üretimlerde ara" className="mt-3 flex flex-wrap gap-2">
            {f.type ? <input type="hidden" name="tur" value={f.type} /> : null}
            {f.favorite ? <input type="hidden" name="favori" value="1" /> : null}
            <label className="relative block min-w-56 flex-1">
              <span className="sr-only">Ad, açıklama ya da klasörde ara</span>
              <IconSearch className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
              <input type="search" name="q" defaultValue={f.q} maxLength={80} placeholder="Ad veya açıklamada ara" className={`${inputClass} !rounded-full pl-10`} />
            </label>
            {folders.length ? (
              <label className="block">
                <span className="sr-only">Klasör</span>
                <select name="klasor" defaultValue={f.folder ?? ""} className={`${selectClass} !rounded-full text-small`}>
                  <option value="">Klasör: tümü</option>
                  {folders.map((x) => <option key={x} value={x}>{x}</option>)}
                </select>
              </label>
            ) : null}
            <button type="submit" className="inline-flex h-11 items-center rounded-full bg-ink px-5 text-small font-semibold text-paper hover:bg-ink-2">Süz</button>
            {filtered ? <Link href="/panel/uretimlerim" className="inline-flex h-11 items-center rounded-full px-3 text-small font-semibold text-ink-soft">Temizle</Link> : null}
          </form>
          <p className="mt-4 text-small text-muted" aria-live="polite">
            {filtered ? `${all.length} üretimden ${items.length} tanesi süzgece uyuyor.` : `${all.length} üretim`}
            {all.length === LIMIT ? ` En yeni ${LIMIT} üretim gösteriliyor.` : ""}
          </p>
          {items.length ? (
            <Gallery key={galleryHref(f)} items={items} folders={folders} canDelete={ws.mode !== "editor"} />
          ) : (
            <EmptyState className="mt-4" title="Bu süzgece uyan üretim yok." action={<ButtonLink href="/panel/uretimlerim" variant="ghost">Süzgeçleri temizle</ButtonLink>}>
              Arama metnini kısalt ya da başka bir tür seç.
            </EmptyState>
          )}
        </>
      ) : (
        <EmptyState className="mt-8" title="Henüz bir üretimin yok." action={<ButtonLink href="/panel/uret">Üretmeye başla</ButtonLink>}>
          Üret sayfasında ya da görsel araçlarında hazırladığın her şey burada birikir.
        </EmptyState>
      )}
    </div>
  );
}
