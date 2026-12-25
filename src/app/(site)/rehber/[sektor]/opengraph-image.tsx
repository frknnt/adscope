import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { GUIDE_SLUGS, isGuideSlug } from "@/lib/guides/guides";
import { SECTOR_INFO } from "@/lib/sectors";

export const runtime = "nodejs";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "AdScope sektör rehberi";

export function generateStaticParams() {
  return Object.keys(GUIDE_SLUGS).map((sektor) => ({ sektor }));
}

export default async function Image({ params }: { params: Promise<{ sektor: string }> }) {
  const { sektor } = await params;
  const label = isGuideSlug(sektor) ? SECTOR_INFO[GUIDE_SLUGS[sektor]].long : "Reklam";
  const [title, body] = await Promise.all(["SchibstedGrotesk-Bold", "Geist-Regular"].map((f) => readFile(join(process.cwd(), `assets/fonts/${f}.ttf`))));
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72, background: "#ffffff", color: "#0a0a0b", fontFamily: "Geist" }}>
        <div style={{ fontFamily: "Schibsted Grotesk", fontSize: 36 }}>AdScope</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ fontFamily: "Schibsted Grotesk", fontSize: 84, lineHeight: 1.05, letterSpacing: -2 }}>{label}</div>
          {/* The same hand-drawn stroke that marks a risky phrase in the product. */}
          <svg width="420" height="25" viewBox="0 0 200 12" preserveAspectRatio="none">
            <path fill="#c8321f" d="M2.4 7.6C46 4.2 122 2.6 197.6 4.4c1.6 1 1.8 3 .2 4C130 6.6 62 7.6 4 11 1.4 11 .8 8.6 2.4 7.6Z" />
          </svg>
          <div style={{ fontSize: 38, color: "#52525b" }}>Riskli ifadeler, güvenli yazım ve resmî kaynaklar</div>
        </div>
        <div style={{ fontSize: 26, color: "#52525b" }}>Risk değerlendirmesidir, hukuki görüş değildir.</div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Schibsted Grotesk", data: title, weight: 700, style: "normal" },
        { name: "Geist", data: body, weight: 400, style: "normal" },
      ],
    },
  );
}
