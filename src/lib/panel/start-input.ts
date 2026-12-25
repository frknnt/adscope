/** What the user put in the start box: a site address, a text, or nothing usable. */
export type StartInput = { kind: "url"; url: string } | { kind: "text"; text: string } | { kind: "empty" } | { kind: "short" };

export const START_TEXT_MAX = 2200;

/** "ornek.com/urun" and full URLs count as an address only when they stand alone; anything else is ad text. */
export function readStartInput(raw: string): StartInput {
  const v = raw.trim();
  if (!v) return { kind: "empty" };
  if (!/\s/.test(v) && /^(?:https?:\/\/)?(?:[\p{L}\p{N}-]+\.)+\p{L}{2,}(?:[/?#:]\S*)?$/iu.test(v)) {
    try {
      const u = new URL(/^https?:\/\//i.test(v) ? v : `https://${v}`);
      return { kind: "url", url: u.toString() };
    } catch {
      /* not an address after all */
    }
  }
  // One pasted ad stays one ad: blank lines would split it on the bulk check page.
  const text = v.replace(/\r\n/g, "\n").replace(/\n\s*\n+/g, "\n").slice(0, START_TEXT_MAX);
  return text.length < 10 ? { kind: "short" } : { kind: "text", text };
}
