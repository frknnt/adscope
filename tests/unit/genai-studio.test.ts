import sharp from "sharp";
import { describe, expect, it } from "vitest";
import type { GenerationRecord, ProviderSpendRow } from "@/lib/data/types";
import { generationFiles } from "@/lib/data/generation-files";
import { monthStartIso } from "@/lib/data/genai-shared";
import { safeScenes, templateEnhance, templateIdeas } from "@/lib/genai/ideas";
import { jobPrice } from "@/lib/genai/jobs";
import { prepareEdit, prepareExpand, thumbnail } from "@/lib/genai/pixels";
import { filterGallery, galleryFolders, galleryHref, galleryItem, parseGalleryFilters } from "@/lib/panel/gallery";
import { summarizeSpend } from "@/lib/panel/spend";

/** Noise, so that any change outside the area would show. */
async function noise(width: number, height: number) {
  const data = Buffer.alloc(width * height * 3);
  for (let i = 0; i < data.length; i++) data[i] = (i * 7919 + (i >> 5) * 31) % 256;
  return new Uint8Array(await sharp(data, { raw: { width, height, channels: 3 } }).png().toBuffer());
}
const flat = async (width: number, height: number, background: string) => new Uint8Array(await sharp({ create: { width, height, channels: 3, background } }).png().toBuffer());
const raw = async (b: Uint8Array) => sharp(b).removeAlpha().raw().toBuffer({ resolveWithObject: true });
async function maskOf(width: number, height: number, left: number, top: number, w: number, h: number) {
  const white = await sharp({ create: { width: w, height: h, channels: 3, background: "#fff" } }).png().toBuffer();
  return new Uint8Array(await sharp({ create: { width, height, channels: 3, background: "#000" } }).composite([{ input: white, left, top }]).png().toBuffer());
}

describe("area edit", () => {
  it("leaves every pixel outside the area as it was, whatever the model returns", async () => {
    const [W, H] = [400, 500];
    const photo = await noise(W, H);
    const p = await prepareEdit(photo, await maskOf(200, 250, 50, 50, 60, 80));
    if (!p.ok) throw new Error(p.error);
    expect(p.value.aspect).toBe("4:5");
    // The "model" redraws the whole picture in red and at another size.
    const done = await p.value.finish(await flat(1024, 1280, "#ff0000"));
    expect(done).toMatchObject({ width: W, height: H });
    const [a, b] = [await raw(photo), await raw(done.bytes)];
    let outside = 0;
    let redInside = 0;
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 3;
        // The mask is half the size of the photo; two pixels of slack for its scaled edge.
        const out = x < 98 || x > 222 || y < 98 || y > 262;
        if (out && (a.data[i] !== b.data[i] || a.data[i + 1] !== b.data[i + 1] || a.data[i + 2] !== b.data[i + 2])) outside += 1;
        if (x > 120 && x < 200 && y > 120 && y < 240 && b.data[i] > 250 && b.data[i + 1] < 5) redInside += 1;
      }
    expect(outside).toBe(0);
    expect(redInside).toBe(79 * 119);
  });

  it("keeps odd ratios by padding what is sent and cutting it off again", async () => {
    const photo = await noise(600, 200);
    const p = await prepareEdit(photo, await maskOf(600, 200, 0, 0, 100, 200));
    if (!p.ok) throw new Error(p.error);
    const sent = await sharp(p.value.image).metadata();
    expect(sent.width! / sent.height!).toBeCloseTo(16 / 9, 1);
    expect((await sharp(p.value.mask).metadata()).width).toBe(sent.width);
    expect(await p.value.finish(await flat(1280, 720, "#00ff00"))).toMatchObject({ width: 600, height: 200 });
  });

  it("refuses an empty area, a whole-picture area and broken files", async () => {
    const photo = await noise(200, 200);
    expect(await prepareEdit(photo, await flat(200, 200, "#000"))).toMatchObject({ ok: false, error: "Önce değişecek alanı işaretle." });
    expect(await prepareEdit(photo, await flat(200, 200, "#fff"))).toMatchObject({ ok: false });
    expect(await prepareEdit(new Uint8Array([1, 2, 3]), photo)).toMatchObject({ ok: false });
  });
});

