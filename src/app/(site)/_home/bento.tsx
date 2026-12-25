import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { MARK_OF, Marker } from "@/components/marker";
import { RiskBadge } from "@/components/panel-ui";
import type { AppealOut } from "@/lib/engine/types";
import { adById } from "@/lib/landing/ads";
import { AGENCY_PACKAGES, AGENCY_PER_BRAND_CREDITS, AGENCY_PER_BRAND_MINOR, formatTry } from "@/lib/payments/packages";
import { PASTE_MAX, type VariantRow } from "@/lib/variants/paste";

function Card({ id, title, text, className = "", link, children }: { id: string; title: string; text: ReactNode; className?: string; link?: { href: string; label: string }; children: ReactNode }) {
  return (
    <article id={id} aria-labelledby={`${id}-h`} className={`flex scroll-mt-24 flex-col overflow-hidden rounded-3xl border border-line bg-card ${className}`}>
      <div className="p-6 sm:p-7">
        <h3 id={`${id}-h`} className="font-display text-2xl leading-tight text-ink">
          {title}
        </h3>
        <p className="mt-2 max-w-xl text-body leading-relaxed text-ink-soft">{text}</p>
        {link ? (
          <Link href={link.href} className="mt-1 inline-flex min-h-11 items-center text-body font-semibold text-accent">
            {link.label}
          </Link>
        ) : null}
      </div>
      <div className="flex-1 border-t border-line bg-paper-2 p-5 sm:p-6">{children}</div>
    </article>
  );
}

const FRAMES = [
  { t: "0,0 sn", pos: "50% 18%", zoom: 1, note: "Kanca: başlık ilk karede okunuyor" },
  { t: "1,5 sn", pos: "50% 72%", zoom: 1.9, note: "Ürün güvenli alanın içinde" },
  { t: "3,0 sn", pos: "50% 100%", zoom: 1.35, note: "Çağrı, uygulama düğmelerine yakın" },
];

