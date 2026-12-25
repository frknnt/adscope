import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { spawn, type ChildProcess } from "node:child_process";
import { createServer, type Server } from "node:http";
import { readFileSync } from "node:fs";
import { unzipSync } from "fflate";
import { balance, noHorizontalScroll, onboard, signUp } from "./helpers";

/**
 * Translation needs the AI, which the shared demo server keeps off. This spec starts its own demo
 * server with a fake Anthropic API next to it, so nothing changes for the other specs.
 */
const APP = "http://localhost:3105";
const AI_PORT = 3195;
test.describe.configure({ mode: "serial" });
test.use({ baseURL: APP });

let app: ChildProcess;
let fake: Server;
let failNext = false;
const prompts: { system: string; user: string }[] = [];

const TEXT: Record<string, Record<string, string>> = {
  English: { h: "Morning coffee at home", p: "Freshly ground beans with a balanced taste.", d: "Fresh coffee", c: "Shop now" },
  Arabic: { h: "قهوة الصباح في منزلك", p: "حبوب مطحونة طازجة بنكهة متوازنة.", d: "قهوة طازجة", c: "تسوق الآن" },
};

function answer(system: string, user: string) {
  if (/Türkçe reklam satırları/.test(system)) {
    const lang = user.includes("Arabic") ? "Arabic" : "English";
    const ids = [...user.matchAll(/^([hpdc])(\d+) \(en fazla/gm)];
    return { lines: ids.map(([, k, n]) => ({ id: `${k}${n}`, text: `${TEXT[lang][k]}${k === "c" ? "" : ` ${n}`}`, rule_ids: k === "h" && n === "1" ? ["UYDURMA-KART"] : [] })) };
  }
  const item = (text: string) => ({ text, framework: "fayda" });
  const names = ["bir", "iki", "üç", "dört", "beş", "altı", "yedi", "sekiz", "dokuz", "on"];
  return { headlines: names.map((n) => item(`Sabah kahven evde ${n}`)), primary_texts: names.map((n) => item(`Taze çekilmiş çekirdeklerle sakin bir sabah, ${n}.`)), descriptions: names.slice(0, 5).map((n) => item(`Taze kahve ${n}`)), ctas: ["Hemen incele"] };
}

test.beforeAll(async () => {
  test.setTimeout(180_000);
  fake = createServer(async (req, res) => {
    const chunks: Buffer[] = [];
    for await (const c of req) chunks.push(c as Buffer);
    const body = JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
    const system = String(body.system ?? "");
    const user = body.messages[0].content[0].text as string;
    prompts.push({ system, user });
    if (failNext) {
      failNext = false;
      return res.writeHead(400, { "content-type": "application/json" }).end(JSON.stringify({ type: "error", error: { type: "invalid_request_error", message: "x" } }));
    }
    res.writeHead(200, { "content-type": "application/json" }).end(
      JSON.stringify({ id: "msg_1", type: "message", role: "assistant", model: body.model, stop_reason: "end_turn", stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 }, content: [{ type: "text", text: JSON.stringify(answer(system, user)) }] }),
    );
  });
  await new Promise<void>((r) => fake.listen(AI_PORT, "127.0.0.1", r));
  app = spawn("npx", ["next", "dev", "-p", "3105"], {
    detached: true,
    stdio: "ignore",
    env: {
      ...process.env,
      NEXT_DIST_DIR: ".next-e2e-ai",
      APP_MODE: "demo",
      NEXT_PUBLIC_SUPABASE_URL: "",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "",
      SUPABASE_SECRET_KEY: "",
      ANTHROPIC_API_KEY: "e2e-fake-key",
      ANTHROPIC_BASE_URL: `http://127.0.0.1:${AI_PORT}`,
      DEMO_SESSION_SECRET: "e2e-only-secret-not-for-production-0123456789",
      RESEND_API_KEY: "",
    },
  });
  await expect.poll(() => fetch(`${APP}/giris`).then((r) => r.status, () => 0), { timeout: 150_000, intervals: [1000] }).toBe(200);
});

test.afterAll(async () => {
  if (app?.pid) process.kill(-app.pid, "SIGTERM");
  await new Promise<void>((r) => fake.close(() => r()));
});

async function axeClean(page: Page) {
  const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(axe.violations.map((v) => `${v.id}: ${v.nodes[0]?.html.slice(0, 120)}`)).toEqual([]);
}

