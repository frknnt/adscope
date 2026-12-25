"use client";

import { useActionState } from "react";
import { Button, inputClass } from "@/components/ui";
import { setMonthlyLimitAction, type GrowthState } from "../actions";

export function LimitForm({ limit }: { limit: number | null }) {
  const [state, action, pending] = useActionState<GrowthState, FormData>(setMonthlyLimitAction, { error: null });
  return (
    <form action={action} className="grid max-w-md gap-2">
      <label htmlFor="aylik-sinir" className="text-small font-semibold">Aylık sınır (ABD doları)</label>
      <div className="flex gap-2">
        <input id="aylik-sinir" name="usd" inputMode="decimal" defaultValue={limit ?? ""} className={inputClass} aria-describedby="aylik-sinir-not" placeholder="ör. 50" />
        <Button type="submit" disabled={pending}>Kaydet</Button>
      </div>
      <p id="aylik-sinir-not" className="text-meta text-muted">Boş bırakırsan sınır kalkar. 0 yazarsan ücretli üretim tamamen durur.</p>
      {state.error ? <p role="alert" className="text-small font-medium text-risk-high">{state.error}</p> : null}
      {state.ok ? <p role="status" className="text-small font-medium text-risk-low">{state.ok}</p> : null}
    </form>
  );
}
