import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { fakeGemini, PNG } from "./fake-gemini";
import { balance, noHorizontalScroll, onboard, signUp } from "./helpers";

test.describe.configure({ mode: "serial" });

const gemini = fakeGemini();
const { received } = gemini;
test.beforeAll(() => gemini.start());
test.afterAll(() => gemini.stop());

async function axeClean(page: Page) {
  await expect(page).toHaveTitle(/\S/);
  const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(axe.violations.map((v) => v.id)).toEqual([]);
}

test("AI images and AI video: Gemini request shape, per-result credits, nothing charged on failure", async ({ page }) => {
  test.setTimeout(180_000);
  await signUp(page);
  await onboard(page);
  await page.goto("/panel/araclar");
  await expect(page.getByRole("heading", { name: "Yapay zekâ görseli", level: 2 })).toBeVisible();
  await expect(page.getByText("gerçek bir çekim değildir")).toBeVisible();
  await noHorizontalScroll(page);
  await axeClean(page);

  // Two images with a product photo, 4:5.
  await page.getByLabel("Ne görmek istiyorsun?").fill("Mermer tezgâhta sabah ışığında cam şişe, iletişim: ayse@ornek.com");
  await page.locator("#yukle-ai_image").setInputFiles("tests/fixtures/ad.png");
  await page.getByLabel("Dikey 4:5").check();
  // One picture is the default; two are chosen here.
  await expect(page.getByRole("button", { name: "1 görsel üret · 1 kredi" })).toBeVisible();
  await page.getByLabel("2", { exact: true }).check();
  await page.getByRole("button", { name: "2 görsel üret · 2 kredi" }).click();
  await expect(page.getByRole("img", { name: /^Üretilen görsel \d$/ })).toHaveCount(2);
  await expect(page.getByText("2 kredi düştü.")).toBeVisible();
  const sent = received.slice(-2);
  for (const r of sent) {
    expect(r.key).toBe("e2e-fake-gemini-key");
    expect(r.body.model).toBe("gemini-nano-banana-2.1");
    expect(r.body.response_format).toMatchObject({ type: "image", aspect_ratio: "4:5", image_size: "1K" });
    expect(r.body.input[0]).toMatchObject({ type: "image", mime_type: "image/png" });
    const text = r.body.input.at(-1)!.text!;
    expect(text).toContain("Mermer tezgâhta");
    expect(text).not.toContain("ayse@ornek.com");
    expect(text).toContain("keep the product exactly as it is");
  }
  expect(await balance(page)).toBe(1);

  // Provider busy: nothing charged.
  await page.goto("/panel/araclar?arac=yz-gorsel");
  await page.getByLabel("Ne görmek istiyorsun?").fill("Sade beyaz zeminde kahve fincanı");
  // The first model and the fallback model are both busy.
  gemini.failNext = 2;
  await page.getByRole("button", { name: "1 görsel üret · 1 kredi" }).click();
  await expect(page.locator("form").getByRole("alert").filter({ hasText: "kredin düşmedi" })).toBeVisible();
  expect(received.slice(-2).map((r) => r.body.model)).toEqual(["gemini-nano-banana-2.1", "gemini-nano-banana-3"]);
  expect(await balance(page)).toBe(1);

  // Video needs 8 credits.
  await page.goto("/panel/araclar?arac=yz-video");
  await expect(page.getByText("Bu işlem 8 kredi; bakiyen 1.")).toBeVisible();
  await page.goto("/panel/krediler");
  for (const box of await page.getByRole("checkbox").all()) await box.check();
  await page.getByRole("button", { name: /Demo: 30 kredi ekle/ }).click();
  await expect.poll(() => balance(page)).toBe(31);
  await page.goto("/panel/araclar?arac=yz-video");
  await page.getByLabel("Ne görmek istiyorsun?").fill("Kamera ürüne yavaşça yaklaşıyor, sıcak gün ışığı");
  await page.getByLabel("Dikey 9:16 (Reels, TikTok)").check();
  await expect(page.getByRole("button", { name: "Video üret · 8 kredi" })).toBeVisible();
  await page.getByLabel(/6 saniye/).check();
  await page.getByRole("button", { name: "Video üret · 12 kredi" }).click();
  await expect(page.getByLabel("Üretilen video 1")).toBeVisible();
  const v = received.at(-1)!;
  expect(v.body.model).toBe("gemini-omni-1.2-flash");
  expect(v.body.response_format).toMatchObject({ type: "video", aspect_ratio: "9:16", resolution: "720p", duration: "6s" });
  const href = await page.locator('a[download$=".mp4"]').getAttribute("href");
  const file = await page.request.get(href!);
  expect(file.headers()["content-type"]).toBe("video/mp4");
  const part = await page.request.get(href!, { headers: { Range: "bytes=0-9" } });
  expect(part.status()).toBe(206);
  expect((await part.body()).byteLength).toBe(10);
  expect(await balance(page)).toBe(19);
});

test("mannequin tool: fixed choices only, adult and likeness rules in the request, notice and rule card with the result", async ({ page }) => {
  await signUp(page);
  await onboard(page);
  const start = await balance(page);
  await page.goto("/panel/araclar?arac=manken");
  await expect(page.getByText("bu araç yalnızca yetişkin manken üretir")).toBeVisible();
  await expect(page.getByLabel(/Ne görmek istiyorsun/)).toHaveCount(0);
  const submit = page.getByRole("button", { name: "1 görsel üret · 1 kredi" });
  await expect(submit).toBeDisabled();
  await page.locator("#yukle-ai_model").setInputFiles("tests/fixtures/ad.png");
  await page.getByLabel("45–54").check();
  await page.getByLabel("Büyük beden").check();
  await page.getByLabel("Şehir sokağı").check();
  const notice = page.getByLabel(/Görselin köşesine/);
  await expect(notice).toBeChecked();
  await noHorizontalScroll(page);
  await axeClean(page);
  await submit.click();
  await expect(page.getByRole("img", { name: "Üretilen görsel 1" })).toBeVisible();
  await expect(page.getByText("Bildirim dosyanın köşesinde yer alıyor.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Kural kartını oku" })).toHaveAttribute("href", "/kurallar#TR-RY-YZ-KARAKTER");
  const text = received.at(-1)!.body.input.at(-1)!.text!;
  expect(text).toContain("between 45 and 54 years old, plus-size build");
  expect(text).toContain("Never show a child or a teenager");
  expect(received.at(-1)!.body.input[0]).toMatchObject({ type: "image", mime_type: "image/png" });
  const href = await page.locator('a[download="adscope-yz-manken.png"]').getAttribute("href");
  const file = await (await page.request.get(href!)).body();
  expect(file.equals(PNG)).toBe(false);
  expect(await balance(page)).toBe(start - 1);
});
