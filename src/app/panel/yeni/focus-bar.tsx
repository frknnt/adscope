"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Dialog } from "@/components/interactive";
import { Logo } from "@/components/logo";
import { Button, Stepper } from "@/components/ui";

const EXIT = "/panel";

/** The wizard hides the panel menu; this bar has the steps and the way out. */
export function FocusBar({ steps, current, dirty = false }: { steps?: string[]; current?: number; dirty?: boolean }) {
  const router = useRouter();
  const [ask, setAsk] = useState(false);
  const cls = "inline-flex h-11 items-center rounded-xl px-4 text-small font-medium text-ink no-underline hover:bg-card";
  return (
    <header className="no-print sticky top-0 z-20 border-b border-line bg-paper-2">
      <div className="flex h-14 items-center justify-between gap-4 px-4 sm:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <span aria-hidden className="hidden sm:block" inert>
            <Logo href={EXIT} mark />
          </span>
          <h1 className="truncate font-display text-body">Yeni analiz</h1>
        </div>
        {steps ? (
          <>
            <div className="hidden lg:block">
              <Stepper steps={steps} current={current ?? 0} />
            </div>
            <p className="text-small text-muted lg:hidden">
              <span className="font-mono">{(current ?? 0) + 1}/{steps.length}</span> {steps[current ?? 0]}
            </p>
          </>
        ) : null}
        {dirty ? (
          <button type="button" className={cls} onClick={() => setAsk(true)}>Çık</button>
        ) : (
          <Link href={EXIT} className={cls}>Çık</Link>
        )}
      </div>
      {steps ? (
        <div className="h-0.5 bg-line lg:hidden" aria-hidden>
          <div className="h-full bg-accent transition-[width] duration-150" style={{ width: `${(((current ?? 0) + 1) / steps.length) * 100}%` }} />
        </div>
      ) : null}
      <Dialog
        open={ask}
        onClose={() => setAsk(false)}
        title="Analizden çıkılsın mı?"
        footer={
          <>
            <Button type="button" variant="ghost" onClick={() => setAsk(false)}>Devam et</Button>
            <Button type="button" onClick={() => router.push(EXIT)}>Çık</Button>
          </>
        }
      >
        Yazdığın metin bu tarayıcıda taslak olarak kalır. Görsel ya da video saklanmaz; geri döndüğünde yeniden seçmen gerekir.
      </Dialog>
    </header>
  );
}
