import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Disclaimer } from "@/components/ui";
import { GUIDE_SLUGS } from "@/lib/guides/guides";
import { adById, SECTOR_AD } from "@/lib/landing/ads";
import { SECTOR_INFO } from "@/lib/sectors";

export const metadata: Metadata = {
  title: "Sektör rehberleri: reklamda riskli ifadeler · AdScope",
  description: "Takviye gıda, estetik, kozmetik, kurs, emlak ve finans reklamlarında riskli ifadeler, güvenli yazım örnekleri ve resmî kaynaklar.",
  alternates: { canonical: "/rehber" },
};

export default function GuidesIndex() {
  return (
    <div className="mx-auto max-w-[77.5rem] px-5 py-12 sm:px-6 sm:py-16">
      <h1 className="max-w-3xl font-display text-4xl leading-tight sm:text-[3rem]">Sektör rehberleri</h1>
      <p className="mt-4 max-w-2xl text-lg text-ink-soft">Her rehber AdScope kural kartlarından ve kartların dayandığı resmî kaynaklardan oluşur.</p>
      <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Object.entries(GUIDE_SLUGS).map(([slug, sector]) => {
          const ad = adById(SECTOR_AD[sector]);
          return (
            <li key={slug}>
              <Link href={`/rehber/${slug}`} className="flex h-full flex-col overflow-hidden rounded-3xl border border-line bg-card no-underline hover:border-muted">
                <span className="flex justify-center border-b border-line bg-paper-2 p-5">
                  <Image src={ad.src} alt={ad.alt} width={ad.width} height={ad.height} unoptimized className="h-52 w-auto rounded-xl" />
                </span>
                <span className="p-6">
                  <span className="block font-display text-xl text-ink">{SECTOR_INFO[sector].long}</span>
                  <span className="mt-1 block text-body text-ink-soft">{SECTOR_INFO[sector].note}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      <Disclaimer className="mt-12" />
    </div>
  );
}
