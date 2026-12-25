import { ButtonLink } from "@/components/ui";
import { speechToTextAvailable } from "@/lib/analysis/service";
import { findTemplate } from "@/lib/calendar/templates";
import { getRepo } from "@/lib/data";
import { requirePanelUser } from "@/app/panel/guard";
import { panelPrefs } from "@/lib/panel/prefs";
import { FocusBar } from "./focus-bar";
import { AnalysisWizard } from "./wizard";

export const metadata = { title: "Yeni analiz" };

export default async function NewAnalysisPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requirePanelUser();
  const repo = getRepo();
  const [profile, brands, balance, sp] = await Promise.all([repo.getProfile(), repo.listBrands(), repo.getBalance(), searchParams]);
  const template = findTemplate(typeof sp.sablon === "string" ? sp.sablon : null);
  const { activeBrand } = await panelPrefs(brands);
  const brand = brands.find((b) => b.id === activeBrand);
  if (balance < 1) {
    return (
      <>
        <FocusBar />
        <div className="mx-auto max-w-[40rem] px-4 py-16 sm:px-8">
          <h2 className="font-display text-title">Kredin kalmadı.</h2>
          <p className="mt-2 text-ink-soft">Yeni analiz başlatmak için kredi yükle. Tamamlanan raporların Raporlar sayfasında durmaya devam eder; metin kontrolü kredisizdir.</p>
          <p className="mt-6 flex flex-wrap gap-3">
            <ButtonLink href="/panel/krediler" variant="accent">Kredi yükle</ButtonLink>
            <ButtonLink href="/panel/toplu" variant="ghost">Yalnızca metni kontrol et</ButtonLink>
          </p>
        </div>
      </>
    );
  }
  const base = { brandId: brand?.id, sector: brand?.sector };
  return (
    <AnalysisWizard
      brands={brands.map((b) => ({ id: b.id, name: b.name, sector: b.sector }))}
      defaultSector={profile?.defaultSector ?? "genel"}
      balance={balance}
      speechEnabled={speechToTextAvailable()}
      initial={
        template
          ? { ...base, headline: template.headline, primaryText: template.primaryText, description: template.description, sector: template.sector, templateTitle: template.title }
          : { ...base, media: sp.tur === "video" ? "video" : undefined }
      }
      notice={
        template ? (
          <p className="mb-6 max-w-3xl rounded-xl bg-info-tint px-4 py-3 text-body text-info">
            <strong>{template.title}</strong> şablonuyla başladın. Köşeli parantezli alanları kendi bilgilerinle değiştir; şablon bir başlangıç noktasıdır, analiz yine de yapılır.
          </p>
        ) : null
      }
    />
  );
}
