import Link from "next/link";

/** Wordmark: a lens ring with a coral tick inside, set next to "AdScope" in the display face. */
export function Logo({ href = "/", mark = false }: { href?: string; /** Only the lens, for the narrow panel menu. */ mark?: boolean }) {
  return (
    <Link href={href} className="inline-flex min-h-11 items-center gap-2 text-ink no-underline" aria-label="AdScope ana sayfa">
      <svg width="26" height="26" viewBox="0 0 32 32" aria-hidden>
        <circle cx="14" cy="14" r="10" fill="none" stroke="currentColor" strokeWidth="2.5" />
        <path d="M21.5 21.5 28 28" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
        <path d="m9.5 14.5 3 3 6-7" fill="none" stroke="#e2553a" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {mark ? null : <span className="font-display text-[1.35rem] leading-none">AdScope</span>}
    </Link>
  );
}
