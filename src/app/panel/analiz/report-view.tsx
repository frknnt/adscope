import Link from "next/link";
import type { ReactNode } from "react";
import { HighlightedText } from "@/components/highlighted-text";
import { IconAlert, IconCheck, IconExternal, IconInfo } from "@/components/icons";
import { LevelPill, SEVERITY_LABEL, ScaleBar } from "@/components/risk";
import { DOMAIN_LABEL, RULE_STATUS_LABEL, SECTOR_LABEL, formatDateTimeTr, formatDateTr } from "@/components/rule-status";
import { Disclaimer } from "@/components/ui";
import { Tabs } from "@/components/interactive";
import { wordDiff, type DiffPart } from "@/lib/text/word-diff";
import type { VariantView } from "@/lib/data/types";
import { FrameViewer } from "./frame-viewer";
import { InspectionLinks } from "./inspection-links";
import { SeverityFilter } from "./severity-filter";
import { MARK_OF, Marker } from "@/components/marker";
import { QualityList } from "@/components/quality";
import type { AnalysisDetail, FindingFeedback, FindingView } from "@/lib/data/types";
import type { DmKit } from "@/lib/engine/dm";
import { PLATFORM_INFO, PLATFORM_SHORT, type Platform } from "@/lib/platforms";
import { FindingFeedbackForm } from "../agency-forms";
import type { LandingReport, VideoReview } from "@/lib/engine/types";
import { aspectLabel } from "@/lib/engine/video";
import { CopyButton } from "../forms";
import { fixFirst, resultSentence } from "@/lib/report/summary";

const FIELD_LABEL: Record<string, string> = {
  headline: "Başlık",
  primary_text: "Ana metin",
  description: "Açıklama",
  image: "Görsel",
  general: "Genel",
  transcript: "Video metni",
  speech: "Konuşma (otomatik)",
  video: "Video",
  landing_page: "Açılış sayfası",
};

const sec = (n: number) => n.toLocaleString("tr-TR", { maximumFractionDigits: 1 });

function CreativeMedia({ a, base }: { a: AnalysisDetail; base: string }) {
  if (a.mediaType === "video") {
    if (!a.frames.length) return <div className="grid aspect-video w-full place-items-center rounded-3xl border border-dashed border-line-strong text-small text-muted">Video kareleri silinmiş</div>;
    return <FrameViewer frames={a.frames.map((f) => ({ index: f.index, src: `${base}?frame=${f.index}`, seconds: sec(f.timeMs / 1000), width: f.width, height: f.height }))} />;
  }
  if (a.asset) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={`${base}`} alt="İncelenen reklam görseli" className="mx-auto max-h-[68vh] w-auto max-w-full rounded-3xl border border-line object-contain" width={a.asset.width ?? undefined} height={a.asset.height ?? undefined} />;
  }
  return <div className="grid aspect-video w-full place-items-center rounded-3xl border border-dashed border-line-strong text-small text-muted">Görsel silinmiş</div>;
}

const LANDING_STATUS: Record<LandingReport["status"], string> = {
  ok: "Sayfa okundu",
  http_error: "Sayfa hata döndürdü",
  blocked: "Adres güvenlik nedeniyle taranmadı",
  unreachable: "Sayfaya ulaşılamadı",
  not_html: "Bağlantı bir web sayfası değil",
  too_large: "Sayfa çok büyük",
  timeout: "Sayfa zamanında yanıt vermedi",
  invalid_url: "Bağlantı geçersiz",
};

const LANDING_SOURCE: Record<NonNullable<LandingReport["source"]>, string> = {
  fetch: "Sayfa sunucudan okundu",
  screenshot: "Ekran görüntüsünden okundu",
  "fetch+screenshot": "Sayfa ve ekran görüntüsü birlikte okundu",
};

