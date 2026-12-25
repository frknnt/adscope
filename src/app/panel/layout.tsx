import type { Viewport } from "next";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { ToastProvider } from "@/components/interactive";
import { getCurrentUser, getRepo, getWorkspace } from "@/lib/data";
import { panelPrefs } from "@/lib/panel/prefs";
import { GenerationWatcher } from "./generation-watcher";
import { PanelShell } from "./shell";

export const metadata = { title: "Panel" };
export const viewport: Viewport = { themeColor: "#0b0b0d" };

export default async function PanelLayout({ children }: { children: ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/giris");
  const repo = getRepo();
  const [balance, ws, brands, profile] = await Promise.all([repo.getBalance(), getWorkspace(), repo.listBrands(), repo.getProfile()]);
  const prefs = await panelPrefs(brands);

  return (
    <PanelShell
      balance={balance}
      email={user.email}
      workspace={ws.mode === "editor" ? { ownerLabel: ws.ownerLabel } : null}
      narrow={prefs.narrow}
      theme={profile?.panelTheme ?? "koyu"}
      brands={{ list: brands.map((b) => ({ id: b.id, name: b.name })), active: prefs.activeBrand }}
    >
      <ToastProvider>
        {children}
        <GenerationWatcher />
      </ToastProvider>
    </PanelShell>
  );
}
