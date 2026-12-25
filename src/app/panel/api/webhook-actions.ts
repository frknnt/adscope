"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getAdminRepo, getCurrentUser } from "@/lib/data";
import { WEBHOOK_LIMIT } from "@/lib/data/limits";
import { sendTestWebhook } from "@/lib/jobs/runner";
import { limit } from "@/lib/security/limiter";
import { newWebhookSecret, validateWebhookUrl } from "@/lib/webhooks/sign";
import type { ActionState } from "../actions";

export async function createWebhookAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) return { error: "Oturumun sona erdi. Yeniden giriş yap." };
  const url = validateWebhookUrl(String(form.get("url") ?? ""));
  if (!url) return { error: "Adres https:// ile başlamalı, 443 dışında port ya da yerel ağ adresi içermemeli." };
  const secret = newWebhookSecret();
  const res = await getAdminRepo().createWebhook(user.id, url, secret);
  if (res === "limit") return { error: `En fazla ${WEBHOOK_LIMIT} webhook adresi eklenebilir. Kullanmadığın birini sil.` };
  if (res !== "ok") return { error: "Webhook eklenemedi. Lütfen tekrar dene." };
  revalidatePath("/panel/api");
  return { error: null, ok: "Webhook eklendi. İmza anahtarı yalnızca şimdi gösteriliyor; güvenli bir yere kaydet.", link: secret };
}

const TEST_ERRORS: Record<string, string> = {
  timeout: "Adres 5 saniye içinde yanıt vermedi.",
  network: "Adrese bağlanılamadı. Alan adını ve sertifikayı kontrol et.",
  blocked: "Adres yerel bir ağa çözümleniyor, bu yüzden istek gönderilmedi.",
  invalid_url: "Adres geçerli değil.",
};

export async function testWebhookAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) return { error: "Oturumun sona erdi. Yeniden giriş yap." };
  const id = z.uuid().safeParse(form.get("id"));
  if (!id.success) return { error: "Webhook bulunamadı." };
  if (!(await limit(`webhook-test:${user.id}`, 10, 10 * 60_000)).ok) return { error: "Kısa sürede çok fazla test gönderildi. Biraz sonra tekrar dene." };
  const r = await sendTestWebhook(user.id, id.data);
  if (!r) return { error: "Webhook bulunamadı." };
  revalidatePath("/panel/api");
  if (r.ok) return { error: null, ok: `Test olayı ulaştı, adres ${r.status} yanıtını verdi.` };
  return { error: TEST_ERRORS[r.status] ?? `Adres ${r.status} yanıtını verdi. 2xx yanıtı bekleniyor.` };
}

export async function deleteWebhookAction(form: FormData) {
  const user = await getCurrentUser();
  if (!user) return;
  const id = z.uuid().safeParse(form.get("id"));
  if (id.success) await getAdminRepo().deleteWebhook(user.id, id.data);
  revalidatePath("/panel/api");
}
