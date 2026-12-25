import { MAX_BYTES } from "./upload-field";

/** Fetches one of the user's own pictures (a generation or a report's creative) as an uploadable file. */
export async function ownPicture(href: string, name: string): Promise<File | null> {
  try {
    const res = await fetch(href);
    const blob = await res.blob();
    if (!res.ok || !/^image\/(jpeg|png|webp)$/.test(blob.type)) return null;
    return fitUpload(new File([blob], name, { type: blob.type }));
  } catch {
    return null;
  }
}

/** Large pictures (a 4K result, for example) are saved as JPEG until they fit the 5 MB upload limit. */
export async function fitUpload(file: File): Promise<File | null> {
  if (file.size <= MAX_BYTES) return file;
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) return null;
  for (const side of [3072, 2048]) {
    const k = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bitmap.width * k);
    c.height = Math.round(bitmap.height * k);
    const g = c.getContext("2d")!;
    g.fillStyle = "#ffffff";
    g.fillRect(0, 0, c.width, c.height);
    g.drawImage(bitmap, 0, 0, c.width, c.height);
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.92));
    if (blob && blob.size <= MAX_BYTES) return new File([blob], file.name.replace(/\.\w+$/, ".jpg"), { type: "image/jpeg" });
  }
  return null;
}