describe("canvas expansion", () => {
  it("adds canvas around the photo and changes only a thin seam", async () => {
    const photo = await noise(400, 400);
    for (const [position, top] of [["bas", 0], ["orta", 155], ["son", 311]] as const) {
      const p = await prepareExpand(photo, "9:16", position);
      if (!p.ok) throw new Error(p.error);
      const done = await p.value.finish(await flat(720, 1280, "#0000ff"));
      expect(done).toMatchObject({ width: 400, height: 711 });
      const [a, b] = [await raw(photo), await raw(done.bytes)];
      let changed = 0;
      for (let y = 10; y < 390; y++) for (let c = 0; c < 1200; c++) if (a.data[y * 1200 + c] !== b.data[(y + top) * 1200 + c]) changed += 1;
      expect(changed).toBe(0);
      const added = position === "bas" ? 700 : 5;
      expect([...b.data.subarray(added * 1200, added * 1200 + 3)]).toEqual([0, 0, 255]);
    }
  });

  it("refuses the ratio the photo already has and limits the size", async () => {
    expect(await prepareExpand(await noise(300, 300), "1:1", "orta")).toMatchObject({ ok: false, error: "Görsel zaten bu oranda. Başka bir oran seç." });
    const p = await prepareExpand(await flat(3000, 2000, "#abcdef"), "9:16", "orta");
    if (!p.ok) throw new Error(p.error);
    const m = await sharp(p.value.image).metadata();
    expect(Math.max(m.width!, m.height!)).toBeLessThanOrEqual(3072);
  });

  it("makes small previews and none for broken files", async () => {
    expect(await sharp((await thumbnail(await noise(900, 300)))!).metadata()).toMatchObject({ format: "webp", width: 480, height: 160 });
    expect(await thumbnail(new Uint8Array([1, 2]))).toBeNull();
  });
});

describe("prices", () => {
  it("video costs two credits per second and larger pictures cost more", () => {
    const video = (seconds: 4 | 6 | 8 | 10) => jobPrice({ op: "ai_video", description: "", aspect: "9:16", seconds }).credits;
    expect([video(4), video(6), video(8), video(10)]).toEqual([8, 12, 16, 20]);
    const image = (size: "1K" | "2K" | "4K") => jobPrice({ op: "ai_image", description: "", aspect: "1:1", size, count: 3, from: 0 }).credits;
    expect([image("1K"), image("2K"), image("4K")]).toEqual([3, 6, 12]);
  });
});

describe("scene ideas", () => {
  it("gives three different scenes around the user's own words, without contact details", () => {
    for (const medium of ["image", "video"] as const) {
      const ideas = templateIdeas("El yapımı seramik kupa, ali@ornek.com", medium);
      expect(new Set(ideas.map((i) => i.scene)).size).toBe(3);
      for (const i of ideas) {
        expect(i.scene).toContain("El yapımı seramik kupa");
        expect(i.scene).not.toContain("@");
      }
      expect(safeScenes(ideas, "genel", [])).toHaveLength(3);
    }
  });

  it("adds only what the description lacks", () => {
    expect(templateEnhance("Seramik kupa", "image").scene).toMatch(/^Seramik kupa, .*gün ışığı.*arka plan/);
    const full = "Kupa yakın planda, sabah ışığında, arka plan bulanık, sıcak renkler";
    expect(templateEnhance(full, "image").scene).toBe(full);
  });

  it("drops scenes the rule engine warns about, banned words and duplicates", () => {
    const ok = { title: "Sade", scene: "Kremin tüpü açık renkli zeminde, yan ışıkla" };
    const kept = safeScenes([ok, { ...ok, title: "Aynısı" }, { title: "Mucize", scene: "7 günde kesin sonuç veren krem, sivilceleri tedavi eder" }, { title: "Rakip", scene: "Rakipmarka kutusunun yanında krem tüpü" }], "kozmetik" as never, ["rakipmarka"]);
    expect(kept).toEqual([ok]);
  });
});

