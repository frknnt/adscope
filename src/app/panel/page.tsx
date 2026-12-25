import Link from "next/link";
import { requirePanelUser } from "@/app/panel/guard";
import { IconAlert, IconCheck, IconGrid, IconList } from "@/components/icons";
import { SegmentedLinks } from "@/components/panel-ui";
import { CREDIT_COST } from "@/lib/analysis/cost";
import { daysUntil, istanbulToday, upcomingEvents } from "@/lib/calendar/season";
import { templatesFor } from "@/lib/calendar/templates";
import { CAMPAIGN_PACKAGE_CREDIT_COST } from "@/lib/campaign/costs";
import { COPY_CREDIT_COST } from "@/lib/copy/service";
import { getRepo } from "@/lib/data";
import { rescanAnalyses } from "@/lib/engine/rescan";
import { panelPrefs } from "@/lib/panel/prefs";
import { highRiskCount } from "@/lib/panel/reports";
import { ReportsView } from "./gecmis/reports-view";
import { StartBox } from "./start-box";

export const metadata = { title: "Oluştur" };

const dayFmt = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long", timeZone: "UTC" });

const credit = (n: number) => (n > 0 ? `${n} kredi` : "kredisiz");
const ACTIONS = [
  { href: "/panel/yeni", label: "Görsel kontrol", cost: credit(CREDIT_COST.image) },
  { href: "/panel/yeni?tur=video", label: "Video kontrol", cost: credit(CREDIT_COST.video) },
  { href: "/panel/uret", label: "Kampanya paketi", cost: credit(CAMPAIGN_PACKAGE_CREDIT_COST) },
  { href: "/panel/uret?sekme=metin", label: "Metin üret", cost: credit(COPY_CREDIT_COST) },
  { href: "/panel/itiraz", label: "İtiraz taslağı", cost: credit(0) },
  { href: "/panel/toplu", label: "Toplu kontrol", cost: credit(0) },
];

