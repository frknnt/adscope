# AdScope tasarım sistemi

İki yüzey, tek imza. Herkese açık site beyaz, panel siyahtır; ikisini riskli ifadenin altına çizilen el çizimi işaret birleştirir. Yönün gerekçesi ve sayfa yapıları: `docs/TASARIM_YONU_2.md`. Bu dosya günlük işte bakılacak kısa kural listesidir.

Kaynaklar: belirteçler `src/app/globals.css`, bileşenler `src/components/ui.tsx` (sunucu) ve `src/components/interactive.tsx` (istemci), işaret `src/components/marker.tsx`, menü `src/components/site-nav.tsx`, risk göstergeleri `src/components/risk.tsx`, panel çerçevesi `src/app/panel/shell.tsx`.

## İki yüzey

- `:root` beyaz site değerlerini taşır. `data-surface="panel"` olan her öğe, içindeki her şeyi koyu değerlere geçirir; bileşen kodu iki kez yazılmaz.
- Panel kabuğunda ayrıca `data-root` ve `data-theme` vardır: `koyu` (varsayılan), `acik` (site değerleri), `sistem` (cihaz ayarı). Seçim `profiles.panel_theme` sütunundadır ve sunucuda okunur, bu yüzden ilk boyamada yanıp sönme olmaz.
- Site cihazın koyu ayarını izlemez. Yazdırma, PDF ve e-posta her zaman açıktır.
- Koyu değerler globals.css'te iki yerde durur (varsayılan ve cihaz ayarı). `tests/unit/theme-tokens.test.ts` ikisinin aynı kaldığını denetler.

## Renk

Her renk bir CSS değişkeni ve aynı adlı Tailwind sınıfıdır (`bg-card`, `text-ink-soft`, `border-line`). Bileşene sabit renk yazılmaz. İstisna: kullanıcının kreatifine çizilen renkler (`src/lib/creative`, `src/lib/video-maker`), sosyal paylaşım görselleri ve reklam görselinin üstüne binen yazı (`text-white`, `bg-black`).

| Belirteç | Site | Panel | Kullanım |
|---|---|---|---|
| `paper` | #ffffff | #0b0b0d | Sayfa zemini |
| `paper-2` | #f6f6f7 | #111114 | İkincil yüzey, panel menüsü |
| `card` | #ffffff | #18181c | Kart, menü, dialog |
| `field` | #ffffff | #1f1f24 | Form alanı |
| `line` | #e7e7ea | #26262c | Ayraç |
| `line-strong` | #d4d4d8 | #3a3a43 | Alan kenarı |
| `ink` | #0a0a0b (19.8:1) | #ededef (16.8:1) | Başlık, birincil düğme zemini |
| `ink-soft` | #52525b (7.7:1) | #a9a9b2 (8.4:1) | Gövde metni |
| `muted` | #6c6c75 (5.2:1) | #93939e (6.5:1) | Açıklama, ipucu |
| `accent` | #2f3cff (6.5:1) | #8b98ff (7.5:1) | Bağlantı, seçim |
| `accent-tint` | #eceeff | rgb(139 152 255 / 0.14) | Bilgilendirme zemini |
| `focus` | #2f3cff (6.5:1) | #8b98ff (7.5:1) | Odak halkası |
| `risk-high` | #c8321f (5.3:1) | #ff7a6e (7.7:1) | Yüksek risk, hata |
| `risk-mid` | #9a5c00 (5.4:1) | #ffb547 (11.2:1) | Orta risk, uyarı |
| `risk-low` | #13703a (6.2:1) | #3dd68c (10.5:1) | Düşük risk, başarı |
| `info` | #45566f (7.5:1) | #a9b8d0 (9.8:1) | Bilgi düzeyi |

Parantez içi, `paper` üstündeki kontrasttır. `risk-*-tint` ve `info-tint` aynı rengin rozet ve satır zeminidir. `mark-*` işaret çizgisinin rengini taşır.

Birincil düğme sitede siyah, panelde beyazdır (`bg-ink text-paper`). Kobalt (`accent`) düğme rengi değil; bağlantı, seçim ve odak rengidir. Böylece ekranda tek bir "en önemli eylem" kalır.

**Risk renkleri hiçbir zaman tek başına anlam taşımaz.** Düzey adı her zaman yanında yazar (`LevelPill`, `RiskBadge`, `MarginNote`).

## Marker

