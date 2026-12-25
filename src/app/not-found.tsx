import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import SiteNotFound from "./(site)/not-found";

export const metadata = { title: "Sayfa bulunamadı" };

/** Addresses that match no page at all; the site chrome is added here because no layout applies. */
export default function RootNotFound() {
  return (
    <>
      <SiteHeader />
      <main id="icerik" className="flex-1">
        <SiteNotFound />
      </main>
      <SiteFooter />
    </>
  );
}
