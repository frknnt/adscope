import { describe, expect, it } from "vitest";
import { AD_SIZE_IDS, CREATIVE_SIZE_IDS, CREATIVE_SIZES, PRODUCT_SIZE_IDS, SIZE_GROUPS } from "@/lib/creative/sizes";
import { applyToAllSizes, parseDoc, productOnly, type EditorDoc, type EditorFrame } from "@/lib/creative/editor";
import { marketplaceNotes } from "@/lib/creative/marketplace";
import type { Plan, PlanElement } from "@/lib/creative/layouts";
import { withDpi } from "@/lib/creative/png-dpi";
import { runRuleEngine } from "@/lib/engine/rule-engine";
import { MARKETPLACE_CATEGORY, PLATFORM_IDS, ruleAppliesTo } from "@/lib/platforms";
import { RULE_CATALOG } from "@/lib/rules/catalog";

const S = CREATIVE_SIZES["urun-kare"].w;
const image = (share: number): PlanElement => ({ kind: "image", x: 0, y: 0, w: S * share, h: S * share, src: "data:", fit: "contain" });
const text: PlanElement = { kind: "text", role: "headline", x: 0, y: 0, w: 100, lines: ["%50 indirim"], size: 40, weight: 800, color: "#000000", on: "#ffffff", align: "left", lineHeight: 1.2 };
const plan = (elements: PlanElement[], background = "#ffffff"): Plan => ({ w: S, h: S, background, elements, overflow: [] });

describe("marketplace sizes", () => {
  it("every size belongs to one group; packages keep the four ad sizes", () => {
    expect(SIZE_GROUPS.flatMap((g) => g.ids).sort()).toEqual([...CREATIVE_SIZE_IDS].sort());
    expect(AD_SIZE_IDS).toHaveLength(4);
    expect(CREATIVE_SIZES["urun-dikey"]).toMatchObject({ w: 1200, h: 1800 });
  });

  it("cards are unverified, sourced, dated and never fire in an ad check", () => {
    const cards = RULE_CATALOG.filter((r) => r.category === MARKETPLACE_CATEGORY);
    expect(cards.map((c) => c.id).sort()).toEqual(["MP-AMAZON-URUN-GORSELI", "MP-GOOGLE-URUN-GORSELI", "MP-TRENDYOL-GORSEL-BOYUTU"]);
    for (const c of cards) {
      expect(c.status).toBe("requires_review");
      expect(c.sourceUrl).toMatch(/^https:\/\/(support\.google\.com|developers\.trendyol\.com|sell\.amazon\.com)\//);
      expect(c.lastVerifiedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      for (const p of PLATFORM_IDS) expect(ruleAppliesTo(c, p)).toBe(false);
    }
    const rules = cards.map((c) => ({ ...c, versionId: c.id }));
    expect(runRuleEngine({ headline: "Beyaz zemin", primaryText: "Ürün görseli logo %50 indirim", description: "", flags: { influencerPost: false, aiHumanCharacter: false, aiRealPersonCopy: false } }, rules)).toEqual([]);
  });

  it("notes copy, colour, missing product and product share; a clean product photo passes", () => {
    expect(marketplaceNotes(plan([image(0.82)]), "urun-kare")).toEqual([]);
    expect(marketplaceNotes(plan([image(0.82), text]), "urun-kare").map((n) => n.ruleId)).toEqual(["MP-GOOGLE-URUN-GORSELI"]);
    expect(marketplaceNotes(plan([image(0.82)], "#0b1b3f"), "urun-kare").map((n) => n.ruleId)).toEqual(["MP-AMAZON-URUN-GORSELI"]);
    expect(marketplaceNotes(plan([]), "urun-kare")[0].message).toContain("ürün fotoğrafı yok");
    expect(marketplaceNotes(plan([image(0.5)]), "urun-kare")[0].message).toContain("%50");
    // Only rules that could be read are applied: nothing is claimed about Trendyol's copy or ground.
    expect(marketplaceNotes(plan([text], "#0b1b3f"), "urun-dikey")).toEqual([]);
    for (const s of AD_SIZE_IDS) expect(marketplaceNotes(plan([text]), s)).toEqual([]);
  });

  it("older documents get the new frames; 'product only' centres the photo on white and hides the rest", () => {
    const frame: EditorFrame = {
      background: { color: "#0b1b3f", asset: null },
      layers: [
        { id: "baslik", type: "text", role: "headline", x: 80, y: 80, w: 800, h: 200, text: "Merhaba", size: 80 },
        { id: "urun", type: "image", x: 100, y: 400, w: 300, h: 300, asset: "urun-1" },
      ],
    };
    const old = { v: 1, brandId: null, platform: "meta", sector: "genel", frames: { kare: frame, dikey: frame, hikaye: frame, yatay: frame }, assets: {} };
    const doc = parseDoc(old) as EditorDoc;
    for (const s of PRODUCT_SIZE_IDS) expect(doc.frames[s].layers).toHaveLength(2);
    expect(parseDoc(JSON.parse(JSON.stringify(doc)))).toEqual(doc);
    expect(applyToAllSizes(doc, "yatay").frames["urun-kare"].layers).toHaveLength(2);
    const clean = productOnly(doc.frames["urun-kare"], "urun-kare");
    expect(clean.background).toEqual({ color: "#ffffff", asset: null });
    expect(clean.layers.find((l) => l.id === "baslik")?.hidden).toBe(true);
    const p = clean.layers.find((l) => l.id === "urun")!;
    expect([p.w, p.h, p.x]).toEqual([1230, 1230, 135]);
  });

  it("writes 96 dpi into the PNG and leaves anything else alone", () => {
    const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
    const out = Buffer.from(withDpi(new Uint8Array(png), 96));
    expect(out.length).toBe(png.length + 21);
    expect(out.toString("latin1", 37, 41)).toBe("pHYs");
    expect(out.readUInt32BE(41)).toBe(3780);
    const junk = new Uint8Array([1, 2, 3]);
    expect(withDpi(junk, 96)).toBe(junk);
  });
});
