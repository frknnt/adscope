import "server-only";
import { ImageResponse } from "next/og";
import { loadCreativeFont } from "@/lib/creative/fonts";
import { readDimensions } from "@/lib/security/file-validation";
import { MANNEQUIN_NOTICE } from "./mannequin";

/** Draws the small "made with AI" notice into the bottom-left corner. Null when the image cannot be read. */
export async function stampNotice(bytes: Uint8Array, mime: "image/png" | "image/jpeg" | "image/webp"): Promise<Uint8Array | null> {
  const size = readDimensions(bytes, mime);
  if (!size) return null;
  const { width, height } = size;
  const unit = Math.max(9, Math.round(Math.min(width, height) * 0.022));
  try {
    const font = await loadCreativeFont("manrope");
    const res = new ImageResponse(
      (
        <div style={{ display: "flex", position: "relative", width, height }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`data:${mime};base64,${Buffer.from(bytes).toString("base64")}`} alt="" width={width} height={height} />
          <div style={{ position: "absolute", display: "flex", left: unit, bottom: unit, padding: `${unit * 0.4}px ${unit * 0.7}px`, borderRadius: unit * 0.4, background: "rgba(0,0,0,0.72)", color: "#ffffff", fontSize: unit, fontFamily: "Notice" }}>{MANNEQUIN_NOTICE}</div>
        </div>
      ),
      { width, height, fonts: [{ name: "Notice", data: font.regular.data, weight: 400, style: "normal" }] },
    );
    return new Uint8Array(await res.arrayBuffer());
  } catch {
    console.error("[genai] notice_failed");
    return null;
  }
}
