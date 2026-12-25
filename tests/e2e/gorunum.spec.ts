import { expect, test, type Page } from "@playwright/test";
import { fillWizard, signUp } from "./helpers";

// Reference pictures of the four key screens. They were made on Linux with the bundled Chromium, so the
// comparison runs in one project only; a deliberate change is accepted with --update-snapshots.

const SIZES = [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
];

async function compare(page: Page, name: string) {
  await page.evaluate(() => document.fonts.ready);
  // The dev server's own badge is not part of the product.
  await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });
  for (const size of SIZES) {
    await page.setViewportSize(size);
    await page.waitForTimeout(250);
    await expect(page).toHaveScreenshot(`${name}-${size.width}.png`, {
      animations: "disabled",
      caret: "hide",
      maxDiffPixelRatio: 0.01,
      // Dates, report ids and the account's own address change with every run.
      mask: [page.locator("time"), page.getByText(/tarihinde silinir/), page.getByRole("region", { name: "Yaklaşan sezon günleri" }), page.getByText(/@example\.com/)],
    });
  }
}

test("the key screens look like their references", async ({ page }, info) => {
  test.skip(info.project.name !== "demo-desktop", "One set of references, made at both widths in one project.");
  test.setTimeout(120_000);
  await page.goto("/");
  await compare(page, "landing");
  await signUp(page);
  await page.goto("/panel/yeni");
  await compare(page, "yeni-analiz");
  await fillWizard(page);
  await page.getByRole("button", { name: "Analizi başlat" }).click();
  await page.waitForURL(/\/panel\/analiz\/[0-9a-f-]{36}$/, { timeout: 60_000 });
  await expect(page.getByRole("img", { name: /reklam/i }).first()).toBeVisible();
  await compare(page, "rapor");
  await page.goto("/panel");
  await compare(page, "panel");
});
