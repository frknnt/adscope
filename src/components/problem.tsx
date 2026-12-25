import type { ReactNode } from "react";

/** Layout shared by the 404 and error pages of both surfaces: what happened, then one way on. */
export function Problem({ title, children, actions, code }: { title: ReactNode; children: ReactNode; actions: ReactNode; code?: string }) {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-2xl flex-col justify-center px-5 py-16 sm:px-8">
      <h1 className="font-display text-title leading-tight">{title}</h1>
      <div className="mt-4 max-w-xl text-lead text-ink-soft">{children}</div>
      <div className="mt-8 flex flex-wrap gap-3">{actions}</div>
      {code ? <p className="mt-8 text-meta text-muted">Destek yazarken bu kodu paylaşabilirsin: <span className="font-mono text-ink-soft">{code}</span></p> : null}
    </div>
  );
}

/** Reference of a server error; never its message, which can hold technical detail. */
export const errorCode = (error: unknown) => (error && typeof error === "object" && "digest" in error && typeof error.digest === "string" ? error.digest : undefined);
