import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { DISCLAIMER, FORBIDDEN, noHorizontalScroll } from "./helpers";

const PAGES = ["/", "/nasil-calisir", "/fiyatlandirma", "/kurallar", "/rehber", "/rehber/takviye-gida", "/rehber/estetik-klinik", "/rehber/kozmetik", "/rehber/kurs-egitim", "/rehber/emlak", "/rehber/finans", "/gizlilik", "/kvkk", "/kullanim-kosullari", "/mesafeli-satis-sozlesmesi", "/on-bilgilendirme-formu", "/giris", "/kayit"];

for (const path of PAGES) {
  test(`${path} renders, is accessible and makes no guarantees`, async ({ page }) => {
    const res = await page.goto(path);
    expect(res?.status()).toBe(200);
    await expect(page.locator("h1")).toBeVisible();
    const text = await page.locator("body").innerText();
    for (const re of FORBIDDEN) expect(text).not.toMatch(re);
    await noHorizontalScroll(page);
    const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    const serious = axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    expect(serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(", ")}`)).toEqual([]);
  });
}

test("home shows the disclaimer and a real sample report", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText(DISCLAIMER).first()).toBeVisible();
  await expect(page.getByText("Meta ret riski").first()).toBeVisible();
});

test("landing hero: the check works in place, marks the text and shows the notice", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Yayına almadan önce bir kez daha bak.");
  const box = page.locator("#dene");
  await box.getByLabel("Reklam metni").fill("7 günde 5 kilo ver! Garantili sonuç, sipariş için yaz.");
  await box.getByLabel("Sektör").selectOption("takviye_gida");
  await box.getByRole("button", { name: "Ücretsiz kontrol et" }).click();
  const result = box.getByRole("region", { name: "Kontrol sonucu" });
  await expect(result.locator("mark").first()).toContainText("Yüksek risk: 7 günde 5 kilo");
  await expect(result.getByText("Güvenli metin önerisi")).toBeVisible();
  await expect(result.getByText(DISCLAIMER)).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
  await noHorizontalScroll(page);
  const axe = await new AxeBuilder({ page }).include("#dene").withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(axe.violations.map((v) => v.id)).toEqual([]);
});

test("landing wall: the visitor can pause it, ads are labelled as examples", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  const wall = page.locator(".wall");
  await expect(wall.getByAltText("Örnek reklam: seramik kupa")).toHaveCount(1);
  const state = () => wall.locator(".wall-col").first().evaluate((el) => getComputedStyle(el).animationPlayState);
  expect(await state()).toBe("running");
  await page.getByRole("button", { name: "Duvarı duraklat" }).click();
  expect(await state()).toBe("paused");
  await page.getByRole("button", { name: "Duvarı oynat" }).click();
  expect(await state()).toBe("running");
});

test("landing before/after: sectors, engine-made safe text, divider by keyboard", async ({ page, isMobile }) => {
  await page.goto("/");
  const section = page.locator("#once-sonra");
  const picker = section.getByRole("tablist", { name: "Sektör seç" });
  await expect(picker.getByRole("tab")).toHaveCount(7);
  await picker.getByRole("tab", { name: "Emlak" }).click();
  const panel = section.getByRole("tabpanel");
  await expect(panel).toContainText("Garantili kira getirisi");
  await expect(panel).toContainText("özenle seçilmiş projesi");
  await expect(panel).toContainText("ihlal değil, dikkat notudur");
  if (isMobile) return; // Stacked on phones, no divider.
  const slider = section.getByRole("slider", { name: "Önce ve sonra ayracı" });
  await slider.focus();
  await page.keyboard.press("ArrowRight");
  await expect(slider).toHaveAttribute("aria-valuenow", "55");
  await page.keyboard.press("End");
  await expect(slider).toHaveAttribute("aria-valuenow", "70");
});

test("landing product band shows the four panel screens", async ({ page }) => {
  await page.goto("/#rapor");
  const tabs = page.getByRole("tablist", { name: "Ürün ekranları" });
  for (const [tab, text] of [["Kontrol et", "Meta ret riski"], ["Düzelt", "Yeniden tarandı"], ["Üret", "1080×1920"], ["Paketle", "adscope-kampanya-paketi.zip"]] as const) {
    await tabs.getByRole("tab", { name: tab }).click();
    await expect(page.locator("#rapor").getByText(text).filter({ visible: true }).first()).toBeVisible();
  }
  const axe = await new AxeBuilder({ page }).include("#rapor").withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(axe.violations.map((v) => v.id)).toEqual([]);
});

test("mega menu opens, lists three groups and closes with Escape", async ({ page, isMobile }) => {
  await page.goto("/");
  if (isMobile) {
    await page.getByRole("button", { name: "Menüyü aç" }).click();
    await expect(page.getByRole("link", { name: "İtiraz asistanı" }).filter({ visible: true })).toBeVisible();
    return;
  }
  const trigger = page.getByRole("button", { name: "Ürün" });
  await trigger.click();
  for (const g of ["Kontrol et", "Düzelt ve üret", "Ekip ve geliştirici"]) await expect(page.locator("header").getByText(g, { exact: true })).toBeVisible();
  const axe = await new AxeBuilder({ page }).include("header").withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(axe.violations.map((v) => v.id)).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
});

test("rule cards list official sources", async ({ page }) => {
  await page.goto("/kurallar");
  const links = page.getByRole("link", { name: /Resmî kaynak/ });
  expect(await links.count()).toBeGreaterThan(10);
  for (const href of await links.evaluateAll((els) => els.map((e) => e.getAttribute("href")))) expect(href).toMatch(/^https:\/\/(transparency\.meta\.com|ticaret\.gov\.tr|www\.resmigazete\.gov\.tr|www\.mevzuat\.gov\.tr|www\.saglik\.gov\.tr|support\.google\.com|ads\.tiktok\.com|www\.titck\.gov\.tr)/);
});

test("trust band on the landing page counts the rule catalog and stays accessible", async ({ page }) => {
  await page.goto("/");
  const band = page.getByRole("region", { name: "Kural kartı güven göstergesi" });
  await expect(band).toBeVisible();
  await expect(band).toContainText(/\d+ kural kartı/);
  await expect(band).toContainText(/\d+ tanesi resmî kaynakta doğrulandı/);
  await expect(band).toContainText(/hukukçu tarafından doğrula/i);
  await expect(band).toContainText(/Son güncelleme \d{2}\.\d{2}\.\d{4}/);
  const axe = await new AxeBuilder({ page }).include('[aria-label="Kural kartı güven göstergesi"]').withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(axe.violations.map((v) => v.id)).toEqual([]);
  await band.getByRole("link", { name: "Kartları ve kaynakları gör" }).click();
  await expect(page).toHaveURL(/\/kurallar$/);
  await expect(page.getByRole("region", { name: "Kural kartı güven göstergesi" })).toBeVisible();
});

test("rule cards can be filtered by status", async ({ page }) => {
  await page.goto("/kurallar");
  const group = page.getByRole("group", { name: "Kart durumu" });
  const total = await page.locator("article[id]").count();
  await group.getByRole("link", { name: /^Doğrulandı/ }).click();
  await expect(page).toHaveURL(/durum=dogrulandi/);
  await expect(group.getByRole("link", { name: /^Doğrulandı/ })).toHaveAttribute("aria-current", "true");
  const verified = await page.locator("article[id]").count();
  expect(verified).toBeGreaterThan(0);
  await expect(page.locator("article[id]").getByText("Doğrulama bekliyor", { exact: true })).toHaveCount(0);
  await group.getByRole("link", { name: /^İncelemede/ }).click();
  await expect(page).toHaveURL(/durum=inceleme/);
  const inReview = await page.locator("article[id]").count();
  await expect(page.locator("article[id]").getByText("Aktif", { exact: true })).toHaveCount(0);
  expect(verified + inReview).toBe(total);
  const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id)).toEqual([]);
});

test("rule cards can be filtered by sector", async ({ page }) => {
  await page.goto("/kurallar?sektor=finans");
  await expect(page.getByRole("navigation", { name: "Sektöre göre süz" }).getByRole("link", { name: "Finans" })).toHaveAttribute("aria-current", "true");
  const cards = page.locator("article[id]");
  expect(await cards.count()).toBeGreaterThan(2);
  await expect(cards.filter({ hasNotText: "Finans" })).toHaveCount(0);
  await page.getByRole("group", { name: "Kart durumu" }).getByRole("link", { name: /^İncelemede/ }).click();
  await expect(page).toHaveURL(/durum=inceleme&sektor=finans/);
});

test("pricing explains how credits are charged, with examples from the cost tables", async ({ page }) => {
  await page.goto("/fiyatlandirma");
  const terms = page.getByRole("region", { name: "Nasıl ücretlendiriyoruz" });
  await expect(terms).toBeVisible();
  for (const t of ["Kart istemeden 3 ücretsiz kredi", "Otomatik yenileme yok", "Kredi yalnızca iş bitince düşer", "Önizleme ücretsiz, indirme kredili"]) await expect(terms.getByText(t)).toBeVisible();
  await expect(terms).toContainText("1 video analizi: 2 kredi");
  await expect(page.getByText("Örneğin 30 görsel analizi, 15 video analizi ya da 30 görsel seti indirme.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "İptal nasıl olur?" })).toBeVisible();
  await page.goto("/");
  await expect(page.getByText("İptal nasıl olur?")).toBeVisible();
});

test("keyboard: skip link and sign-in form are reachable without a mouse", async ({ page, isMobile }) => {
  test.skip(isMobile, "keyboard flow checked on desktop");
  await page.goto("/giris");
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "İçeriğe geç" });
  await expect(skip).toBeFocused();
  await page.keyboard.press("Enter");
  await page.getByLabel("E-posta", { exact: true }).focus();
  await page.keyboard.type("yok@example.com");
  await page.keyboard.press("Tab");
  await expect(page.getByLabel("Şifre")).toBeFocused();
  await page.keyboard.type("yanlis-sifre-1");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("alert").filter({ hasText: /\S/ }).first()).toContainText("E-posta veya şifre hatalı");
});

test("panel requires sign-in", async ({ page }) => {
  await page.goto("/panel");
  await expect(page).toHaveURL(/\/giris/);
  const api = await page.request.post("/api/analyses", { multipart: { payload: "{}" } });
  expect(api.status()).toBe(401);
});

test("distance sales documents name the right-of-withdrawal exception and stay marked as drafts", async ({ page }) => {
  for (const path of ["/mesafeli-satis-sozlesmesi", "/on-bilgilendirme-formu"]) {
    await page.goto(path);
    const text = await page.locator("main").innerText();
    expect(text).toContain("cayma hakkı");
    expect(text).toContain("15. maddesinin birinci fıkrasının (ğ) bendi");
    expect(text).toContain("avukata kontrol ettirilecek");
    expect(text).toContain("[ŞAHIS ŞİRKETİ UNVANI]");
  }
  await page.goto("/");
  await expect(page.locator("footer").getByRole("link", { name: "Mesafeli satış sözleşmesi" })).toHaveAttribute("href", "/mesafeli-satis-sozlesmesi");
});

test("ad budget calculator works in the browser, with structured data and no stored data", async ({ page }) => {
  const posts: string[] = [];
  page.on("request", (r) => r.method() === "POST" && posts.push(r.url()));
  await page.goto("/reklam-butce-hesaplama");
  await expect(page.getByRole("heading", { name: "Reklam bütçe ve kâr hesaplayıcı", level: 1 })).toBeVisible();
  await expect(page.getByText("Başa baş ROAS", { exact: true })).toBeVisible();
  await expect(page.getByText("1,89x")).toBeVisible();
  await page.getByLabel("Ürün maliyeti").fill("700");
  await expect(page.getByText(/Ürün reklamsız da zarar ediyor/)).toBeVisible();
  await page.getByLabel("Ürün maliyeti").fill("220");
  await page.getByLabel("Hedef ROAS (isteğe bağlı)").fill("3");
  await expect(page.getByText(/Hedef ROAS ile sipariş başına en fazla/)).toBeVisible();
  await expect(page.getByText("Sonuçlar tahmindir.")).toBeVisible();
  const ld = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent()) ?? "{}");
  expect(ld["@graph"].map((x: { "@type": string }) => x["@type"])).toEqual(["WebApplication", "FAQPage"]);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/reklam-butce-hesaplama$/);
  await expect(page.getByRole("link", { name: "Reklamımı ücretsiz kontrol et" })).toHaveAttribute("href", "/reklamim-reddedilir-mi");
  await noHorizontalScroll(page);
  const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(axe.violations).toEqual([]);
  expect(posts).toEqual([]);
});

test("sector guides: sourced cards, unverified label, free check with the sector, SEO files", async ({ page, request }) => {
  await page.goto("/rehber/takviye-gida");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Takviye gıda reklamlarında");
  await expect(page.getByText(DISCLAIMER).first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "Resmî kaynaklar" })).toBeVisible();
  await expect(page.getByLabel("Sektör")).toHaveValue("takviye_gida");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/rehber\/takviye-gida$/);
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", /opengraph-image/);
  const og = await request.get((await page.locator('meta[property="og:image"]').getAttribute("content"))!.replace(/^https?:\/\/[^/]+/, ""));
  expect(og.headers()["content-type"]).toContain("image/png");
  const sitemap = await (await request.get("/sitemap.xml")).text();
  for (const s of ["takviye-gida", "estetik-klinik", "kozmetik", "kurs-egitim", "emlak", "finans"]) expect(sitemap).toContain(`/rehber/${s}`);
  // Private by default: robots.txt blocks everything until SITE_INDEXABLE=true in production.
  expect(await (await request.get("/robots.txt")).text()).toContain("Disallow: /");
  expect((await request.get("/rehber/yok")).status()).toBe(404);
});
