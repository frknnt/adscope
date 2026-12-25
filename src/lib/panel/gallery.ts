import type { GenerationKind, GenerationRecord } from "@/lib/data/types";
import { GENAI_OPS, type GenaiOp } from "@/lib/genai/costs";
import { IMAGE_OPS } from "@/lib/image/costs";

/** Üretimlerim: names, links and filters of the user's own paid outputs. */
export type GalleryType = "gorsel" | "video" | "metin";
export interface GalleryFilters {
  q: string;
  type: GalleryType | null;
  favorite: boolean;
  folder: string | null;
}
export interface GalleryItem {
  id: string;
  type: GalleryType;
  kindLabel: string;
  title: string;
  /** The name the user gave; empty when the title was made from the content. */
  ownTitle: string;
  favorite: boolean;
  folder: string | null;
  creditCost: number;
  createdAt: string;
  expiresAt: string;
  files: { href: string; name: string; mime: string }[];
  /** Page that shows the output itself (texts, scripts). */
  open: string | null;
  /** The tool, filled in with the same settings. */
  again: string | null;
}

const TYPE: Record<GenerationKind, GalleryType> = { creative: "gorsel", photo: "gorsel", tool: "gorsel", ai_image: "gorsel", ai_video: "video", copy: "metin", script: "metin", campaign: "metin", voiceover: "metin", translation: "metin" };
export const TYPE_LABEL: Record<GalleryType, string> = { gorsel: "Görseller", video: "Videolar", metin: "Metin ve ses" };
const KIND_LABEL: Record<GenerationKind, string> = { copy: "Reklam metni", creative: "Reklam görseli", photo: "Ürün sahnesi", tool: "Görsel aracı", script: "Video senaryosu", ai_image: "Yapay zekâ görseli", ai_video: "Yapay zekâ videosu", campaign: "Kampanya paketi", voiceover: "Seslendirme", translation: "Çeviri" };
/** Tools whose settings can be filled in again from a result. */
const AGAIN: Partial<Record<string, string>> = { ai_image: "yz-gorsel", ai_video: "yz-video" };

const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const short = (s: string, n = 80) => ([...s].length > n ? `${[...s].slice(0, n - 1).join("")}…` : s);

export function galleryItem(g: GenerationRecord): GalleryItem {
  const op = text(g.output.op);
  const kindLabel = GENAI_OPS[op as GenaiOp]?.label ?? (g.kind === "tool" ? IMAGE_OPS[op as keyof typeof IMAGE_OPS]?.label : undefined) ?? KIND_LABEL[g.kind];
  const files = (Array.isArray(g.output.files) ? g.output.files : []) as { name?: unknown; mime?: unknown }[];
  const from = g.kind === "copy" || g.kind === "script" ? g.id : g.kind === "translation" ? text(g.output.sourceId) : null;
  return {
    id: g.id,
    type: TYPE[g.kind],
    kindLabel,
    title: g.title ?? (short(text(g.output.description) || text(g.output.productName)) || kindLabel),
    ownTitle: g.title ?? "",
    favorite: g.favorite,
    folder: g.folder,
    creditCost: g.creditCost,
    createdAt: g.createdAt,
    expiresAt: g.expiresAt,
    files: files.map((f, i) => ({ href: `/api/generations/${g.id}/files/${i}`, name: text(f.name) || "adscope-dosya", mime: text(f.mime) })),
    open: from ? `/panel/uret?sekme=${g.kind === "script" ? "senaryo" : "metin"}&sonuc=${from}` : null,
    again: AGAIN[op] ? `/panel/araclar?arac=${AGAIN[op]}&yeniden=${g.id}` : null,
  };
}

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
/** Reads the filters from the address; anything unknown is ignored. */
export function parseGalleryFilters(sp: Record<string, string | string[] | undefined>): GalleryFilters {
  const type = one(sp.tur);
  return { q: one(sp.q).trim().slice(0, 80), type: type in TYPE_LABEL ? (type as GalleryType) : null, favorite: one(sp.favori) === "1", folder: one(sp.klasor).trim().slice(0, 40) || null };
}

export function galleryHref(f: GalleryFilters, patch: Partial<GalleryFilters> = {}): string {
  const n = { ...f, ...patch };
  const p = new URLSearchParams();
  if (n.type) p.set("tur", n.type);
  if (n.favorite) p.set("favori", "1");
  if (n.folder) p.set("klasor", n.folder);
  if (n.q) p.set("q", n.q);
  const s = p.toString();
  return s ? `/panel/uretimlerim?${s}` : "/panel/uretimlerim";
}

export function filterGallery(items: GalleryItem[], f: GalleryFilters): GalleryItem[] {
  const q = f.q.toLocaleLowerCase("tr-TR");
  return items.filter(
    (i) => (!f.type || i.type === f.type) && (!f.favorite || i.favorite) && (!f.folder || i.folder === f.folder) && (!q || `${i.title} ${i.kindLabel} ${i.folder ?? ""}`.toLocaleLowerCase("tr-TR").includes(q)),
  );
}

export const galleryFolders = (items: GalleryItem[]) => [...new Set(items.flatMap((i) => (i.folder ? [i.folder] : [])))].sort((a, b) => a.localeCompare(b, "tr"));
