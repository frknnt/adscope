import { beforeEach, describe, expect, it, vi } from "vitest";
import { AiBriefSchema, briefFromHash, briefHref, templateBrief } from "@/lib/inspiration/brief";
import { cleanAdLink, parseTags, platformOfLink } from "@/lib/inspiration/link";

const fakeAi = vi.hoisted(() => ({ generateBrief: vi.fn() }));
vi.mock("@/lib/analysis/service", () => ({ getAiProvider: () => (fakeAi.generateBrief.getMockImplementation() ? fakeAi : null) }));

const { buildBrief } = await import("@/lib/inspiration/service");

const ID = "11111111-1111-4111-8111-111111111111";
const pin = (over = {}) => ({ id: ID, adArchiveId: "1", sourceUrl: null, platform: "meta", folder: "", tags: ["kahve"], pageName: "Rakip Markası", title: "RAKİP BAŞLIK", body: "Rakibin özgün reklam metni", country: "DE", deliveryStart: null, note: "Ürünü kullanırken göstermesi hoşuma gitti", createdAt: "2026-12-25T00:00:00Z", ...over });
const repo = (pins: unknown[]) =>
  ({
    listPins: async () => pins,
    listBrands: async () => [{ id: "b1", name: "Luna", tagline: null, audienceNote: "Evde kahve içenler", bannedWords: ["mucize"] }],
    listAudiences: async () => [],
  }) as never;

describe("saved links", () => {
  it("keeps only the web address, without tracking, fragment or sign-in data", () => {
    expect(cleanAdLink("https://www.instagram.com/p/abc/?igsh=xyz&utm_source=a&k=1#yorum")).toBe("https://www.instagram.com/p/abc/?k=1");
    for (const bad of ["javascript:alert(1)", "data:text/html,x", "file:///etc/passwd", "https://u:p@a.com/", "localhost", "https://intranet/", "", null, 5]) expect(cleanAdLink(bad)).toBeNull();
    expect(cleanAdLink(`https://a.com/${"x".repeat(2100)}`)).toBeNull();
  });

  it("guesses the platform from the host, not from a lookalike", () => {
    expect(platformOfLink("https://m.facebook.com/ads/library/?id=1")).toBe("meta");
    expect(platformOfLink("https://www.tiktok.com/@a/video/1")).toBe("tiktok");
    expect(platformOfLink("https://adstransparency.google.com/x")).toBe("google");
    expect(platformOfLink("https://facebook.com.ornek.net/")).toBe("other");
  });

  it("cleans tags: no duplicates, at most 8", () => {
    expect(parseTags("#kahve, İndirim ,Kahve,, indirim")).toEqual(["kahve", "İndirim"]);
    expect(parseTags(Array.from({ length: 12 }, (_, i) => `t${i}`).join(","))).toHaveLength(8);
  });
});

describe("brief", () => {
  beforeEach(() => fakeAi.generateBrief.mockReset());

  it("template: uses notes, tags, brand and audience; the hook follows the notes", () => {
    const b = templateBrief({ notes: [{ note: "Fiyatı ilk cümlede söylüyor", tags: ["kahve"] }], brand: { name: "Luna", tagline: null, audienceNote: null, bannedWords: [] }, audience: { name: "Ev kahvecileri", ageMin: 25, ageMax: 40, need: "Hızlı sabah kahvesi" } });
    expect(b.angle).toContain("Fiyatı ilk cümlede söylüyor");
    expect(b.angle).toContain("Luna");
    expect(b.hook).toContain("koşulu ve bitiş tarihiyle");
    expect(b.audience).toContain("25-40 yaş");
    const long = templateBrief({ notes: Array.from({ length: 30 }, () => ({ note: "x".repeat(290), tags: [] })), brand: null, audience: null });
    expect(AiBriefSchema.safeParse(long).success).toBe(true);
  });

  it("the address fragment carries the edited brief and nothing reaches the query", () => {
    const b = { angle: "Açı & fikir", hook: "Kanca", audience: "Kitle" };
    const href = briefHref(b, ID, "");
    expect(href.startsWith("/panel/uret#")).toBe(true);
    expect(briefFromHash(href.slice(href.indexOf("#")))).toEqual({ brief: b, brandId: ID, audienceId: "" });
    expect(briefFromHash("#pano")).toBeNull();
    expect(briefFromHash(`#aci=${"x".repeat(5000)}`)).toBeNull();
  });

  it("never sends the other advertiser's name or text to the model, and strips banned words", async () => {
    fakeAi.generateBrief.mockResolvedValue({ ok: true, data: { angle: "Mucize kahve anını anlat", hook: "Kullanım anıyla başla", audience: "Ev kahvecileri" }, meta: {} });
    const r = await buildBrief(repo([pin()]), { pinIds: [ID], brandId: "b1", audienceId: null });
    expect(r).toMatchObject({ ok: true, source: "ai" });
    expect(JSON.stringify(fakeAi.generateBrief.mock.calls)).not.toMatch(/rakip/i);
    expect(r.ok && r.brief.angle).not.toMatch(/mucize/i);
  });

  it("falls back to the template when the model fails; needs a note and an own brand", async () => {
    fakeAi.generateBrief.mockResolvedValue({ ok: false, reason: "api_error", meta: {} });
    const r = await buildBrief(repo([pin()]), { pinIds: [ID], brandId: null, audienceId: null });
    expect(r).toMatchObject({ ok: true, source: "template" });
    expect(JSON.stringify(r)).not.toMatch(/rakib|RAKİP/);
    expect((await buildBrief(repo([pin({ note: "", tags: [] })]), { pinIds: [ID], brandId: null, audienceId: null })).ok).toBe(false);
    expect((await buildBrief(repo([pin()]), { pinIds: [ID], brandId: "yok", audienceId: null })).ok).toBe(false);
    expect((await buildBrief(repo([pin()]), { pinIds: ["başka"], brandId: null, audienceId: null })).ok).toBe(false);
  });
});
