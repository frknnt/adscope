"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui";
import { approveWeightsAction, type GrowthState } from "../actions";

export function ApproveWeights({ runId }: { runId: string }) {
  const [state, action, pending] = useActionState<GrowthState, FormData>(approveWeightsAction, { error: null });
  return (
    <form action={action} className="flex flex-wrap items-center gap-3">
      <input type="hidden" name="runId" value={runId} />
      {state.error ? <p role="alert" className="text-small font-semibold text-risk-high">{state.error}</p> : null}
      <Button type="submit" variant="ghost" disabled={pending}>{pending ? "Kaydediliyor" : "Bu ağırlıkları yeni sürüm yap"}</Button>
    </form>
  );
}
