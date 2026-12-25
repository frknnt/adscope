import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { HighlightedText } from "@/components/highlighted-text";
import { MarginNote, MARK_OF } from "@/components/marker";
import { CreditExamples } from "@/components/pricing-terms";
import { RuleTrustBand } from "@/components/rule-trust-band";
import { ButtonLink } from "@/components/ui";
import { catalogRules } from "@/lib/data/memory-repo";
import { buildAppeal } from "@/lib/engine/appeal";
import { GUIDE_SLUGS } from "@/lib/guides/guides";
import { adById } from "@/lib/landing/ads";
import { landingSamples, sectorRisks, versionMap, type LandingSample } from "@/lib/landing/samples";
import { AGENCY_PACKAGES, CREDIT_PACKAGES, formatTry, SIGNUP_BONUS_CREDITS } from "@/lib/payments/packages";
import { RULE_CATALOG } from "@/lib/rules/catalog";
import { SAMPLE_AD, sampleReport } from "@/lib/sample";
import { checkVariantLines } from "@/lib/variants/check";
import { AdWall } from "./_home/ad-wall";
import { BeforeAfter } from "./_home/before-after";
import { Bento } from "./_home/bento";
import { ProductBand } from "./_home/product-band";
import { QuickCheck } from "./reklamim-reddedilir-mi/quick-check";

export const metadata: Metadata = {
  title: "AdScope · Reklamını yayından önce kontrol et",
  description: "Reklam metnini, görselini ve videosunu Meta, Google Ads, TikTok politikalarına ve Türk reklam mevzuatına göre yayından önce kontrol et; güvenli metnini al.",
};

const WRAP = "mx-auto max-w-[77.5rem] px-5 sm:px-6";
const H2 = "font-display text-[2rem] leading-[1.08] text-ink sm:text-[2.75rem]";
const LEAD = "mt-4 max-w-2xl text-lg leading-relaxed text-ink-soft";

const FAQ: [string, ReactNode][] = [
  [
    "AdScope reklamımın onaylanacağını garanti ediyor mu?",
    "Hayır. AdScope bir risk değerlendirmesidir, hukuki görüş değildir. Platformların kendi inceleme sistemleri ve mevzuatın yorumu değişebilir; AdScope riskleri yayından önce görmeni ve düzeltmeni sağlar.",
  ],
  [
    "Bulgular neye dayanıyor?",
    <>
      Her bulgu sürümlü bir kural kartına bağlıdır: kaynak kurum, resmî bağlantı, yürürlük ve son doğrulama tarihi. Resmî kaynaktan doğrulanamayan kartlar yalnızca bilgilendirme olarak gösterilir.{" "}
      <Link href="/kurallar" className="font-semibold text-accent">Kural kartlarını gör</Link>
    </>,
  ],
  [
    "Genel bir sohbet botuna sorsam olmaz mı?",
    "Sohbet botları kaynak göstermeyebilir ve aynı reklama farklı cevaplar verebilir. AdScope'un kural motoru aynı girdiye aynı sonucu verir, her bulguyu kaynağına bağlar ve rapor, güvenli metin, varyant ve itiraz taslağını birlikte üretir.",
  ],
  ["İptal nasıl olur?", "Otomatik yenilenen abonelik olmadığı için iptal etmen gereken bir şey yok. Kredi paketleri tek seferlik ödemedir; Ajans paketi aylıktır ama kendiliğinden yenilenmez, yenilemediğin sürece ücret alınmaz."],
  ["Hangi platformları destekliyor?", "Meta (Facebook, Instagram), Google Ads ve TikTok. Türk reklam mevzuatı kontrolleri platformdan bağımsız çalışır."],
  ["Kredi nasıl düşüyor?", "Görsel analizi 1, video/Reels analizi 2 kredidir. Kredi yalnızca rapor başarıyla tamamlandığında düşer. Otomatik yenileme yoktur; kayıtta 3 analiz ücretsizdir."],
  ["Yüklediğim reklamlar ne oluyor?", "İçeriklerin model eğitiminde kullanılmaz, varsayılan olarak 90 gün saklanır, süreyi 7 ile 365 gün arasında sen seçersin ve istediğinde silebilirsin. Ayrıntılar gizlilik politikasında."],
];

