import { describe, expect, it } from "vitest";
import { qualityLine } from "@/lib/campaign/variants";
import { DEFAULT_QUALITY_WEIGHTS, QUALITY_KEYS, qualityScores, qualitySummary, qualityTotal, type QualityInput } from "@/lib/engine/quality";
import type { QualityKey } from "@/lib/engine/types";

const good: QualityInput = {
  headline: "Luna gece kremi, 50 ml",
  primaryText: "Akşam yüzünü yıkadıktan sonra 2 dakikanı ayır. Luna gece kremi parfümsüzdür ve hızlı emilir. Sipariş için WhatsApp'tan yaz.",
  brandName: "Luna",
  requiredPhrases: ["parfümsüzdür"],
  bannedWords: ["mucize"],
};
const get = (i: QualityInput, key: QualityKey) => qualityScores(i).find((q) => q.key === key)!;

describe("quality sub-scores", () => {
  it("gives full marks and no fix to an ad that meets every check", () => {
    for (const q of qualityScores(good)) expect([q.key, q.score, q.fix]).toEqual([q.key, 100, null]);
    expect(qualitySummary(good)).toMatchObject({ total: 100, weightsVersion: 1 });
  });

  it("hook: a greeting without a concrete detail scores low and says what to change", () => {
    const q = get({ ...good, headline: "", primaryText: "Merhaba değerli takipçilerimiz, güzel bir ürünümüz çıktı. Sipariş için WhatsApp'tan yaz." }, "hook");
    expect(q.score).toBeLessThan(40);
    expect(q.fix).toContain("somut bir ayrıntı");
    expect(get({ ...good, primaryText: `${"Çok uzun bir açılış cümlesi yazılırsa okuyan asıl fikre gelmeden ".repeat(3)}vazgeçer 2 kez.` }, "hook").fix).toContain("90 karakterin");
  });

  it("hook of a video looks at what is said in the first three seconds", () => {
    expect(get({ ...good, spokenOpening: "Merhaba arkadaşlar" }, "hook").score).toBeLessThan(get(good, "hook").score!);
  });

  it("readability: shouting, long text and long sentences lose points", () => {
    expect(get({ ...good, primaryText: "ŞOK ŞOK ŞOK! KAÇIRMA! HEMEN AL! BÜYÜK FIRSAT SENİ BEKLİYOR!" }, "readability").fix).toContain("Büyük harf");
    expect(get({ ...good, primaryText: "Krem." }, "readability").fix).toContain("bir cümle uzat");
    expect(get({ ...good, primaryText: `${"bir iki üç dört beş altı yedi sekiz dokuz on ".repeat(8)}.` }, "readability").score).toBeLessThan(50);
    expect(get({ ...good, textOnImage: "x".repeat(90) }, "readability").score).toBeLessThan(100);
  });

  it("call to action: none, one and too many", () => {
    expect(get({ ...good, primaryText: "Akşam yüzünü yıkadıktan sonra kullan. Parfümsüzdür." }, "cta")).toMatchObject({ score: 0, fix: expect.stringContaining("Tek ve net bir çağrı") });
    expect(get({ ...good, primaryText: "Bizi ara, sipariş ver, randevu al, kaydol." }, "cta").fix).toContain("Çağrı sayısını azalt");
  });

  it("brand: missing name, missing phrase, banned word; not measured without a brand", () => {
    expect(get({ ...good, headline: "Gece kremi", primaryText: "Parfümsüzdür. Sipariş ver." }, "brand").fix).toContain("Luna");
    expect(get({ ...good, primaryText: "Luna gece kremi. Sipariş ver." }, "brand").fix).toContain("parfümsüzdür");
    expect(get({ ...good, primaryText: "Luna mucize krem, parfümsüzdür." }, "brand").fix).toContain("mucize");
    const none = get({ headline: "Gece kremi", primaryText: "Sipariş ver." }, "brand");
    expect(none.score).toBeNull();
    expect(none.fix).toContain("Marka seçilmedi");
  });

  it("is deterministic, weights only the measured scores, and AI notes never change a number", () => {
    expect(qualityScores(good)).toEqual(qualityScores(good));
    expect(qualityScores({ ...good, notes: { hook: "Görsel ilk bakışta boş." } }).map((q) => q.score)).toEqual(qualityScores(good).map((q) => q.score));
    const items = [{ key: "hook" as const, score: 100 }, { key: "cta" as const, score: 0 }, { key: "brand" as const, score: null }];
    expect(qualityTotal(items)).toBe(50);
    expect(qualityTotal(items, { version: 2, weights: { ...DEFAULT_QUALITY_WEIGHTS.weights, hook: 75, cta: 25 } })).toBe(75);
    expect(qualityTotal([{ key: "brand", score: null }])).toBeNull();
    expect(QUALITY_KEYS).toHaveLength(4);
  });

  it("never claims a success rate", () => {
    const text = JSON.stringify([qualityScores(good), qualityScores({ headline: "", primaryText: "x" })]) + qualityLine(qualitySummary(good));
    expect(text).not.toMatch(/başarı|garanti|tahmin/i);
    expect(qualityLine(qualitySummary(good))).toBe("Kanca 100, Okunabilirlik 100, Çağrı 100, Marka 100");
  });
});