function LandingSection({ report, base, hasScreenshot }: { report: LandingReport; base: string; hasScreenshot: boolean }) {
  const applicable = report.checks.filter((c) => c.ok !== null);
  const passed = applicable.filter((c) => c.ok).length;
  const fromShot = report.source === "screenshot" || report.source === "fetch+screenshot";
  return (
    <section aria-labelledby="acilis" className="break-inside-avoid">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="acilis" className="font-display text-xl">Açılış sayfası taraması</h2>
        <p className="text-small text-muted">
          {report.source === "screenshot" ? LANDING_SOURCE.screenshot : LANDING_STATUS[report.status]}
          {report.source === "fetch+screenshot" ? " · ekran görüntüsü de okundu" : ""} · <span className="tabular">{passed}/{applicable.length}</span> kontrol geçti · {formatDateTimeTr(report.fetchedAt)}
        </p>
      </div>
      <div className={hasScreenshot ? "mt-3 grid gap-4 sm:grid-cols-[9rem_1fr]" : ""}>
        {hasScreenshot ? (
          <a href={`${base}?screenshot=1`} target="_blank" rel="noopener noreferrer" className="block self-start">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`${base}?screenshot=1`} alt="Yüklenen açılış sayfası ekran görüntüsü" loading="lazy" className="max-h-56 w-full rounded-lg border border-line bg-field object-cover object-top" />
            <span className="sr-only">(yeni sekmede açılır)</span>
          </a>
        ) : null}
        <p className={`${hasScreenshot ? "" : "mt-2 "}break-all text-small text-ink-soft`}>
          {report.finalUrl ?? (report.requestedUrl || "Bağlantı verilmedi")}
          {report.title ? <span className="block break-normal font-semibold text-ink">{report.title}</span> : null}
          {report.screenshot === "unread" ? <span className="mt-1 block break-normal text-risk-mid">Ekran görüntüsü saklandı ama metni otomatik okunamadı (yapay zekâ kapalı veya yanıt kullanılamadı); aşağıdaki kontroller sınırlı.</span> : null}
          {report.screenshot === "not_page" ? <span className="mt-1 block break-normal text-risk-mid">Yüklenen görsel bir web sayfası ekran görüntüsüne benzemiyor; metni kullanılmadı.</span> : null}
        </p>
      </div>
      <ul className="mt-4 divide-y divide-line">
        {report.checks.map((c) => (
          <li key={c.key} className="flex gap-3 py-2.5">
            <span
              className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full text-fine font-bold ${c.ok === null ? "bg-paper-2 text-muted" : c.ok ? "bg-risk-low-tint text-risk-low" : "bg-risk-mid-tint text-risk-mid"}`}
              aria-hidden
            >
              {c.ok === null ? "–" : c.ok ? <IconCheck className="size-3.5" /> : "!"}
            </span>
            <span className="text-body">
              <span className="font-semibold">{c.label}</span>
              <span className="sr-only">: {c.ok === null ? "uygulanmadı" : c.ok ? "geçti" : "dikkat"}</span>
              <span className="block break-words text-small text-ink-soft">{c.detail}</span>
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-meta text-muted">
        {fromShot
          ? "Ekran görüntüsündeki metin yapay zekâ ile okundu ve yalnızca metin olarak karşılaştırıldı; görüntü raporla birlikte saklanır, sayfanın görünmeyen bölümleri değerlendirilemez."
          : "Sayfa bir kez, sunucudan okundu; içeriği saklanmadı. Giriş, çerez onayı veya JavaScript ile yüklenen bölümler görülmemiş olabilir; böyle sayfalar için ekran görüntüsü ekleyebilirsin."}
      </p>
    </section>
  );
}

function yesNo(v: boolean | null, yes: string, no: string) {
  return v === null ? "Değerlendirilmedi" : v ? yes : no;
}

function VideoReviewSection({ review, base }: { review: VideoReview; base: string }) {
  const a = review.audio;
  const visual: { label: string; value: string; warn?: boolean }[] = review.reviewedByAi
    ? [
        {
          label: "İlk 3 saniye (kanca)",
          value: review.hookStrength === null ? "Değerlendirilmedi" : `${review.hookStrength} / 10${review.hookNote ? ` · ${review.hookNote}` : ""}`,
          warn: review.hookStrength !== null && review.hookStrength <= 4,
        },
        { label: "Ekran yazısı / altyazı", value: yesNo(review.hasCaptions, "Var", "Görülmedi"), warn: review.hasCaptions === false },
        { label: "Sessiz izlemede anlaşılıyor mu?", value: yesNo(review.worksWithoutSound, "Evet", "Zor anlaşılıyor"), warn: review.worksWithoutSound === false },
        { label: "Güvenli alan", value: yesNo(review.safeZoneIssue === null ? null : !review.safeZoneIssue, "Önemli öğeler güvenli alanda", "Yazı veya logo kenara çok yakın"), warn: review.safeZoneIssue === true },
      ]
    : [{ label: "Kanca, altyazı, güvenli alan", value: "Değerlendirilmedi (yapay zekâ kapalı). Bu kontroller kareler üzerinden yapay zekâ ile yapılır." }];
  const rows: { label: string; value: string; warn?: boolean }[] = [
    ...visual,
    {
      label: "Ses",
      value: !a?.analyzed
        ? "Ölçülemedi"
        : !a.present
          ? "Videoda ses yok"
          : `${sec(a.firstSoundSec ?? 0)} sn'de başlıyor${a.silentRatio === null ? "" : a.silentRatio < 0.05 ? " · sessiz bölüm yok" : ` · sürenin yaklaşık %${Math.round(a.silentRatio * 100)} kadarı sessiz`}`,
      warn: Boolean(a?.analyzed && (!a.present || (a.firstSoundSec ?? 0) > 1.5)),
    },
    {
      label: "İlk 3 saniyede söylenen",
      value: review.speechFirst3s ? `“${review.speechFirst3s}”` : review.speechProvider ? "İlk 3 saniyede konuşma yok" : "Konuşma yazıya dökülmedi",
      warn: Boolean(review.speechProvider && !review.speechFirst3s),
    },
  ];
  return (
    <section aria-labelledby="video-inceleme" className="break-inside-avoid">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="video-inceleme" className="font-display text-xl">Video kanca incelemesi</h2>
        <p className="text-small text-muted">{review.reviewedByAi ? "Kareler yapay zekâ ile incelendi" : "Yalnızca ölçümler (yapay zekâ kapalı)"}</p>
      </div>
      <dl className="mt-4 divide-y divide-line">
        {rows.map((r) => (
          <div key={r.label} className="grid gap-1 py-2.5 sm:grid-cols-[14rem_1fr] sm:gap-4">
            <dt className="text-small font-semibold">{r.label}</dt>
            <dd className={`text-body ${r.warn ? "font-medium text-risk-mid" : "text-ink-soft"}`}>{r.value}</dd>
          </div>
        ))}
      </dl>
      {review.frameNotes.length ? (
        <>
          <h3 className="mt-5 text-sm font-bold">Kare notları</h3>
          <ol className="mt-2 grid gap-2 sm:grid-cols-2">
            {review.frameNotes.map((n) => (
              <li key={n.frame} className="flex gap-3 rounded-xl bg-paper/70 p-2.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`${base}?frame=${n.frame - 1}`} alt="" loading="lazy" className="aspect-[9/16] w-10 shrink-0 rounded border border-line bg-ink object-cover" />
                <span className="text-small"><span className="font-semibold">Kare {n.frame}.</span> {n.note}</span>
              </li>
            ))}
          </ol>
        </>
      ) : null}
      <p className="mt-3 text-meta text-muted">Kanca, altyazı ve güvenli alan notları kreatif önerisidir; politika veya mevzuat ihlali değildir.</p>
    </section>
  );
}

const SEV_TEXT = { red: "text-risk-high", yellow: "text-risk-mid", info: "text-info" } as const;

function FindingItem({ f, platform, feedback, linked = false }: { f: FindingView; platform: Platform; feedback?: { analysisId: string; current: FindingFeedback | null }; /** The phrase is marked on the canvas next to the list. */ linked?: boolean }) {
  const unverified = f.rule && f.rule.status !== "active";
  return (
    <li id={`bulgu-${f.id}`} className="finding scroll-mt-28 break-inside-avoid py-5">
      <p className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-meta text-muted">
        <span>{f.domain === "meta_policy" ? PLATFORM_INFO[platform].policy : DOMAIN_LABEL[f.domain]}</span>
        {f.field ? <span>· {FIELD_LABEL[f.field] ?? f.field}</span> : null}
        {f.origin === "ai" ? <span>· yapay zekâ tespiti</span> : null}
      </p>
      <h4 className="mt-1.5 text-base font-semibold leading-snug text-ink">
        {f.matchedText ? <><Marker level={MARK_OF[f.severity]} silent>“{f.matchedText}”</Marker> · </> : null}
        {f.title}
      </h4>
      <p className="mt-2 text-body leading-relaxed text-ink-soft">{f.explanation}</p>
      <p className="mt-2 text-body leading-relaxed text-ink"><span className="font-semibold">Düzeltme: </span>{f.suggestion}</p>
      {f.rule ? (
        <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-meta text-muted">
          <Link href={`/kurallar#${f.rule.id}`} className="font-mono text-ink">{f.rule.id} · v{f.rule.version}</Link>
          <span>{RULE_STATUS_LABEL[f.rule.status]}</span>
          <span>Son doğrulama {formatDateTr(f.rule.lastVerifiedAt)}</span>
          <a href={f.rule.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-accent">
            {f.rule.sourceOrg} <IconExternal className="size-3" aria-hidden /><span className="sr-only">(yeni sekmede açılır)</span>
          </a>
        </p>
      ) : null}
      {unverified ? (
        <p className="mt-2 flex items-start gap-1.5 text-meta text-muted"><IconInfo className="mt-0.5 size-3.5 shrink-0" /> Bu kural resmî kaynakta henüz doğrulanmadı; ihlal olarak sayılmaz ve risk seviyesini değiştirmez.</p>
      ) : null}
      {linked ? (
        <button type="button" data-show-mark={f.id} className="mt-2 inline-flex min-h-11 items-center text-small font-medium text-accent">
          Reklamda göster<span className="sr-only">: {f.matchedText}</span>
        </button>
      ) : null}
      {feedback ? <FindingFeedbackForm analysisId={feedback.analysisId} findingId={f.id} current={feedback.current} /> : null}
    </li>
  );
}

function DmSection({ dm, print }: { dm: DmKit; print: boolean }) {
  const blocks: [string, string, string][] = [
    ["Müşterinin ilk mesajı", "Mesaj gönder reklamında hazır gelen metin. Müşteri tek dokunuşla gönderir.", dm.first_message],
    ["Otomatik karşılama", "WhatsApp Business veya Instagram'da ilk yanıt olarak ayarla.", dm.auto_greeting],
    ["Mesai dışı yanıt", "Çalışma saatleri dışında gelen mesajlara.", dm.away_message],
  ];
  return (
    <section aria-labelledby="dm-h" className="break-inside-avoid">
      <h2 id="dm-h" className="font-display text-xl">WhatsApp / DM şablonları</h2>
      <p className="mt-1 text-body text-ink-soft">Reklamdaki vaatlerle uyumlu, aynı kural kartlarıyla yeniden taranmış öneriler: {dm.recheck_red} kırmızı, {dm.recheck_yellow} sarı bayrak.</p>
      <div className="mt-2 divide-y divide-line">
        {[...blocks, ["Hazır sorular (sohbet başlatıcı)", "Sohbet açılınca müşterinin tek dokunuşla seçeceği sorular.", dm.starter_questions.join("\n")] as [string, string, string]].map(([title, hint, text]) => (
          <div key={title} className="py-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-body font-semibold">{title}</h3>
              {!print ? <CopyButton text={text} /> : null}
            </div>
            <p className="text-meta text-muted">{hint}</p>
            <p className="mt-2 whitespace-pre-line text-body leading-relaxed text-ink-soft">{text}</p>
          </div>
        ))}
      </div>
      <ul className="mt-3 grid gap-1 text-meta text-muted">
        {dm.notes.map((n) => <li key={n} className="flex gap-1.5"><IconInfo className="mt-0.5 size-3.5 shrink-0" />{n}</li>)}
      </ul>
    </section>
  );
}

function DiffText({ parts, kind }: { parts: DiffPart[]; kind: "del" | "ins" }) {
  return (
    <>
      {parts.map((p, i) =>
        p.changed ? (
          kind === "del" ? (
            <del key={i} className="rounded bg-risk-high-tint px-0.5 text-risk-high decoration-risk-high/60">{p.text}</del>
          ) : (
            <ins key={i} className="rounded bg-risk-low-tint px-0.5 font-semibold text-risk-low no-underline">{p.text}</ins>
          )
        ) : (
          <span key={i}>{p.text}</span>
        ),
      )}
    </>
  );
}

/** Before / after with the changed words highlighted (colour plus strike-through / bold, never colour alone). */
function SafeCompare({ a, safe }: { a: AnalysisDetail; safe: VariantView }) {
  const head = wordDiff(a.headline, safe.headline);
  const body = wordDiff(a.primaryText, safe.primaryText);
  return (
    <section aria-labelledby="guvenli" className="break-inside-avoid">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="guvenli" className="font-display text-xl">Güvenli metin önerisi</h2>
        <CopyButton text={[safe.headline, safe.primaryText, safe.description].filter(Boolean).join("\n\n")} label="Güvenli metni kopyala" />
      </div>
      <div className="mt-4 grid gap-3 @2xl:grid-cols-2">
        <div className="rounded-xl bg-paper-2 p-4">
          <p className="text-meta font-semibold text-muted">Önce: senin metnin</p>
          {a.headline ? <p className="mt-2 font-bold"><DiffText parts={head.before} kind="del" /></p> : null}
          <p className="mt-1 whitespace-pre-line leading-relaxed"><DiffText parts={body.before} kind="del" /></p>
        </div>
        <div className="rounded-xl bg-risk-low-tint p-4">
          <p className="text-meta font-semibold text-risk-low">Sonra: güvenli öneri</p>
          {safe.headline ? <p className="mt-2 font-bold"><DiffText parts={head.after} kind="ins" /></p> : null}
          <p className="mt-1 whitespace-pre-line leading-relaxed"><DiffText parts={body.after} kind="ins" /></p>
          {safe.description ? <p className="mt-2 text-body text-ink-soft">{safe.description}</p> : null}
        </div>
      </div>
      <p className="mt-2 text-meta text-muted">Çıkarılan ifadelerin üstü çizili, eklenenler kalın. Öneri aynı kural kartlarıyla yeniden tarandı: {safe.recheckRed} kırmızı, {safe.recheckYellow} sarı bayrak.</p>
    </section>
  );
}

/** The single most important thing to fix: the first red (legal before platform), else the first yellow finding. */
function FixFirst({ a, safe }: { a: AnalysisDetail; safe: VariantView | undefined }) {
  const top = fixFirst(a.findings);
  if (!top) return null;
  return (
    <section aria-labelledby="once-duzelt" className="border-t border-line pt-5">
      <h2 id="once-duzelt" className="font-display text-lg">Önce bunu düzelt</h2>
      <p className="mt-2 text-body font-medium leading-snug text-ink">
        {top.matchedText ? <><Marker level={MARK_OF[top.severity]}>“{top.matchedText}”</Marker> · </> : null}
        {top.title}
      </p>
      <p className="mt-1.5 text-body leading-relaxed text-ink-soft"><span className="font-medium text-ink">Düzeltme: </span>{top.suggestion}</p>
      {safe ? (
        <div className="mt-3 rounded-xl bg-paper-2 p-4">
          <p className="text-body leading-relaxed"><span className="font-semibold text-risk-low">Güvenli öneri: </span>{safe.primaryText}</p>
          <div className="mt-2"><CopyButton text={[safe.headline, safe.primaryText, safe.description].filter(Boolean).join("\n\n")} /></div>
        </div>
      ) : null}
    </section>
  );
}

/** Findings on the picture itself have no text position; they are named under it with the same mark. */
function ImageMarks({ items }: { items: FindingView[] }) {
  if (!items.length) return null;
  return (
    <p className="mt-4 text-center text-small text-ink-soft">
      Görselde işaretlenen:{" "}
      {items.map((f, i) => (
        <span key={f.id}>
          {i ? ", " : ""}
          <Marker level={MARK_OF[f.severity]} data-finding={f.id}>
            <a href={`#bulgu-${f.id}`} className="text-ink underline decoration-transparent">{f.matchedText || f.title}</a>
          </Marker>
        </span>
      ))}
    </p>
  );
}

export function ReportView({
  a,
  print = false,
  feedback,
  assetBase,
  editHref,
  layout = "flow",
  appealSlot,
  shareSlot,
}: {
  a: AnalysisDetail;
  print?: boolean;
  /** "studio" is the interactive panel layout (canvas and inspection panel); "flow" keeps every section in reading order (print, review link). */
  layout?: "flow" | "studio";
  /** Shown in the İtiraz tab when there is no appeal yet (the owner's appeal form). */
  appealSlot?: ReactNode;
  /** Paylaş tab: e-mail, client approval, lawyer link (owner only). */
  shareSlot?: ReactNode;
  /** Feedback already given by the viewer; pass to show the "bu uyarı yanlış mı?" controls. */
  feedback?: FindingFeedback[];
  /** Where creative files are served from (the review link page uses its own route). */
  assetBase?: string;
  /** Area edit tool opened with this creative; own reports in the panel only. */
  editHref?: string;
}) {
  const base = assetBase ?? `/api/analyses/${a.id}/asset`;
  const fbMap = feedback ? new Map(feedback.map((x) => [x.findingId, x])) : null;
  const groups = (["red", "yellow", "info"] as const).map((sev) => ({ sev, items: a.findings.filter((f) => f.severity === sev) }));
  const studio = layout === "studio";
  const marks = a.findings.map((f) => ({ text: f.matchedText, severity: f.severity, id: studio ? f.id : undefined }));
  const adText = [a.headline, a.primaryText, a.description, a.transcript, a.speechTranscript].filter(Boolean).join("\n").toLocaleLowerCase("tr-TR");
  const imageMarks = a.findings.filter((f) => f.field === "image");
  const onCanvas = (f: FindingView) => f.field === "image" || Boolean(f.matchedText && adText.includes(f.matchedText.toLocaleLowerCase("tr-TR")));
  const bd = a.scoreBreakdown;
  const safe = a.variants.find((v) => v.kind === "safe");
  const variants = a.variants.filter((v) => v.kind === "variant").sort((x, y) => x.position - y.position);

  const scoresNode = (
    <>
      <section aria-labelledby="skorlar" className="grid gap-6 border-y border-line py-6 @2xl:grid-cols-3">
        <h2 id="skorlar" className="sr-only">Skorlar</h2>
        <div className="break-inside-avoid">
          <p className="text-meta font-semibold text-muted">{PLATFORM_SHORT[a.platform]} ret riski</p>
          <p className="mt-1 flex items-baseline gap-3"><span className="font-mono text-5xl tracking-tight">{a.metaRiskScore}</span><LevelPill level={a.metaRiskLevel} /></p>
          <ScaleBar value={a.metaRiskScore ?? 0} label={`${PLATFORM_SHORT[a.platform]} ret riski skoru`} />
        </div>
        <div className="break-inside-avoid">
          <p className="text-meta font-semibold text-muted">Türk mevzuatı riski</p>
          <p className="mt-1 flex items-baseline gap-3"><span className="font-mono text-5xl tracking-tight">{a.legalFindingCount}</span><span className="text-sm text-muted">doğrulanmış bulgu</span></p>
          <p className="mt-3"><LevelPill level={a.legalRiskLevel} /></p>
          {bd ? <p className="mt-2 text-meta leading-snug text-ink-soft">{bd.legal.reason}</p> : null}
        </div>
        <div className="break-inside-avoid">
          <p className="text-meta font-semibold text-muted">Kreatif skoru</p>
          <p className="mt-1 flex items-baseline gap-2"><span className="font-mono text-5xl tracking-tight">{a.creativeScore}</span><span className="text-sm text-muted">/ 100</span></p>
          <ScaleBar value={a.creativeScore ?? 0} invert label="Kreatif skoru" />
        </div>
      </section>


    </>
  );
  const adTextNode = (
    <>
      {a.headline ? <p className="text-xl font-semibold leading-snug"><HighlightedText text={a.headline} marks={marks} /></p> : null}
      <p className="mt-2 whitespace-pre-line text-lg leading-relaxed"><HighlightedText text={a.primaryText} marks={marks} /></p>
      {a.description ? <p className="mt-3 text-body text-ink-soft"><HighlightedText text={a.description} marks={marks} /></p> : null}
      {a.transcript ? (
        <div className="mt-6">
          <p className="text-meta text-muted">Videodaki konuşma ve ekran yazıları</p>
          <p className="mt-1 whitespace-pre-line text-body leading-relaxed"><HighlightedText text={a.transcript} marks={marks} /></p>
        </div>
      ) : null}
      {a.speechTranscript ? (
        <div className="mt-6">
          <p className="text-meta text-muted">Videodaki konuşma (otomatik yazıya döküldü, hatalı olabilir)</p>
          <p className="mt-1 whitespace-pre-line text-body leading-relaxed"><HighlightedText text={a.speechTranscript} marks={marks} /></p>
        </div>
      ) : null}
      <p className="mt-6 flex flex-wrap gap-x-4 gap-y-1 text-meta text-muted">
        <span>{SECTOR_LABEL[a.sector]}</span>
        <span>{PLATFORM_INFO[a.platform].label}</span>
        {a.mediaType === "video" && a.videoMeta ? (
          <span className="tabular">
            Video · {sec(a.videoMeta.durationSec)} sn · {a.videoMeta.width}×{a.videoMeta.height} px ({aspectLabel(a.videoMeta.width, a.videoMeta.height)})
          </span>
        ) : a.asset?.width ? <span className="tabular">{a.asset.width}×{a.asset.height} px</span> : null}
        {a.landingUrl ? <span className="break-all">Açılış sayfası: {a.landingUrl}</span> : null}
        <span className="tabular">{a.creditCost} kredi</span>
        <span>{a.aiProvider && !a.aiProvider.startsWith("deterministic") ? "Kural motoru + yapay zekâ" : a.aiProvider?.includes("kullanılamadı") ? "Kural motoru (yapay zekâ yanıtı kullanılamadı)" : "Kural motoru (yapay zekâ kapalı)"}</span>
      </p>
    </>
  );
  const creativeNode = (
    <section aria-labelledby="reklam" className="grid gap-6 @2xl:grid-cols-[minmax(0,15rem)_1fr]">
      <h2 id="reklam" className="sr-only">İncelenen reklam</h2>
      <div><CreativeMedia a={a} base={base} /></div>
      <div>{adTextNode}</div>
    </section>
  );
  const findingsNode = (
    <>
      <section aria-labelledby="bulgular">
        <h2 id="bulgular" className={studio ? "sr-only" : "font-display text-xl"}>Bulgular <span className="text-base font-normal text-muted">· {a.findings.length}</span></h2>
        {a.findings.length === 0 ? (
          <p className="mt-4 text-ink-soft">Aktif kural kartlarına göre işaretlenen bir ifade bulunmadı. Bu, reklamın onaylanacağı anlamına gelmez; görseldeki metin ve hedefleme ayrıca kontrol edilmelidir.</p>
        ) : (
          groups.filter((g) => g.items.length).map((g) => (
            <div key={g.sev} data-sev={g.sev} className="mt-5">
              <h3 className={`flex items-center gap-2 text-body font-semibold ${SEV_TEXT[g.sev]}`}>
                {g.sev === "info" ? <IconInfo className="size-4" /> : <IconAlert className="size-4" />}
                {SEVERITY_LABEL[g.sev]} · {g.items.length}
              </h3>
              <ul className="divide-y divide-line">
                {g.items.map((f) => (
                  <FindingItem key={f.id} linked={studio && onCanvas(f)} f={f} platform={a.platform} feedback={fbMap && !print ? { analysisId: a.id, current: fbMap.get(f.id) ?? null } : undefined} />
                ))}
              </ul>
            </div>
          ))
        )}
      </section>


    </>
  );
  const breakdownNode = (
    <>
      {bd ? (
        <section aria-labelledby="skor-detay" className="break-inside-avoid">
          <h2 id="skor-detay" className="font-display text-xl">Skorlar nasıl oluştu?</h2>
          <div className="mt-4 grid gap-8 @2xl:grid-cols-2">
            <div>
              <h3 className="text-sm font-bold">{PLATFORM_SHORT[a.platform]} ret riski</h3>
              <table className="mt-2 w-full text-small">
                <tbody className="divide-y divide-line">
                  <tr><td className="py-1.5 pr-3 text-ink-soft">{bd.meta.baseReason}</td><td className="py-1.5 text-right font-semibold tabular">+{bd.meta.base}</td></tr>
                  {bd.meta.items.map((i) => (
                    <tr key={i.ruleId}><td className="py-1.5 pr-3 text-ink-soft">{i.title}</td><td className="py-1.5 text-right font-semibold tabular">+{i.points}</td></tr>
                  ))}
                  <tr><td className="py-1.5 pr-3 font-semibold">Toplam (en fazla 100)</td><td className="py-1.5 text-right font-bold tabular">{a.metaRiskScore}</td></tr>
                </tbody>
              </table>
            </div>
            <div>
              <h3 className="text-sm font-bold">Kreatif skoru</h3>
              <table className="mt-2 w-full text-small">
                <tbody className="divide-y divide-line">
                  {bd.creative.map((c) => (
                    <tr key={c.key}>
                      <td className="py-1.5 pr-3"><span className="font-semibold">{c.label}</span><span className="block text-meta text-ink-soft">{c.reason}</span></td>
                      <td className="py-1.5 text-right align-top font-semibold tabular whitespace-nowrap">{c.score} / {c.max}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      ) : null}


    </>
  );
  const safeNode = (
    <>
      {safe ? (
        <section aria-labelledby="guvenli" className="break-inside-avoid">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="guvenli" className="font-display text-xl">Güvenli metin önerisi</h2>
            {!print ? <CopyButton text={[safe.headline, safe.primaryText, safe.description].filter(Boolean).join("\n\n")} /> : null}
          </div>
          <div className="mt-3 rounded-xl bg-risk-low-tint p-4">
            {safe.headline ? <p className="font-bold">{safe.headline}</p> : null}
            <p className="mt-1 whitespace-pre-line leading-relaxed">{safe.primaryText}</p>
            {safe.description ? <p className="mt-2 text-body text-ink-soft">{safe.description}</p> : null}
          </div>
          <p className="mt-2 text-meta text-muted">Öneri, aynı kural kartlarıyla yeniden tarandı: {safe.recheckRed} kırmızı, {safe.recheckYellow} sarı bayrak.</p>
        </section>
      ) : null}


    </>
  );
  const variantsNode = (
    <>
      {variants.length ? (
        <section aria-labelledby="varyantlar" className={print ? "print-break" : ""}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="varyantlar" className="font-display text-xl">Beş Türkçe varyant</h2>
            {!print && !assetBase ? (
              <a href={`/api/analyses/${a.id}/export?format=csv`} className="no-print inline-flex min-h-11 items-center text-small font-medium text-accent" download>
                Tablo olarak indir (CSV)
              </a>
            ) : null}
          </div>
          <ol className="mt-2 grid @2xl:grid-cols-2 @2xl:gap-x-8">
            {variants.map((v) => (
              <li key={v.position} className="flex flex-col border-b border-line py-5 break-inside-avoid">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-meta font-semibold text-ink-soft">{v.tone}</span>
                  {!print ? <CopyButton text={[v.headline, v.primaryText, v.description].filter(Boolean).join("\n\n")} /> : null}
                </div>
                {v.headline ? <p className="mt-2 font-bold">{v.headline}</p> : null}
                <p className="mt-1 whitespace-pre-line text-body leading-relaxed">{v.primaryText}</p>
                {v.description ? <p className="mt-2 text-small text-ink-soft">{v.description}</p> : null}
                <p className="mt-auto pt-3 text-meta text-muted">
                  Yeniden tarama: {v.recheckRed === 0 && v.recheckYellow === 0 ? "bayrak yok" : `${v.recheckRed} kırmızı, ${v.recheckYellow} sarı`}
                </p>
              </li>
            ))}
          </ol>
        </section>
      ) : null}


    </>
  );
  const appealNode = (
    <>
      {a.appeal ? (
        <section id="itiraz" aria-labelledby="itiraz-h" className="scroll-mt-28 break-inside-avoid">
          <h2 id="itiraz-h" className="font-display text-xl">İtiraz asistanı</h2>
          <div className={`mt-4 rounded-xl p-4 ${a.appeal.recommendation === "new_ad" ? "bg-risk-mid-tint" : "bg-info-tint"}`}>
            <p className="font-bold">{a.appeal.recommendation === "new_ad" ? "Öneri: itiraz yerine düzeltilmiş yeni reklam" : "Öneri: itiraz edilebilir"}</p>
            <p className="mt-1.5 text-body leading-relaxed text-ink-soft">{a.appeal.explanation_tr}</p>
            {a.appeal.detected_policies.length ? <p className="mt-2 text-small text-ink-soft">Ret mesajında tespit edilen politika: {a.appeal.detected_policies.join(", ")}</p> : null}
          </div>
          <div className="mt-4 grid gap-3 @2xl:grid-cols-2">
            {([["Türkçe taslak", a.appeal.draft_tr], ["İngilizce taslak (Meta destek formu için)", a.appeal.draft_en]] as const).map(([label, text]) => (
              <div key={label} className="rounded-xl bg-paper-2 p-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold">{label}</h3>
                  {!print ? <CopyButton text={text} /> : null}
                </div>
                <p className="mt-3 whitespace-pre-line text-body leading-relaxed">{text}</p>
              </div>
            ))}
          </div>
          <h3 className="mt-5 text-sm font-bold">Göndermeden önce</h3>
          <ul className="mt-2 grid gap-1.5 text-body">
            {a.appeal.checklist.map((c) => (
              <li key={c.label} className="flex gap-2"><span aria-hidden className="text-muted">☐</span>{c.label}</li>
            ))}
          </ul>
        </section>
      ) : null}


    </>
  );
  const footerNode = (
    <>
      <footer className="flex flex-col gap-3 text-meta text-muted">
        <Disclaimer />
        <p>
          Rapor kimliği <span className="tabular">{a.id}</span> · {a.completedAt ? formatDateTimeTr(a.completedAt) : formatDateTimeTr(a.createdAt)} · {a.engineVersion}
          {a.expiresAt ? <> · {formatDateTr(a.expiresAt)} tarihinde otomatik silinecek</> : null}
        </p>
      </footer>

    </>
  );

  const qualityNode = bd?.quality ? (
    <section aria-labelledby="kalite" className="break-inside-avoid">
      <h2 id="kalite" className="font-display text-xl">Kalite alt puanları</h2>
      <p className="mt-1 max-w-[68ch] text-small text-ink-soft">
        Metin sabit ölçütlerle puanlanır; aynı metin her zaman aynı puanı alır.{" "}
        {bd.quality.total === null ? null : <>Ağırlıklı toplam <span className="font-mono text-ink">{bd.quality.total}</span>, ağırlık sürümü {bd.quality.weightsVersion}. </>}
        Reklamın sonucunu tahmin etmez.
      </p>
      <div className="mt-4"><QualityList quality={bd.quality} /></div>
    </section>
  ) : null;

  if (studio) {
    const tabs = [
      {
        title: `Bulgular (${a.findings.length})`,
        content: <SeverityFilter counts={{ red: groups[0].items.length, yellow: groups[1].items.length, info: groups[2].items.length }}>{findingsNode}</SeverityFilter>,
      },
      ...(safe ? [{ title: "Güvenli metin", content: <SafeCompare a={a} safe={safe} /> }] : []),
      ...(variants.length || bd?.dm
        ? [
            {
              title: "Varyantlar",
              content: (
                <div className="grid gap-10">
                  {variantsNode}
                  {bd?.dm ? <DmSection dm={bd.dm} print={false} /> : null}
                </div>
              ),
            },
          ]
        : []),
      ...(a.appeal || appealSlot ? [{ title: "İtiraz", content: a.appeal ? appealNode : appealSlot }] : []),
      ...(shareSlot ? [{ title: "Paylaş", content: shareSlot }] : []),
    ];
    return (
      <InspectionLinks className="grid items-start gap-x-8 gap-y-12 xl:grid-rows-[auto_1fr] xl:grid-cols-[minmax(0,1fr)_23.75rem]">
        <section aria-labelledby="reklam" className="min-w-0">
          <h2 id="reklam" className="sr-only">İncelenen reklam</h2>
          <CreativeMedia a={a} base={base} />
          <ImageMarks items={imageMarks} />
          {editHref ? (
            <p className="mt-2 text-center">
              <Link href={editHref} className="inline-flex min-h-11 items-center text-small font-semibold">Görselin bir bölümünü düzelt</Link>
            </p>
          ) : null}
          <div className="mx-auto mt-8 max-w-[68ch]">{adTextNode}</div>
        </section>

        {/* Wide screens: the panel scrolls on its own next to the canvas, with the notice always in view. */}
        <aside aria-label="İnceleme" className="@container min-w-0 rounded-2xl border border-line bg-card xl:sticky xl:col-start-2 xl:row-span-2 xl:row-start-1 xl:top-[4.5rem] xl:flex xl:max-h-[calc(100dvh-5.5rem)] xl:flex-col">
          <div className="p-5 xl:min-h-0 xl:flex-1 xl:overflow-y-auto">
            <section aria-labelledby="skorlar">
              <h2 id="skorlar" className="sr-only">Skorlar</h2>
              <p className="text-small text-muted">{PLATFORM_SHORT[a.platform]} ret riski</p>
              <p className="mt-1 flex items-center gap-3">
                <span className="font-mono text-5xl leading-none tracking-tight">{a.metaRiskScore}</span>
                <LevelPill level={a.metaRiskLevel} />
              </p>
              <ScaleBar value={a.metaRiskScore ?? 0} label={`${PLATFORM_SHORT[a.platform]} ret riski skoru`} />
              <p className="mt-4 text-base font-medium leading-snug text-ink" data-testid="result-sentence">{resultSentence(a)}</p>
              <dl className="mt-4 grid grid-cols-2 gap-4 text-small">
                <div>
                  <dt className="text-muted">Türk mevzuatı riski</dt>
                  <dd className="mt-1"><LevelPill level={a.legalRiskLevel} /></dd>
                  <dd className="mt-1 text-meta text-muted">{a.legalFindingCount} doğrulanmış bulgu</dd>
                </div>
                <div>
                  <dt className="text-muted">Kreatif skoru</dt>
                  <dd className="mt-1 font-mono text-xl leading-none">{a.creativeScore}<span className="text-small text-muted"> / 100</span></dd>
                </div>
              </dl>
            </section>
            <div className="mt-5"><FixFirst a={a} safe={safe} /></div>
            <div className="mt-6">
              <Tabs label="Rapor bölümleri" tabs={tabs} listClassName="sticky top-14 z-10 -mx-5 bg-card px-3 xl:-top-5" />
            </div>
          </div>
          <footer className="grid gap-1 border-t border-line px-5 py-3 text-meta text-muted">
            <p><strong className="font-semibold text-ink">Risk değerlendirmesidir, hukuki görüş değildir.</strong> Reklamın onaylanacağını garanti etmez.</p>
            <p>
              <span className="font-mono">{a.id.slice(0, 8)}</span> · {a.engineVersion}
              {a.expiresAt ? <> · {formatDateTr(a.expiresAt)} tarihinde silinir</> : null}
            </p>
          </footer>
        </aside>

        <div className="@container grid min-w-0 gap-12 xl:col-start-1">
          {qualityNode}
          {bd?.video ? <VideoReviewSection review={bd.video} base={base} /> : null}
          {bd?.landing ? <LandingSection report={bd.landing} base={base} hasScreenshot={a.hasLandingScreenshot} /> : null}
          {breakdownNode}
        </div>
      </InspectionLinks>
    );
  }

  return (
    <div className="@container flex flex-col gap-10">
      <p className="text-lg font-semibold leading-snug text-ink">{resultSentence(a)}</p>
      {scoresNode}
      {creativeNode}
      {findingsNode}
      {qualityNode}
      {bd?.video ? <VideoReviewSection review={bd.video} base={base} /> : null}
      {bd?.landing ? <LandingSection report={bd.landing} base={base} hasScreenshot={a.hasLandingScreenshot} /> : null}

      {breakdownNode}
      {safeNode}
      {variantsNode}
      {bd?.dm ? <DmSection dm={bd.dm} print={print} /> : null}

      {appealNode}
      {footerNode}
    </div>
  );
}
