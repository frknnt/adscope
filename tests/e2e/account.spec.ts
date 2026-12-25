import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { signUp } from "./helpers";

test("forgotten password: same answer for unknown addresses, a bad link asks for a new one", async ({ page }) => {
  await page.goto("/giris");
  await page.getByRole("link", { name: "Şifremi unuttum" }).click();
  await page.waitForURL("**/sifremi-unuttum");
  await page.getByLabel("E-posta", { exact: true }).fill(`yok-${Date.now()}@example.com`);
  await page.getByRole("button", { name: "Yenileme bağlantısı gönder" }).click();
  await expect(page.getByRole("status")).toContainText("Bu adresle bir hesap varsa");
  const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(axe.violations.filter((v) => ["serious", "critical"].includes(v.impact ?? ""))).toEqual([]);

  await page.goto("/auth/confirm?token_hash=gecersiz&type=recovery");
  await page.waitForURL(/sifremi-unuttum\?durum=gecersiz/);
  await expect(page.getByText("Bağlantı geçersiz, kullanılmış ya da süresi dolmuş.")).toBeVisible();
});

test("a signed-in session alone cannot open the new password form", async ({ page }) => {
  await signUp(page);
  await page.goto("/sifre-yenile");
  await page.waitForURL(/sifremi-unuttum\?durum=gecersiz/);
});

test("Supabase: the one-time link sets a new password", async ({ page }, info) => {
  test.skip(info.project.name !== "supabase-desktop", "needs a local Supabase stack");
  const email = await signUp(page);
  await page.context().clearCookies();
  const admin = createClient(process.env.SUPABASE_TEST_URL!, process.env.SUPABASE_TEST_SECRET_KEY!, { auth: { persistSession: false } });
  const { data, error } = await admin.auth.admin.generateLink({ type: "recovery", email });
  expect(error).toBeNull();
  const link = `/auth/confirm?token_hash=${data.properties!.hashed_token}&type=recovery`;
  await page.goto(link);
  await page.waitForURL("**/sifre-yenile");
  await page.getByLabel("Yeni şifre", { exact: true }).fill("Yeni-sifre-456");
  await page.getByLabel("Yeni şifre (tekrar)").fill("Yeni-sifre-456");
  await page.getByRole("button", { name: "Şifreyi kaydet" }).click();
  await page.waitForURL(/\/panel/);
  await expect(page.getByText("Yeni şifren kaydedildi.")).toBeVisible();

  await page.context().clearCookies();
  await page.goto(link);
  await page.waitForURL(/sifremi-unuttum\?durum=gecersiz/);
  await page.goto("/giris");
  await page.getByLabel("E-posta", { exact: true }).fill(email);
  await page.getByLabel("Şifre").fill("Yeni-sifre-456");
  await page.getByRole("button", { name: "Giriş yap" }).click();
  await page.waitForURL("**/panel");
});
