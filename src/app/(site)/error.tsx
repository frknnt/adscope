"use client";

import { errorCode, Problem } from "@/components/problem";
import { Button, ButtonLink } from "@/components/ui";

export default function SiteError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <Problem
      title="Sayfa açılamadı"
      code={errorCode(error)}
      actions={
        <>
          <Button type="button" onClick={() => retry()}>Yeniden dene</Button>
          <ButtonLink href="/" variant="ghost">Ana sayfaya dön</ButtonLink>
        </>
      }
    >
      <p role="alert">Bizim tarafımızda bir sorun oluştu. Biraz sonra yeniden denersen büyük olasılıkla açılır.</p>
    </Problem>
  );
}