export default async function CreatePage({ searchParams }: { searchParams: Promise<{ durum?: string; gorunum?: string }> }) {
  await requirePanelUser();
  const repo = getRepo();
  const { durum, gorunum } = await searchParams;
  const [profile, balance, all, rules, brands, team, packages] = await Promise.all([
    repo.getProfile(),
    repo.getBalance(),
    repo.listAnalyses(200),
    repo.listAllRules(),
    repo.listBrands(),
    repo.getTeam(),
    repo.listGenerations("campaign", 1),
  ]);
  const { activeBrand } = await panelPrefs(brands);
  const brand = brands.find((b) => b.id === activeBrand) ?? null;
  const recent = brand ? all.filter((a) => a.brandId === brand.id) : all;
  const rescan = rescanAnalyses(all.slice(0, 50), rules);
  const high = highRiskCount(recent);
  const name = profile?.displayName?.split(" ")[0];
  const today = istanbulToday();
  const sector = brand?.sector ?? profile?.defaultSector ?? null;
  const seasons = upcomingEvents({ from: today, days: 120, sector }).slice(0, 4);
  const firstRun = all.length === 0;
  const brandNames = Object.fromEntries(brands.map((b) => [b.id, b.name]));
  const view = gorunum === "liste" ? "liste" : "izgara";

  const steps = [
    { done: brands.length > 0, title: "Siteni ekle", text: "Adresini yaz; marka kiti, sektör ve sitedeki riskli ifadeler tek ekranda gelir.", href: "/panel/baslangic" },
    { done: packages.length > 0, title: "İlk kampanya paketin", text: "10 metin, 4 boyutta görseller ve kontrol raporu; önizleme ücretsiz.", href: "/panel/uret" },
    { done: false, title: "İlk kontrol", text: "Görsel, ana metin ve sektör yeterli; yaklaşık bir dakika.", href: "/panel/yeni" },
    { done: team.members.length + team.invites.length > 0, title: "Ekibini davet et", text: "Ekip üyeleri raporları görür, kredi harcamaz.", href: "/panel/ekip" },
  ];

  return (
    <div className="space-y-14">
      {durum === "sifre-yenilendi" ? (
        <p role="status" className="rounded-xl bg-risk-low-tint px-4 py-3 text-body font-medium text-risk-low">Yeni şifren kaydedildi. Diğer cihazlardaki oturumların kapandı.</p>
      ) : null}

      <div className="mx-auto max-w-[52rem] pt-2 lg:pt-8">
        <h1 className="font-display text-title">{name ? `Merhaba ${name}, neyle başlayalım?` : "Merhaba, neyle başlayalım?"}</h1>
        <div className="mt-5">
          <StartBox />
        </div>
        <ul aria-label="Hızlı eylemler" className="mt-4 flex flex-wrap gap-2">
          {ACTIONS.map((a) => (
            <li key={a.href}>
              <Link href={a.href} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line px-4 text-small font-medium text-ink no-underline transition-colors duration-150 hover:border-line-strong hover:bg-card">
                {a.label} <span className="font-mono text-fine text-muted">{a.cost}</span>
              </Link>
            </li>
          ))}
        </ul>
        {balance <= 0 ? (
          <p className="mt-6 text-body text-ink-soft">
            Kredin kalmadı. Kredisiz kontroller çalışmaya devam eder. <Link href="/panel/krediler" className="font-medium">Kredi yükle</Link>
          </p>
        ) : null}
        {high > 0 ? (
          <p className="mt-6 text-body text-ink-soft">
            <Link href="/panel/gecmis?risk=high" className="font-medium">{high} raporda yüksek risk var.</Link> Yayına almadan önce gözden geçir.
          </p>
        ) : null}
      </div>

      {rescan.length ? (
        <section aria-labelledby="kural-guncel" className="rounded-2xl bg-risk-mid-tint p-5 sm:p-6">
          <h2 id="kural-guncel" className="flex items-start gap-2 font-display text-lg">
            <IconAlert className="mt-1 size-5 shrink-0 text-risk-mid" aria-hidden />
            Kurallar güncellendi: {rescan.length} eski reklamında artık yeni risk var
          </h2>
          <p className="mt-1 max-w-[68ch] text-body text-ink-soft">
            Son 50 analizinin metnini bugünkü doğrulanmış kural kartlarıyla yeniden taradık (kredi harcanmadı). Bu reklamlar hâlâ yayındaysa gözden geçir.
          </p>
          <ul className="mt-3 divide-y divide-line">
            {rescan.slice(0, 5).map((h) => (
              <li key={h.id} className="py-2.5 text-body">
                <Link href={`/panel/analiz/${h.id}`} className="font-medium">{h.label}</Link>
                <span className="text-ink-soft">
                  {" "}ret riski {h.oldMeta} iken şimdi <strong className="text-ink">{h.newMeta}</strong>
                  {h.newLegal > h.oldLegal ? <>, mevzuat bulgusu {h.oldLegal} iken şimdi <strong className="text-ink">{h.newLegal}</strong></> : null}
                </span>
                {h.titles.length ? <span className="block text-meta text-muted">{h.titles.join(" · ")}</span> : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {firstRun ? (
        <section aria-labelledby="baslangic" className="mx-auto max-w-[52rem]">
          <div className="flex items-baseline justify-between gap-4">
            <h2 id="baslangic" className="font-display text-xl">Başlarken</h2>
            <p className="text-small text-muted">{steps.filter((s) => s.done).length} / {steps.length} adım tamamlandı.</p>
          </div>
          <ul className="mt-3 divide-y divide-line border-y border-line">
            {steps.map((s) => (
              <li key={s.title}>
                <Link href={s.href} className="group flex min-h-16 items-center gap-4 py-3 no-underline">
                  <span className={`inline-flex size-6 shrink-0 items-center justify-center rounded-full ${s.done ? "bg-risk-low text-paper" : "border border-line-strong"}`} aria-hidden>
                    {s.done ? <IconCheck className="size-3.5" /> : null}
                  </span>
                  <span className="min-w-0">
                    <span className="block font-medium text-ink group-hover:underline group-hover:underline-offset-4">
                      {s.title}
                      <span className="sr-only">{s.done ? " (tamamlandı)" : " (yapılmadı)"}</span>
                    </span>
                    <span className="block text-small text-ink-soft">{s.text}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <section aria-labelledby="son-calismalar">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <h2 id="son-calismalar" className="font-display text-xl">{brand ? `Son çalışmalar: ${brand.name}` : "Son çalışmalar"}</h2>
            <div className="flex items-center gap-4">
              <Link href={brand ? `/panel/gecmis?marka=${brand.id}` : "/panel/gecmis"} className="inline-flex min-h-11 items-center text-small font-medium">Tümünü gör</Link>
              <SegmentedLinks
                label="Görünüm"
                items={[
                  { href: "/panel", label: "Izgara", active: view === "izgara", Icon: IconGrid },
                  { href: "/panel?gorunum=liste", label: "Liste", active: view === "liste", Icon: IconList },
                ]}
              />
            </div>
          </div>
          {recent.length ? (
            <div className="mt-4">
              <ReportsView items={recent.slice(0, 8)} view={view} brands={brandNames} selectable={false} />
            </div>
          ) : (
            <p className="mt-4 text-ink-soft">{brand?.name} için henüz rapor yok. Yukarıdaki kutuya bir reklam bırakarak başla.</p>
          )}
        </section>
      )}

      {seasons.length ? (
        <section aria-labelledby="sezon">
          <div className="flex items-baseline justify-between gap-4">
            <h2 id="sezon" className="font-display text-xl">Yaklaşan sezon günleri</h2>
            <Link href="/panel/takvim" className="inline-flex min-h-11 items-center text-small font-medium">Takvim</Link>
          </div>
          <ul className="mt-2 divide-y divide-line border-y border-line">
            {seasons.map((e) => {
              const tpl = templatesFor(e.id, sector)[0];
              const left = Math.max(0, daysUntil(e.start, today));
              return (
                <li key={e.key} className="grid gap-x-6 gap-y-0.5 py-3 text-body sm:grid-cols-[9rem_minmax(0,1fr)_auto] sm:items-center">
                  <span className="font-mono text-small text-muted">{dayFmt.format(new Date(`${e.start}T12:00:00Z`))}</span>
                  <span className="min-w-0">
                    <span className="font-medium text-ink">{e.name}</span>
                    <span className="block text-small text-ink-soft">
                      {left} gün kaldı. En geç {dayFmt.format(new Date(`${e.submitBy}T12:00:00Z`))} tarihinde incelemeye gönder.
                    </span>
                  </span>
                  <Link href={tpl ? `/panel/yeni?sablon=${tpl.id}` : `/panel/takvim#${e.key}`} className="inline-flex min-h-11 items-center text-small font-medium">
                    {tpl ? "Şablonla başla" : "Dönemi incele"}
                    <span className="sr-only">: {e.name}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
