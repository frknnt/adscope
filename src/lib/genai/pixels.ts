import "server-only";
import sharp from "sharp";
import { IMAGE_ASPECTS, type ExpandPosition, type ImageAspect } from "./costs";

/**
 * Pixel work for area edits and canvas expansion. The provider returns a whole new picture, and a
 * model asked to "keep the rest" still redraws it slightly: a label, a price or a face could change
 * without anyone noticing. So the provider's pixels are only used inside the chosen area; everything
 * else is copied from the user's own photo.
 */
const MAX_SIDE = 3072;
/** A decoded picture bigger than this is refused before it can fill the memory. */
const MAX_PIXELS = 50_000_000;

export interface Prepared {
  /** What is sent: the photo on a canvas with a ratio the provider supports, and the mask for it. */
  image: Uint8Array;
  mask: Uint8Array;
  aspect: ImageAspect;
  finish(result: Uint8Array): Promise<{ bytes: Uint8Array; width: number; height: number }>;
}
export type PrepareResult = { ok: true; value: Prepared } | { ok: false; error: string };

const ratioOf = (a: ImageAspect) => {
  const [w, h] = a.split(":").map(Number);
  return w / h;
};
const nearestAspect = (ratio: number): ImageAspect =>
  IMAGE_ASPECTS.map((a) => a.id).reduce((best, a) => (Math.abs(Math.log(ratioOf(a) / ratio)) < Math.abs(Math.log(ratioOf(best) / ratio)) ? a : best));

async function decode(bytes: Uint8Array) {
  const { data, info } = await sharp(bytes, { limitInputPixels: MAX_PIXELS })
    .rotate()
    .resize({ width: MAX_SIDE, height: MAX_SIDE, fit: "inside", withoutEnlargement: true })
    .toColourspace("srgb")
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}
type Raw = Awaited<ReturnType<typeof decode>>;
const fromRaw = (r: { data: Buffer; width: number; height: number }, channels: 1 | 3) => sharp(r.data, { raw: { width: r.width, height: r.height, channels } });

interface Box {
  width: number;
  height: number;
  left: number;
  top: number;
}

/** Smallest canvas with the given ratio that holds the photo at its own size. */
function canvasFor(photo: { width: number; height: number }, aspect: ImageAspect, position: ExpandPosition): Box {
  const r = ratioOf(aspect);
  const wide = r > photo.width / photo.height;
  const width = wide ? Math.round(photo.height * r) : photo.width;
  const height = wide ? photo.height : Math.round(photo.width / r);
  const at = (free: number) => (position === "bas" ? 0 : position === "son" ? free : Math.floor(free / 2));
  return { width, height, left: at(width - photo.width), top: at(height - photo.height) };
}

/** The photo on the canvas; empty parts get a soft blur of the photo so the model continues its colours. */
async function onCanvas(photo: Raw, box: Box): Promise<Buffer> {
  const small = await fromRaw(photo, 3).resize(64, 64, { fit: "fill" }).blur(6).png().toBuffer();
  const back = await sharp(small).resize(box.width, box.height, { fit: "fill" }).png().toBuffer();
  return sharp(back)
    .composite([{ input: await fromRaw(photo, 3).png().toBuffer(), left: box.left, top: box.top }])
    .png()
    .toBuffer();
}

/** The model's answer, back at canvas size, cut to the wanted part. */
async function resultRaw(result: Uint8Array, box: { width: number; height: number }, cut: Box): Promise<Buffer> {
  const full = await sharp(result, { limitInputPixels: MAX_PIXELS }).resize(box.width, box.height, { fit: "fill" }).toColourspace("srgb").removeAlpha().raw().toBuffer();
  return fromRaw({ data: full, ...box }, 3).extract({ left: cut.left, top: cut.top, width: cut.width, height: cut.height }).raw().toBuffer();
}

/** Limits what one request may cost in memory and keeps thin strips workable. */
function fitCanvas(width: number, height: number): { ok: true } | { ok: false; error: string } {
  return width * height > MAX_PIXELS ? { ok: false, error: "Görsel bu işlem için çok büyük. Önce Boyutlandır aracıyla küçült." } : { ok: true };
}

export async function prepareEdit(source: Uint8Array, maskFile: Uint8Array): Promise<PrepareResult> {
  let photo: Raw;
  let mask: Buffer;
  try {
    photo = await decode(source);
    // White or opaque strokes mark the area; the browser draws the mask over black.
    mask = await sharp(maskFile, { limitInputPixels: MAX_PIXELS }).flatten({ background: "#000000" }).resize(photo.width, photo.height, { fit: "fill" }).greyscale().threshold(128).extractChannel(0).raw().toBuffer();
  } catch {
    return { ok: false, error: "Görsel okunamadı. Başka bir dosyayla dene." };
  }
  let marked = 0;
  for (const v of mask) if (v) marked += 1;
  const share = marked / mask.length;
  if (share < 0.0005) return { ok: false, error: "Önce değişecek alanı işaretle." };
  if (share > 0.9) return { ok: false, error: "Görselin neredeyse tamamı seçili. Daha küçük bir alan seç ya da Yapay zekâ görseli aracıyla yeni görsel üret." };

  const aspect = nearestAspect(photo.width / photo.height);
  const box = canvasFor(photo, aspect, "orta");
  const fits = fitCanvas(box.width, box.height);
  if (!fits.ok) return fits;
  const maskPng = await fromRaw({ data: mask, width: photo.width, height: photo.height }, 1).png().toBuffer();
  const canvasMask = await sharp({ create: { width: box.width, height: box.height, channels: 3, background: "#000000" } })
    .composite([{ input: maskPng, left: box.left, top: box.top }])
    .png()
    .toBuffer();

  return {
    ok: true,
    value: {
      image: new Uint8Array(await onCanvas(photo, box)),
      mask: new Uint8Array(canvasMask),
      aspect,
      finish: async (result) => {
        const next = await resultRaw(result, box, { ...photo, left: box.left, top: box.top });
        // The seam is softened inwards only: outside the mask the weight is exactly zero.
        const feather = Math.max(1, Math.min(photo.width, photo.height) * 0.006);
        const soft = await fromRaw({ data: mask, width: photo.width, height: photo.height }, 1).blur(feather).extractChannel(0).raw().toBuffer();
        const weight = Buffer.alloc(mask.length);
        for (let i = 0; i < mask.length; i++) weight[i] = mask[i] ? Math.max(0, Math.min(255, (soft[i] - 128) * 2.1)) : 0;
        return encode(blend(photo.data, next, weight), photo);
      },
    },
  };
}