/** Variants a platform tool might write; made up for the page, checked by the engine at render time. */
const PLATFORM_LINES = ["Cildini 3 günde yenile, kesin sonuç", "Gece bakımı için hafif, parfümsüz krem", "Türkiye'nin en iyi gece kremi, %50 indirim"];

const REJECTION = "Your ad was rejected because it does not comply with our Unrealistic outcomes policy.";

/** The one ad under inspection on the wall: marks, margin note, then the safe version is written. */
function InspectedAd({ sample }: { sample: LandingSample }) {
  const ad = adById(sample.ad);
  return (
    <article aria-label="Örnek inceleme" className="w-full max-w-[21rem] overflow-hidden rounded-3xl bg-card shadow-raised">
      <Image src={ad.src} alt={ad.alt} width={ad.width} height={ad.height} unoptimized priority className="h-40 w-full object-cover object-[50%_82%] lg:h-52" />
      <div className="p-5">
        <p className="text-lg leading-relaxed text-ink">
          <HighlightedText text={sample.text} marks={sample.marks} animate delayMs={700} />
        </p>
        {sample.rule ? (
          <MarginNote level={MARK_OF[sample.rule.severity]} ruleId={sample.rule.id} className="inspect-note mt-3">
            {sample.rule.title}
          </MarginNote>
        ) : null}
        <div className="mt-4 border-t border-line pt-4">
          <p className="text-meta font-semibold text-risk-low">Güvenli sürüm</p>
          <p className="inspect-safe mt-1 text-body leading-relaxed text-ink">{sample.safe}</p>
        </div>
      </div>
    </article>
  );
}

function SectorCard({ sample, big }: { sample: LandingSample; big: boolean }) {
  const ad = adById(sample.ad);
  const risks = sectorRisks(sample.sector);
  return (
    <li className={`flex flex-col overflow-hidden rounded-3xl border border-line bg-card ${big ? "sm:col-span-2 lg:col-span-6" : "lg:col-span-3"}`}>
      <div className={`flex justify-center border-b border-line bg-paper-2 ${big ? "p-6 sm:p-8" : "p-5"}`}>
        <Image src={ad.src} alt={ad.alt} width={ad.width} height={ad.height} unoptimized loading="lazy" className={`w-auto rounded-xl ${big ? "h-72 lg:h-80" : "h-52"}`} />
      </div>
      <div className="flex flex-1 flex-col p-6">
        <h3 className={`font-display text-ink ${big ? "text-2xl" : "text-xl"}`}>{sample.label}</h3>
        <ul className="mt-3 space-y-1.5 text-body leading-snug text-ink-soft">
          {risks.map((r) => (
            <li key={r.id}>{r.title}</li>
          ))}
        </ul>
        <Link href={`/kurallar?sektor=${sample.slug}`} className="mt-auto inline-flex min-h-11 items-center pt-3 text-body font-semibold text-accent">
          Bu sektörün kuralları<span className="sr-only">: {sample.label}</span>
        </Link>
      </div>
    </li>
  );
}

