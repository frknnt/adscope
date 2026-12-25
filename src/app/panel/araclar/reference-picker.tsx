"use client";

import Link from "next/link";
import { REF_ROLES } from "@/lib/genai/prompt";
import type { BrandReference } from "@/lib/data/types";

const ROLE = Object.fromEntries(REF_ROLES.map((r) => [r.id, r.label]));

/** Saved photos of the chosen brand; each keeps the role it was saved with. */
export function ReferencePicker({ references, selected, onChange, max }: { references: BrandReference[]; selected: string[]; onChange: (ids: string[]) => void; max: number }) {
  if (!references.length) {
    return (
      <p className="text-meta text-muted">
        Bu markada kayıtlı fotoğraf yok. <Link href="/panel/markalar">Markalar</Link> sayfasında ürün, kişi, stil ve sahne fotoğraflarını bir kez kaydedip burada seçebilirsin.
      </p>
    );
  }
  return (
    <fieldset>
      <legend className="text-small font-semibold text-ink">Kayıtlı fotoğraflar (isteğe bağlı, en fazla {max})</legend>
      <ul className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {references.map((r) => {
          const on = selected.includes(r.id);
          return (
            <li key={r.id}>
              <label className="flex min-h-16 cursor-pointer items-center gap-2 rounded-xl border border-line p-2 has-[:checked]:border-ink has-[:checked]:bg-paper-2 has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-55">
                <input type="checkbox" checked={on} disabled={!on && selected.length >= max} onChange={() => onChange(on ? selected.filter((x) => x !== r.id) : [...selected, r.id])} className="accent-ink" />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/api/brand-references/${r.id}`} alt="" className="size-12 shrink-0 rounded-lg bg-paper-2 object-cover" />
                <span className="min-w-0 text-small">
                  <span className="block truncate font-semibold text-ink">{r.name}</span>
                  <span className="block text-meta text-muted">{ROLE[r.role]}</span>
                </span>
              </label>
            </li>
          );
        })}
      </ul>
    </fieldset>
  );
}
