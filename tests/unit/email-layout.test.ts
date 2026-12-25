import { describe, expect, it } from "vitest";
import { buildReminderEmail } from "@/lib/calendar/reminder-email";
import { upcomingEvents } from "@/lib/calendar/season";
import { buildDigest } from "@/lib/competitors/summary";
import { renderEmail } from "@/lib/email/layout";
import { buildWelcomeEmail, WELCOME_STEPS } from "@/lib/email/welcome";
import { buildNewsletter } from "@/lib/newsletter";
import { buildPlanReminderEmail } from "@/lib/payments/plan-reminder";

const site = "https://ornek.test";
const today = new Date("2026-11-01T09:00:00Z");
const all = {
  hatirlatma: buildReminderEmail(upcomingEvents({ from: today, days: 60, sector: null })[0], { siteUrl: site, displayName: "Deniz", sector: null }),
  bulten: buildNewsletter(new Date("2026-11-20T09:00:00Z"), { siteUrl: site, displayName: null, sector: "kozmetik" }),
  rakip: buildDigest({ displayName: "Deniz", siteUrl: site, watches: [{ term: "kahve", summary: { newCount: 2, activeCount: 5, longest: [] } }] }),
  paket: buildPlanReminderEmail({ periodId: "p", userId: "u", email: "a@example.com", displayName: "Deniz", packageId: "ajans-aylik", endsAt: "2026-12-10T09:00:00Z" } as never, site),
  ...Object.fromEntries(
    WELCOME_STEPS.map((s) => [`hosgeldin${s}`, buildWelcomeEmail(s, { siteUrl: site, displayName: "Deniz", sector: "kozmetik", balance: 2, unsubscribeUrl: `${site}/e-posta-tercihleri` })]),
  ),
};

describe("e-mail layout", () => {
  it("renders every block in HTML and plain text", () => {
    const m = renderEmail({
      heading: "Başlık & konu",
      hello: "Merhaba <Deniz>,",
      blocks: [{ note: "Tarih değişebilir." }, { h2: "Liste" }, { list: ["Bir", { text: "İki", href: `${site}/iki`, note: "doğrulandı" }] }, { button: "Aç", href: `${site}/?a=1&b=2` }, { link: "Takvim", href: `${site}/t` }],
      footer: [{ p: "Risk değerlendirmesidir, hukuki görüş değildir." }],
    });
    expect(m.text).toMatchInlineSnapshot(`
      "Merhaba <Deniz>,

      Not: Tarih değişebilir.

      Liste:
      - Bir
      - İki (doğrulandı)

      Aç: https://ornek.test/?a=1&b=2

      Takvim: https://ornek.test/t

      Risk değerlendirmesidir, hukuki görüş değildir."
    `);
    expect(m.html).toMatchSnapshot();
    expect(m.html).toContain("Merhaba &lt;Deniz&gt;,");
    expect(m.html).toContain("?a=1&amp;b=2");
  });

  it.each(Object.entries(all))("%s: white page, at most one button, same links in the text version", (_, m) => {
    expect(m.html).toContain("background:#ffffff");
    expect(m.html).not.toMatch(/gradient|text-transform|<img/);
    expect((m.html.match(/display:inline-block/g) ?? []).length).toBeLessThanOrEqual(1);
    for (const [, href] of m.html.matchAll(/<a href="([^"]+)" style="display:inline-block/g)) expect(m.text).toContain(href.replaceAll("&amp;", "&"));
    expect(m.text).not.toMatch(/<[a-z]/i);
    expect(m.text).not.toMatch(/undefined|null/);
    expect(m.text).not.toMatch(/kesin onay|hukuken uygundur|reddedilmez/i);
  });
});