- Riskli ifadenin altına çizilen kalem izi. Rapor, canlı kontrol, landing, boş durum örnekleri, PDF ve e-postada aynıdır.
- `level`: `high`, `mid`, `info`. Ekran okuyucu "Yüksek risk: ifade" duyar; düzey zaten yanında yazıyorsa `silent` ver.
- `draw` çizgiyi 240 ms'de çizer; yalnızca hero ve rapor açılışında kullan.
- Süs olarak kullanılmaz: altı çizilen şey ya gerçek bir bulgu ya da örnek olduğu yazılı bir ifadedir. 404 başlıkları tek istisnadır.

## Yazı

- Başlık **Schibsted Grotesk** (`font-display`), arayüz ve gövde **Geist**, veri **Geist Mono** (`font-mono`: kural kimliği, kredi, tarih, skor, anahtar). Mono süs olarak kullanılmaz.
- Panelde sayfa başlığı `text-title`; daha büyüğü yalnızca sitede.
- Arayüz metin ölçeği (yeni `text-[0.xxrem]` değeri ekleme):

| Sınıf | Boyut | Kullanım |
|---|---|---|
| `text-fine` | 0.75rem | Ölçek etiketi, dipnot |
| `text-meta` | 0.8125rem | Rozet, ipucu, tablo başlığı |
| `text-small` | 0.875rem | Yoğun liste, tablo hücresi, panel menüsü |
| `text-body` | 0.9375rem | Kart içi gövde, düğme |
| `text-base` / `text-lg` | 1rem / 1.125rem | Form alanı / giriş cümlesi |

## Biçim

- Köşe: düğme ve alan `rounded-xl`, kart ve görsel çerçevesi `rounded-2xl`, rozet `rounded-full`.
- Kartlar 1px kenarlıklı ve gölgesizdir. `shadow-raised` yalnızca yüzen öğede (menü, dialog).
- Dokunma hedefi en az 44px. Sitede bölüm arası 128px (mobil 80px), panelde kenar boşluğu 32px (mobil 16px).
- Reklam görseli her yerde gerçek oranında durur; telefon çerçevesi ya da sahte platform arayüzü çizilmez.

## Hareket

Sitede tek gösterişli hareket hero'daki reklam duvarı ve inceleme anıdır. Panelde menü ve düğme geçişi 150 ms, Marker 240 ms. Hepsi `prefers-reduced-motion` ile durur; e2e testi bunu denetler.

## Yapma

- Başlık üstünde küçük büyük harfli etiket (eyebrow), gradyan metin, parıltı.
- Yan yana eşit ikon kartları, renkli zeminli ikon kutusu, kartın solunda renkli kalın çizgi.
- Uydurma sayı, logo, kullanıcı yorumu ya da puan. Örnek veri "Örnek" diye yazılır.
- Kart içinde kart. Koyu yüzeyde gölge.
- Başka bir ürünün adını, düzenini ya da metnini kopyalamak.

## Bileşenler

