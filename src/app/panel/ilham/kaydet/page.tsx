import { requirePanelUser } from "@/app/panel/guard";
import { getRepo } from "@/lib/data";
import { SaveLinkForm } from "./form";

export const metadata = { title: "Panoma kaydet" };

export default async function SaveLinkPage() {
  await requirePanelUser();
  const folders = [...new Set((await getRepo().listPins()).map((p) => p.folder).filter(Boolean))];
  return (
    <div className="max-w-xl">
      <h1 className="font-display text-title">Panoma kaydet</h1>
      <p className="mt-2 text-ink-soft">Yalnızca bağlantı, platform, tarih ve senin notun saklanır. Reklamın görseli ya da metni kopyalanmaz.</p>
      <SaveLinkForm folders={folders} />
    </div>
  );
}