export async function prepareExpand(source: Uint8Array, aspect: ImageAspect, position: ExpandPosition): Promise<PrepareResult> {
  let photo: Raw;
  try {
    photo = await decode(source);
  } catch {
    return { ok: false, error: "Görsel okunamadı. Başka bir dosyayla dene." };
  }
  if (Math.abs(Math.log(ratioOf(aspect) / (photo.width / photo.height))) < 0.015) return { ok: false, error: "Görsel zaten bu oranda. Başka bir oran seç." };
  let box = canvasFor(photo, aspect, position);
  if (Math.max(box.width, box.height) > MAX_SIDE) {
    const k = MAX_SIDE / Math.max(box.width, box.height);
    const { data, info } = await fromRaw(photo, 3).resize(Math.max(1, Math.round(photo.width * k)), Math.max(1, Math.round(photo.height * k)), { fit: "fill" }).raw().toBuffer({ resolveWithObject: true });
    photo = { data, width: info.width, height: info.height };
    box = canvasFor(photo, aspect, position);
  }
  const hole = await sharp({ create: { width: photo.width, height: photo.height, channels: 3, background: "#000000" } }).png().toBuffer();
  const mask = await sharp({ create: { width: box.width, height: box.height, channels: 3, background: "#ffffff" } })
    .composite([{ input: hole, left: box.left, top: box.top }])
    .png()
    .toBuffer();
  const placed = photo;
  return {
    ok: true,
    value: {
      image: new Uint8Array(await onCanvas(placed, box)),
      mask: new Uint8Array(mask),
      aspect,
      finish: async (result) => {
        const next = await resultRaw(result, box, { ...box, left: 0, top: 0 });
        // Only the sides that touch new canvas fade over a thin strip; the rest of the photo is untouched.
        const seam = Math.max(4, Math.min(32, Math.round(Math.min(placed.width, placed.height) * 0.015)));
        const sides = { l: box.left > 0, t: box.top > 0, r: box.left + placed.width < box.width, b: box.top + placed.height < box.height };
        const canvas = Buffer.from(next);
        for (let y = 0; y < placed.height; y++) {
          for (let x = 0; x < placed.width; x++) {
            const d = Math.min(sides.l ? x : seam, sides.t ? y : seam, sides.r ? placed.width - 1 - x : seam, sides.b ? placed.height - 1 - y : seam, seam);
            const from = (y * placed.width + x) * 3;
            const to = ((y + box.top) * box.width + x + box.left) * 3;
            const keep = (d + 1) / (seam + 1);
            for (let c = 0; c < 3; c++) canvas[to + c] = Math.round(placed.data[from + c] * keep + next[to + c] * (1 - keep));
          }
        }
        return encode(canvas, box);
      },
    },
  };
}

/** weight 0 keeps the photo, 255 takes the new picture. */
function blend(photo: Buffer, next: Buffer, weight: Buffer): Buffer {
  const out = Buffer.from(photo);
  for (let i = 0; i < weight.length; i++) {
    const w = weight[i];
    if (!w) continue;
    for (let c = i * 3; c < i * 3 + 3; c++) out[c] = Math.round((photo[c] * (255 - w) + next[c] * w) / 255);
  }
  return out;
}

async function encode(data: Buffer, size: { width: number; height: number }) {
  const bytes = await fromRaw({ data, width: size.width, height: size.height }, 3).png().toBuffer();
  return { bytes: new Uint8Array(bytes), width: size.width, height: size.height };
}

/** Small preview for lists; null when the file is not a readable picture. */
export async function thumbnail(bytes: Uint8Array, side = 480): Promise<Uint8Array | null> {
  try {
    return new Uint8Array(await sharp(bytes, { limitInputPixels: MAX_PIXELS }).rotate().resize(side, side, { fit: "inside", withoutEnlargement: true }).webp({ quality: 78 }).toBuffer());
  } catch {
    return null;
  }
}

/** A finished picture made small enough to be sent again as a style reference. */
export async function asReference(bytes: Uint8Array): Promise<{ bytes: Uint8Array; mime: "image/jpeg" } | null> {
  try {
    return { bytes: new Uint8Array(await sharp(bytes, { limitInputPixels: MAX_PIXELS }).resize(1024, 1024, { fit: "inside", withoutEnlargement: true }).flatten({ background: "#ffffff" }).jpeg({ quality: 88 }).toBuffer()), mime: "image/jpeg" };
  } catch {
    return null;
  }
}