test("copy results in English and Arabic: one credit each, nothing on failure, Arabic creative", async ({ page }) => {
  test.setTimeout(180_000);
  await signUp(page);
  await onboard(page);
  const start = await balance(page);
  await page.goto("/panel/uret?sekme=metin");
  await page.getByLabel("Kısa açıklama (adres yoksa gerekli)").fill("Taze çekilmiş kahve");
  await page.getByRole("button", { name: "Metinleri üret" }).click();
  const box = page.getByRole("region", { name: "Başka dilde" });
  await expect(box.getByText("AdScope hedef ülkenin mevzuatını kontrol etmez")).toBeVisible();

  failNext = true;
  await box.getByRole("button", { name: "Çevir · 1 kredi" }).click();
  await expect(box.getByRole("alert")).toContainText("Kredin düşmedi");
  await box.getByRole("button", { name: "Çevir · 1 kredi" }).click();
  await expect(box.getByRole("status")).toContainText("İngilizce çeviri hazır. 1 kredi düştü.");
  await expect(box.getByText("Morning coffee at home 1", { exact: true })).toBeVisible();
  expect(prompts.at(-1)!.user).toContain("(en fazla 40 karakter)");
  expect(prompts.at(-1)!.user).not.toContain("TR-");
  await expect(box.getByText("UYDURMA-KART")).toHaveCount(0);

  await box.getByLabel("Dil").selectOption("ar");
  await box.getByRole("button", { name: "Çevir · 1 kredi" }).click();
  const line = box.locator('p[lang="ar"]').first();
  await expect(line).toHaveAttribute("dir", "rtl");
  await noHorizontalScroll(page);
  await axeClean(page);
  const result = page.url();

  await box.getByRole("link", { name: "Çeviriyle görsel yap" }).click();
  const gallery = page.locator("#gorseller");
  await expect(gallery.getByText("Kural puanı yalnızca Türkçe metin için hesaplanır")).toBeVisible();
  await expect(gallery.getByRole("img", { name: /Manşet yerleşimi/ })).toBeVisible();
  const img = await page.request.get((await gallery.getByRole("img", { name: /Manşet yerleşimi/ }).getAttribute("src"))!);
  expect(img.headers()["content-type"]).toBe("image/png");
  await gallery.getByRole("link", { name: /Düzenle\s*: Manşet/ }).click();
  await page.waitForURL(/duzenle\?/);
  await expect(page.getByText("Yazarken çıkan kural uyarıları Türkçe metin içindir.")).toBeVisible();
  await page.getByRole("button", { name: "Düzeni aynala (sağdan sola)" }).click();
  await expect(page.getByText(/düzeni yatayda aynalandı/).first()).toBeAttached();

  // Both languages are still there after a reload; one copy run and two translations were paid.
  await page.goto(result);
  await expect(page.getByLabel("Dil").locator("option", { hasText: "(çevrildi)" })).toHaveCount(2);
  expect(await balance(page)).toBe(start - 3);
});

test("campaign package: translated texts and creatives in their own folder", async ({ page }) => {
  test.setTimeout(180_000);
  await signUp(page);
  await onboard(page);
  await page.goto("/panel/krediler");
  for (const c of await page.getByRole("checkbox").all()) await c.check();
  await page.getByRole("button", { name: /Demo: 30 kredi ekle/ }).click();
  await expect.poll(() => balance(page)).toBeGreaterThan(20);
  const start = await balance(page);
  await page.goto("/panel/uret");
  await page.getByLabel("Ya da kısa açıklama").fill("Taze çekilmiş kahve");
  await page.getByRole("button", { name: "Paketi hazırla" }).click();
  await page.getByRole("button", { name: "Önizlemeleri göster" }).click();
  const box = page.getByRole("region", { name: "Başka dilde (isteğe bağlı)" });
  await box.getByLabel("Dil").selectOption("ar");
  await box.getByRole("button", { name: "Çevir · 1 kredi" }).click();
  await expect(box.getByRole("status")).toContainText("Arapça çeviri hazır");
  await expect(page.getByText("Arapça metin tablosu ve 12 PNG")).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: /Paketi indir \(/ }).click();
  const files = unzipSync(new Uint8Array(readFileSync((await (await download).path())!)));
  expect(Object.keys(files).filter((f) => f.startsWith("gorseller-ar/"))).toHaveLength(12);
  expect(Object.keys(files).filter((f) => f.startsWith("gorseller/"))).toHaveLength(12);
  const csv = new TextDecoder().decode(files["metinler-ar.csv"]);
  expect(csv).toContain("قهوة الصباح في منزلك 1");
  expect(csv).toContain("AdScope hedef ülkenin mevzuatını kontrol etmez");
  expect(await balance(page)).toBe(start - 5);
});
