import { crc32 } from "node:zlib";

/** Writes the print resolution (pHYs chunk) into a PNG; marketplaces read it next to the pixel size. */
export function withDpi(png: Uint8Array, dpi: number): Uint8Array {
  const src = Buffer.from(png.buffer, png.byteOffset, png.byteLength);
  // Signature (8) + IHDR (4 length, 4 type, 13 data, 4 checksum) come first in every PNG.
  if (src.length < 33 || src.toString("latin1", 12, 16) !== "IHDR") return png;
  const perMetre = Math.round(dpi / 0.0254);
  const chunk = Buffer.alloc(21);
  chunk.writeUInt32BE(9, 0);
  chunk.write("pHYs", 4, "latin1");
  chunk.writeUInt32BE(perMetre, 8);
  chunk.writeUInt32BE(perMetre, 12);
  chunk[16] = 1;
  chunk.writeUInt32BE(crc32(chunk.subarray(4, 17)), 17);
  return new Uint8Array(Buffer.concat([src.subarray(0, 33), chunk, src.subarray(33)]));
}
