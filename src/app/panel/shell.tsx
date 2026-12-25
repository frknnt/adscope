"use client";

import type { PanelTheme } from "@/lib/data/types";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState, type ComponentType, type SVGProps } from "react";
import { signOutAction } from "@/app/(auth)/actions";
import { selectBrandAction, switchWorkspaceAction } from "./agency-actions";
import {
  IconChart,
  IconGift,
  IconAppeal,
  IconSpark,
  IconTools,
  IconBoard,
  IconCalendar,
  IconClose,
  IconCoin,
  IconDoc,
  IconHistory,
  IconHome,
  IconImage,
  IconKey,
  IconLogout,
  IconMenu,
  IconPlus,
  IconSearch,
  IconSidebar,
  IconSettings,
  IconTag,
  IconUsers,
} from "@/components/icons";
import { Logo } from "@/components/logo";
import { MENU_COOKIE } from "@/lib/panel/prefs-shared";
import { buttonClass, selectClass } from "@/components/ui";

type Item = { href: string; label: string; Icon: ComponentType<SVGProps<SVGSVGElement>>; exact?: boolean; also?: string };

const GROUPS: { title: string | null; items: Item[] }[] = [
  { title: null, items: [{ href: "/panel", label: "Oluştur", Icon: IconHome, exact: true }] },
  {
    title: "Kontrol et",
    items: [
      { href: "/panel/yeni", label: "Yeni analiz", Icon: IconPlus },
      { href: "/panel/toplu", label: "Toplu kontrol", Icon: IconDoc },
      { href: "/panel/gecmis", label: "Raporlar", Icon: IconHistory, also: "/panel/analiz" },
    ],
  },
  {
    title: "Üret",
    items: [
      { href: "/panel/uret", label: "Üret", Icon: IconSpark },
      { href: "/panel/araclar", label: "Görsel araçları", Icon: IconTools },
      { href: "/panel/uretimlerim", label: "Üretimlerim", Icon: IconImage },
      { href: "/panel/itiraz", label: "İtiraz asistanı", Icon: IconAppeal },
    ],
  },
  {
    title: "Planla",
    items: [
      { href: "/panel/takvim", label: "Sezon takvimi", Icon: IconCalendar },
      { href: "/panel/ilham", label: "İlham panosu", Icon: IconBoard },
      { href: "/panel/performans", label: "Performans", Icon: IconChart },
    ],
  },
  {
    title: "Yönet",
    items: [
      { href: "/panel/markalar", label: "Markalar", Icon: IconTag },
      { href: "/panel/ekip", label: "Ekip", Icon: IconUsers },
      { href: "/panel/api", label: "API", Icon: IconKey },
    ],
  },
];

const EXTRA: Item[] = [
  { href: "/panel/krediler", label: "Krediler", Icon: IconCoin },
  { href: "/panel/davet", label: "Davet et", Icon: IconGift },
  { href: "/panel/ayarlar", label: "Ayarlar", Icon: IconSettings },
];

const ALL_ITEMS = [...GROUPS.flatMap((g) => g.items), ...EXTRA];

function isActive(path: string, it: Item) {
  // Whole segments: /panel/uret must not light up on /panel/uretimlerim.
  const under = (base: string) => path === base || path.startsWith(`${base}/`);
  return it.exact ? path === it.href : under(it.href) || (it.also ? under(it.also) : false);
}

function NavLink({ it, path, narrow }: { it: Item; path: string; narrow: boolean }) {
  const active = isActive(path, it);
  return (
    <Link
      href={it.href}
      aria-current={active ? "page" : undefined}
      aria-label={narrow ? it.label : undefined}
      title={narrow ? it.label : undefined}
      className={`flex min-h-11 items-center gap-3 rounded-xl text-small font-medium no-underline transition-colors duration-150 ${narrow ? "justify-center px-0" : "px-3"} ${
        active ? "bg-card text-ink" : "text-ink-soft hover:bg-card/70 hover:text-ink"
      }`}
    >
      <it.Icon className="size-[18px] shrink-0" />
      {narrow ? null : it.label}
    </Link>
  );
}