export function Bento({ appeal, rows }: { appeal: AppealOut; rows: VariantRow[] }) {
  const video = adById("krem");
  const editor = adById("kulaklik");
  return (
    <div className="grid gap-4 md:grid-cols-6">
      <Card id="video" className="md:col-span-6 lg:col-span-4" title="Videonun ilk 3 saniyesine kare kare bak" text="Video cihazından çıkmaz, tarayıcın birkaç kare alır. Kanca, altyazı alanı, oran ve dış ses metni aynı kurallardan geçer.">
        <ol className="grid grid-cols-3 gap-3 sm:gap-4">
          {FRAMES.map((f) => (
            <li key={f.t}>
              <div className="relative aspect-[4/5] overflow-hidden rounded-xl">
                <Image src={video.src} alt={`${video.alt}, ${f.t} karesi`} fill sizes="240px" unoptimized className="object-cover" style={{ objectPosition: f.pos, transform: `scale(${f.zoom})`, transformOrigin: "50% 52%" }} />
                <span className="absolute left-2 top-2 rounded-md bg-ink px-1.5 py-0.5 font-mono text-fine text-paper">{f.t}</span>
              </div>
              <p className="mt-2 text-meta leading-snug text-ink-soft">{f.note}</p>
            </li>
          ))}
        </ol>
      </Card>

      <Card id="itiraz" className="md:col-span-3 lg:col-span-2" title="Reddedildiysen itirazını hazırla" text="Ret mesajını yapıştır. Takıldığın politikayı, itiraz mı yeni reklam mı daha mantıklı olduğunu ve taslağı gör. Ek kredi düşmez.">
        <p className="line-clamp-[9] whitespace-pre-line text-small leading-relaxed text-ink">{appeal.draft_tr}</p>
        <p className="mt-3 text-meta text-muted">Türkçe ve İngilizce taslak</p>
      </Card>

      <Card id="duzenleyici" className="md:col-span-3" title="Katmanları kendin yerleştir" text="Başlık, çağrı, logo ve görsel ayrı katmanlardır. Taşı, boyutlandır, dört boyuta birden uygula; riskli ifade ve okunmayan renk anında görünür.">
        <div className="grid grid-cols-[minmax(0,1fr)_9rem] gap-4">
          <div className="relative overflow-hidden rounded-xl">
            <Image src={editor.src} alt={editor.alt} width={editor.width} height={editor.height} unoptimized className="block h-auto w-full" />
            <span className="absolute left-[6%] top-[6%] h-[27%] w-[66%] border-2 border-accent" aria-hidden>
              {["-left-1.5 -top-1.5", "-right-1.5 -top-1.5", "-bottom-1.5 -left-1.5", "-bottom-1.5 -right-1.5"].map((p) => (
                <span key={p} className={`absolute size-2.5 border-2 border-accent bg-card ${p}`} />
              ))}
            </span>
          </div>
          <ul className="self-start text-small" aria-label="Katmanlar">
            {["Başlık", "Alt metin", "Çağrı", "Ürün", "Zemin"].map((l, i) => (
              <li key={l} className={`rounded-lg px-3 py-2 ${i === 0 ? "bg-accent-tint font-semibold text-accent" : "text-ink-soft"}`}>
                {l}
              </li>
            ))}
          </ul>
        </div>
      </Card>

      <Card
        id="toplu"
        className="md:col-span-6 lg:col-span-3"
        title="Platformun yazdığı metni yayından önce kontrol et"
        text={`Meta Advantage+, Google Ads Asset Studio ya da TikTok Symphony'nin ürettiği varyantları satır satır yapıştır; üyeliksiz ${PASTE_MAX.public}, panelde ${PASTE_MAX.panel} metin aynı anda taranır. AdScope bu platformların iş ortağı değildir.`}
        link={{ href: "/reklamim-reddedilir-mi#varyantlar", label: "Varyantlarını üyeliksiz dene" }}
      >
        <ul className="divide-y divide-line">
          {rows.map((r) => (
            <li key={r.n} className="flex items-start justify-between gap-4 py-3 first:pt-0 last:pb-0">
              <p className="text-body leading-snug text-ink">
                {r.top?.matched && r.text.includes(r.top.matched) ? (
                  <>
                    {r.text.slice(0, r.text.indexOf(r.top.matched))}
                    <Marker level={MARK_OF[r.red ? "red" : r.yellow ? "yellow" : "info"]}>{r.top.matched}</Marker>
                    {r.text.slice(r.text.indexOf(r.top.matched) + r.top.matched.length)}
                  </>
                ) : (
                  r.text
                )}
              </p>
              <RiskBadge level={r.platformLevel} score={r.platformScore} className="shrink-0" />
            </li>
          ))}
        </ul>
      </Card>

      <Card id="api" className="md:col-span-3" title="Tarayıcıdan ya da kendi sisteminden çalıştır" text="Chrome eklentisi seçtiğin metni AdScope'a taşır. API ve MCP sunucusu aynı kural motorunu kendi akışına bağlar.">
        <pre tabIndex={0} aria-label="API isteği örneği" className="overflow-x-auto font-mono text-meta leading-relaxed text-ink">
          <code>{`POST /api/v1/analyses
{
  "platform": "meta",
  "sector": "kozmetik",
  "primary_text": "Yeni gece kremimiz",
  "image": { "mime": "image/jpeg", … }
}

"scores": {
  "platform_risk": { "score": 5, "level": "low" },
  "legal_risk": { "level": "low", … }
}`}</code>
        </pre>
      </Card>

      <Card
        id="ajans"
        className="md:col-span-3"
        title="Ajanslar: her müşteri ayrı marka, tek panel"
        text="Marka başına ton ve yasaklı kelimeler, düzenleyici rolü, logolu PDF ve oturumsuz avukat bağlantısı."
        link={{ href: "/fiyatlandirma", label: "Ajans paketlerini karşılaştır" }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-body text-ink">Müşteri kararı: görsel</p>
          <span className="rounded-full bg-risk-low-tint px-2.5 py-1 text-meta font-semibold text-risk-low">Onaylandı</span>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
          <p className="text-body text-ink">Müşteri kararı: metin</p>
          <span className="rounded-full bg-risk-mid-tint px-2.5 py-1 text-meta font-semibold text-risk-mid">Değişiklik istendi</span>
        </div>
        <p className="mt-4 border-t border-line pt-3 text-small text-ink-soft">
          Marka başına ayda <span className="font-semibold text-ink">{formatTry(AGENCY_PER_BRAND_MINOR)}</span> ve {AGENCY_PER_BRAND_CREDITS} kredi, {AGENCY_PACKAGES[0].plan!.brands} markadan başlar. Kendiliğinden yenilenmez.
        </p>
      </Card>
    </div>
  );
}
