"use client";

import { errorCode, Problem } from "@/components/problem";
import { Button, ButtonLink } from "@/components/ui";

export default function PanelError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <Problem
      title="Bu ekran açılamadı"
      code={errorCode(error)}
      actions={
        <>
          <Button type="button" onClick={() => retry()}>Yeniden dene</Button>
          <ButtonLink href="/panel/gecmis" variant="ghost">Raporlara git</ButtonLink>
        </>
      }
    >
      <p role="alert">Kayıtlı raporların ve kredin etkilenmedi. Yarım kalan bir işlem varsa kredisi düşmez.</p>
    </Problem>
  );
}
