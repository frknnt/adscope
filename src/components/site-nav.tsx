"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type ComponentType, type SVGProps } from "react";
import { IconAppeal, IconBoard, IconCalc, IconCheck, IconDoc, IconKey, IconLink, IconMenu, IconPen, IconScale, IconSpark, IconTools, IconUsers, IconVideo } from "./icons";
import { Logo } from "./logo";
import { MarginNote, Marker } from "./marker";
import { buttonClass } from "./ui";

type Item = { href: string; label: string; desc: string; Icon: ComponentType<SVGProps<SVGSVGElement>> };

export const MENU: { group: string; items: Item[] }[] = [
  {
    group: "Kontrol et",
    items: [
      { href: "/#rapor", label: "Görsel ve metin", desc: "Ret riski, mevzuat ve kreatif skoru", Icon: IconScale },
      { href: "/#video", label: "Video ve Reels", desc: "Kare kare kanca, altyazı ve dış ses", Icon: IconVideo },
      { href: "/nasil-calisir", label: "Açılış sayfası", desc: "Reklamla sayfa aynı şeyi mi söylüyor?", Icon: IconLink },
      { href: "/#toplu", label: "Toplu kontrol", desc: "20 metni aynı anda tara", Icon: IconDoc },
      { href: "/reklamim-reddedilir-mi", label: "Ücretsiz hızlı kontrol", desc: "Kayıt olmadan metnini tara", Icon: IconSpark },
    ],
  },
  {
    group: "Düzelt ve üret",
    items: [
      { href: "/#once-sonra", label: "Güvenli metin ve varyantlar", desc: "Riskli ifadenin yerine öneri", Icon: IconPen },
      { href: "/#rapor", label: "Kampanya paketi", desc: "Ürün adresinden metin ve görsel", Icon: IconBoard },
      { href: "/#duzenleyici", label: "Katmanlı düzenleyici", desc: "Görseli dört boyuta uyarla", Icon: IconTools },
      { href: "/#itiraz", label: "İtiraz asistanı", desc: "Reddedilen reklam için taslak", Icon: IconAppeal },
    ],
  },
  {
    group: "Ekip ve geliştirici",
    items: [
      { href: "/#ajans", label: "Ajans modu", desc: "Çoklu marka, ekip ve roller", Icon: IconUsers },
      { href: "/#ajans", label: "Müşteri onayı", desc: "Oturumsuz onay bağlantısı", Icon: IconCheck },
      { href: "/#api", label: "API ve Chrome eklentisi", desc: "Kendi akışına bağla", Icon: IconKey },
      { href: "/reklam-butce-hesaplama", label: "Bütçe hesaplayıcı", desc: "Başa baş ROAS ve kâr", Icon: IconCalc },
    ],
  },
];

const LINKS = [
  { href: "/rehber", label: "Sektörler" },
  { href: "/fiyatlandirma", label: "Fiyatlar" },
  { href: "/kurallar", label: "Kurallar" },
];

/** Right column of the menu: one marked phrase, the way it looks in a report. */
function MenuSample() {
  return (
    <div className="border-l border-line pl-6">
      <p className="px-0 text-small text-muted">Raporda böyle görünür</p>
      <p className="mt-3 font-display text-xl leading-snug text-ink">
        “Bu çayla <Marker level="high">7 günde 5 kilo</Marker> ver”
      </p>
      <MarginNote level="high" ruleId="META-UO-TIMEFRAME" className="mt-3">
        Belirli sürede kesin sonuç vaadi
      </MarginNote>
      <p className="mt-4 text-meta text-muted">Örnek metindir. Risk değerlendirmesidir, hukuki görüş değildir.</p>
    </div>
  );
}