function NavBody({ path, balance, email, narrow = false, brands }: { path: string; balance: number; email: string; narrow?: boolean; brands: BrandSwitch }) {
  const low = balance <= 2;
  const icon = "inline-flex size-11 items-center justify-center rounded-lg text-ink-soft hover:bg-card hover:text-ink";
  return (
    <>
      <nav aria-label="Panel menüsü" className={`flex-1 space-y-5 overflow-y-auto py-3 ${narrow ? "px-2.5" : "px-3"}`}>
        {!narrow && brands.list.length > 1 ? <BrandSelect brands={brands} /> : null}
        {GROUPS.map((g) => (
          <div key={g.title ?? "ana"} className={narrow && g.title ? "border-t border-line pt-3" : ""}>
            {g.title && !narrow ? <p className="px-3 pb-1 text-meta text-muted">{g.title}</p> : null}
            <ul className="space-y-0.5">
              {g.items.map((it) => (
                <li key={it.href}>
                  <NavLink it={it} path={path} narrow={narrow} />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
      <div className={`border-t border-line py-3 ${narrow ? "flex flex-col items-center px-2" : "space-y-1 px-3"}`}>
        {narrow ? (
          <Link href="/panel/krediler" aria-label={`Kredi bakiyesi: ${balance}. Kredi al`} title="Krediler" className={`inline-flex size-11 items-center justify-center rounded-lg font-mono text-small no-underline hover:bg-card ${low ? "text-risk-mid" : "text-ink"}`}>
            {balance}
          </Link>
        ) : (
          <Link href="/panel/krediler" className="flex min-h-11 items-center justify-between rounded-xl px-3 no-underline hover:bg-card">
            <span className="text-small text-ink-soft">
              <span className={`font-mono text-body ${low ? "text-risk-mid" : "text-ink"}`}>{balance}</span> kredi
            </span>
            <span className="text-small font-medium text-accent">Kredi al</span>
          </Link>
        )}
        <div className={`flex items-center ${narrow ? "flex-col" : "gap-0.5 pl-3"}`}>
          {narrow ? null : (
            <span className="min-w-0 flex-1 truncate text-meta text-muted" title={email}>
              {email}
            </span>
          )}
          <Link href="/panel/davet" aria-label="Davet et" title="Davet et" aria-current={path.startsWith("/panel/davet") ? "page" : undefined} className={icon}>
            <IconGift className="size-4" />
          </Link>
          <Link href="/panel/ayarlar" aria-label="Ayarlar" title="Ayarlar" aria-current={path.startsWith("/panel/ayarlar") ? "page" : undefined} className={icon}>
            <IconSettings className="size-4" />
          </Link>
          <form action={signOutAction}>
            <button type="submit" className={icon} aria-label="Çıkış yap" title="Çıkış yap">
              <IconLogout className="size-4" />
            </button>
          </form>
        </div>
      </div>
    </>
  );
}

export type BrandSwitch = { list: { id: string; name: string }[]; active: string | null };

/** Agencies: the chosen brand is preselected in the wizard and in Üret, and filters the recent work. */
function BrandSelect({ brands }: { brands: BrandSwitch }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="sr-only">Çalışılan marka</label>
      <select id={id} className={`${selectClass} min-h-11 text-small`} defaultValue={brands.active ?? ""} onChange={(e) => void selectBrandAction(e.target.value)}>
        <option value="">Tüm markalar</option>
        {brands.list.map((b) => (
          <option key={b.id} value={b.id}>{b.name}</option>
        ))}
      </select>
    </div>
  );
}

function crumbs(path: string): string[] {
  if (path.startsWith("/panel/analiz/")) return ["Raporlar", path.endsWith("/rapor") ? "Yazdırılabilir rapor" : "Rapor"];
  if (path === "/panel/baslangic") return ["Başlangıç"];
  if (path === "/panel/ekip/katil") return ["Ekip", "Davet"];
  const it = [...ALL_ITEMS].sort((a, b) => b.href.length - a.href.length).find((i) => isActive(path, i));
  return it ? [it.label] : [];
}

/** Command palette: pages and quick actions, Ctrl/Cmd + K. */
function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const router = useRouter();
  const listId = useId();
  const entries = useMemo(
    () => [
      { href: "/panel/yeni", label: "Yeni analiz başlat", hint: "Eylem" },
      { href: "/panel/toplu", label: "Toplu kontrol yap", hint: "Eylem" },
      { href: "/panel/uret", label: "Kampanya paketi hazırla", hint: "Eylem" },
      { href: "/panel/uret?sekme=metin", label: "Reklam metni üret", hint: "Eylem" },
      { href: "/panel/uret?sekme=gorsel", label: "Reklam görseli üret", hint: "Eylem" },
      { href: "/panel/araclar", label: "Görsel araçları", hint: "Eylem" },
      { href: "/panel/itiraz", label: "İtiraz taslağı hazırla", hint: "Eylem" },
      ...ALL_ITEMS.map((i) => ({ href: i.href, label: i.label, hint: "Sayfa" })),
    ],
    [],
  );
  const norm = (s: string) => s.toLocaleLowerCase("tr");
  const shown = entries.filter((e) => norm(e.label).includes(norm(q.trim())));

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  function go(href: string) {
    onClose();
    setQ("");
    router.push(href);
  }

  return (
    <dialog
      ref={ref}
      aria-label="Komut paleti"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      className="mx-auto mt-[12vh] w-[min(36rem,calc(100vw-2rem))] rounded-2xl border border-line bg-card p-0 text-ink shadow-float backdrop:bg-[var(--scrim)]"
    >
      <input
        autoFocus
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setSel(0);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setSel((s) => Math.min(s + 1, shown.length - 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setSel((s) => Math.max(s - 1, 0));
          } else if (e.key === "Enter" && shown[sel]) {
            e.preventDefault();
            go(shown[sel].href);
          }
        }}
        role="combobox"
        aria-expanded="true"
        aria-controls={listId}
        aria-activedescendant={shown[sel] ? `${listId}-${sel}` : undefined}
        aria-label="Sayfa veya eylem ara"
        placeholder="Sayfa veya eylem ara…"
        className="w-full border-b border-line bg-transparent px-5 py-4 text-base outline-none placeholder:text-placeholder"
      />
      <ul id={listId} role="listbox" aria-label="Sonuçlar" className="max-h-80 overflow-y-auto p-2">
        {shown.length === 0 ? <li className="px-3 py-6 text-center text-small text-muted">Sonuç yok.</li> : null}
        {shown.map((e, i) => (
          <li
            key={`${e.hint}-${e.href}-${e.label}`}
            id={`${listId}-${i}`}
            role="option"
            aria-selected={i === sel}
            onMouseEnter={() => setSel(i)}
            onClick={() => go(e.href)}
            className={`flex cursor-pointer items-center justify-between rounded-xl px-3 py-2.5 text-body font-medium ${i === sel ? "bg-field text-ink" : "text-ink-soft"}`}
          >
            {e.label}
            <span className="text-meta font-normal text-muted">{e.hint}</span>
          </li>
        ))}
      </ul>
    </dialog>
  );
}

export function PanelShell({ balance, email, workspace = null, narrow: initialNarrow = false, theme = "koyu", brands = { list: [], active: null }, children }: {
  balance: number;
  email: string;
  workspace?: { ownerLabel: string } | null;
  /** Remembered icon-only menu (cookie, so the first paint is already right). */
  narrow?: boolean;
  theme?: PanelTheme;
  brands?: BrandSwitch;
  children: React.ReactNode;
}) {
  const path = usePathname();
  const [narrow, setNarrow] = useState(initialNarrow);
  const [palette, setPalette] = useState(false);
  const menu = useRef<HTMLDialogElement>(null);
  const trail = crumbs(path);
  // The wizard is a focus mode: its own bar has the steps and the way out.
  const focus = path === "/panel/yeni";

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPalette((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function toggleNarrow() {
    const next = !narrow;
    setNarrow(next);
    document.cookie = `${MENU_COOKIE}=${next ? "dar" : "genis"}; path=/panel; max-age=31536000; samesite=lax`;
  }

  const bottom: Item[] = [
    { href: "/panel", label: "Oluştur", Icon: IconHome, exact: true },
    { href: "/panel/gecmis", label: "Raporlar", Icon: IconHistory, also: "/panel/analiz" },
    { href: "/panel/uret", label: "Üret", Icon: IconSpark },
  ];

  return (
    <div data-surface="panel" data-root data-theme={theme} className={`min-h-dvh flex-1 ${focus ? "" : narrow ? "lg:pl-16" : "lg:pl-[14.5rem]"}`}>
      {focus ? null : (
        <aside className={`no-print fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-line bg-paper-2 lg:flex ${narrow ? "w-16" : "w-[14.5rem]"}`}>
          <div className={`flex h-14 items-center ${narrow ? "justify-center" : "justify-between pl-5 pr-2"}`}>
            {narrow ? null : <Logo href="/panel" />}
            <button type="button" onClick={toggleNarrow} aria-expanded={!narrow} aria-label={narrow ? "Menüyü genişlet" : "Menüyü daralt"} title={narrow ? "Menüyü genişlet" : "Menüyü daralt"} className="inline-flex size-11 items-center justify-center rounded-lg text-muted hover:bg-card hover:text-ink">
              <IconSidebar className="size-[18px]" />
            </button>
          </div>
          <NavBody path={path} balance={balance} email={email} narrow={narrow} brands={brands} />
        </aside>
      )}

      {focus ? null : (
        <header className="no-print sticky top-0 z-20 border-b border-line bg-paper-2">
          <div className="flex h-14 items-center gap-3 px-4 sm:px-8">
            <span className="lg:hidden">
              <Logo href="/panel" />
            </span>
            <nav aria-label="Konum" className="hidden min-w-0 flex-1 lg:block">
              <ol className="flex items-center gap-2 text-small">
                {trail.map((t, i) => (
                  <li key={t} className={`flex items-center gap-2 ${i === trail.length - 1 ? "font-medium text-ink" : "text-muted"}`}>
                    {i > 0 ? <span aria-hidden className="text-muted">/</span> : null}
                    {t}
                  </li>
                ))}
              </ol>
            </nav>
            <button
              type="button"
              onClick={() => setPalette(true)}
              aria-label="Hızlı geçiş (Ctrl K)"
              className="ml-auto hidden h-11 w-72 items-center gap-2 rounded-xl border border-line-strong px-3 text-small text-muted hover:border-muted md:flex lg:ml-0"
            >
              <IconSearch className="size-4" />
              Sayfa ya da eylem ara
              <kbd className="ml-auto font-mono text-fine">Ctrl K</kbd>
            </button>
            <div className="ml-auto flex items-center justify-end gap-2 md:ml-0 lg:flex-1">
              <Link href="/panel/krediler" className={`inline-flex h-11 items-center gap-1.5 rounded-full px-3 text-small no-underline hover:bg-card ${balance <= 2 ? "text-risk-mid" : "text-ink-soft"}`}>
                <span className="font-mono">{balance}</span> kredi
              </Link>
              <Link href="/panel/yeni" aria-label="Yeni analiz" className={buttonClass("primary", "w-11 !px-0 sm:w-auto sm:!px-4")}>
                <IconPlus className="size-4" /> <span className="hidden sm:inline">Yeni analiz</span>
              </Link>
            </div>
          </div>
        </header>
      )}

      {/* Phone and tablet: the whole menu as a full-screen page. A native dialog keeps the focus inside. */}
      <dialog
        ref={menu}
        aria-label="Menü"
        onClick={(e) => {
          if ((e.target as HTMLElement).closest("a")) menu.current?.close();
        }}
        className="no-print m-0 h-dvh max-h-none w-screen max-w-none bg-paper-2 p-0 text-ink lg:hidden"
      >
        <div className="flex h-full flex-col">
          <div className="flex h-14 shrink-0 items-center justify-between border-b border-line px-4">
            <Logo href="/panel" />
            <button type="button" aria-label="Menüyü kapat" className="inline-flex size-11 items-center justify-center rounded-xl text-ink hover:bg-card" onClick={() => menu.current?.close()}>
              <IconClose className="size-5" />
            </button>
          </div>
          <NavBody path={path} balance={balance} email={email} brands={brands} />
        </div>
      </dialog>

      <main id="icerik" className={focus ? "" : "px-4 pb-28 pt-6 sm:px-8 lg:pb-12 lg:pt-8"}>
        <div className={focus ? "" : "mx-auto max-w-[80rem]"}>
          {workspace ? (
            <div role="note" aria-label="Çalışma alanı" className={`no-print flex flex-wrap items-center justify-between gap-3 bg-accent-tint px-4 py-3 text-body text-ink ${focus ? "" : "mb-6 rounded-2xl"}`}>
              <p className="min-w-0">
                <strong>{workspace.ownerLabel}</strong> ekibinin alanında <strong>düzenleyici</strong> olarak çalışıyorsun. Analiz ve üretimler ekip sahibinin
                bakiyesinden düşer; yalnızca iş başarıyla bitince.
              </p>
              <form action={switchWorkspaceAction}>
                <input type="hidden" name="ownerId" value="" />
                <button type="submit" className={buttonClass("ghost", "px-4")}>
                  Kendi hesabıma dön
                </button>
              </form>
            </div>
          ) : null}
          {children}
        </div>
      </main>

      {focus ? null : (
        <nav aria-label="Hızlı gezinme" className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-line bg-paper-2 pb-[env(safe-area-inset-bottom)] lg:hidden">
          <ul className="grid grid-cols-4">
            {bottom.map((it) => (
              <BottomItem key={it.href} it={it} path={path} />
            ))}
            <li>
              <button type="button" aria-label="Menüyü aç" onClick={() => menu.current?.showModal()} className="flex min-h-14 w-full flex-col items-center justify-center gap-1 text-fine font-medium text-ink-soft">
                <IconMenu className="size-5" />
                Menü
              </button>
            </li>
          </ul>
        </nav>
      )}

      <CommandPalette open={palette} onClose={() => setPalette(false)} />
    </div>
  );
}

function BottomItem({ it, path }: { it: Item; path: string }) {
  const active = isActive(path, it);
  return (
    <li>
      <Link href={it.href} aria-current={active ? "page" : undefined} className={`flex min-h-14 flex-col items-center justify-center gap-1 text-fine font-medium no-underline ${active ? "text-ink" : "text-muted"}`}>
        <it.Icon className="size-5" />
        {it.label}
      </Link>
    </li>
  );
}
