import Image from "next/image";
import type { ReactNode } from "react";
import { HighlightedText } from "@/components/highlighted-text";
import { Tabs } from "@/components/interactive";
import { MARK_LABEL, MARK_OF, Marker } from "@/components/marker";
import { RiskBadge } from "@/components/panel-ui";
import { packageImageName } from "@/lib/campaign/names";
import { CREATIVE_SIZE_IDS, CREATIVE_SIZES } from "@/lib/creative/sizes";
import type { AnalysisResult } from "@/lib/engine/types";
import { adById, type SampleAdId } from "@/lib/landing/ads";
import { SAMPLE_AD } from "@/lib/sample";

type Report = AnalysisResult;

/** A piece of the real panel, drawn with the panel's own components and the engine's own output. */
function Screen({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={label} className="overflow-hidden rounded-3xl border border-line bg-paper-2">
      {children}
    </div>
  );
}

const Label = ({ children }: { children: ReactNode }) => <p className="text-meta text-muted">{children}</p>;

function Picture({ id, className = "" }: { id: SampleAdId; className?: string }) {
  const ad = adById(id);
  return <Image src={ad.src} alt={ad.alt} width={ad.width} height={ad.height} unoptimized className={`block ${className}`} />;
}

function CheckScreen({ report }: { report: Report }) {
  const quoted = report.findings.filter((f) => f.matched_text && f.severity !== "info").slice(0, 4);
  return (
    <Screen label="Rapor ekranından bir bölüm">
      <div className="grid lg:grid-cols-[minmax(0,1fr)_23.75rem]">
        <div className="grid content-start gap-6 p-5 sm:grid-cols-[14rem_minmax(0,1fr)] sm:p-8">
          <Picture id="cay" className="h-auto w-full max-w-56 rounded-2xl" />
          <div>
            <Label>Reklam metni</Label>
            <p className="mt-2 text-lg leading-relaxed text-ink sm:text-xl sm:leading-relaxed">
              <HighlightedText text={SAMPLE_AD.primaryText} marks={report.findings.map((f) => ({ text: f.matched_text, severity: f.severity }))} />
            </p>
          </div>
        </div>
        <div className="border-t border-line bg-card p-5 sm:p-7 lg:border-l lg:border-t-0">
          <Label>Meta ret riski</Label>
          <p className="mt-1 flex items-center gap-3">
            <span className="font-mono text-4xl tabular text-ink">{report.meta_risk_score}</span>
            <RiskBadge level={report.meta_risk_level} />
          </p>
          <div className="mt-4 flex items-center justify-between gap-3 border-t border-line pt-4">
            <Label>Türk mevzuatı riski, {report.legal_finding_count} bulgu</Label>
            <RiskBadge level={report.legal_risk_level} label="Mevzuat riski" />
          </div>
          <ul className="mt-4 divide-y divide-line border-t border-line">
            {quoted.map((f, i) => (
              <li key={i} className="py-3">
                <p className="text-body text-ink">
                  <Marker level={MARK_OF[f.severity]} silent>
                    {f.matched_text}
                  </Marker>
                </p>
                <p className="mt-1 text-small text-ink-soft">
                  {MARK_LABEL[MARK_OF[f.severity]]}: {f.title}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Screen>
  );
}

function FixScreen({ report }: { report: Report }) {
  return (
    <Screen label="Güvenli metin ve varyantlar ekranından bir bölüm">
      <div className="p-5 sm:p-8">
        <Label>Güvenli metin</Label>
        <p className="mt-2 max-w-3xl text-lg leading-relaxed text-ink sm:text-xl sm:leading-relaxed">{report.safe_text}</p>
      </div>
      <ul className="grid border-t border-line md:grid-cols-3 md:divide-x md:divide-line">
        {report.variants.slice(0, 3).map((v) => (
          <li key={v.position} className="flex flex-col border-t border-line p-5 first:border-t-0 sm:p-6 md:border-t-0">
            <p className="text-meta text-muted">{v.tone}</p>
            <h3 className="mt-2 font-semibold leading-snug text-ink">{v.headline}</h3>
            <p className="mb-5 mt-2 text-body leading-relaxed text-ink-soft">{v.primary_text}</p>
            <p className="mt-auto text-small text-ink">
              Yeniden tarandı: <span className="font-mono">{v.recheck_red}</span> kırmızı, <span className="font-mono">{v.recheck_yellow}</span> sarı bayrak
            </p>
          </li>
        ))}
      </ul>
    </Screen>
  );
}

function MakeScreen() {
  const ads = [
    ["kulaklik", "kare"],
    ["koltuk", "dikey"],
    ["butce", "hikaye"],
    ["kupa", "kare"],
  ] as const;
  return (
    <Screen label="Görsel üretme ekranından bir bölüm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4 sm:px-8">
        <p className="text-body font-semibold text-ink">Şablonlu görsel</p>
        <p className="text-small text-ink-soft">
          Önizleme ücretsiz. İndirme <span className="font-mono text-ink">1</span> kredi, dört boyut birlikte.
        </p>
      </div>
      <ul className="grid grid-cols-2 items-end gap-5 p-5 sm:gap-6 sm:p-8 md:grid-cols-4">
        {ads.map(([id, size]) => (
          <li key={id}>
            <Picture id={id} className="h-auto w-full rounded-2xl" />
            <p className="mt-3 text-small text-ink">{CREATIVE_SIZES[size].label}</p>
            <p className="font-mono text-meta text-muted">
              {CREATIVE_SIZES[size].w}×{CREATIVE_SIZES[size].h}
            </p>
          </li>
        ))}
      </ul>
    </Screen>
  );
}

function PackScreen() {
  const files = [...[1, 2, 3].flatMap((n) => CREATIVE_SIZE_IDS.slice(0, 2).map((s) => packageImageName(n, s))), "varyantlar.csv", "kontrol-raporu.pdf"];
  return (
    <Screen label="Kampanya paketi ekranından bir bölüm">
      <div className="grid lg:grid-cols-[minmax(0,1fr)_23.75rem]">
        <ol className="p-5 sm:p-8">
          {[
            ["Ürün adresini yaz", "Ürün adı, fiyatı ve açıklaması sayfadan okunur."],
            ["Metinleri karşılaştır", "On metin yazılır, her biri kural kartlarıyla taranır; en güvenli üçü seçili gelir."],
            ["Şablonu seç", "Markanın rengi, logosu ve yazı tipiyle dört boyutta görsel hazırlanır."],
          ].map(([t, d]) => (
            <li key={t} className="border-b border-line py-4 first:pt-0 last:border-0 last:pb-0">
              <h3 className="text-lg font-semibold text-ink">{t}</h3>
              <p className="mt-1 text-body leading-relaxed text-ink-soft">{d}</p>
            </li>
          ))}
        </ol>
        <div className="border-t border-line bg-card p-5 sm:p-7 lg:border-l lg:border-t-0">
          <p className="font-mono text-small text-ink">adscope-kampanya-paketi.zip</p>
          <ul className="mt-3 divide-y divide-line border-t border-line">
            {files.map((f) => (
              <li key={f} className="py-2 font-mono text-meta text-ink-soft">
                {f}
              </li>
            ))}
            <li className="py-2 text-meta text-muted">ve kalan görsel boyutları</li>
          </ul>
        </div>
      </div>
    </Screen>
  );
}

export function ProductBand({ report }: { report: Report }) {
  return (
    <Tabs
      label="Ürün ekranları"
      tabs={[
        { title: "Kontrol et", content: <CheckScreen report={report} /> },
        { title: "Düzelt", content: <FixScreen report={report} /> },
        { title: "Üret", content: <MakeScreen /> },
        { title: "Paketle", content: <PackScreen /> },
      ]}
    />
  );
}