export function SiteNav({ loggedIn }: { loggedIn: boolean }) {
  const [menu, setMenu] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const mobileId = useId();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Close menus on outside click and Escape (link clicks close them below).
  useEffect(() => {
    if (!menu && !mobile) return;
    const onDown = (e: MouseEvent) => {
      if (wrap.current && !wrap.current.contains(e.target as Node)) {
        setMenu(false);
        setMobile(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (menu) trigger.current?.focus();
      setMenu(false);
      setMobile(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [menu, mobile]);

  const ctas = loggedIn ? (
    <Link href="/panel" className={buttonClass("primary", "h-11 px-4")}>
      Panele git
    </Link>
  ) : (
    <>
      <Link href="/giris" className="inline-flex min-h-11 items-center px-2 text-body font-semibold text-ink no-underline hover:text-accent">
        Giriş
      </Link>
      <Link href="/kayit" className={buttonClass("primary", "h-11 px-4")}>
        Ücretsiz başla
      </Link>
    </>
  );

  return (
    <div
      ref={wrap}
      onClick={(e) => {
        if ((e.target as HTMLElement).closest("a")) {
          setMenu(false);
          setMobile(false);
        }
      }}
      className={`no-print sticky top-0 z-40 border-b bg-paper transition-[border-color] duration-150 ${scrolled || menu ? "border-line" : "border-transparent"}`}
    >
      <header className="relative mx-auto flex h-16 max-w-[77.5rem] items-center gap-8 px-5 sm:px-6">
        <Logo />
        <nav aria-label="Ana menü" className="hidden items-center gap-1 lg:flex">
          <button
            ref={trigger}
            type="button"
            aria-expanded={menu}
            aria-controls={panelId}
            onClick={() => setMenu((v) => !v)}
            className="inline-flex min-h-11 items-center gap-1 rounded-lg px-3 text-body font-semibold text-ink hover:bg-paper-2"
          >
            Ürün
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden className={`transition-transform ${menu ? "rotate-180" : ""}`}>
              <path d="m6 9 6 6 6-6" />
            </svg>
          </button>
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} className="inline-flex min-h-11 items-center rounded-lg px-3 text-body font-semibold text-ink no-underline hover:bg-paper-2">
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto hidden items-center gap-2 sm:flex">{ctas}</div>
        <button
          type="button"
          className="ml-auto inline-flex size-11 items-center justify-center rounded-xl border border-line text-ink sm:ml-2 lg:hidden"
          aria-expanded={mobile}
          aria-controls={mobileId}
          aria-label="Menüyü aç"
          onClick={() => setMobile((v) => !v)}
        >
          <IconMenu />
        </button>

        {menu ? (
          <div id={panelId} className="absolute inset-x-5 top-full mt-2 hidden rounded-3xl border border-line bg-card p-6 shadow-raised sm:inset-x-6 lg:block">
            <div className="grid grid-cols-[1fr_1fr_1fr_17rem] gap-6">
              {MENU.map((g) => (
                <div key={g.group}>
                  <p className="px-3 text-small text-muted">{g.group}</p>
                  <ul className="mt-2">
                    {g.items.map((it) => (
                      <li key={it.label}>
                        <Link href={it.href} className="flex gap-3 rounded-xl px-3 py-2.5 no-underline hover:bg-paper-2">
                          <it.Icon className="mt-0.5 shrink-0 text-ink-soft" />
                          <span>
                            <span className="block text-body font-semibold text-ink">{it.label}</span>
                            <span className="mt-0.5 block text-meta text-muted">{it.desc}</span>
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
              <MenuSample />
            </div>
          </div>
        ) : null}
      </header>

      {/* Mobile menu */}
      <div id={mobileId} hidden={!mobile} className="max-h-[calc(100dvh-4rem)] overflow-y-auto border-t border-line bg-card px-5 pb-6 lg:hidden">
        {MENU.map((g) => (
          <div key={g.group} className="mt-5">
            <p className="text-small text-muted">{g.group}</p>
            <ul className="mt-2 grid gap-1">
              {g.items.map((it) => (
                <li key={it.label}>
                  <Link href={it.href} className="flex min-h-11 items-center gap-3 rounded-xl px-2 text-body font-semibold text-ink no-underline hover:bg-paper-2">
                    <span className="text-ink-soft"><it.Icon /></span>
                    {it.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
        <ul className="mt-5 grid gap-1 border-t border-line pt-4">
          {LINKS.map((l) => (
            <li key={l.href}>
              <Link href={l.href} className="flex min-h-11 items-center rounded-xl px-2 text-body font-semibold text-ink no-underline">
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
        <div className="mt-4 flex flex-wrap items-center gap-2 sm:hidden">{ctas}</div>
      </div>
    </div>
  );
}
