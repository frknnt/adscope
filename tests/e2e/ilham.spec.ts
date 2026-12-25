import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { noHorizontalScroll, onboard, signUp } from "./helpers";

test("board: a link from the extension, folder and tag filters, brief to the campaign package", async ({ page }) => {
  test.setTimeout(75_000);
  await signUp(page);
  await onboard(page);

  // An empty board says what to do next.
  await page.goto("/panel/ilham");
  await page.getByRole("tab", { name: /^Panom/ }).click();
  await expect(page.getByText("Panon henüz boş")).toBeVisible();

  // What the extension opens: the address is in the fragment and is removed after reading.
  await page.goto(`/panel/ilham/kaydet#${new URLSearchParams({ url: "https://www.tiktok.com/@ornek/video/42?utm_source=x" })}`);
  await expect(page.getByLabel("Bağlantı")).toHaveValue("https://www.tiktok.com/@ornek/video/42");
  await expect(page.getByLabel("Platform")).toHaveValue("tiktok");
  expect(page.url()).not.toContain("#");
  await page.getByLabel("Notun").fill("Ürünü kullanırken gösteriyor, ilk karede bardak dolu");
  await page.getByLabel("Klasör").fill("Kış");
  await page.getByLabel("Etiketler").fill("kahve, kullanım");
  expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze()).violations).toEqual([]);
  await page.getByRole("button", { name: "Panoma kaydet" }).click();
  await expect(page.getByText("Panona kaydedildi.")).toBeVisible();

  // The extension always opens a new tab.
  await page.goto("about:blank");
  await page.goto(`/panel/ilham/kaydet#${new URLSearchParams({ url: "https://ornek-marka.com/kampanya" })}`);
  await page.getByLabel("Notun").fill("Fiyatı açıkça yazıyor");
  await page.getByRole("button", { name: "Panoma kaydet" }).click();
  await page.getByRole("link", { name: "Panoyu aç" }).click();

  const board = page.getByRole("region", { name: "Panom" });
  if (!(await board.isVisible())) await page.getByRole("tab", { name: /^Panom/ }).click();
  await expect(board.getByRole("listitem")).toHaveCount(2);
  await board.getByLabel("Klasör").selectOption("Kış");
  await expect(board.getByRole("listitem")).toHaveCount(1);
  await expect(board.getByText("tiktok.com", { exact: true })).toBeVisible();

  // The note stays editable; the source does not.
  await board.getByRole("button", { name: "Notu ve klasörü düzenle" }).click();
  await board.getByLabel("Notun").fill("Ürünü nasıl kullandığını gösteriyor");
  await board.getByRole("button", { name: "Kaydet", exact: true }).click();
  await expect(board.getByText("Ürünü nasıl kullandığını gösteriyor")).toBeVisible();
  await noHorizontalScroll(page);
  expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze()).violations).toEqual([]);

  await expect(board.getByRole("button", { name: "Brif oluştur" })).toBeDisabled();
  await board.getByRole("checkbox").check();
  await board.getByRole("button", { name: "Brif oluştur" }).click();
  const dialog = page.getByRole("dialog", { name: "Brif oluştur" });
  await dialog.getByRole("button", { name: "Brifi yaz" }).click();
  await expect(dialog.getByLabel("Açı")).toHaveValue(/Ürünü nasıl kullandığını gösteriyor/);
  await expect(dialog.getByLabel("Kanca fikri")).toHaveValue(/kullanılırken göster/);
  await dialog.getByLabel("Kitle", { exact: true }).fill("Evde kahve içenler");
  await dialog.getByRole("link", { name: "Kampanya paketine gönder" }).click();

  await page.waitForURL("**/panel/uret");
  await expect(page.getByText("İlham panosundan gelen brif")).toBeVisible();
  await expect(page.getByLabel("Kitle", { exact: true })).toHaveValue("Evde kahve içenler");
  expect(page.url()).not.toContain("#");
  await page.getByLabel("Ya da kısa açıklama").fill("El yapımı seramik kahve kupası, 300 ml.");
  await page.getByRole("button", { name: "Paketi hazırla" }).click();
  await expect(page.getByRole("heading", { name: /^2\. / })).toBeVisible({ timeout: 30_000 });
});