| Bileşen | Dosya | Not |
|---|---|---|
| `Button`, `ButtonLink`, `buttonClass` | ui.tsx | `primary`, `accent`, `ghost`, `danger`, `quiet`; 44px yükseklik |
| `Field`, `inputClass`, `selectClass` | ui.tsx | Etiket zorunlu; hata `role="alert"` ile |
| `Panel` | ui.tsx | Kart yüzeyi: 1px kenarlık, gölge yok |
| `Marker`, `MarginNote` | marker.tsx | İmza işareti ve kenar notu; aşağıdaki "Marker" bölümü |
| `Problem` | problem.tsx | 404 ve hata sayfalarının ortak düzeni. Hata mesajı gösterilmez, yalnızca destek kodu |
| `EmptyState` | ui.tsx | Boş liste: ne eksik, neden önemli, tek sonraki adım |
| `Skeleton` | ui.tsx | `ilham` ve `gecmis` sayfalarının `loading.tsx` dosyaları kullanır. `notFound()` çağıran sayfalara yükleme sınırı koyma: yanıt akışla gider ve 404 yerine 200 döner |
| `Stepper` | ui.tsx | Analiz sihirbazı; `aria-current="step"` |
| `DataTable` | ui.tsx | Kaydırılabilir, klavyeyle odaklanabilir tablo çerçevesi; `relative` olduğu için içindeki `sr-only` metinler sayfayı yana taşırmaz |
| `Disclaimer` | ui.tsx | Her raporda zorunlu hukuki uyarı |
| `LevelPill`, `ScaleBar` | risk.tsx | Risk düzeyi ve 0-100 ölçek |
| `Tabs` | interactive.tsx | Ok tuşları, Home/End |
| `SiteNav` | site-nav.tsx | Yapışkan menü, mega menü (Esc ve dışarı tıklama kapatır), mobil menü |
| `Dialog` | interactive.tsx | Yerel `<dialog>`; Esc ve arka plana tıklama kapatır |
| `ToastProvider`, `useToast` | interactive.tsx | Panelde kurulu; kısa durum mesajları, tek `aria-live` bölgesi |
| `PanelShell` | app/panel/shell.tsx | Panel çerçevesi: gruplu sol menü (lg+), üst çubuk (konum izi, kredi çipi, Yeni analiz), mobil açılır menü ve alt çubuk |
| `CommandPalette` | app/panel/shell.tsx | Ctrl/Cmd+K; combobox + listbox, ok tuşları ve Enter |
| `RiskBadge` | panel-ui.tsx | Renk + sayı + düzey adı; renk tek başına anlam taşımaz |
| `Options`, `GenSubmit`, `GenResults` | app/panel/araclar/gen-results.tsx | Yapay zekâ araçlarının ortak seçenek kartı, gönder düğmesi (fiyat, süre, kredi notu) ve sonuç listesi |
| `AreaCanvas` | app/panel/araclar/area-canvas.tsx | Görselde alan işaretleme: kutu, fırça ve klavyeyle seçilen hazır alanlar; rengi `accent` belirtecinden alır |
| `GenerationWatcher` | app/panel/generation-watcher.tsx | Arka planda biten üretimi hangi sayfada olunursa olunsun `useToast` ile haber verir |
| `SegmentedLinks` | panel-ui.tsx | Izgara/liste gibi birbirini dışlayan bağlantılar (URL parametresi) |
| `AdThumb` | panel-client.tsx | Kreatif ya da videonun ilk karesi; yüklenemezse sade simge |
| `Menu` | panel-client.tsx | Üç nokta menüsü; ok tuşları, Home/End, Esc; ekranın altına taşacaksa yukarı açılır. Kaydırılan tablo içinde kullanma (kırpılır), satır içi düğme koy |
| `SeverityFilter` | app/panel/analiz/severity-filter.tsx | Rapor bulgularında Tümü / Kırmızı / Sarı / Bilgi süzgeci (`aria-pressed`); grupları CSS ile gizler |
| `AdPreview`, `PreviewFrame` | app/panel/yeni/preview.tsx | Sihirbazdaki sade akış önizlemesi; platform arayüzünü taklit etmez |
| `LiveTextField`, `LiveFindings` | live-check.tsx | Yazarken kural uyarısı: alanın içinde Marker ile aynı alt çizgi, altında açılır bulgu listesi, "Güvenli sürümü uygula", canlı bölgede bulgu sayısı. Sunucuya istek atmaz |
| `CreativeEditor` | app/panel/uret/duzenle/editor.tsx | Katmanlı görsel düzenleyici: sunucu önizlemesinin üstünde seçilebilir katman düğmeleri, 2xl ekranda üç bölge (katmanlar, tuval, ayarlar), mobilde katmanlar tuvalin hemen altında |
| `VoicePanel`, `AiVoiceNotice` | app/panel/uret/voice-panel.tsx | Senaryo sonucunda Türkçe dış ses: ses ve hız seçimi, satır başına canlı uyarılı alan, ücretsiz ön dinleme, kredili seslendirme ve oynatıcılar. `AiVoiceNotice` kenarlıklı not, kapatılamaz |
| `ReportView` | app/panel/analiz/report-view.tsx | `studio`: solda reklam, sağda yapışkan inceleme paneli (skor, Önce bunu düzelt, sekmeler). `flow`: yazdırma ve inceleme bağlantısı için sıralı düzen |
| `Tabs` (hash) | interactive.tsx | Sekmeye `hash` verilirse adres `#hash` olduğunda o sekme açılır (ör. `#itiraz`) |

Yeni bir bileşen yazmadan önce bu listeye bak; benzer bir şey varsa onu genişlet.

## Erişilebilirlik tabanı

WCAG 2.2 AA kontrast; görünür kobalt odak halkası; dokunma hedefleri en az 44px; her form alanının etiketi; her sayfada "İçeriğe geç" bağlantısı. Uçtan uca testler axe ile iki yüzeyde de ciddi ve kritik ihlal olmadığını, 320px ve %200 yakınlaştırmada yana kaymayı ve klavyeyle gezinmeyi doğrular.

`tests/e2e/gorunum.spec.ts` landing, panel ana sayfası, yeni analiz ve raporun referans görüntülerini karşılaştırır. Bir görünümü bilerek değiştirdiysen: `npx playwright test tests/e2e/gorunum.spec.ts --project demo-desktop --update-snapshots`, sonra farkı gözle kontrol et.

## Ses ve metin

Türkçe, sade, tam cümle. Garanti dili yok ("onaylanır", "reddedilmez", "hukuken uygun" kullanılmaz). Hata mesajı ne olduğunu ve ne yapılacağını söyler, teknik ayrıntı vermez.
