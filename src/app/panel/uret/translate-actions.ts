"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { CAMPAIGN_VARIANT_COUNT } from "@/lib/campaign/costs";
import type { CopyStored } from "@/lib/copy/service";
import { getCurrentUser, getRepo } from "@/lib/data";
import { PLATFORM_IDS } from "@/lib/platforms";
import { SECTOR_IDS } from "@/lib/sectors";
import { hashKey, rateLimit } from "@/lib/security/rate-limit";
import { LANGUAGE_IDS } from "@/lib/translate/languages";
import { linesFromAds, linesFromCopy } from "@/lib/translate/lines";
import { translateCopy, type TranslationResult, type TranslationStored } from "@/lib/translate/service";

export type TranslateState = { ok: true; id: string; stored: TranslationStored; charged: number } | { ok: false; error: string };

const FAILED = "Çeviri tamamlanamadı. Kredin düşmedi; biraz sonra yeniden dene.";

async function guard(): Promise<string | null> {
  const user = await getCurrentUser();
  if (!user) return "Oturumun kapanmış. Lütfen yeniden giriş yap.";
  return rateLimit(`translate:${await hashKey("translate", user.id)}`, 20, 60 * 60_000).ok ? null : "Bir saatte en fazla 20 çeviri yapılabilir. Biraz sonra tekrar dene.";
}

function finish(res: TranslationResult): TranslateState {
  if (!res.ok) return res;
  if (res.charged) revalidatePath("/panel", "layout");
  return { ok: true, id: res.generation.id, stored: res.stored, charged: res.charged };
}

const copySchema = z.object({ requestId: z.uuid(), language: z.enum(LANGUAGE_IDS), sourceId: z.uuid() });

/** Translates a stored copy result; the text comes from the record, not from the browser. */
export async function translateCopyResultAction(raw: unknown): Promise<TranslateState> {
  const parsed = copySchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "Dil seçimi okunamadı. Sayfayı yenileyip yeniden dene." };
  const blocked = await guard();
  if (blocked) return { ok: false, error: blocked };
  const d = parsed.data;
  try {
    const repo = getRepo();
    const source = await repo.getGeneration(d.sourceId);
    if (source?.kind !== "copy" || !source.platform) return { ok: false, error: "Çevrilecek metin bulunamadı." };
    const stored = source.output as unknown as CopyStored;
    const sector = (await repo.getProfile())?.defaultSector ?? "genel";
    return finish(await translateCopy(repo, { requestId: d.requestId, language: d.language, platform: source.platform, sector, brandId: source.brandId, productName: stored.input.productName, sourceId: source.id, lines: linesFromCopy(stored.copy) }));
  } catch {
    console.error("[translate] failed");
    return { ok: false, error: FAILED };
  }
}

const adsSchema = z.object({
  requestId: z.uuid(),
  language: z.enum(LANGUAGE_IDS),
  platform: z.enum(PLATFORM_IDS),
  sector: z.enum(SECTOR_IDS),
  brandId: z.union([z.uuid(), z.literal("")]).default(""),
  productName: z.string().trim().max(80),
  variants: z.array(z.object({ headline: z.string().trim().max(200), primaryText: z.string().trim().max(400), cta: z.string().trim().max(60) })).min(1).max(CAMPAIGN_VARIANT_COUNT),
});

/** Translates the ads of a campaign package that has not been downloaded yet. */
export async function translateCampaignAction(raw: unknown): Promise<TranslateState> {
  const parsed = adsSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "Paket metinleri okunamadı. Sayfayı yenileyip yeniden dene." };
  const blocked = await guard();
  if (blocked) return { ok: false, error: blocked };
  const { variants, brandId, ...d } = parsed.data;
  try {
    return finish(await translateCopy(getRepo(), { ...d, brandId: brandId || null, sourceId: null, lines: linesFromAds(variants) }));
  } catch {
    console.error("[translate] failed");
    return { ok: false, error: FAILED };
  }
}
