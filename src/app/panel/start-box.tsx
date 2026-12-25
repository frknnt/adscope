"use client";

import { useRouter } from "next/navigation";
import { useId, useRef, useState } from "react";
import { IconUpload } from "@/components/icons";
import { Button } from "@/components/ui";
import { handOffFile } from "@/lib/panel/handoff";
import { readStartInput, START_TEXT_MAX } from "@/lib/panel/start-input";

/**
 * Everything starts here: a file opens the analysis wizard with that file, an address opens the campaign
 * package, a text opens the free text check. No new business logic, only the right door.
 */
export function StartBox() {
  const router = useRouter();
  const ids = useId();
  const file = useRef<HTMLInputElement>(null);
  const [text, setText] = useState("");
  const [over, setOver] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const input = readStartInput(text);

  function openFile(f: File | undefined) {
    if (!f) return;
    if (!/^(image|video)\//.test(f.type)) return setError("Yalnızca görsel ya da video bırakabilirsin.");
    handOffFile(f);
    router.push("/panel/yeni");
  }

  function start() {
    if (input.kind === "empty") return setError("Bir metin yapıştır, site adresi yaz ya da dosya seç.");
    if (input.kind === "short") return setError("Metin çok kısa. Reklam metninin tamamını yapıştır.");
    if (input.kind === "url") return router.push(`/panel/uret?adres=${encodeURIComponent(input.url)}&basla=1`);
    // A fragment never reaches the server, so the ad text does not end up in request logs.
    router.push(`/panel/toplu#metin=${encodeURIComponent(input.text)}`);
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        start();
      }}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        const f = e.dataTransfer.files?.[0];
        if (f) return openFile(f);
        const dropped = e.dataTransfer.getData("text/plain");
        if (dropped) setText(dropped.slice(0, START_TEXT_MAX));
      }}
      className={`rounded-2xl border bg-card transition-colors duration-150 focus-within:border-accent ${over ? "border-accent bg-accent-tint" : "border-line-strong"}`}
    >
      <label htmlFor={`${ids}-t`} className="sr-only">
        Reklam metni ya da site adresi
      </label>
      <textarea
        id={`${ids}-t`}
        value={text}
        rows={4}
        maxLength={START_TEXT_MAX}
        onChange={(e) => {
          setText(e.target.value);
          setError(null);
        }}
        onPaste={(e) => {
          const f = e.clipboardData.files?.[0];
          if (f) {
            e.preventDefault();
            openFile(f);
          }
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            start();
          }
        }}
        aria-describedby={`${ids}-n`}
        aria-invalid={error ? true : undefined}
        placeholder="Görsel ya da video bırak, reklam metnini yapıştır veya site adresini yaz."
        className="block w-full resize-none rounded-t-2xl bg-transparent px-5 pt-5 text-lg text-ink outline-none placeholder:text-placeholder sm:px-6 sm:pt-6"
      />
      <div className="flex flex-wrap items-center justify-between gap-3 px-3 pb-3 sm:px-4 sm:pb-4">
        <Button type="button" variant="ghost" className="px-4" onClick={() => file.current?.click()}>
          <IconUpload className="size-4" /> Dosya seç
        </Button>
        <input
          ref={file}
          type="file"
          tabIndex={-1}
          aria-label="Görsel ya da video dosyası"
          accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm"
          className="sr-only"
          onChange={(e) => openFile(e.target.files?.[0])}
        />
        <Button type="submit" className="px-5">
          {input.kind === "url" ? "Kampanya paketi hazırla" : "Metni kontrol et"}
        </Button>
      </div>
      <p id={`${ids}-n`} role={error ? "alert" : undefined} className={`border-t border-line px-5 py-3 text-small sm:px-6 ${error ? "text-risk-high" : "text-muted"}`}>
        {error ?? "Dosya analiz sihirbazını, metin kredisiz metin kontrolünü, adres kampanya paketini açar."}
      </p>
    </form>
  );
}
