import Image from "next/image";
import { MarginNote, Marker } from "@/components/marker";
import { adById } from "@/lib/landing/ads";

/** One marked example on black next to the sign-in and sign-up forms. */
export function AuthAside() {
  const ad = adById("cay");
  return (
    <aside data-surface="panel" className="hidden flex-col rounded-3xl p-10 lg:flex" aria-label="AdScope hakkında">
      <Image src={ad.src} alt={ad.alt} width={ad.width} height={ad.height} unoptimized className="h-auto w-52 rounded-2xl" />
      <div className="mt-8 flex max-w-xl flex-1 flex-col">
        <p className="font-display text-3xl leading-snug">
          “<Marker level="high" draw delayMs={300}>7 günde 5 kilo</Marker> ver” yazmadan önce bir kez bak.
        </p>
        <MarginNote level="high" ruleId="META-UO-TIMEFRAME" className="mt-4">Belirli sürede kesin sonuç vaadi</MarginNote>
        <ul className="mt-auto space-y-4 pt-10 text-body leading-relaxed text-ink-soft">
          <li><strong className="text-ink">3 ücretsiz analiz.</strong> Kayıtta bir kez tanımlanır, kart bilgisi istenmez.</li>
          <li><strong className="text-ink">Kredi yalnızca rapor tamamlanınca düşer.</strong> Yarıda kalan analiz krediden yemez.</li>
          <li><strong className="text-ink">İçeriğin senin.</strong> Yüklediğin görsel ve metinler model eğitiminde kullanılmaz; istediğin an silebilirsin.</li>
        </ul>
        <p className="mt-6 border-t border-line pt-4 text-meta text-muted">Risk değerlendirmesidir, hukuki görüş değildir.</p>
      </div>
    </aside>
  );
}
