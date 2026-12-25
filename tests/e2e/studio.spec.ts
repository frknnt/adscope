import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { fakeGemini } from "./fake-gemini";
import { balance, fillWizard, noHorizontalScroll, onboard, signUp, signUpAdmin } from "./helpers";

const gemini = fakeGemini();
test.beforeAll(() => gemini.start());
test.afterAll(() => gemini.stop());

async function axeClean(page: Page) {
  const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(axe.violations.map((v) => `${v.id}: ${v.nodes[0]?.html.slice(0, 120)}`)).toEqual([]);
}

test("ideas, one picture first, three more in its style, then Üretimlerim: star, name, compare, check and delete", async ({ page }) => {
  test.setTimeout(180_000);
  await signUp(page);
  await onboard(page);
  await page.goto("/panel/krediler");
  for (const box of await page.getByRole("checkbox").all()) await box.check();
  await page.getByRole("button", { name: /Demo: 30 kredi ekle/ }).click();
  await expect.poll(() => balance(page)).toBeGreaterThan(30);
  const start = await balance(page);

  await page.goto("/panel/araclar");
  const text = page.getByLabel("Ne görmek istiyorsun?");
  await text.fill("El yapımı seramik kupa");
  await page.getByRole("button", { name: "3 fikir öner" }).click();
  await expect(page.getByText("Hazır çekim kalıplarından hazırlandı.")).toBeVisible();
  await axeClean(page);
  await page.getByRole("button", { name: /^Günlük kullanım/ }).click();
  await expect(text).toHaveValue(/^El yapımı seramik kupa, .*sabah gün ışığında/);
  await page.getByRole("button", { name: "1 görsel üret · 1 kredi" }).click();
  await expect(page.getByRole("img", { name: "Üretilen görsel 1" })).toBeVisible();
  await page.getByRole("button", { name: /Aynı tarzda 3 tane daha · 3 kredi/ }).click();
  await expect(page.getByRole("img", { name: /^Üretilen görsel \d$/ })).toHaveCount(3);
  expect(gemini.received.at(-1)!.body.input.at(-1)!.text).toContain("style reference");
  expect(await balance(page)).toBe(start - 4);

  await page.goto("/panel/uretimlerim");
  const cards = page.getByRole("article");
  await expect(cards).toHaveCount(2);
  await noHorizontalScroll(page);
  await axeClean(page);
  // Small previews, not the full files.
  const src = await cards.first().locator("img").getAttribute("src");
  expect((await page.request.get(src!)).headers()["content-type"]).toBe("image/webp");

  await cards.first().getByRole("button", { name: /^Favori/ }).click();
  await expect(cards.first().getByRole("button", { name: /^Favori/ })).toHaveAttribute("aria-pressed", "true");
  await cards.first().getByRole("button", { name: /^İşlemler/ }).click();
  await page.getByRole("menuitem", { name: "Adlandır ve klasörle" }).click();
  await page.getByLabel("Ad", { exact: true }).fill("Kupa, sabah");
  await page.getByLabel("Klasör (isteğe bağlı)").fill("Bahar");
  await page.getByRole("button", { name: "Kaydet", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Kupa, sabah" })).toBeVisible();
  await page.getByRole("link", { name: "Favoriler" }).click();
  await expect(cards).toHaveCount(1);
  await page.goto("/panel/uretimlerim?klasor=Bahar");
  await expect(cards).toHaveCount(1);
  await page.goto("/panel/uretimlerim?tur=video");
  await expect(page.getByText("Bu süzgece uyan üretim yok.")).toBeVisible();

  await page.goto("/panel/uretimlerim");
  for (const box of await page.getByRole("checkbox", { name: /^Karşılaştırmak için seç/ }).all()) await box.check();
  await page.getByRole("button", { name: "Yan yana karşılaştır" }).click();
  await expect(page.getByRole("dialog", { name: "Yan yana karşılaştır" }).getByRole("img")).toHaveCount(2);
  await page.getByRole("dialog", { name: "Yan yana karşılaştır" }).getByRole("button", { name: "Kapat" }).click();

  // The same settings again.
  await cards.last().getByRole("button", { name: /^İşlemler/ }).click();
  await page.getByRole("menuitem", { name: "Yeniden üret" }).click();
  await expect(page.getByLabel("Ne görmek istiyorsun?")).toHaveValue(/^El yapımı seramik kupa/);

  // Straight into the check.
  await page.goto("/panel/uretimlerim");
  await cards.first().getByRole("button", { name: /^Kontrol et/ }).click();
  await page.waitForURL("**/panel/yeni");
  await expect(page.getByAltText(/Yüklenecek reklam görselinin/)).toBeVisible();

  await page.goto("/panel/uretimlerim");
  await cards.first().getByRole("button", { name: /^İşlemler/ }).click();
  await page.getByRole("menuitem", { name: "Sil" }).click();
  await page.getByRole("button", { name: "Kalıcı olarak sil" }).click();
  await expect(cards).toHaveCount(1);
  expect(await balance(page)).toBe(start - 4);
});

test("a generation goes on after the page is closed and is announced on another page", async ({ page }) => {
  await signUp(page);
  await onboard(page);
  gemini.delayMs = 5000;
  await page.goto("/panel/araclar");
  await page.getByLabel("Ne görmek istiyorsun?").fill("Sade beyaz zeminde kahve fincanı");
  const calls = gemini.received.length;
  await page.getByRole("button", { name: "1 görsel üret · 1 kredi" }).click();
  await expect(page.getByText("Sayfayı kapatabilirsin")).toBeVisible();
  await page.goto("/panel/uretimlerim");
  await expect(page.getByRole("heading", { name: "Şu an üretiliyor" })).toBeVisible();
  // Opened again, the tool shows the running job instead of an empty form.
  await page.goto("/panel/araclar");
  await expect(page.getByRole("button", { name: /Üretiliyor…/ })).toBeDisabled();
  await page.goto("/panel/gecmis");
  await expect(page.getByText(/hazır\. Üretimlerim sayfasında bulabilirsin\./)).toBeVisible({ timeout: 20_000 });
  gemini.delayMs = 0;
  await page.goto("/panel/uretimlerim");
  await expect(page.getByRole("article")).toHaveCount(1);
  expect(gemini.received.length).toBe(calls + 1);
});

test("area edit with a box, a brush and the keyboard; canvas expansion; both keep the original photo", async ({ page }) => {
  test.setTimeout(150_000);
  await signUp(page);
  await onboard(page);
  const start = await balance(page);
  await page.goto("/panel/araclar?arac=duzenle");
  await expect(page.getByText("piksel piksel geri konur")).toBeVisible();
  await page.locator("#yukle-ai_edit").setInputFiles("tests/fixtures/ad.png");
  const canvas = page.getByRole("img", { name: "Değişecek alanı işaretle" });
  await expect(canvas).toBeVisible();
  const submit = page.getByRole("button", { name: "Seçili alanı değiştir · 1 kredi" });
  await page.getByLabel("Seçtiğin alanda ne değişsin?").fill("Rozeti kaldır, arka plan devam etsin");
  await expect(submit).toBeDisabled();
  // Centred, because the sticky top bar can cover the upper part of a picture that is only just in view.
  await canvas.evaluate((el) => el.scrollIntoView({ block: "center" }));
  const drag = async (from: [number, number], to: [number, number]) => {
    const b = (await canvas.boundingBox())!;
    await page.mouse.move(b.x + b.width * from[0], b.y + b.height * from[1]);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width * to[0], b.y + b.height * to[1], { steps: 4 });
    await page.mouse.up();
  };
  await drag([0.1, 0.1], [0.4, 0.3]);
  await expect(page.getByText("1 alan işaretli.")).toBeVisible();
  await page.getByRole("button", { name: "Fırça" }).click();
  await drag([0.6, 0.6], [0.8, 0.7]);
  await expect(page.getByText("2 alan işaretli.")).toBeVisible();
  await page.getByRole("button", { name: "Geri al" }).click();
  await page.getByRole("button", { name: "Alt şerit" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText("2 alan işaretli.")).toBeVisible();
  await noHorizontalScroll(page);
  await axeClean(page);
  await submit.click();
  await expect(page.getByRole("img", { name: "Üretilen görsel 1" })).toBeVisible();
  const sent = gemini.received.at(-1)!.body;
  expect(sent.input.map((x) => x.type)).toEqual(["image", "image", "text"]);
  expect(sent.input[2].text).toContain("only the white area may change");
  expect(sent.input[2].text).toContain("Rozeti kaldır");

  await page.goto("/panel/araclar?arac=genislet");
  await page.locator("#yukle-ai_expand").setInputFiles("tests/fixtures/ad.png");
  await page.getByLabel("Hikâye 9:16").check();
  await axeClean(page);
  await page.getByRole("button", { name: "Tuvali genişlet · 1 kredi" }).click();
  const out = page.getByRole("img", { name: "Üretilen görsel 1" });
  await expect(out).toBeVisible();
  const ratio = await out.evaluate((i: HTMLImageElement) => i.decode().then(() => i.naturalWidth / i.naturalHeight));
  expect(ratio).toBeCloseTo(9 / 16, 2);
  expect(await balance(page)).toBe(start - 2);
});

test("saved brand photos: roles, consent for a person, picked in the image tool", async ({ page }) => {
  await signUp(page);
  await onboard(page);
  await page.goto("/panel/markalar");
  await page.getByRole("button", { name: /^Fotoğraflar \(0\)/ }).click();
  const dialog = page.getByRole("dialog", { name: /kayıtlı fotoğraflar/ });
  const add = async (name: string, role: string) => {
    await dialog.locator("input[type=file]").setInputFiles("tests/fixtures/ad.png");
    await dialog.getByLabel("Fotoğrafın adı").fill(name);
    await dialog.getByLabel("Ne için kullanılacak?").selectOption(role);
  };
  await add("Mavi şişe", "urun");
  await axeClean(page);
  await dialog.getByRole("button", { name: "Fotoğrafı kaydet" }).click();
  await expect(dialog.getByText("Mavi şişe", { exact: true })).toBeVisible();
  await add("Manken Ada", "kisi");
  await dialog.getByRole("button", { name: "Fotoğrafı kaydet" }).click();
  // The browser stops the form until the consent box is ticked.
  await expect(dialog.getByText("Manken Ada", { exact: true })).toHaveCount(0);
  await dialog.getByRole("checkbox").check();
  await dialog.getByRole("button", { name: "Fotoğrafı kaydet" }).click();
  await expect(dialog.getByText("Manken Ada", { exact: true })).toBeVisible();

  await page.goto("/panel/araclar");
  await page.getByLabel("Marka (isteğe bağlı)").selectOption({ label: "Vita Plus" });
  await page.getByLabel(/Mavi şişe/).check();
  await page.getByLabel(/Manken Ada/).check();
  await page.getByLabel("Ne görmek istiyorsun?").fill("Mutfakta sabah kahvaltısı");
  await page.getByRole("button", { name: "1 görsel üret · 1 kredi" }).click();
  await expect(page.getByRole("img", { name: "Üretilen görsel 1" })).toBeVisible();
  const { input } = gemini.received.at(-1)!.body;
  expect(input.filter((x) => x.type === "image")).toHaveLength(2);
  expect(input.at(-1)!.text).toContain("Attached image 2 is an adult who agreed to appear");
  await page.goto("/panel/markalar");
  await page.getByRole("button", { name: /^Fotoğraflar \(2\)/ }).click();
  await dialog.getByRole("button", { name: /^Sil ?: Manken Ada/ }).click();
  await expect(dialog.getByText("Manken Ada", { exact: true })).toHaveCount(0);
});

test("report to area edit: the creative and the notes about it come along", async ({ page }) => {
  test.setTimeout(120_000);
  await signUp(page);
  await onboard(page);
  await fillWizard(page);
  await page.getByRole("button", { name: /Analizi başlat/ }).click();
  await page.waitForURL(/\/panel\/analiz\/[0-9a-f-]{36}/, { timeout: 60_000 });
  await page.getByRole("link", { name: "Görselin bir bölümünü düzelt" }).click();
  await page.waitForURL(/arac=duzenle&analiz=/);
  await expect(page.getByRole("img", { name: "Değişecek alanı işaretle" })).toBeVisible();
});

test("admin: month cost by tool, and a limit that stops new generations until it is lifted", async ({ page, browser }) => {
  test.setTimeout(150_000);
  const user = await (await browser.newContext({ locale: "tr-TR", extraHTTPHeaders: { "X-Forwarded-For": "203.0.113.77" } })).newPage();
  await signUp(user);
  await onboard(user);
  expect((await user.goto("/yonetim/harcama"))?.status()).toBe(404);
  const make = async () => {
    await user.goto("/panel/araclar");
    await user.getByLabel("Ne görmek istiyorsun?").fill("Sade beyaz zeminde kahve fincanı");
    await user.getByRole("button", { name: "1 görsel üret · 1 kredi" }).click();
  };
  await make();
  await expect(user.getByRole("img", { name: "Üretilen görsel 1" })).toBeVisible();

  await signUpAdmin(page, `harcama-${Date.now()}`);
  await page.goto("/yonetim/harcama");
  await expect(page.getByRole("cell", { name: "Yapay zekâ görseli" }).first()).toBeVisible();
  await expect(page.getByText("Aylık harcama sınırı ayarlanmadı.")).toBeVisible();
  await noHorizontalScroll(page);
  await axeClean(page);
  await page.getByLabel("Aylık sınır (ABD doları)").fill("0");
  await page.getByRole("button", { name: "Kaydet" }).click();
  await expect(page.getByText("Aylık sınır kaydedildi.")).toBeVisible();
  await expect(page.getByText("Aylık sınıra ulaşıldı.")).toBeVisible();
  try {
    const calls = gemini.received.length;
    await make();
    await expect(user.getByRole("alert").filter({ hasText: "geçici olarak kapalı" })).toBeVisible();
    expect(gemini.received.length).toBe(calls);
  } finally {
    await page.getByLabel("Aylık sınır (ABD doları)").fill("");
    await page.getByRole("button", { name: "Kaydet" }).click();
    await expect(page.getByText("Aylık sınır kaldırıldı.")).toBeVisible();
  }
  await make();
  await expect(user.getByRole("img", { name: "Üretilen görsel 1" })).toBeVisible();
  await user.context().close();
});
