# Doğrulanmış kaynaklar ve kural kartı durumu

Doğrulama tarihi: **16.11.2026**. Bu liste `src/lib/rules/catalog.ts` dosyasının özetidir; tek doğru kaynak o dosyadır ve `supabase/seed.sql` ondan üretilir (`npm run db:seed:generate`).

## Durum kuralı

| Durum | Anlamı | Motor ne yapar |
|---|---|---|
| `active` | Kuralın özü resmî kaynak sayfasında okundu. | Kırmızı veya sarı bayrak üretebilir, skorları etkiler. |
| `requires_review` | Yaygın olarak aktarılıyor ama resmî metin bu ortamdan okunamadı. | Yalnızca "Bilgilendirme" üretir, "doğrulanmadı" etiketi taşır, ihlal sayılmaz, skoru değiştirmez. |
| `draft` | Kaynağı bulunamadı. | Hiç kullanılmaz; istemciye de gösterilmez (RLS). |

Hiçbir kart henüz bir hukukçu tarafından incelenmedi (`legal_review_status = pending`).

## Okunan resmî kaynaklar

| Kaynak | Adres | Ne için kullanıldı |
|---|---|---|
| T.C. Ticaret Bakanlığı duyurusu, 01.07.2026 | https://ticaret.gov.tr/haberler/ticaret-bakanligi-tarafindan-ticari-reklam-ve-haksiz-ticari-uygulamalar-yonetmeliginde-yapilan-degisikliklerle-tuketicilerin-aldatici-reklam-ve-ticari-uygulamalara-karsi-korunmasi-guclendiriliyor | Ticari Reklam ve Haksız Ticari Uygulamalar Yönetmeliği değişikliği (RG 01.07.2026, sayı 33297; yürürlük 01.08.2026): indirim referans fiyatı, şartlı indirim, etkileyici "Reklam" ibaresi, yapay zekâ karakter ve dijital kopya açıklaması, genel çevre beyanları, akademik unvan, tüketici yorumları, takviye gıda hükümleri. |
| Meta Advertising Standards: Unrealistic outcomes | https://transparency.meta.com/policies/ad-standards/deceptive-content/unrealistic-outcomes | Süreli sonuç vaadi, niteleyicisiz sağlık iddiası, tedavi iddiası, sansasyonel dil. |
| Meta Advertising Standards: Personal health and appearance | https://transparency.meta.com/policies/ad-standards/objectionable-content/personal-health-and-appearance | Olumsuz beden algısı, önce/sonra görselleri. |

## Okunamayan kaynaklar (kartlar `requires_review` veya `draft`)

