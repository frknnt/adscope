"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * Ties the canvas and the inspection panel together: a mark links to its finding (#bulgu-<id>), a finding
 * has a button that points back at its marks. The report itself stays server-rendered; this only listens.
 */
export function InspectionLinks({ children, className = "" }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const activate = (id: string) => {
      root.querySelectorAll("[data-active]").forEach((el) => el.removeAttribute("data-active"));
      root.querySelectorAll(`[data-finding="${CSS.escape(id)}"], #${CSS.escape(`bulgu-${id}`)}`).forEach((el) => el.setAttribute("data-active", "true"));
    };
    const onClick = (e: MouseEvent) => {
      const t = e.target as HTMLElement;
      const link = t.closest<HTMLAnchorElement>('a[href^="#bulgu-"]');
      if (link && root.contains(link)) {
        e.preventDefault();
        const id = link.hash.slice("#bulgu-".length);
        activate(id);
        // Tabs and the severity filter open the right place on a hash change; replaceState alone fires none.
        window.history.replaceState(null, "", link.hash);
        window.dispatchEvent(new HashChangeEvent("hashchange"));
        return;
      }
      const show = t.closest<HTMLElement>("[data-show-mark]");
      if (show && root.contains(show)) {
        const id = show.dataset.showMark!;
        activate(id);
        root.querySelector(`[data-finding="${CSS.escape(id)}"]`)?.scrollIntoView({ block: "center", behavior: calm ? "auto" : "smooth" });
      }
    };
    root.addEventListener("click", onClick);
    return () => root.removeEventListener("click", onClick);
  }, []);
  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
