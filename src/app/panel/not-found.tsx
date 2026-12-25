import { Marker } from "@/components/marker";
import { Problem } from "@/components/problem";
import { ButtonLink } from "@/components/ui";

export const metadata = { title: "Bulunamadı" };

export default function PanelNotFound() {
  return (
    <Problem
      title={<>Aradığın kayıt <Marker level="mid" silent>burada değil</Marker></>}
      actions={
        <>
          <ButtonLink href="/panel/gecmis">Raporlara git</ButtonLink>
          <ButtonLink href="/panel" variant="ghost">Panelin başına dön</ButtonLink>
        </>
      }
    >
      <p>Silinmiş, saklama süresi dolmuş ya da başka bir hesaba ait olabilir. Analizler, ayarlarda seçtiğin sürenin sonunda otomatik silinir.</p>
    </Problem>
  );
}
