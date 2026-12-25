import { hello, renderEmail } from "@/lib/email/layout";
import { upcomingEvents } from "@/lib/calendar/season";
import { rulePlatform, PLATFORM_SHORT } from "@/lib/platforms";
import { RULE_CATALOG, type RuleCardDef, type Sector } from "@/lib/rules/catalog";
import { SECTOR_LABEL } from "@/lib/sectors";

/**
 * Monthly regulation newsletter: rule cards added or re-verified in the last 30 days (the catalog
 * is the single source of truth for the database seed) and the season events of the next 45 days.
 * Generic content only: no ad text, no user data beyond the greeting name.
 */
export function newsletterPeriod(today: Date) {
  return today.toISOString().slice(0, 7);
}

export function changedRules(today: Date, sector: Sector | null, days = 30): RuleCardDef[] {
  const from = new Date(today.getTime() - days * 86400_000).toISOString().slice(0, 10);
  const to = today.toISOString().slice(0, 10);
  return RULE_CATALOG.filter(
    (r) =>
      r.status !== "draft" &&
      r.status !== "retired" &&
      r.lastVerifiedAt !== undefined &&
      r.lastVerifiedAt >= from &&
      r.lastVerifiedAt <= to &&
      (!sector || r.sector === "genel" || r.sector === sector),
  ).sort((a, b) => (a.status === b.status ? a.id.localeCompare(b.id) : a.status === "active" ? -1 : 1));
}

const MONTHS = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
const fmt = (iso: string) => new Intl.DateTimeFormat("tr-TR", { timeZone: "UTC", day: "numeric", month: "long" }).format(new Date(`${iso}T12:00:00Z`));

export function buildNewsletter(today: Date, opts: { siteUrl: string; displayName: string | null; sector: Sector | null }) {
  const rules = changedRules(today, opts.sector);
  const events = upcomingEvents({ from: today, days: 45, sector: opts.sector }).slice(0, 5);
  const month = `${MONTHS[today.getUTCMonth()]} ${today.getUTCFullYear()}`;
  const rulesUrl = `${opts.siteUrl}/kurallar`;
  const settingsUrl = `${opts.siteUrl}/panel/ayarlar#bulten`;
  const subject = `AdScope mevzuat bülteni · ${month}`;
  const disclaimer = "Risk değerlendirmesidir, hukuki görüş değildir. Doğrulanmamış kurallar yalnızca bilgilendirme amaçlıdır.";
  const status = (r: RuleCardDef) => (r.status === "active" ? "doğrulandı" : "doğrulama bekliyor");
  const area = (r: RuleCardDef) => {
    const p = rulePlatform(r);
    return p !== "all" ? PLATFORM_SHORT[p] : r.domain === "tr_law" ? "Türk mevzuatı" : "Kreatif kalite";
  };
  const ruleNote = (r: RuleCardDef) => `${area(r)}${r.sector !== "genel" ? `, ${SECTOR_LABEL[r.sector]}` : ""}; ${status(r)}`;

  const { html, text } = renderEmail({
    heading: `${month} mevzuat bülteni`,
    hello: hello(opts.displayName),
    blocks: [
      { h2: "Kural kartlarında değişenler" },
      {
        p: rules.length
          ? `Son 30 günde eklenen veya güncellenen ${rules.length} kural kartı${opts.sector ? ` (${SECTOR_LABEL[opts.sector]} sektörü dahil)` : ""}:`
          : "Son 30 günde kural kartlarında değişiklik olmadı.",
      },
      ...(rules.length ? [{ list: rules.slice(0, 15).map((r) => ({ text: r.title, href: `${rulesUrl}#${r.id}`, note: ruleNote(r) })) }] : []),
      ...(rules.length > 15 ? [{ p: `Listede olmayan ${rules.length - 15} kart daha var.` }] : []),
      { button: "Tüm kural kartları ve kaynakları", href: rulesUrl },
      ...(events.length ? [{ h2: "Önümüzdeki dönemler" }, { list: events.map((e) => `${e.name}: ${fmt(e.start)}; incelemeye son gönderim ${fmt(e.submitBy)}`) }] : []),
    ],
    footer: [{ p: disclaimer }, { p: "Bu e-postayı bülten tercihin açık olduğu için aldın." }, { link: "Bülteni kapat", href: settingsUrl }],
  });
  return { subject, text, html, ruleCount: rules.length };
}
