import "server-only";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import PDFDocument from "pdfkit";
import { markRanges, type MarkSeverity } from "@/lib/engine/mark-ranges";

/**
 * Shared look of the PDF reports: black on white like the site, with the same marker stroke under flagged
 * phrases. Fonts are embedded (Schibsted Grotesk, Geist and Geist Mono, SIL OFL; the lira sign comes from
 * Manrope) so Turkish characters render everywhere. Nothing from a report is logged.
 */
export const PDF_DISCLAIMER = "Risk değerlendirmesidir, hukuki görüş değildir.";

export const C = {
  ink: "#0a0a0b",
  soft: "#52525b",
  muted: "#6c6c75",
  line: "#e7e7ea",
  layer: "#f6f6f7",
  accent: "#2f3cff",
  high: "#c8321f",
  mid: "#9a5c00",
  low: "#13703a",
  info: "#45566f",
} as const;

export const SEV = {
  red: { label: "Kırmızı bayrak", color: C.high, stroke: "#c8321f" },
  yellow: { label: "Sarı bayrak", color: C.mid, stroke: "#c77f12" },
  info: { label: "Bilgilendirme", color: C.info, stroke: "#8494ad" },
} as const;

const FONTS = { body: "Geist-Regular", bold: "Geist-SemiBold", display: "SchibstedGrotesk-Bold", mono: "GeistMono-Regular" } as const;
let fonts: Record<keyof typeof FONTS, Buffer> | null = null;
function loadFonts() {
  if (!fonts) {
    const dir = join(process.cwd(), "assets", "fonts");
    fonts = Object.fromEntries(Object.entries(FONTS).map(([k, f]) => [k, readFileSync(join(dir, `${f}.ttf`))])) as Record<keyof typeof FONTS, Buffer>;
  }
  return fonts;
}

type Doc = PDFKit.PDFDocument;
type Font = keyof typeof FONTS;
export interface TextOptions {
  size?: number;
  color?: string;
  font?: Font;
  indent?: number;
  x?: number;
  width?: number;
}

export interface Kit {
  doc: Doc;
  left: number;
  width: number;
  /** Starts a new page when less than `h` points are left. */
  ensure(h: number): void;
  heading(text: string): void;
  para(text: string, o?: TextOptions): void;
  height(text: string, width: number, o?: TextOptions): number;
  rule(): void;
  /** Text with the marker stroke under flagged phrases, drawn again on every line a phrase wraps to. */
  marked(text: string, marks: { text: string | null; severity: MarkSeverity }[], o?: TextOptions): void;
  /** Adds the notice and page numbers to every page and returns the file. */
  finish(footer: string): Promise<Buffer>;
}

/** The marker stroke of globals.css (a 200 × 12 shape), stretched under one piece of text. */
const STROKE = "M2.4 7.6C46 4.2 122 2.6 197.6 4.4c1.6 1 1.8 3 .2 4C130 6.6 62 7.6 4 11 1.4 11 .8 8.6 2.4 7.6Z";

