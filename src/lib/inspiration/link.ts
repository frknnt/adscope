import { z } from "zod";

/** Where a saved ad was seen. "other" covers a brand's own site or a marketplace page. */
export const PIN_PLATFORMS = ["meta", "google", "tiktok", "other"] as const;
export type PinPlatform = (typeof PIN_PLATFORMS)[number];
export const PIN_PLATFORM_LABEL: Record<PinPlatform, string> = { meta: "Meta", google: "Google", tiktok: "TikTok", other: "Diğer" };

const TRACKING = /^(utm_\w+|fbclid|gclid|gbraid|wbraid|ttclid|igsh|igshid|mc_eid|ref_src|_gl)$/i;

/** http(s) address without sign-in data, fragment or tracking parameters; null when it is not a web address. */
export function cleanAdLink(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return null;
  }
  if ((url.protocol !== "https:" && url.protocol !== "http:") || url.username || url.password || !url.hostname.includes(".")) return null;
  url.hash = "";
  for (const k of [...url.searchParams.keys()]) if (TRACKING.test(k)) url.searchParams.delete(k);
  return url.href.length <= 2048 ? url.href : null;
}

export function platformOfLink(link: string): PinPlatform {
  const host = new URL(link).hostname.replace(/^www\./, "");
  const on = (d: string) => host === d || host.endsWith(`.${d}`);
  if (on("facebook.com") || on("instagram.com") || on("fb.com") || on("threads.net")) return "meta";
  if (on("tiktok.com")) return "tiktok";
  if (on("youtube.com") || on("google.com") || on("google.com.tr")) return "google";
  return "other";
}

/** "kahve, indirim ,Kahve" → ["kahve", "indirim"]; at most 8 tags of 30 characters. */
export function parseTags(raw: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const t of raw.split(/[,\n]/)) {
    const tag = [...t.replace(/[#\s]+/g, " ").trim()].slice(0, 30).join("");
    const key = tag.toLocaleLowerCase("tr-TR");
    if (!tag || seen.has(key)) continue;
    seen.add(key);
    out.push(tag);
    if (out.length === 8) break;
  }
  return out;
}

/** The user's own words on a card. */
export const pinMetaSchema = z.object({
  note: z.string().trim().max(300, "Not en fazla 300 karakter olabilir.").default(""),
  folder: z.string().trim().max(60, "Klasör adı en fazla 60 karakter olabilir.").default(""),
  tags: z.string().max(400, "En fazla 8 etiket yazabilirsin.").default("").transform(parseTags),
});
