import { Marker } from "@/components/marker";
import { Problem } from "@/components/problem";
import { ButtonLink } from "@/components/ui";

export const metadata = { title: "Sayfa bulunamadı" };

export default function SiteNotFound() {
  return (
    <Problem
      title={<>Bu adreste <Marker level="mid" silent>bir sayfa yok</Marker></>}
      actions={
        <>
          <ButtonLink href="/ucretsiz-kontrol">Reklam metnini ücretsiz kontrol et</ButtonLink>
          <ButtonLink href="/" variant="ghost">Ana sayfaya dön</ButtonLink>
        </>
      }
    >
      <p>Bağlantı eski olabilir ya da adres eksik yazılmış olabilir. İnceleme ve onay bağlantıları süresi dolunca kapanır; bağlantıyı gönderen kişiden yenisini iste.</p>
    </Problem>
  );
}
