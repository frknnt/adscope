/** Storage paths a generation output points to (files[].path). */
export function generationFiles(output: Record<string, unknown>): string[] {
  const files = Array.isArray(output.files) ? (output.files as { path?: unknown }[]) : [];
  return files.map((f) => f.path).filter((p): p is string => typeof p === "string");
}

const SUMMARY_KEYS = ["op", "files", "aspect", "size", "seconds", "description", "productName", "layout", "scene", "provider", "model", "mode", "duration", "language", "sourceId"] as const;

/** A generation for lists: names, settings and files, without the long texts in its output. */
export function gallerySummary<T extends { output: Record<string, unknown> }>(g: T): T {
  const output: Record<string, unknown> = {};
  for (const k of SUMMARY_KEYS) if (g.output[k] !== undefined) output[k] = g.output[k];
  const name = (g.output.input as { productName?: unknown } | undefined)?.productName;
  if (typeof name === "string" && !output.productName) output.productName = name;
  return { ...g, output };
}
