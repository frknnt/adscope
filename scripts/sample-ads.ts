/**
 * Draws the "Örnek reklam" pictures of the public site (public/ornek/*.webp) with the same renderer the
 * product uses for its template creatives. Every product, name and drawing here is made up for AdScope.
 *
 *   npm run sample:ads
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import type { BrandFontId } from "@/lib/brand/kit";
import { loadCreativeFont, type LoadedFont } from "@/lib/creative/fonts";
import type { Plan, PlanElement } from "@/lib/creative/layouts";
import { renderPlanPng } from "@/lib/creative/render";
import { CREATIVE_SIZES, type CreativeSizeId } from "@/lib/creative/sizes";
import { fitBlock } from "@/lib/creative/text-fit";
import { SAMPLE_ADS } from "@/lib/landing/ads";

const OUT = path.join(process.cwd(), "public", "ornek");

/* ---------- Drawings (400 × 400) ---------- */

const svg = (body: string) => `data:image/svg+xml;base64,${Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="400" height="400">${body}</svg>`).toString("base64")}`;
const shadow = (cx: number, cy: number, rx: number, ry = 12) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="#000" opacity=".16"/>`;

const ART = {
  pouch: svg(`${shadow(200, 372, 130)}
    <path d="M96 62h208l14 300c0 8-6 12-14 12H96c-8 0-14-4-14-12z" fill="#d9b98c"/><path d="M96 62h208l2 34H94z" fill="#c3a071"/><path d="M94 96h212" stroke="#a9875a" stroke-width="3" stroke-dasharray="9 7"/>
    <path d="M318 362 304 62h-26l10 312h16c8 0 14-4 14-12z" fill="#000" opacity=".08"/>
    <rect x="122" y="136" width="156" height="180" rx="10" fill="#fffaf0"/><path d="M200 268c-46-18-54-66-26-100 40 16 56 54 26 100z" fill="#4e8a4b"/><path d="M200 268c30-30 62-22 66-60-38-4-66 18-66 60z" fill="#7db36f"/><path d="M200 272c-8-32-14-58-20-80" stroke="#2f5e31" stroke-width="4" fill="none" stroke-linecap="round"/>
    <rect x="150" y="286" width="100" height="10" rx="5" fill="#cdbfa3"/>`),
  jar: svg(`${shadow(200, 344, 146)}
    <rect x="62" y="190" width="276" height="150" rx="34" fill="#f7efe9"/><rect x="62" y="190" width="70" height="150" rx="34" fill="#fff"/><path d="M304 190a34 34 0 0 1 34 34v82a34 34 0 0 1-34 34h-30c20-40 20-110 0-150z" fill="#e3d2c7"/>
    <rect x="52" y="112" width="296" height="86" rx="18" fill="#e9b7a4"/><path d="M52 176h296v4a18 18 0 0 1-18 18H70a18 18 0 0 1-18-18z" fill="#d29a85"/><rect x="74" y="126" width="120" height="12" rx="6" fill="#f6d5c8"/>
    <rect x="128" y="246" width="144" height="12" rx="6" fill="#c08f7b"/><rect x="152" y="272" width="96" height="9" rx="4.5" fill="#dcc0b3"/>`),
  serum: svg(`${shadow(200, 380, 76)}
    <rect x="166" y="34" width="68" height="72" rx="30" fill="#2b2b30"/><rect x="156" y="98" width="88" height="44" rx="8" fill="#d8b36a"/><path d="M156 112h88M156 126h88" stroke="#b8924a" stroke-width="3"/>
    <path d="M128 176c0-22 14-34 34-34h76c20 0 34 12 34 34v176c0 14-10 24-24 24h-96c-14 0-24-10-24-24z" fill="#c77b3b"/><path d="M128 176c0-22 14-34 34-34h10v234h-20c-14 0-24-10-24-24z" fill="#e39a59"/>
    <rect x="146" y="206" width="108" height="118" rx="6" fill="#fff8ee"/><rect x="164" y="228" width="72" height="10" rx="5" fill="#8a5426"/><rect x="164" y="250" width="50" height="8" rx="4" fill="#d6b793"/><circle cx="222" cy="292" r="14" fill="#e39a59"/>`),
  capsules: svg(`${shadow(170, 366, 112)}
    <rect x="86" y="40" width="168" height="66" rx="12" fill="#f4f4f5"/><path d="M106 46v54M126 46v54M146 46v54M166 46v54M186 46v54M206 46v54M230 46v54" stroke="#d4d4d8" stroke-width="4"/>
    <path d="M78 134c0-18 12-28 28-28h128c16 0 28 10 28 28v204c0 16-10 26-26 26H104c-16 0-26-10-26-26z" fill="#1f7a68"/><path d="M78 134c0-18 12-28 28-28h12v258h-14c-16 0-26-10-26-26z" fill="#2f9c86"/>
    <rect x="78" y="172" width="184" height="126" fill="#fdf7e6"/><rect x="104" y="196" width="112" height="15" rx="7.500" fill="#1f7a68"/><rect x="104" y="224" width="80" height="9" rx="4.500" fill="#c9bf9f"/><circle cx="218" cy="262" r="17" fill="#f2b33d"/>
    <g transform="rotate(-28 320 330)"><rect x="276" y="312" width="92" height="38" rx="19" fill="#f2b33d"/><path d="M322 312h27a19 19 0 0 1 0 38h-27z" fill="#fdf7e6"/></g><g transform="rotate(24 318 268)"><rect x="284" y="252" width="76" height="32" rx="16" fill="#e2574c"/><path d="M322 252h22a16 16 0 0 1 0 32h-22z" fill="#fdf7e6"/></g>`),
  headphones: svg(`<path d="M74 236V204a126 126 0 0 1 252 0v32" fill="none" stroke="#17171b" stroke-width="30" stroke-linecap="round"/><path d="M92 196a108 108 0 0 1 216 0" fill="none" stroke="#4b4b55" stroke-width="7" stroke-linecap="round"/>
    <rect x="42" y="206" width="78" height="140" rx="36" fill="#17171b"/><rect x="94" y="222" width="32" height="108" rx="16" fill="#3a3a43"/><rect x="280" y="206" width="78" height="140" rx="36" fill="#17171b"/><rect x="274" y="222" width="32" height="108" rx="16" fill="#3a3a43"/><circle cx="68" cy="276" r="13" fill="#ff8a3d"/><circle cx="332" cy="276" r="13" fill="#ff8a3d"/>`),
  chair: svg(`${shadow(200, 378, 140)}
    <path d="M110 316 92 376M290 316l18 60" stroke="#6b3f1f" stroke-width="13" stroke-linecap="round"/><path d="M104 84c0-30 22-46 50-46h92c28 0 50 16 50 46v150H104z" fill="#d9623b"/><path d="M104 84c0-30 22-46 50-46h20v196h-70z" fill="#e97d55"/>
    <rect x="86" y="214" width="228" height="104" rx="24" fill="#c4512c"/><rect x="104" y="206" width="192" height="56" rx="22" fill="#ec8a63"/><rect x="58" y="172" width="54" height="146" rx="26" fill="#d9623b"/><rect x="288" y="172" width="54" height="146" rx="26" fill="#b84725"/>`),
  mug: svg(`${shadow(182, 350, 112)}
    <path d="M280 186h26c36 0 52 26 52 52s-16 54-54 54h-30" fill="none" stroke="#f3ede2" stroke-width="24"/><path d="M72 146h216v136c0 40-30 66-70 66h-76c-40 0-70-26-70-66z" fill="#f3ede2"/><path d="M72 146h38v196c-24-10-38-32-38-60z" fill="#fff"/><path d="M72 232h216v34H72z" fill="#2f5bd0"/><ellipse cx="180" cy="146" rx="108" ry="24" fill="#e4dccd"/><ellipse cx="180" cy="148" rx="92" ry="17" fill="#5a3620"/>
    <path d="M150 104c-16-22 14-34 0-58M204 104c-16-22 14-34 0-58" stroke="#fff" stroke-width="9" fill="none" stroke-linecap="round" opacity=".7"/>`),
  flats: svg(`<circle cx="318" cy="84" r="38" fill="#ffd97a"/><rect x="0" y="352" width="400" height="48" fill="#5b8f62"/>
    <rect x="58" y="96" width="142" height="262" fill="#f3e5d0"/><rect x="200" y="156" width="138" height="202" fill="#dd7f59"/><rect x="58" y="84" width="142" height="14" fill="#b99e7b"/><rect x="200" y="144" width="138" height="14" fill="#a9573a"/>
    ${[0, 1, 2, 3].map((r) => [0, 1, 2].map((c) => `<rect x="${76 + c * 40}" y="${118 + r * 52}" width="26" height="34" rx="2" fill="${(r + c) % 3 === 0 ? "#ffd97a" : "#3f6d8c"}"/>`).join("")).join("")}
    ${[0, 1, 2].map((r) => [0, 1, 2].map((c) => `<rect x="${217 + c * 39}" y="${178 + r * 52}" width="25" height="34" rx="2" fill="${(r * 2 + c) % 4 === 1 ? "#ffe6a6" : "#6e2f1c"}"/>`).join("")).join("")}
    <rect x="114" y="326" width="32" height="32" fill="#7d5b3a"/><circle cx="34" cy="312" r="34" fill="#3f7a4c"/><rect x="30" y="334" width="8" height="28" fill="#6b4a2b"/><circle cx="366" cy="316" r="30" fill="#4c8a59"/><rect x="362" y="334" width="8" height="28" fill="#6b4a2b"/>`),
  phone: svg(`${shadow(200, 384, 92)}
    <rect x="104" y="14" width="192" height="366" rx="34" fill="#0f1116"/><rect x="116" y="26" width="168" height="342" rx="24" fill="#f7f9fb"/><rect x="170" y="36" width="60" height="13" rx="6.500" fill="#0f1116"/>
    <rect x="134" y="70" width="60" height="9" rx="4.500" fill="#9aa7b5"/><rect x="134" y="90" width="104" height="20" rx="6" fill="#0f1116"/>
    <path d="M134 214c22-8 30-34 50-30s26 22 44 10 22-36 40-46v66z" fill="#bfe8d6"/><path d="M134 214c22-8 30-34 50-30s26 22 44 10 22-36 40-46" fill="none" stroke="#0f8a5f" stroke-width="6" stroke-linecap="round"/>
    ${[238, 278, 318].map((y, i) => `<circle cx="150" cy="${y + 10}" r="13" fill="${["#ffcf5c", "#8ea2ff", "#ff9d84"][i]}"/><rect x="172" y="${y}" width="62" height="8" rx="4" fill="#2b2b30"/><rect x="172" y="${y + 14}" width="40" height="7" rx="3.500" fill="#c3ccd6"/><rect x="246" y="${y + 5}" width="24" height="9" rx="4.500" fill="#0f8a5f"/>`).join("")}`),
  books: svg(`${shadow(200, 362, 150)}
    <rect x="58" y="296" width="284" height="60" rx="8" fill="#22409a"/><rect x="78" y="306" width="264" height="40" fill="#fdf8ec"/><path d="M78 319h264M78 332h264" stroke="#d9cfb8" stroke-width="2"/>
    <rect x="82" y="236" width="244" height="60" rx="8" fill="#e2574c"/><rect x="82" y="246" width="224" height="40" fill="#fdf8ec"/><path d="M82 259h224M82 272h224" stroke="#d9cfb8" stroke-width="2"/>
    <rect x="66" y="180" width="256" height="56" rx="8" fill="#f2b33d"/><rect x="86" y="190" width="236" height="36" fill="#fdf8ec"/>
    <g transform="rotate(-24 220 110)"><rect x="110" y="96" width="190" height="28" fill="#12a07b"/><rect x="110" y="105" width="190" height="10" fill="#0c7e60"/><path d="M300 96l44 14-44 14z" fill="#f0d9b5"/><path d="M328 105l16 5-16 5z" fill="#17171b"/><rect x="92" y="96" width="24" height="28" rx="5" fill="#ff9d84"/></g>`),
  mirror: svg(`${shadow(200, 384, 60)}
    <rect x="184" y="270" width="32" height="112" rx="16" fill="#b78a4e"/><rect x="184" y="270" width="12" height="112" rx="6" fill="#d8b27a"/><circle cx="200" cy="156" r="132" fill="#c99d60"/><circle cx="200" cy="156" r="112" fill="#dcecf0"/><path d="M118 220 262 64a112 112 0 0 1 32 34L156 258a112 112 0 0 1-38-38z" fill="#fff" opacity=".6"/><circle cx="200" cy="156" r="112" fill="none" stroke="#a97d42" stroke-width="4"/>`),
  bag: svg(`${shadow(200, 372, 124)}
    <path d="M140 118c0-54 26-82 60-82s60 28 60 82" fill="none" stroke="#6e3b1d" stroke-width="15"/><path d="M70 118h260l24 222c2 18-8 30-26 30H72c-18 0-28-12-26-30z" fill="#a65c31"/><path d="M70 118h44L98 370H72c-18 0-28-12-26-30z" fill="#bf7547"/><path d="M64 182h272l4 40H60z" fill="#8a4824"/><rect x="176" y="172" width="48" height="62" rx="9" fill="#e6b866"/><rect x="190" y="194" width="20" height="24" rx="4" fill="#8a4824"/>`),
  keys: svg(`<circle cx="140" cy="140" r="78" fill="none" stroke="#e6b866" stroke-width="32"/><path d="m196 196 132 132M272 272l34-34M304 304l32-32" stroke="#e6b866" stroke-width="30" stroke-linecap="round"/><path d="M92 92a68 68 0 0 1 56-20" stroke="#fff1cc" stroke-width="9" stroke-linecap="round" fill="none"/>`),
} as const;

/* ---------- Compositions ---------- */

type Art = keyof typeof ART;
interface Poster {
  size: CreativeSizeId;
  font: BrandFontId;
  bg: string;
  ink: string;
  headline: string;
  body?: string;
  cta?: string;
  /** Second colour block behind the picture. */
  block?: { fill: string; shape: "circle" | "bottom" | "top" | "arch" };
  art: Art;
  /** Picture centre (x, y) and width, all as a share of the ad's width. */
  at: [number, number, number];
  /** Text box: x, y and width as a share of the width, anchored at its top or bottom. */
  text: { x: number; y: number; w: number; align?: "left" | "center"; from?: "top" | "bottom"; max?: number; lines?: number };
}

const POSTERS: Record<(typeof SAMPLE_ADS)[number]["id"], Poster> = {
  cay: { size: "dikey", font: "playfair-display", bg: "#dfe8cf", ink: "#1f3a22", headline: "Akşamın sakin fincanı", body: "Papatya ve melisa, tek kutuda.", block: { fill: "#c3d6a6", shape: "circle" }, art: "pouch", at: [0.5, 0.83, 0.74], text: { x: 0.09, y: 0.09, w: 0.82, align: "center", max: 0.115, lines: 2 } },
  kulaklik: { size: "kare", font: "poppins", bg: "#ff8a3d", ink: "#17171b", headline: "Yol uzun, liste hazır.", body: "Kablosuz kulaklık", cta: "İncele", art: "headphones", at: [0.68, 0.66, 0.74], text: { x: 0.08, y: 0.08, w: 0.7, max: 0.11, lines: 2 } },
  krem: { size: "hikaye", font: "playfair-display", bg: "#f4ddd2", ink: "#4a2418", headline: "Cildine kısa bir mola", body: "Günlük bakım kremi", cta: "Ürünü gör", block: { fill: "#e9c3b2", shape: "arch" }, art: "jar", at: [0.5, 1.04, 0.7], text: { x: 0.1, y: 0.25, w: 0.8, align: "center", max: 0.12, lines: 2 } },
  konut: { size: "dikey", font: "montserrat", bg: "#a9d3e8", ink: "#10314a", headline: "Pencereden parkı gören evler", body: "3+1 daireler, brüt 128 m²", art: "flats", at: [0.5, 0.82, 0.9], text: { x: 0.08, y: 0.08, w: 0.84, max: 0.095, lines: 2 } },
  kurs: { size: "kare", font: "nunito", bg: "#fff3cf", ink: "#1c2c66", headline: "Akşam kursu, haftada iki gün", body: "Canlı ders ve kayıt arşivi", art: "books", at: [0.62, 0.66, 0.66], text: { x: 0.08, y: 0.08, w: 0.8, max: 0.095, lines: 2 } },
  serum: { size: "dikey", font: "manrope", bg: "#2c1c12", ink: "#ffe9cf", headline: "Sabah iki damla.", body: "C vitamini içeren yüz serumu", block: { fill: "#4a2f1d", shape: "circle" }, art: "serum", at: [0.5, 0.78, 0.8], text: { x: 0.08, y: 0.08, w: 0.84, align: "center", max: 0.1, lines: 2 } },
  butce: { size: "hikaye", font: "manrope", bg: "#0f6b4d", ink: "#eafff6", headline: "Harcamanı ay bitmeden gör.", body: "Bütçe takibi uygulaması", cta: "Uygulamayı aç", block: { fill: "#0b5740", shape: "circle" }, art: "phone", at: [0.64, 1.06, 0.88], text: { x: 0.09, y: 0.25, w: 0.82, max: 0.105, lines: 3 } },
  kupa: { size: "kare", font: "poppins", bg: "#2f5bd0", ink: "#ffffff", headline: "Pazartesi kupası", body: "El yapımı seramik, 350 ml", art: "mug", at: [0.57, 0.7, 0.6], text: { x: 0.08, y: 0.08, w: 0.84, max: 0.105, lines: 2 } },
  koltuk: { size: "dikey", font: "montserrat", bg: "#efe6da", ink: "#3a1d10", headline: "Köşeni seç, otur, oku.", body: "Tekli koltuk, 6 renk", cta: "Renkleri gör", block: { fill: "#dccab4", shape: "bottom" }, art: "chair", at: [0.5, 0.79, 0.72], text: { x: 0.08, y: 0.08, w: 0.84, max: 0.105, lines: 2 } },
  vitamin: { size: "kare", font: "nunito", bg: "#ffd95e", ink: "#123f36", headline: "Kahvaltının yanına", body: "Takviye edici gıda, 60 kapsül", art: "capsules", at: [0.66, 0.67, 0.6], text: { x: 0.08, y: 0.08, w: 0.7, max: 0.105, lines: 2 } },
  klinik: { size: "dikey", font: "playfair-display", bg: "#e4eef0", ink: "#17393f", headline: "Önce konuşalım.", body: "Randevulu ön görüşme", cta: "Randevu iste", block: { fill: "#c6dde1", shape: "arch" }, art: "mirror", at: [0.5, 0.86, 0.62], text: { x: 0.08, y: 0.09, w: 0.84, align: "center", max: 0.115, lines: 2 } },
  canta: { size: "hikaye", font: "poppins", bg: "#e9d7c0", ink: "#3d1f0e", headline: "Her gün aynı çanta.", body: "Deri omuz çantası", cta: "Modeli gör", block: { fill: "#d3b591", shape: "bottom" }, art: "bag", at: [0.5, 1.02, 0.78], text: { x: 0.09, y: 0.25, w: 0.82, max: 0.115, lines: 2 } },
  anahtar: { size: "kare", font: "manrope", bg: "#1a2f27", ink: "#f4ecd9", headline: "Anahtar teslimi yaz sonunda", body: "Proje bilgi dosyası hazır", art: "keys", at: [0.7, 0.7, 0.56], text: { x: 0.08, y: 0.08, w: 0.82, max: 0.095, lines: 2 } },
};

function poster(p: Poster, font: LoadedFont): Plan {
  const { w: W, h: H } = CREATIVE_SIZES[p.size];
  const els: PlanElement[] = [];
  const [ax, ay, aw] = p.at;
  if (p.block?.shape === "circle") els.push({ kind: "circle", cx: ax * W, cy: ay * W, r: W * 0.43, fill: p.block.fill });
  if (p.block?.shape === "bottom") els.push({ kind: "rect", x: 0, y: H * 0.76, w: W, h: H * 0.24, fill: p.block.fill });
  if (p.block?.shape === "top") els.push({ kind: "rect", x: 0, y: 0, w: W, h: H * 0.4, fill: p.block.fill });
  if (p.block?.shape === "arch") els.push({ kind: "rect", x: W * 0.14, y: ay * W - W * 0.4, w: W * 0.72, h: H, fill: p.block.fill, radius: W * 0.36 });
  els.push({ kind: "image", x: (ax - aw / 2) * W, y: (ay - aw / 2) * W, w: aw * W, h: aw * W, src: ART[p.art], fit: "contain" });
  const t = p.text;
  const align = t.align ?? "left";
  const head = fitBlock(font.bold.m, p.headline, { maxSize: (t.max ?? 0.1) * W, minSize: 0.06 * W, width: t.w * W, maxLines: t.lines ?? 2, lineHeight: 1.08 });
  const text = (role: "headline" | "body" | "cta", y: number, lines: string[], size: number, weight: 400 | 800, lineHeight: number, color = p.ink): PlanElement => ({ kind: "text", role, x: t.x * W, y, w: t.w * W, lines, size, weight, color, on: p.bg, align, lineHeight });
  let y = t.y * W;
  els.push(text("headline", y, head.lines, head.size, 800, 1.08));
  y += head.height + W * 0.024;
  if (p.body) {
    const b = fitBlock(font.regular.m, p.body, { maxSize: W * 0.044, minSize: W * 0.034, width: t.w * W, maxLines: 2, lineHeight: 1.3 });
    els.push(text("body", y, b.lines, b.size, 400, 1.3));
  }
  if (p.cta) {
    const size = W * 0.038;
    const cw = font.bold.m.width(p.cta, size);
    const pw = cw + W * 0.09;
    const ph = W * 0.092;
    const px = align === "center" ? (W - pw) / 2 : t.x * W;
    const py = H - (p.size === "hikaye" ? W * 0.36 : W * 0.075) - ph;
    els.push({ kind: "rect", x: px, y: py, w: pw, h: ph, fill: p.ink, radius: ph / 2, part: "cta" });
    els.push({ kind: "text", role: "cta", x: px + W * 0.045, y: py + (ph - size * 1.2) / 2, w: cw + 4, lines: [p.cta], size, weight: 800, color: p.bg, on: p.ink, align: "left", lineHeight: 1.2 });
  }
  return { w: W, h: H, background: p.bg, elements: els, overflow: head.overflow ? ["headline"] : [] };
}

async function main() {
  await mkdir(OUT, { recursive: true });
  let total = 0;
  for (const ad of SAMPLE_ADS) {
    const p = POSTERS[ad.id];
    const font = await loadCreativeFont(p.font);
    const plan = poster(p, font);
    if (plan.overflow.length) throw new Error(`${ad.id}: ${plan.overflow.join(", ")} does not fit`);
    const png = await renderPlanPng(plan, font);
    const webp = await sharp(png).resize({ width: 640 }).webp({ quality: 82 }).toBuffer();
    total += webp.length;
    await writeFile(path.join(OUT, `${ad.id}.webp`), webp);
  }
  console.log(`${SAMPLE_ADS.length} files, ${Math.round(total / 1024)} KB`);
}

void main();
