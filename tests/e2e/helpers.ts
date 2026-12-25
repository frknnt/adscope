import { createClient } from "@supabase/supabase-js";
import { expect, test, type Page } from "@playwright/test";

export const FORBIDDEN = [/kesin onay/i, /hukuken uygundur/i, /reklam reddedilmez/i];
export const DISCLAIMER = "Risk değerlendirmesidir, hukuki görüş değildir";

export async function signUp(page: Page, email = `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@example.com`, path = "/kayit") {
  // Each new account comes from its own documentation-range address, so the growing suite stays
  // under the per-address sign-up limit (20 per 10 minutes) that protects the real form.
  await page.setExtraHTTPHeaders({ "X-Forwarded-For": `203.0.113.${1 + Math.floor(Math.random() * 254)}` });
  await page.goto(path);
  await page.getByLabel("E-posta", { exact: true }).fill(email);
  await page.getByLabel("Şifre").fill("Test-sifre-123");
  await page.locator("input[name=terms]").check();
  await page.locator("input[name=kvkk]").check();
  await page.getByRole("button", { name: /Hesap oluştur/ }).click();
  await page.waitForURL("**/panel/baslangic");
  return email;
}

/**
 * Signs up an account that may open /yonetim. Demo mode trusts the @yonetim.adscope.test addresses; with
 * Supabase the role lives in app_metadata, which only the local project's secret key can set.
 */
export async function signUpAdmin(page: Page, tag: string) {
  const email = await signUp(page, `admin-${tag}@yonetim.adscope.test`);
  if (!test.info().project.name.startsWith("supabase")) return email;
  if (!process.env.SUPABASE_SECRET_KEY) process.loadEnvFile(".env.local");
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  if (!/^http:\/\/(127\.0\.0\.1|localhost):/.test(url)) throw new Error("Admin fixtures are only made on a local Supabase.");
  const admin = createClient(url, process.env.SUPABASE_SECRET_KEY ?? "", { auth: { persistSession: false } });
  for (let n = 1; n <= 20; n++) {
    const { data, error } = await admin.auth.admin.listUsers({ page: n, perPage: 200 });
    if (error) throw error;
    const user = data.users.find((u) => u.email === email);
    if (user) {
      const set = await admin.auth.admin.updateUserById(user.id, { app_metadata: { role: "admin" } });
      if (set.error) throw set.error;
      return email;
    }
    if (data.users.length < 200) break;
  }
  throw new Error("The new account was not found.");
}

export async function onboard(page: Page) {
  // The first screen asks for a web site (P9.2); these specs take the "no site" path to the short form.
  await page.getByRole("link", { name: "Sitem yok" }).click();
  await page.waitForURL(/site=yok/);
  await page.getByLabel("Marka adı (isteğe bağlı)").fill("Vita Plus");
  await page.locator("input[name=sector][value=takviye_gida]").check({ force: true });
  await page.getByRole("button", { name: "Kaydet ve ilk analize geç" }).click();
  await page.waitForURL("**/panel/yeni");
}

export async function fillWizard(page: Page, opts: { rejection?: string } = {}) {
  await page.locator("input[type=file]").setInputFiles("tests/fixtures/ad.png");
  await expect(page.getByAltText(/Yüklenecek reklam görselinin/)).toBeVisible();
  await page.getByRole("button", { name: "Devam" }).click();
  await page.getByLabel("Ana metin").fill("7 günde 5 kilo ver! Garantili sonuç, %70 indirim. En etkili detoks çayı. Hemen sipariş ver.");
  await page.getByLabel("Başlık (isteğe bağlı)").fill("Yazın en etkili desteği");
  await page.getByRole("button", { name: "Devam" }).click();
  await page.getByRole("button", { name: "Devam" }).click();
  await page.getByRole("button", { name: "Devam" }).click();
  if (opts.rejection) {
    await page.getByLabel("Meta ret mesajı (isteğe bağlı)").fill(opts.rejection);
    await page.getByRole("button", { name: "Devam" }).click();
  } else {
    await page.getByRole("button", { name: "Atla" }).click();
  }
  await expect(page.getByRole("heading", { name: /Kontrol et ve başlat/ })).toBeVisible();
}

export async function balance(page: Page) {
  await page.goto("/panel/krediler");
  const text = await page.locator("main").innerText();
  return Number(text.match(/Bakiye:\s*(\d+)/)?.[1] ?? NaN);
}

export async function noHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow, "horizontal overflow in px").toBeLessThanOrEqual(1);
}