| Kaynak | Durum |
|---|---|
| Resmî Gazete metni (https://www.resmigazete.gov.tr/eskiler/2026/07/20260701-9.htm) | Bu ortamdan erişim engelli. Madde numaraları Bakanlık duyurusundaki karşılaştırma tablosundan alındı; RG metniyle teyit edilmeli. |
| mevzuat.gov.tr (6502 sayılı Kanun) | Erişim engelli. Üstünlük iddiası ve "ücretsiz" kuralları bu yüzden doğrulama bekliyor / taslak. |
| Sağlık Bakanlığı yönetmelik sayfası | Estetik/klinik sektörü için önce/sonra ve fiyat kampanyası kuralları doğrulama bekliyor. |
| Tarım ve Orman Bakanlığı (takviye gıda) | Erişim engelli. Sağlık beyanı kuralı doğrulama bekliyor. |
| Meta: Personal attributes, Health and wellness | Sayfalar istemci tarafında oluşturulduğu için metin okunamadı. |

### Açık çelişki

Takviye gıdalarda karşılaştırmalı reklam: Bakanlık duyurusu sağlık beyanı dışında karşılaştırmaya izin verildiğini söylüyor, karşılaştırma tablosu ise yasak gösteriyor. `TR-RY-TAKVIYE-KARSILASTIRMA` kartının `verificationNote` alanında not edildi; hukukçu teyidi gerekli.

## Kartlar

| Kimlik | Durum | Kaynak | Atıf | Yürürlük |
|---|---|---|---|---|
| META-UO-TIMEFRAME | active | Meta | Unrealistic outcomes: results within specific timeframes | — |
| META-UO-HEALTH-QUALIFIER | active | Meta | Unrealistic health claims without qualifier | — |
| META-UO-CURE | active | Meta | Cures for incurable diseases | — |
| META-UO-CLICKBAIT | active | Meta | Sensational language | — |
| META-PHA-NEGATIVE-SELF | active | Meta | Negative self-perception | — |
| META-PHA-BEFORE-AFTER | active | Meta | Before/after weight-loss images | — |
| META-PA-PERSONAL-ATTRIBUTES | requires_review | Meta | — | — |
| META-HW-RESTRICTED | requires_review | Meta | — | — |
| TR-RY-INDIRIM-REFERANS | active | Ticaret Bakanlığı | Yönetmelik md. 14/3 (değişik) | 01.08.2026 |
| TR-RY-SARTLI-INDIRIM | active | Ticaret Bakanlığı | md. 14/7 (yeni) | 01.08.2026 |
| TR-RY-ETKILEYICI-IBARE | active | Ticaret Bakanlığı | md. 23/A (yeni) | 01.08.2026 |
| TR-RY-YZ-KARAKTER | active | Ticaret Bakanlığı | md. 18/8 (yeni) | 01.08.2026 |
| TR-RY-YZ-DIJITAL-KOPYA | active | Ticaret Bakanlığı | md. 27/12 (yeni) | 01.08.2026 |
| TR-RY-CEVRE-GENEL | active | Ticaret Bakanlığı | md. 17/5-6 (yeni) | 01.08.2026 |
| TR-RY-AKADEMIK-UNVAN | active | Ticaret Bakanlığı | md. 7/5-g (değişik) | 01.08.2026 |
| TR-RY-TUKETICI-YORUM | active | Ticaret Bakanlığı | md. 28/B (değişik) | 01.08.2026 |
| TR-RY-TAKVIYE-BESLENME | active | Ticaret Bakanlığı | md. 27/10 (yeni) | 01.08.2026 |
| TR-RY-TAKVIYE-KARSILASTIRMA | active | Ticaret Bakanlığı | md. 8/3 (değişik) | 01.08.2026 |
| TR-6502-USTUNLUK | requires_review | Mevzuat Bilgi Sistemi | 6502 md. 61 (teyit edilmedi) | — |
| TR-RY-SAGLIK-BEYANI | requires_review | Resmî Gazete | Ek liste md. 13 (ikincil kaynak) | 01.08.2026 |
| TR-ESTETIK-ONCE-SONRA | requires_review | Sağlık Bakanlığı | — | — |
| TR-ESTETIK-FIYAT-KAMPANYA | requires_review | Sağlık Bakanlığı | — | — |
| META-FIN-HIZLI-KAZANC | requires_review | Meta (genel standartlar sayfası) | Deceptive content / financial claims | — |
| META-KRIPTO | requires_review | Meta | Restricted: cryptocurrency | — |
| META-KUMAR | requires_review | Meta | Restricted: online gambling and gaming | — |
| META-TUTUN-VAPE | requires_review | Meta | Prohibited: tobacco and related products | — |
| META-ETKILESIM-TUZAGI | requires_review | Meta | Engagement bait | — |
| META-RECETELI-ILAC | requires_review | Meta | Restricted: prescription drugs | — |
| META-ARKADASLIK | requires_review | Meta | Restricted: dating | — |
| META-CINSEL-SAGLIK | requires_review | Meta | Adult products or services | — |
| TR-ALKOL-REKLAM | requires_review | Mevzuat Bilgi Sistemi | 4250 s. Kanun ek madde | — |
| TR-TUTUN-REKLAM | requires_review | Mevzuat Bilgi Sistemi | 4207 s. Kanun md. 3 | — |
| TR-RY-COCUK-DOGRUDAN | requires_review | Resmî Gazete | Ticari Reklam Yönetmeliği, çocuklar | — |
| TR-RY-KARSILASTIRMALI | requires_review | Resmî Gazete | Ticari Reklam Yönetmeliği, karşılaştırmalı reklam | — |
| TR-RY-ACELE-BASKISI | requires_review | Resmî Gazete | Ek liste (yanıltıcı süre/stok) | — |
| TR-RY-RESMI-ONAY | requires_review | Resmî Gazete | Ek liste (onay iddiası) | — |
| TR-ORGANIK | requires_review | Mevzuat Bilgi Sistemi | 5262 s. Kanun | — |
| TR-TAKVIYE-ILAC-IZLENIMI | requires_review | Resmî Gazete | Takviye gıda reklamları | — |
| TR-ESTETIK-RISKSIZ | requires_review | Resmî Gazete | Sağlık hizmetleri tanıtımı | — |
| TR-RY-UCRETSIZ | draft | Mevzuat Bilgi Sistemi | — | — |

17.11.2026'da eklenen 17 kartın hiçbirinin resmî metni bu güncellemede okunmadı; madde numaraları "teyit edilmedi" olarak işaretli. Hepsi yalnızca bilgilendirme üretir, risk seviyesini değiştirmez.

## Sektör paketleri ve Google Ads / TikTok kartları (17.11.2026)

Kozmetik, kurs/eğitim, emlak ve finans sektör paketleri ile Google Ads ve TikTok politika kartları eklendi. **Hepsi `requires_review`:** yalnızca bilgilendirme üretirler, skoru değiştirmezler, ihlal olarak gösterilmezler.

Google ve TikTok politika sayfaları bu ortamdaki vekil sunucudan okunamadı (403). Adreslerin doğru ve güncel olduğu arama sonuçlarıyla teyit edildi; kuralların özü genel bilinen politika başlıklarından yazıldı ve her kartta "bölüm teyit edilmedi" notu var.

| Kaynak | Adres |
|---|---|
| Google Ads: Misrepresentation | https://support.google.com/adspolicy/answer/6020955 |
| Google Ads: Unreliable claims | https://support.google.com/adspolicy/answer/15936857 |
| Google Ads: Healthcare and medicines | https://support.google.com/adspolicy/answer/176031 |
| Google Ads: Editorial | https://support.google.com/adspolicy/answer/6021546 |
| Google Ads: Financial services | https://support.google.com/adspolicy/answer/2464998 |
| TikTok Advertising Policies | https://ads.tiktok.com/help/article/tiktok-advertising-policies |
| TikTok: Weight management | https://ads.tiktok.com/help/article/tiktok-ads-policy-weight-management |
| TikTok: Misleading and false content | https://ads.tiktok.com/help/article/tiktok-ads-policy-misleading-and-false-content |
| TikTok: Healthcare and pharmaceuticals | https://ads.tiktok.com/help/article/tiktok-ads-policy-healthcare-and-pharmaceuticals |

| Kimlik | Durum | Kaynak | Atıf | Sektör / platform |
|---|---|---|---|---|
| META-OZEL-KAT-KONUT | requires_review | Meta Platforms | Special ad categories: housing (bölüm teyit edilmedi) | emlak |
| META-OZEL-KAT-KREDI | requires_review | Meta Platforms | Special ad categories: credit / financial products (bölüm teyit edilmedi) | finans |
| META-OZEL-KAT-ISTIHDAM | requires_review | Meta Platforms | Special ad categories: employment (bölüm teyit edilmedi) | genel |
| TR-EGITIM-BASARI-GARANTI | requires_review | T.C. Resmî Gazete | Ticari Reklam Yönetmeliği, aldatıcı reklam (madde numarası teyit edilmedi) | kurs_egitim |
| TR-EGITIM-IS-GARANTI | requires_review | T.C. Resmî Gazete | Ticari Reklam Yönetmeliği, aldatıcı reklam (madde numarası teyit edilmedi) | kurs_egitim |
| TR-EGITIM-SERTIFIKA | requires_review | T.C. Resmî Gazete | Yönetmelik eki haksız ticari uygulamalar listesi (onay iddiası; teyit edilmedi) | kurs_egitim |
| TR-EMLAK-YETKI-BELGESI | requires_review | T.C. Mevzuat Bilgi Sistemi | Taşınmaz Ticareti Hakkında Yönetmelik (madde numarası teyit edilmedi) | emlak |
| TR-EMLAK-GETIRI | requires_review | T.C. Resmî Gazete | Ticari Reklam Yönetmeliği, aldatıcı reklam (madde numarası teyit edilmedi) | emlak |
| TR-KOZMETIK-TIBBI | requires_review | T.C. Sağlık Bakanlığı Türkiye İlaç ve Tıbbi Cihaz Kurumu | Kozmetik Yönetmeliği, ürün iddiaları (madde numarası teyit edilmedi) | kozmetik |
| TR-KOZMETIK-KANIT | requires_review | T.C. Sağlık Bakanlığı Türkiye İlaç ve Tıbbi Cihaz Kurumu | Kozmetik ürün iddiaları (teyit edilmedi) | kozmetik |
| TR-FINANS-GETIRI | requires_review | T.C. Mevzuat Bilgi Sistemi | 6362 s. Kanun ve SPK reklam düzenlemeleri (madde numarası teyit edilmedi) | finans |
| TR-FINANS-LISANS | requires_review | T.C. Mevzuat Bilgi Sistemi | 6362 s. Kanun, izinsiz sermaye piyasası faaliyeti (teyit edilmedi) | finans |
| TR-KREDI-MALIYET | requires_review | T.C. Mevzuat Bilgi Sistemi | Tüketici Kredisi Sözleşmeleri Yönetmeliği, reklam (madde numarası teyit edilmedi) | finans |
| GADS-GUVENILMEZ-IDDIA | requires_review | Google | Misrepresentation → Unreliable claims (bölüm teyit edilmedi) | genel / google_ads |
| GADS-EDITORYAL-NOKTALAMA | requires_review | Google | Editorial → Punctuation and symbols (bölüm teyit edilmedi) | genel / google_ads |
| GADS-SAGLIK-ILAC | requires_review | Google | Healthcare and medicines (ülke tablosu teyit edilmedi) | takviye_gida / google_ads |
| GADS-FINANSAL-HIZMET | requires_review | Google | Financial services → country-specific requirements (Türkiye teyit edilmedi) | finans / google_ads |
| GADS-KISISEL-HITAP | requires_review | Google | Personalized advertising → sensitive categories (bölüm teyit edilmedi) | genel / google_ads |
| TT-KILO-YONETIMI | requires_review | TikTok | Weight Management (2026 güncellemesi teyit edilmedi) | takviye_gida / tiktok |
| TT-ONCE-SONRA | requires_review | TikTok | Weight Management / body image (bölüm teyit edilmedi) | genel / tiktok |
| TT-YANILTICI-IDDIA | requires_review | TikTok | Misleading and false content (bölüm teyit edilmedi) | genel / tiktok |
| TT-ESTETIK-ISLEM | requires_review | TikTok | Healthcare and Pharmaceuticals → cosmetic procedures (bölüm teyit edilmedi) | estetik_klinik / tiktok |
| TT-FINANSAL-HIZMET | requires_review | TikTok | Financial services (ülke tablosu teyit edilmedi) | finans / tiktok |

Toplam kart sayısı: 63.

## Meta Reklam Kütüphanesi API (17.11.2026)

İlham panosu Graph API `ads_archive` uç noktasını kullanır. Meta, siyasi olmayan (ticari) reklamları API üzerinden yalnızca AB'de gösterilmiş olanlar için açar; bu yüzden ülke listesi AB ülkeleriyle sınırlıdır ve Türkiye'ye özel reklamlar aranamaz. Erişim anahtarı için Meta geliştirici uygulaması ve kimlik doğrulaması gerekir. Gerçek API ile denenmedi; testler sahte sunucuyla yapıldı. `ad_snapshot_url` alanı erişim anahtarını içerdiği için hiç istenmez.

## Yazı tipleri

Arayüz ve PDF raporları (25.12.2026): başlıkta Schibsted Grotesk, metinde Geist, sayı ve kodda Geist Mono; `@fontsource-variable` paketlerinden gelir, üçü de SIL Open Font License 1.1 ile lisanslıdır. PDF'e gömülen statik dosyalar (`assets/fonts/*.ttf`) aynı paketlerin latin ve latin-ext parçalarının birleştirilmiş, tek kalınlığa indirgenmiş hâlidir. Geist'te "₺" işareti olmadığı, Schibsted Grotesk'te sterline benzediği için bu tek işaret arayüzde de PDF'te de Manrope'tan (SIL OFL 1.1) alınır. Lisans metinleri `assets/fonts/OFL-*.txt` dosyalarındadır.

Görsel üretici (P2.1, 17.11.2026) marka kitindeki yazı tipini görsele gömer: Inter, Manrope, Montserrat, Poppins, Nunito ve Playfair Display, her biri 400 ve 800 kalınlıkta statik TTF olarak `assets/fonts/creative/` altındadır. Dosyalar Google Fonts'tan (fonts.googleapis.com, TrueType çıktısı) indirildi; altısı da SIL Open Font License 1.1 ile lisanslıdır ve lisans metinleri aynı klasörde `OFL-<aile>.txt` adıyla durur (kaynak: github.com/google/fonts, `ofl/<aile>/OFL.txt`). Altı ailenin iki kalınlığı da Türkçe harflerin tamamını içerir (birim testi). Playfair Display'de "₺" işareti olmadığından bu ailede "TL" yazılır.

Görsel çizimi Next.js'in kendi `next/og` modülüyle yapılır (Next.js 16.4.6 içinde gelen `@vercel/og` 1.0.1: satori ve resvg-wasm, MPL-2.0); ayrı bir bağımlılık eklenmedi. Tüm boyutları tek dosyada indirmek için `fflate` 0.8.3 (MIT) kullanılır.

9:16 güvenli alanı: üstteki 250 ve alttaki 340 piksel (1080×1920) Meta'nın Hikâye ve Reels kreatif önerisindeki metin ve logo içermeyen bantlara dayanır; TikTok arayüzü benzer bir alanı kapatır. Bu sayılar sezgisel tasarım kuralıdır, platform reddi sebebi değildir.

## Sezon takvimi tarihleri (16.11.2026)

| Tarih | Kaynak | Durum |
|---|---|---|
| Sevgililer Günü (14 Şubat), Dünya Kadınlar Günü (8 Mart), 23 Nisan, Öğretmenler Günü (24 Kasım), Yılbaşı, 11.11 | Sabit günler | Hesaplanır. |
| Anneler Günü (Mayıs'ın 2. pazarı), Babalar Günü (Haziran'ın 3. pazarı), Efsane Cuma (Kasım'ın son cuması), Siber Pazartesi (Efsane Cuma'dan sonraki pazartesi) | Yerleşik kural | Hesaplanır. |
| Ramazan Bayramı 2026: 20–22 Mart; 2027: 9–11 Mart (arife 8 Mart) | İkincil kaynaklar (yayımlanmış takvim siteleri, birbiriyle tutarlı) | **Doğrulanmadı.** Diyanet ve mevzuat.gov.tr bu ortamdan okunamadı. Arayüzde ve .ics'te uyarı var. |
| Kurban Bayramı 2026: 27–30 Mayıs; 2027: 16–19 Mayıs (arife 15 Mayıs) | İkincil kaynaklar | **Doğrulanmadı.** |

Takvimdeki uyum hatırlatmaları bulgu değildir; bağlı kural kartının durumu yanında gösterilir. Çocuklara yönelik reklamlar için `TR-RY-COCUK-DOGRUDAN` kartı eklendi ama doğrulama bekliyor; aktif kart yoktur. "Okula dönüş" tarihi eylülün ikinci pazartesi varsayılır ve MEB çalışma takvimiyle doğrulanmadı.

## Ödeme sağlayıcıları (16.11.2026)

| Sağlayıcı | Bulgu | Durum |
|---|---|---|
| Lemon Squeezy | Webhook imzası (`X-Signature`, ham gövdenin HMAC-SHA256 hex özeti) ve `order_created` olayı belgelerden okundu. Türkiye ödeme alınabilen ülkeler listesinde. Stripe'ın "merchant of record" ürününe geçiş duyurusu var; yeni kayıtların kapandığına dair bir ifade bulunamadı. Türkiye'deki bireysel satıcıların yeni hesap açıp açamayacağı bulunamadı. | Adaptör hazır, hesap bekliyor. |
| Shopier | Satıcı koşulları ve callback/API belgesi bu ortamdan okunamadı. Bireysel satıcıyı kabul ettiği ikincil kaynaklarda geçiyor. | Yalnızca iskelet; imza şeması yer tutucu. Resmî belge okunmadan açılmamalı. |
| iyzico, Stripe | Şirket kaydı istiyor; ürün kararıyla ödeme sağlayıcısı şimdilik Shopier. | Kapsam dışı. |

Shopier tekrarlayan ödeme (20.11.2026): "Shopier abonelik / tekrarlayan ödeme / otomatik çekim" araması resmî bir Shopier belgesi döndürmedi (sonuçlar Shopify, Wix ve başka ödeme kuruluşlarının sayfalarıydı). Resmî belge bulunmadığı için Ajans paketi otomatik çekimle değil, bitişten 3 gün önce hatırlatma ve tek tıkla yeni ödeme ile yenilenir. Shopier tekrarlayan ödemeyi resmî olarak belgelerse yeniden değerlendirilmeli.

## Video üretici ve yapay zekâ etiketi (17.11.2026)

- Görselden video tarayıcının yerleşik `canvas.captureStream` ve `MediaRecorder` arayüzleriyle yapılır (MDN: https://developer.mozilla.org/docs/Web/API/MediaRecorder). Üçüncü taraf kitaplık ya da lisanslı kod kullanılmaz.
- 9:16 güvenli alan değerleri (üst 250, alt 340 piksel) görsel üreticiyle aynıdır (`STORY_UNSAFE`); platform rehberlerindeki arayüz bantlarına göre tutucu seçilmiş bir varsayımdır.
- Yapay zekâ ile üretilen kişi ya da ses notu: Meta, gerçekçi görünen yapay zekâ içeriklerini "AI info / Yapay zekâ bilgisi" etiketiyle işaretler (https://about.fb.com/news/2024/04/metas-approach-to-labeling-ai-generated-content-and-manipulated-media/), TikTok yapay zekâ ile üretilen gerçekçi içerik için etiket ister (https://support.tiktok.com/en/using-tiktok/creating-videos/ai-generated-content). Bu sayfalar bu ortamdan yeniden okunmadı; uyarı bir kural kartı değil, bilgi notudur ve mevzuat ihlali olarak gösterilmez.

## Türkçe dış ses: Google Gemini TTS (19.11.2026)

- Belge: https://ai.google.dev/gemini-api/docs/speech-generation (aistudio.google.com/docs/speech-generation adresine yönleniyor). İstek `POST /v1beta/interactions`, gövde `model`, `input[].content[]` (metin ve `speech_metadata` üslup notu), `response_format: { type: "audio" }`, `generation_config.speech_config: [{ voice }]`. Tekli yanıt 24 kHz, mono, 16 bit WAV; base64 veri `steps[].content[]` içinde `type: "audio"` bloğunda. Türkçe, `gemini-3.8-flash-tts` ve `gemini-3.8-flash-lite-tts` dil tablosunda var; dil metinden algılanır.
- Fiyat: https://ai.google.dev/gemini-api/docs/pricing. `gemini-3.8-flash-tts` standart katman 31.12.2026'ya kadar 1M metin token 0,50 $, 1M ses token 9 $; 01.01.2027'den 1 $ ve 18 $. Ses saniyede 25 token. Ücretsiz katmanda içerik ürün iyileştirmede kullanılabilir; yayında ücretli katman kullanılmalı.
- Sesler: belgedeki hazır seslerden dördü (Kore "Firm", Sulafat "Warm", Charon "Informative", Puck "Upbeat"; cinsiyetler Google Cloud TTS sayfasındaki tablodan). Belgede ses tasarımı ve ses kopyalama da var; AdScope ikisini de istemez, ünlü ya da gerçek kişi sesi seçeneği sunmaz.
- Doğrulanmadı: gerçek yanıtın alan yapısı ve gerçek süreler (anahtar yok); SynthID ses filigranı belgede geçmiyor.

## Videoda ses ve fon müziği (20.11.2026)

- Ses katmanı tarayıcının Web Audio API'siyle (`AudioContext`, `MediaStreamAudioDestinationNode`; MDN: https://developer.mozilla.org/docs/Web/API/Web_Audio_API) kaydedilen tuval akışına eklenir. Üçüncü taraf kitaplık yok.
- Fon müziği: dışarıdan hiçbir ses dosyası alınmadı. Üç kısa parça ("Sakin", "Enerjik", "Sıcak") `src/lib/video-maker/audio.ts` içinde akor dizisi olarak AdScope tarafından yazıldı ve tarayıcıda osilatörlerle çalınır; telif ya da lisans bedeli yoktur, ticari kullanıma açıktır. Lisanslı bir kütüphane eklenirse her parçanın lisansı buraya yazılmalı.
- Altyazı SubRip (SRT) biçiminde okunur; biçim için yaygın tanım kullanıldı (zaman `SS:DD:SS,mmm --> SS:DD:SS,mmm`).

## MCP sunucusu (20.11.2026)

- `/api/mcp` uzak MCP sunucusu resmî TypeScript SDK ile yazıldı: `@modelcontextprotocol/server` 2.4.0 (Apache-2.0). Testlerdeki sahte istemci `@modelcontextprotocol/client` 2.4.0 (Apache-2.0, yalnızca geliştirme bağımlılığı). Kaynak: https://github.com/modelcontextprotocol/typescript-sdk ve paketle gelen tip belgeleri (`createMcpHandler`, `McpServer.registerTool`). Sunucu Streamable HTTP üzerinden durumsuz çalışır; 2026-07-28 sürümlü istemcilere ve 2025 sürümlü istemcilere (`legacy: "stateless"`) yanıt verir.
- Bağlantı notları (20.11.2026): Claude Code uzak sunucuya `--header` ile başlık gönderebilir (https://code.claude.com/docs/en/mcp). Claude.ai'nin "özel bağlayıcı" ekranı ve ChatGPT geliştirici modu bağlayıcıları başlık alanı sunmuyor, OAuth ya da kimliksiz sunucu bekliyor (https://claude.com/docs/connectors/custom, https://developers.openai.com/api/docs/guides/developer-mode). OpenAI Responses API'deki `mcp` aracı `authorization` alanıyla anahtar gönderebilir. AdScope'ta OAuth sunucusu yoktur; bu yüzden panel bu iki ekranı önermez.

## Pazaryeri ürün görselleri (25.12.2026)

- Google Merchant Center, `image_link`: https://support.google.com/merchants/answer/6324350. Okunan kurallar: tanıtım yazısı, filigran, çerçeve ve sonradan eklenmiş logo yok; ürün görselin %75–90'ını kaplar; 31.01.2027'den itibaren en az 500×500 piksel, 1500×1500 ve üzeri önerilir; en fazla 64 megapiksel ve 16 MB. Kart: `MP-GOOGLE-URUN-GORSELI`.
- Trendyol Developers, Ürün Yaratma v2: https://developers.trendyol.com/docs/%C3%BCr%C3%BCn-yaratma-v2. Okunan kurallar: 1200×1800 piksel, 96 dpi, barkod başına en fazla 8 görsel. Zemin ve yazı kuralı bu sayfada yok, bu yüzden yazılmadı. Kart: `MP-TRENDYOL-GORSEL-BOYUTU`.
- Amazon satıcı rehberi (genel, İngilizce): https://sell.amazon.com/blog/product-photos. Okunan kurallar: beyaz zemin (RGB 255, 255, 255), uzun kenar 500–10.000 piksel, yakınlaştırma için 1.000 pikselden büyük. Türkiye satıcı panelindeki görsel sayfası giriş istediği için okunamadı. Kart: `MP-AMAZON-URUN-GORSELI`.
- Hepsiburada: herkese açık resmî bir görsel kuralı sayfası okunamadı; kural yazılmadı, arayüz satıcı paneline yönlendirir.
- Üç kart da `requires_review` durumundadır, yalnızca ürün görseli boyutlarında "dikkat" notu üretir ve reklam kontrolünde kullanılmaz.

## Çeviri ve Arapça görseller (25.12.2026)

- Yazı tipi: Cairo (SIL Open Font License 1.1, https://github.com/Gue3bara/Cairo; `@fontsource/cairo` 5.3.1 paketinden 400 ve 800 ağırlık). Latin, Türkçe ve Arapça alt kümeleri tek dosyada birleştirildi; yatay oklar Manrope'tan (OFL) eklendi, yalnız duran harflerin sunum biçimleri aynı çizimlere bağlandı. Lisans: `assets/fonts/creative/OFL-cairo.txt`.
- Harf birleştirme Unicode "Arabic Presentation Forms-B" bloğuna, sağdan sola sıralama Unicode çift yönlü yazı kurallarının (UAX #9, https://www.unicode.org/reports/tr9/) reklam satırları için gereken kısmına göre `src/lib/creative/script.ts` içinde yapılır. Hareke işaretleri görselde çizilmez.
- Çeviride karakter sınırları platformun Türkçe için kullanılan sınırlarıyla aynıdır; dört dilin hiçbirinde çift genişlikli karakter yoktur. Hedef ülke mevzuatı için hiçbir kaynak okunmadı ve kural yazılmadı; arayüz bunu açıkça söyler.

## Yapay zekâ görseli ve videosu: Google Gemini (25.12.2026)

- Görsel belgesi: https://ai.google.dev/gemini-api/docs/image-generation. `gemini-nano-banana-2.1`; `image_size` 1K, 2K, 4K; oranlar arasında 1:1, 4:5, 9:16, 3:4, 4:3 ve 16:9 var; bir istekte en fazla 14 referans görsel. AdScope en fazla 4 referans kullanır.
- Video belgesi: https://ai.google.dev/gemini-api/docs/omni. 9:16 ve 16:9. Süre alanı (`duration: "6s"`, 3–15 sn) ve `gemini-omni-1.1-flash` modelinin 03.12.2026'dan beri 1.2'ye yönlendirildiği **ikincil kaynaklardan** alındı (https://dev.to/zforzain2000/gemini-omni-12-flash-in-nextjs-the-setup-and-the-real-cost-per-clip-kj5, https://dev.to/aifrontierpost/generate-and-edit-ai-video-with-gemini-omni-12-flash-20id); gerçek istekle denenmedi.
- Arka planda çalıştırma: https://ai.google.dev/gemini-api/docs/background-execution yalnızca metin modellerini ve ajanları sayıyor. Bu yüzden Google'ın değil, AdScope'un kendi iş kuyruğu kullanılır.
- Bölgesel düzenleme: belgede ayrı bir maske alanı doğrulanamadı. Maske ikinci görsel olarak gönderilir; işaretlenmeyen pikseller sonuçta kullanıcının kendi fotoğrafından geri konur (`src/lib/genai/pixels.ts`).
- Fiyat (tahmin, liste): görsel 1K 0,0336 $, 2K 0,0504 $, 4K 0,113 $; video saniyesi yaklaşık 0,07 $. Canlıya geçmeden https://ai.google.dev/gemini-api/docs/pricing sayfasıyla karşılaştırılmalı.
- Photoroom: https://docs.photoroom.com/getting-started/pricing. Başarısız çağrı ücretlenmez; düzenleme çağrısı arka plan kaldırmanın 5 katı sayılır. Çağrı başına 0,02 $ kendi varsayımımızdır.
- Fikir kaynağı: açık kaynak Banana Studio (https://github.com/orkunisitmak/banana-studio, MIT) ile karşılaştırma. Kod, metin ya da tasarım alınmadı; özellikler AdScope için yeniden yazıldı.
