/**
 * One look for every e-mail: white page, wordmark, a single black button and a plain-text twin built from
 * the same blocks, so the two can never say different things. Styles are inline because mail clients drop
 * style sheets; the colours are the light tokens of globals.css. All text is escaped here.
 */
export const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export type EmailBlock =
  | { p: string }
  | { h2: string }
  | { list: (string | { text: string; href: string; note?: string })[] }
  | { note: string }
  | { button: string; href: string }
  | { link: string; href: string };

const INK = "#0a0a0b";
const SOFT = "#52525b";
const LINE = "#e7e7ea";
const FONT = "font-family:Geist,-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

export function renderEmail(m: { heading: string; hello?: string; blocks: EmailBlock[]; footer: EmailBlock[] }): { html: string; text: string } {
  const e = escapeHtml;
  const block = (b: EmailBlock, small = false): string => {
    const size = small ? `font-size:12px;line-height:1.5;color:${SOFT}` : "font-size:15px;line-height:1.6";
    const margin = small ? "margin:0 0 6px" : "margin:0 0 14px";
    if ("p" in b) return `<p style="${margin};${size}">${e(b.p)}</p>`;
    if ("h2" in b) return `<h2 style="margin:26px 0 8px;font-size:16px;line-height:1.4">${e(b.h2)}</h2>`;
    if ("note" in b) return `<p style="margin:0 0 14px;padding:10px 12px;background:#fff4dc;color:#7a4a00;border-radius:8px;font-size:14px;line-height:1.5">${e(b.note)}</p>`;
    if ("button" in b)
      return `<p style="margin:22px 0"><a href="${e(b.href)}" style="display:inline-block;background:${INK};color:#ffffff;text-decoration:none;padding:12px 18px;border-radius:8px;font-size:15px;font-weight:600">${e(b.button)}</a></p>`;
    if ("link" in b) return `<p style="${margin};${size}"><a href="${e(b.href)}" style="color:${small ? SOFT : INK};text-decoration:underline">${e(b.link)}</a></p>`;
    return `<ul style="margin:0 0 18px;padding-left:20px;font-size:15px;line-height:1.55">${b.list
      .map((i) => {
        if (typeof i === "string") return `<li style="margin:0 0 8px">${e(i)}</li>`;
        return `<li style="margin:0 0 8px"><a href="${e(i.href)}" style="color:${INK}">${e(i.text)}</a>${i.note ? ` <span style="color:${SOFT}">(${e(i.note)})</span>` : ""}</li>`;
      })
      .join("")}</ul>`;
  };
  const html = `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="color-scheme" content="light"></head><body style="margin:0;background:#ffffff;color:${INK};${FONT}">
<div style="max-width:560px;margin:0 auto;padding:32px 20px">
<p style="margin:0 0 28px;font-size:17px;font-weight:700;letter-spacing:-.02em">AdScope</p>
<h1 style="margin:0 0 16px;font-size:24px;line-height:1.25;letter-spacing:-.02em">${e(m.heading)}</h1>
${m.hello ? `${block({ p: m.hello })}\n` : ""}${m.blocks.map((b) => block(b)).join("\n")}
<div style="margin-top:28px;padding-top:16px;border-top:1px solid ${LINE}">
${m.footer.map((b) => block(b, true)).join("\n")}
</div>
</div></body></html>`;

  const plain = (b: EmailBlock): string => {
    if ("p" in b) return b.p;
    if ("h2" in b) return `${b.h2}:`;
    if ("note" in b) return `Not: ${b.note}`;
    if ("button" in b) return `${b.button}: ${b.href}`;
    if ("link" in b) return `${b.link}: ${b.href}`;
    return b.list.map((i) => `- ${typeof i === "string" ? i : `${i.text}${i.note ? ` (${i.note})` : ""}`}`).join("\n");
  };
  const text = [...(m.hello ? [m.hello] : []), ...m.blocks.map(plain), m.footer.map(plain).join("\n")].join("\n\n").replace(/:\n\n- /g, ":\n- ");
  return { html, text };
}

export const hello = (name: string | null | undefined) => {
  const n = name?.trim().slice(0, 80);
  return n ? `Merhaba ${n},` : "Merhaba,";
};
