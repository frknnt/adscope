"use client";

import { errorCode, Problem } from "@/components/problem";
import "./globals.css";

/** Last resort when the root layout itself fails; it replaces the whole document. */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="tr">
      <body>
        <title>Bir sorun oluştu · AdScope</title>
        <main>
          <Problem title="AdScope şu an açılamıyor" code={errorCode(error)} actions={<button type="button" onClick={() => retry()} className="min-h-11 rounded-xl bg-ink px-5 font-semibold text-paper">Yeniden dene</button>}>
            <p role="alert">Bizim tarafımızda bir sorun oluştu. Biraz sonra yeniden dene.</p>
          </Problem>
        </main>
      </body>
    </html>
  );
}
