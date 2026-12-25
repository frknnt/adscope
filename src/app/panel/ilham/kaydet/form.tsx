"use client";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { buttonClass, Field, inputClass, selectClass } from "@/components/ui";
import { cleanAdLink, PIN_PLATFORM_LABEL, PIN_PLATFORMS, platformOfLink, type PinPlatform } from "@/lib/inspiration/link";
import { saveLinkAction, type PinState } from "../actions";

const idle: PinState = { status: "idle" };

export function SaveLinkForm({ folders }: { folders: string[] }) {
  const [state, action, pending] = useActionState(saveLinkAction, idle);
  const [url, setUrl] = useState("");
  const [platform, setPlatform] = useState<PinPlatform>("other");

  // The extension sends the page address in the fragment, which browsers never send to the server.
  useEffect(() => {
    const link = cleanAdLink(new URLSearchParams(window.location.hash.slice(1)).get("url") ?? "");
    if (!link) return;
    const id = window.setTimeout(() => {
      window.history.replaceState(null, "", window.location.pathname);
      setUrl(link);
      setPlatform(platformOfLink(link));
    }, 0);
    return () => window.clearTimeout(id);
  }, []);

  if (state.status === "saved" || state.status === "exists") {
    return (
      <div className="mt-8 rounded-2xl border border-line bg-card p-6" role="status">
        <p className="text-lead font-bold">{state.status === "saved" ? "Panona kaydedildi." : "Bu bağlantı zaten panonda."}</p>
        <Link href="/panel/ilham#panom" className={buttonClass("primary", "mt-4")}>Panoyu aç</Link>
      </div>
    );
  }
  return (
    <form action={action} className="mt-8 grid gap-5">
      <Field label="Bağlantı" htmlFor="kayit-url">
        <input
          id="kayit-url"
          name="url"
          type="url"
          required
          maxLength={2048}
          value={url}
          onChange={(e) => {
            setUrl(e.target.value);
            const link = cleanAdLink(e.target.value);
            if (link) setPlatform(platformOfLink(link));
          }}
          placeholder="https://"
          className={inputClass}
        />
      </Field>
      <Field label="Platform" htmlFor="kayit-platform">
        <select id="kayit-platform" name="platform" value={platform} onChange={(e) => setPlatform(e.target.value as PinPlatform)} className={selectClass}>
          {PIN_PLATFORMS.map((p) => <option key={p} value={p}>{PIN_PLATFORM_LABEL[p]}</option>)}
        </select>
      </Field>
      <Field label="Notun" htmlFor="kayit-not" hint="Neyi beğendin? Brif bu nottan yazılır.">
        <textarea id="kayit-not" name="note" rows={3} maxLength={300} className={inputClass} />
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Klasör" htmlFor="kayit-klasor">
          <input id="kayit-klasor" name="folder" list="kayit-klasorler" maxLength={60} className={inputClass} />
        </Field>
        <Field label="Etiketler" htmlFor="kayit-etiket" hint="Virgülle ayır, en fazla 8.">
          <input id="kayit-etiket" name="tags" maxLength={400} className={inputClass} />
        </Field>
        <datalist id="kayit-klasorler">{folders.map((f) => <option key={f} value={f} />)}</datalist>
      </div>
      {state.status === "error" ? <p role="alert" className="text-small font-semibold text-risk-high">{state.message}</p> : null}
      <button type="submit" disabled={pending} className={buttonClass("accent", "justify-self-start")}>{pending ? "Kaydediliyor" : "Panoma kaydet"}</button>
    </form>
  );
}