export function createKit(info: { title: string; author?: string }): Kit {
  const doc = new PDFDocument({
    size: "A4",
    margins: { top: 52, bottom: 64, left: 52, right: 52 },
    bufferPages: true,
    info: { Title: info.title, Author: info.author || "AdScope", Subject: PDF_DISCLAIMER, Creator: "AdScope" },
  });
  for (const [name, bytes] of Object.entries(loadFonts())) doc.registerFont(name, bytes);

  const chunks: Buffer[] = [];
  doc.on("data", (c: Buffer) => chunks.push(c));
  const done = new Promise<Buffer>((resolve, reject) => {
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });

  const left = doc.page.margins.left;
  const width = doc.page.width - left - doc.page.margins.right;
  const bottom = () => doc.page.height - doc.page.margins.bottom;
  const ensure = (h: number) => {
    if (doc.y + h > bottom()) doc.addPage();
  };
  const box = (o: TextOptions) => ({ x: o.x ?? left + (o.indent ?? 0), w: o.width ?? width - (o.indent ?? 0) });
  const style = (o: TextOptions) => doc.font(o.font ?? "body").fontSize(o.size ?? 10).fillColor(o.color ?? C.ink);
  const LEADING = 1.42;

  return {
    doc,
    left,
    width,
    ensure,
    heading(text) {
      ensure(64);
      doc.moveDown(1.1);
      doc.font("display").fontSize(15).fillColor(C.ink).text(text, left, doc.y, { width, characterSpacing: -0.3 });
      doc.moveDown(0.4);
    },
    para(text, o = {}) {
      const b = box(o);
      style(o).text(text, b.x, doc.y, { width: b.w, lineGap: 2 });
    },
    height(text, w, o = {}) {
      return style(o).heightOfString(text, { width: w, lineGap: 2 });
    },
    rule() {
      doc.moveTo(left, doc.y).lineTo(left + width, doc.y).lineWidth(0.6).strokeColor(C.line).stroke();
    },
    marked(text, marks, o = {}) {
      const b = box(o);
      const size = o.size ?? 10;
      const lineH = size * LEADING;
      const ranges = markRanges(text, marks);
      const at = (i: number) => ranges.find((r) => i >= r.start && i < r.end) ?? null;
      let y = doc.y;
      let x = b.x;
      // Stroke pieces are collected per line, so a phrase of several words gets one stroke.
      let piece: { from: number; to: number; color: string; id: number } | null = null;
      const flush = () => {
        if (piece) {
          doc.save().translate(piece.from - 1, y + size * 1.06).scale((piece.to - piece.from + 2) / 200, (size * 0.34) / 12);
          doc.path(STROKE).fill(piece.color).restore();
        }
        piece = null;
      };
      const newLine = () => {
        flush();
        x = b.x;
        y += lineH;
        if (y + lineH > bottom()) {
          doc.addPage();
          y = doc.y;
        }
      };
      for (const m of text.matchAll(/\n|[^\S\n]+|[^\s]+/g)) {
        const token = m[0];
        if (token === "\n") {
          newLine();
          continue;
        }
        style(o);
        const space = /^\s/.test(token);
        if (space && x === b.x) continue;
        const shown = space ? " " : token;
        const w = doc.widthOfString(shown);
        if (!space && x > b.x && x + w > b.x + b.w) newLine();
        const r = at(m.index);
        if (r) {
          if (piece && piece.id === r.start) piece.to = x + w;
          else {
            flush();
            // Closing punctuation in the same token stays outside the stroke.
            const part = space ? shown : token.slice(0, Math.max(1, r.end - m.index));
            piece = { from: x, to: x + doc.widthOfString(part), color: SEV[r.mark.severity].stroke, id: r.start };
          }
          if (!space) piece.to = x + doc.widthOfString(token.slice(0, Math.max(1, r.end - m.index)));
        } else flush();
        style(o).text(shown, x, y, { lineBreak: false, width: w + 20 });
        x += w;
      }
      flush();
      doc.x = left;
      doc.y = y + lineH;
    },
    async finish(footer) {
      const range = doc.bufferedPageRange();
      for (let i = range.start; i < range.start + range.count; i++) {
        doc.switchToPage(i);
        // Writing inside the bottom margin would otherwise make pdfkit add a page.
        doc.page.margins.bottom = 0;
        const y = doc.page.height - 40;
        doc.moveTo(left, y - 9).lineTo(left + width, y - 9).lineWidth(0.6).strokeColor(C.line).stroke();
        doc.font("body").fontSize(7.5).fillColor(C.muted).text(footer, left, y, { width: width - 60, lineBreak: false, height: 12 });
        doc.font("mono").fontSize(7.5).text(`${i + 1} / ${range.count}`, left + width - 60, y, { width: 60, align: "right", lineBreak: false, height: 12 });
      }
      doc.end();
      return done;
    },
  };
}

/** Header row: logo or wordmark on the left, date and the notice on the right. */
export function drawHeader(k: Kit, p: { logo?: { bytes: Uint8Array; mime: string } | null; name: string; date: string }): { logoDrawn: boolean } {
  const { doc, left, width } = k;
  const top = doc.y;
  let logoDrawn = false;
  if (p.logo && embeddable(p.logo.mime)) {
    try {
      doc.image(Buffer.from(p.logo.bytes), left, top, { fit: [120, 40] });
      logoDrawn = true;
    } catch {
      logoDrawn = false;
    }
  }
  if (!logoDrawn) {
    doc.circle(left + 9, top + 9, 7.5).lineWidth(1.8).strokeColor(C.ink).stroke();
    doc.moveTo(left + 14.5, top + 14.5).lineTo(left + 19.5, top + 19.5).stroke();
    doc.font("display").fontSize(16).fillColor(C.ink).text(p.name, left + 27, top + 1, { characterSpacing: -0.3, width: width / 2, lineBreak: false });
  }
  doc.font("body").fontSize(8.5).fillColor(C.muted).text(p.date, left, top + 1, { width, align: "right" });
  doc.font("bold").fontSize(8.5).fillColor(C.ink).text(PDF_DISCLAIMER, left, top + 13, { width, align: "right" });
  doc.y = top + 50;
  k.rule();
  doc.moveDown(1);
  return { logoDrawn };
}

/** pdfkit embeds only JPEG and PNG. */
export function embeddable(mime: string | undefined) {
  return mime === "image/jpeg" || mime === "image/png";
}

export function fmtDate(iso: string | null) {
  if (!iso) return "yok";
  return new Intl.DateTimeFormat("tr-TR", { dateStyle: "long", timeStyle: "short", timeZone: "Europe/Istanbul" }).format(new Date(iso));
}
