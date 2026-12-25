/**
 * One-time, in-memory hand-off of a file from the "Oluştur" page to the analysis wizard. The two pages
 * are in the same browser tab and the navigation is client-side, so the file never leaves the device
 * and is not written to any storage. After a full reload it is simply gone and the wizard starts empty.
 */
let pending: File | null = null;

export function handOffFile(file: File) {
  pending = file;
}

export function takeHandedOffFile(): File | null {
  const f = pending;
  pending = null;
  return f;
}