export default async function HomePage() {
  const rules = catalogRules();
  const byVersion = versionMap();
  const [report, samples, rows] = await Promise.all([sampleReport(), landingSamples(), checkVariantLines({ rules, platform: "meta", sector: "kozmetik" }, PLATFORM_LINES)]);
  const appeal = buildAppeal({
    rejectionMessage: REJECTION,
    findings: report.findings.map((f) => {
      const rule = byVersion.get(f.rule_version_id ?? "");
      return { ...f, ruleId: rule?.id ?? null, ruleVersionId: f.rule_version_id, ruleStatus: rule?.status ?? null, matchedText: f.matched_text };
    }),
    safeText: report.safe_text,
    headline: SAMPLE_AD.headline,
  });
  const sources = [...new Map(RULE_CATALOG.filter((r) => r.status === "active").map((r) => [r.sourceOrg, r.sourceUrl]))];
  const sectorCards = samples.filter((s) => s.slug && Object.hasOwn(GUIDE_SLUGS, s.slug));
  const packages = [...CREDIT_PACKAGES.filter((p) => !p.plan), AGENCY_PACKAGES[0]];

  return (
    <>
      <section className={`${WRAP} grid gap-10 pb-14 pt-10 sm:pt-14 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-14 lg:pb-20`}>
        <div className="lg:pt-10">
          <h1 className="max-w-[13ch] font-display text-[2.65rem] leading-[1.02] text-ink sm:text-6xl lg:text-[4.25rem]">Yayına almadan önce bir kez daha bak.</h1>
          <p className="mt-6 max-w-[36rem] text-lg leading-relaxed text-ink-soft">
            AdScope reklamını Meta, Google Ads ve TikTok politikalarına ve Türk reklam mevzuatına göre tarar. Riskli ifadeyi işaretler, güvenli metni yazar.
          </p>
          <div id="dene" className="mt-8 scroll-mt-24">
            <QuickCheck />
          </div>
        </div>
        <AdWall>
          <InspectedAd sample={samples[0]} />
        </AdWall>
      </section>

      <div className={WRAP}>
        <RuleTrustBand link />
      </div>

      <section id="once-sonra" aria-labelledby="once-sonra-h" className={`${WRAP} scroll-mt-24 py-20 lg:py-28`}>
        <h2 id="once-sonra-h" className={`${H2} max-w-3xl`}>Riskli ifadeyi çıkar, söylediğin şey kalsın</h2>
        <p className={LEAD}>Soldaki işaretleri ve sağdaki metni kural motoru üretti. Sektörünü seç, ne değiştiğini gör.</p>
        <div className="mt-10">
          <BeforeAfter samples={samples} />
        </div>
      </section>

      <section id="rapor" data-surface="panel" aria-labelledby="urun-h" className="scroll-mt-16 py-20 lg:py-28">
        <div className={WRAP}>
          <h2 id="urun-h" className={`${H2} max-w-3xl`}>Kontrolden kampanya paketine, aynı ekranda</h2>
          <p className={LEAD}>Panel siyah, çünkü önde olması gereken senin görselin. Aşağıdaki skorlar ve metinler &ldquo;{SAMPLE_AD.headline}&rdquo; örnek reklamı için motorun verdiği gerçek sonuçtur.</p>
          <div className="mt-10">
            <ProductBand report={report} />
          </div>
        </div>
      </section>

      <section id="hepsi" aria-labelledby="araclar-h" className={`${WRAP} scroll-mt-24 py-20 lg:py-28`}>
        <h2 id="araclar-h" className={`${H2} max-w-3xl`}>Metin tek başına yetmediğinde</h2>
        <div className="mt-10">
          <Bento appeal={appeal} rows={rows} />
        </div>
      </section>

      <section id="sektorler" aria-labelledby="sektor-h" className={`${WRAP} scroll-mt-24 pb-20 lg:pb-28`}>
        <h2 id="sektor-h" className={`${H2} max-w-3xl`}>Her sektörün takıldığı yer başka</h2>
        <p className={LEAD}>Kural kartları sektöre göre açılır. Her kartta o sektörün kendi kurallarından iki örnek var.</p>
        <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-12">
          {sectorCards.map((s, i) => (
            <SectorCard key={s.sector} sample={s} big={i < 2} />
          ))}
        </ul>
      </section>

      <section id="fiyat" aria-labelledby="guven-h" className="scroll-mt-16 border-t border-line">
        <div className={`${WRAP} grid gap-14 py-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-20 lg:py-28`}>
          <div>
            <h2 id="guven-h" className={H2}>Neye dayandığını görebilirsin</h2>
            <p className="mt-5 text-lg leading-relaxed text-ink-soft">
              Her bulgu bir kural kartına, her kart resmî bir sayfaya bağlıdır. Resmî kaynakta okunan kartların kurumları:
            </p>
            <ul className="mt-5 divide-y divide-line border-y border-line">
              {sources.map(([org, url]) => (
                <li key={org} className="flex items-center justify-between gap-4">
                  <span className="py-2 text-body text-ink">{org}</span>
                  <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-body font-semibold text-accent">
                    Kaynak<span className="sr-only">: {org} (yeni sekmede açılır)</span>
                  </a>
                </li>
              ))}
            </ul>
            <h3 className="mt-10 text-lg font-semibold text-ink">Verin sende kalır</h3>
            <p className="mt-2 text-body leading-relaxed text-ink-soft">
              Analizler ve görseller Supabase üzerindeki özel depoda varsayılan olarak 90 gün saklanır, sonra otomatik silinir. Süreyi 7 ile 365 gün arasında sen seçersin, istediğini hemen silersin. İçeriğin model eğitiminde kullanılmaz.
            </p>
            <p className="mt-2 flex flex-wrap gap-x-5">
              <Link href="/kvkk" className="inline-flex min-h-11 items-center text-body font-semibold text-accent">KVKK aydınlatma metni</Link>
              <Link href="/gizlilik" className="inline-flex min-h-11 items-center text-body font-semibold text-accent">Gizlilik politikası</Link>
            </p>
          </div>
          <div>
            <h2 className={H2}>Abonelik yok, iş bitince kredi düşer</h2>
            <p className="mt-5 text-lg leading-relaxed text-ink-soft">
              Kayıtta {SIGNUP_BONUS_CREDITS} kredi hediye, kart istenmez. Analiz yarıda kalırsa ya da üretim başarısız olursa kredin yerinde kalır.
            </p>
            <ul className="mt-5 divide-y divide-line border-y border-line">
              {packages.map((p) => (
                <li key={p.id} className="py-5">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                    <h3 className="text-lg font-semibold text-ink">{p.name}</h3>
                    <p className="font-display text-2xl tabular text-ink">
                      {formatTry(p.priceMinor)}
                      {p.plan ? <span className="ml-1.5 font-sans text-small font-normal tracking-normal text-muted">/ ay</span> : null}
                    </p>
                  </div>
                  <p className="mt-1 text-body text-ink-soft">
                    <span className="tabular">{p.credits}</span> kredi. {p.plan ? "Kendiliğinden yenilenmez." : p.description}
                  </p>
                  <CreditExamples credits={p.credits} className="mt-1 text-muted" />
                </li>
              ))}
            </ul>
            <div className="mt-6 flex flex-wrap gap-3">
              <ButtonLink href="/kayit">Ücretsiz başla</ButtonLink>
              <ButtonLink href="/fiyatlandirma" variant="ghost">Tüm fiyatlar</ButtonLink>
            </div>
          </div>
        </div>
      </section>

      <section id="sss" aria-labelledby="sss-h" className="scroll-mt-16 border-t border-line">
        <div className={`${WRAP} grid gap-10 py-20 lg:grid-cols-[1fr_1.7fr] lg:py-28`}>
          <h2 id="sss-h" className={H2}>Sık sorulan sorular</h2>
          <div className="divide-y divide-line border-y border-line">
            {FAQ.map(([q, a]) => (
              <details key={q} className="group">
                <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 py-4 text-lg font-semibold text-ink [&::-webkit-details-marker]:hidden">
                  {q}
                  <svg width="18" height="18" viewBox="0 0 18 18" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" className="shrink-0 text-muted transition-transform duration-150 group-open:rotate-45" aria-hidden>
                    <path d="M9 3v12M3 9h12" />
                  </svg>
                </summary>
                <div className="max-w-2xl pb-6 text-body leading-relaxed text-ink-soft">{a}</div>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section data-surface="panel" aria-labelledby="kapanis-h">
        <div className={`${WRAP} grid gap-10 py-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:items-start lg:gap-16 lg:py-28`}>
          <div>
            <h2 id="kapanis-h" className="font-display text-[2.4rem] leading-[1.04] text-ink sm:text-[3.4rem]">Sıradaki reklamını buraya yapıştır</h2>
            <p className="mt-5 max-w-md text-lg leading-relaxed text-ink-soft">Metin kontrolü ücretsiz ve üyeliksiz. Görsel ve video için hesap aç, ilk {SIGNUP_BONUS_CREDITS} analiz bizden.</p>
          </div>
          <QuickCheck />
        </div>
      </section>
    </>
  );
}