const gen = (p: Partial<GenerationRecord>): GenerationRecord => ({ id: "00000000-0000-4000-8000-000000000001", kind: "ai_image", brandId: null, platform: null, creditCost: 1, output: {}, createdAt: "2026-12-25T10:00:00Z", expiresAt: "2027-03-25T10:00:00Z", title: null, favorite: false, folder: null, ...p });

describe("Üretimlerim", () => {
  const items = [
    gen({ output: { op: "ai_image", description: "Mermer tezgâhta ŞİŞE", files: [{ path: "u/1.png", name: "a.png", mime: "image/png" }] }, favorite: true, folder: "Bahar" }),
    gen({ kind: "ai_video", output: { op: "ai_video", description: "Kamera yaklaşıyor", files: [{ name: "v.mp4", mime: "video/mp4" }] } }),
    gen({ kind: "copy", title: "Kahve metni", folder: "Çay" }),
    gen({ kind: "translation", output: { sourceId: "00000000-0000-4000-8000-000000000009" } }),
    gen({ kind: "tool", output: { op: "upscale", files: [{ name: "b.png", mime: "image/png" }] } }),
  ].map(galleryItem);

  it("names every output and links to the page or tool that fits it", () => {
    expect(items.map((i) => i.title)).toEqual(["Mermer tezgâhta ŞİŞE", "Kamera yaklaşıyor", "Kahve metni", "Çeviri", "Büyütme"]);
    expect(items[0].again).toBe("/panel/araclar?arac=yz-gorsel&yeniden=00000000-0000-4000-8000-000000000001");
    expect(items[0].files[0].href).toBe("/api/generations/00000000-0000-4000-8000-000000000001/files/0");
    expect(items[2].open).toContain("/panel/uret?sekme=metin&sonuc=");
    expect(items[3].open).toContain("00000000-0000-4000-8000-000000000009");
    expect(items[4].again).toBeNull();
  });

  it("filters by type, star, folder and Turkish text", () => {
    const f = (sp: Record<string, string>) => filterGallery(items, parseGalleryFilters(sp)).length;
    expect([f({}), f({ tur: "gorsel" }), f({ tur: "video" }), f({ tur: "metin" }), f({ favori: "1" }), f({ klasor: "Bahar" }), f({ q: "şişe" }), f({ tur: "hata" }), f({ tur: "video", q: "şişe" })]).toEqual([5, 2, 1, 2, 1, 1, 1, 5, 0]);
    expect(galleryFolders(items)).toEqual(["Bahar", "Çay"]);
    expect(galleryHref(parseGalleryFilters({ tur: "video", q: "a&b" }), { favorite: true })).toBe("/panel/uretimlerim?tur=video&favori=1&q=a%26b");
  });

  it("collects only real storage paths of an output", () => {
    expect(generationFiles({ files: [{ path: "a" }, { path: 3 }, {}] })).toEqual(["a"]);
  });
});

describe("cost summary", () => {
  it("counts uncertain calls as spent, keeps reserved apart and ignores released", () => {
    const row = (p: Partial<ProviderSpendRow>): ProviderSpendRow => ({ provider: "gemini", op: "ai_image", model: "m", usd: 1, credits: 2, status: "spent", createdAt: "", ...p });
    const s = summarizeSpend([row({}), row({ status: "uncertain", credits: 0 }), row({ status: "released", usd: 9 }), row({ status: "reserved", usd: 5 }), row({ op: "ai_video", usd: 7 })]);
    expect(s).toMatchObject({ usd: 9, reservedUsd: 5, uncertain: 1, credits: 4 });
    expect(s.groups.map((g) => [g.op, g.calls])).toEqual([["ai_video", 1], ["ai_image", 2]]);
  });

  it("starts the month at midnight in Türkiye", () => {
    expect(monthStartIso(new Date("2026-12-31T20:59:00Z"))).toBe("2026-11-30T21:00:00.000Z");
    expect(monthStartIso(new Date("2026-12-31T21:01:00Z"))).toBe("2026-12-31T21:00:00.000Z");
  });
});
