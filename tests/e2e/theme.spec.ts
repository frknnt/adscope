import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { fillWizard, noHorizontalScroll, signUp } from "./helpers";

// Two surfaces: a white public site and a panel that is black unless the account chose otherwise.
// Every token pair used on these pages must keep WCAG AA contrast on the surface it sits on.

const WHITE = "rgb(255, 255, 255)";
const BLACK = "rgb(11, 11, 13)";

async function check(page: Page, name: string) {
  // After a client-side navigation the menu item animates to its active colours (150 ms); measure the end state.
  await page.waitForTimeout(400);
  const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  const serious = axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(serious.map((v) => `${v.id}: ${v.nodes.map((n) => `${n.target.join(" ")} ${n.any[0]?.message ?? ""}`).slice(0, 3).join(", ")}`), name).toEqual([]);
}

const background = (page: Page) => page.evaluate(() => getComputedStyle(document.body).backgroundColor);

test("the site is white, also on a device set to dark", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  for (const path of ["/", "/fiyatlandirma", "/reklamim-reddedilir-mi", "/kurallar", "/giris"]) {
    await page.goto(path);
    expect(await background(page), path).toBe(WHITE);
    await check(page, path);
  }
});

test("the panel is black by default; light and device setting are kept on the account", async ({ page }) => {
  test.setTimeout(240_000);
  await signUp(page);
  await page.goto("/panel/yeni");
  await check(page, "wizard dark");
  await fillWizard(page);
  await page.getByRole("button", { name: "Analizi başlat" }).click();
  await page.waitForURL(/\/panel\/analiz\/[0-9a-f-]{36}/, { timeout: 60_000 });
  const report = new URL(page.url()).pathname;
  const screens = [report, "/panel", "/panel/yeni", "/panel/krediler", "/panel/markalar", "/panel/toplu", "/panel/ayarlar"];

  for (const path of screens) {
    await page.goto(path);
    expect(await background(page), path).toBe(BLACK);
    await check(page, `${path} dark`);
  }

  await page.getByRole("button", { name: "Açık", exact: true }).click();
  await expect(page.getByRole("button", { name: "Açık", exact: true })).toHaveAttribute("aria-pressed", "true");
  for (const path of screens) {
    // A full load: the choice comes from the server, so the first paint is already light.
    await page.goto(path);
    expect(await background(page), path).toBe(WHITE);
    await check(page, `${path} light`);
  }

  await page.getByRole("button", { name: "Cihaz ayarı", exact: true }).click();
  await expect(page.getByRole("button", { name: "Cihaz ayarı", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.emulateMedia({ colorScheme: "dark" });
  await page.reload();
  expect(await background(page)).toBe(BLACK);
  await page.emulateMedia({ colorScheme: "light" });
  expect(await background(page)).toBe(WHITE);

  // The site itself does not follow the panel's choice.
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  expect(await background(page)).toBe(WHITE);
});

test("unknown addresses answer 404 on the right surface", async ({ page }) => {
  for (const path of ["/yok-boyle-bir-sayfa", "/kurallar/YOK-BOYLE"]) {
    const res = await page.goto(path);
    expect(res?.status(), path).toBe(404);
    await expect(page.getByRole("heading", { level: 1, name: "Bu adreste bir sayfa yok" })).toBeVisible();
    await expect(page.getByRole("banner")).toBeVisible();
    expect(await background(page)).toBe(WHITE);
    await check(page, path);
  }
  await signUp(page);
  for (const path of ["/panel/yok-boyle", "/panel/analiz/00000000-0000-4000-8000-000000000000"]) {
    const res = await page.goto(path);
    expect(res?.status(), path).toBe(404);
    await expect(page.getByRole("heading", { level: 1, name: "Aradığın kayıt burada değil" })).toBeVisible();
    expect(await background(page)).toBe(BLACK);
    await check(page, path);
  }
  await page.getByRole("link", { name: "Raporlara git" }).click();
  await page.waitForURL("**/panel/gecmis");
});

test("the offline page needs nothing from the network and is readable", async ({ page }) => {
  await page.goto("/offline.html");
  await check(page, "offline");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  // The service worker keeps only the page itself and this icon.
  const files = await page.evaluate(() => performance.getEntriesByType("resource").map((e) => new URL(e.name).pathname));
  expect(files.filter((f) => f !== "/icons/icon-192.png" && f !== "/favicon.ico")).toEqual([]);
});

test("with reduced motion the wall and the marks stand still", async ({ page }) => {
  await page.goto("/");
  await page.waitForTimeout(600);
  const moving = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running" && Number(a.effect?.getComputedTiming().duration) > 20).length);
  expect(moving).toBe(0);
  await expect(page.locator("mark").first()).toBeVisible();
});

test("a 320 px screen and 200% zoom keep every page readable without sideways scrolling", async ({ page }) => {
  test.setTimeout(120_000);
  await signUp(page);
  // 1280 px at 200% zoom lays out like a 640 px window.
  for (const width of [320, 640]) {
    await page.setViewportSize({ width, height: 720 });
    for (const path of ["/", "/fiyatlandirma", "/panel", "/panel/yeni", "/panel/uret", "/panel/toplu", "/panel/araclar", "/panel/ayarlar"]) {
      await page.goto(path);
      await noHorizontalScroll(page);
    }
  }
});

test("the panel works with the keyboard alone", async ({ page }) => {
  await signUp(page);
  await page.goto("/panel");
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "İçeriğe geç" });
  await expect(skip).toBeFocused();
  await page.keyboard.press("Control+k");
  const search = page.getByRole("dialog").getByRole("combobox").or(page.getByRole("dialog").getByRole("textbox")).first();
  await expect(search).toBeFocused();
  await page.keyboard.type("takvim");
  await page.keyboard.press("Enter");
  await page.waitForURL("**/panel/takvim");
  // Focus is always visible.
  await page.keyboard.press("Tab");
  const ring = await page.evaluate(() => {
    const s = getComputedStyle(document.activeElement!);
    return s.outlineStyle !== "none" || s.boxShadow !== "none";
  });
  expect(ring).toBe(true);
});
