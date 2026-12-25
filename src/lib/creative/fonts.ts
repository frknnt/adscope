import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { shapeArabic, type CreativeFontId } from "./script";
import { measurer, type Measurer } from "./text-fit";
import { parseTtf } from "./ttf";

export interface LoadedFont {
  id: CreativeFontId;
  regular: { data: ArrayBuffer; m: Measurer };
  bold: { data: ArrayBuffer; m: Measurer };
}

const cache = new Map<CreativeFontId, Promise<LoadedFont>>();

async function weight(id: CreativeFontId, w: 400 | 800) {
  const buf = await readFile(path.join(process.cwd(), "assets", "fonts", "creative", `${id}-${w}.ttf`));
  const bytes = new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
  const data = bytes.slice().buffer;
  const m = measurer(parseTtf(bytes));
  // Joined Arabic letters are narrower than separate ones, so the drawn forms are measured.
  return { data, m: id === "cairo" ? { ...m, width: (text: string, size: number) => m.width(shapeArabic(text), size) } : m };
}

/** Static OFL font files shipped in assets/fonts/creative (full Turkish character set; Cairo adds Arabic). */
export function loadCreativeFont(id: CreativeFontId): Promise<LoadedFont> {
  let p = cache.get(id);
  if (!p) {
    p = Promise.all([weight(id, 400), weight(id, 800)]).then(([regular, bold]) => ({ id, regular, bold }));
    p.catch(() => cache.delete(id));
    cache.set(id, p);
  }
  return p;
}
