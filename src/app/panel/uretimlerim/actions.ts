"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requirePanelUser } from "@/app/panel/guard";
import { getRepo } from "@/lib/data";

const name = (max: number, what: string) => z.string().trim().max(max, `${what} en fazla ${max} karakter olabilir.`).transform((s) => s || null);
const schema = z.object({ id: z.uuid(), favorite: z.boolean().optional(), title: name(80, "Ad").optional(), folder: name(40, "Klasör adı").optional() });

export async function updateGenerationAction(input: z.input<typeof schema>): Promise<{ ok: boolean; message?: string }> {
  await requirePanelUser();
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Alanları kontrol et." };
  const { id, ...patch } = parsed.data;
  const ok = await getRepo().updateGeneration(id, patch);
  revalidatePath("/panel/uretimlerim");
  return ok ? { ok } : { ok, message: "Değişiklik kaydedilemedi. Biraz sonra yeniden dene." };
}

export async function deleteGenerationAction(id: string): Promise<{ ok: boolean }> {
  await requirePanelUser();
  if (!z.uuid().safeParse(id).success) return { ok: false };
  // Editors of a team cannot delete the owner's outputs; the workspace layer refuses it.
  const ok = await getRepo().deleteGeneration(id).catch(() => false);
  revalidatePath("/panel/uretimlerim");
  return { ok };
}
