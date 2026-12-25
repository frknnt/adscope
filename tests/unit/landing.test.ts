import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { RULE_CATALOG } from "@/lib/rules/catalog";
import { SAMPLE_ADS } from "@/lib/landing/ads";
import { landingSamples, sectorRisks } from "@/lib/landing/samples";

describe("landing page data", () => {
  it("ships a picture for every sample ad and labels it as an example", () => {
    for (const ad of SAMPLE_ADS) {
      expect(existsSync(`public${ad.src}`), ad.src).toBe(true);
      expect(ad.alt).toMatch(/^Örnek reklam: /);
    }
  });

  it("takes marks, rule and safe text of every sector from the engine", async () => {
    const samples = await landingSamples();
    expect(samples.map((s) => s.label)).toEqual(["Takviye gıda", "Kozmetik", "Klinik", "Kurs", "Emlak", "Finans", "E-ticaret"]);
    for (const s of samples) {
      expect(s.marks.length, s.label).toBeGreaterThan(0);
      expect(s.safe).not.toBe(s.text);
      expect(s.safe).not.toMatch(/garantili|kesin sonuç|risksiz/i);
      const card = RULE_CATALOG.find((r) => r.id === s.rule?.id);
      expect(card, s.label).toBeTruthy();
      expect(s.rule?.verified).toBe(card?.status === "active");
      // A card that is not verified yet may only give a note.
      if (!s.rule?.verified) expect(s.rule?.severity).toBe("info");
    }
  });

  it("lists two risk types from the sector's own cards", () => {
    for (const s of ["takviye_gida", "kozmetik", "estetik_klinik", "kurs_egitim", "emlak", "finans"] as const) {
      const risks = sectorRisks(s);
      expect(risks).toHaveLength(2);
      for (const r of risks) expect(RULE_CATALOG.find((c) => c.id === r.id)?.sector).toBe(s);
    }
  });
});
