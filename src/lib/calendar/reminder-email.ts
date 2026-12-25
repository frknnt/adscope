import { hello, renderEmail } from "@/lib/email/layout";
import { templatesFor } from "./templates";
import { upcomingEvents, type SeasonEvent } from "./season";
import type { Sector } from "@/lib/rules/catalog";

/** Events a reminder is due for: preparation has started and ads have not started running yet. */
export function remindersDue(today: Date, sector: Sector | null): SeasonEvent[] {
  return upcomingEvents({ from: today, days: 60, sector }).filter((e) => {
    const t = today.toISOString().slice(0, 10);
    return t >= e.prepStart && t < e.adStart;
  });
}

const fmt = (iso: string) => new Intl.DateTimeFormat("tr-TR", { timeZone: "UTC", day: "numeric", month: "long", year: "numeric" }).format(new Date(`${iso}T12:00:00Z`));

export function buildReminderEmail(e: SeasonEvent, opts: { siteUrl: string; displayName: string | null; sector: Sector | null }) {
  const calendarUrl = `${opts.siteUrl}/panel/takvim#${encodeURIComponent(e.key)}`;
  const template = templatesFor(e.id, opts.sector)[0] ?? null;
  const newUrl = template ? `${opts.siteUrl}/panel/yeni?sablon=${encodeURIComponent(template.id)}` : `${opts.siteUrl}/panel/yeni`;
  const settingsUrl = `${opts.siteUrl}/panel/ayarlar`;
  const when = e.start === e.end ? fmt(e.start) : `${fmt(e.start)} – ${fmt(e.end)}`;
  const reminders = e.reminders.map((r) => r.text);
  const subject = `${e.name} yaklaşıyor: reklamını ${fmt(e.submitBy)} tarihine kadar incelemeye gönder`;
  const dateNote = e.verified ? null : e.dateRule;
  const disclaimer = "AdScope bir risk değerlendirmesi aracıdır, hukuki görüş değildir.";

  const { html, text } = renderEmail({
    heading: `${e.name}: ${when}`,
    hello: hello(opts.displayName),
    blocks: [
      ...(dateNote ? [{ note: dateNote }] : []),
      {
        p: `Reklamların genelde ${fmt(e.adStart)} civarında yayına girer. Meta incelemesi ve olası düzeltmeler için reklamı en geç ${fmt(e.submitBy)} tarihinde incelemeye göndermeni öneririz.`,
      },
      { h2: "Yayından önce kontrol et" },
      { list: reminders },
      { button: template ? "Hazır şablonla başla" : "Reklamını kontrol et", href: newUrl },
      { link: "Takvimde gör", href: calendarUrl },
    ],
    footer: [{ link: "Bu e-postaları Ayarlar sayfasından kapatabilirsin", href: settingsUrl }, { p: disclaimer }],
  });
  return { subject, text, html };
}
