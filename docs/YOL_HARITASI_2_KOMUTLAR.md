# AdScope yol haritası 2: rakipsiz kreatif (Faz 8–14)

Kaynak: "AdScope rakip panel analizi ve eksik listesi" (19.11.2026). Önceki yol haritası (Faz 0–7) `docs/CLAUDE_KOMUTLARI.md` içinde; bu dosya onun devamıdır ve aynı biçimi kullanır.

Her komutu yeni bir Claude oturumunda, AdScope reposu bağlıyken yapıştır. Bir oturumda tek komut çalıştır. Fazlar sırayla gider; bir faz bitmeden sonrakine geçme. Köşeli parantezli yerleri kendin doldur.

## Her oturumun başına

```text
Bu repo AdScope. Önce CLAUDE.md, DESIGN.md, docs/DURUM.md ve docs/CLAUDE_KOMUTLARI.md dosyalarını oku; CLAUDE.md'deki değişmez kurallar her şeyin üstündedir. Bu oturumdaki görev aşağıda. İşe başlamadan önce 5-10 maddelik kısa bir plan yaz: hangi dosyalara dokunacağını, yeni tablo/env değişkeni gerekip gerekmediğini ve nasıl test edeceğini söyle. Belirsiz bir nokta varsa en makul yorumu seç ve hangisini seçtiğini yaz. Rakip ürünlerin adını, şablonunu, metnini veya görsel kimliğini kopyalama; aynı türde özgün çözüm geliştir. Bitirince npm run typecheck, npm run lint, npm test ve dokunduğun alanın e2e testini çalıştır, docs/DURUM.md'yi güncelle ve neyin gerçekten test edildiğini, neyin anahtar/hesap eksikliğinden denenemediğini açıkça raporla.

GÖREV:
```

## Başlamadan önce (açık kalan eski madde)

P0.1 Shopier ödemesi hâlâ iskelet. Gelir alınabilmesi için Faz 8'den önce ya da onunla birlikte bitmeli. Komutu `docs/CLAUDE_KOMUTLARI.md` içinde. Shopier'in resmî callback belgesini ya da örnek bildirimini hazır et.

## Faz 8: Gerçek üretim ve güven temeli

Amaç: Rakipler çalışan üretimle satıyor; AdScope'un yapay zekâ üretimi henüz gerçek anahtarla denenmedi ve mevzuat kartlarının çoğu onay bekliyor. Bu faz, sonraki her şeyin üstüne kurulacağı zemini sağlamlaştırır.

Senin yapacakların: Anthropic, Gemini ve Photoroom anahtarlarını ortam değişkeni olarak gir (sohbete yazma). Kural kartı tablosunu (`docs/KURAL_INCELEME.md`) bir hukukçuya doldurt.

### P8.1 Gerçek anahtarla kalite ve maliyet ölçümü

```text
GÖREV: ANTHROPIC_API_KEY, GEMINI_API_KEY ve PHOTOROOM_API_KEY ortamda tanımlı (değilse dur ve söyle, sahte veriyle ölçüm yapma). scripts/ai-eval.ts adında bir ölçüm betiği yaz: tests/fixtures altına 20 örnek Türkçe reklam (metin + 5 ürün fotoğrafı; özgün, gerçek marka içermeyen) koy; her biri için analiz (AI değerlendirmesi), metin üretimi (/panel/uret metin), senaryo, Gemini görsel (1 adet) ve Photoroom arka plan kaldırma çağrısını gerçek API ile bir kez çalıştır. Her çağrı için süre, token/istek sayısı, şema doğrulamasından geçip geçmediği, kural motorunun çıktıda bulduğu kırmızı/sarı bayrak sayısı ve tahmini TL maliyetini docs/OLCUM.md tablosuna yaz (reklam metnini ve kişisel veriyi loga yazma). Gerçek yanıt yapısı adaptörlerin beklediğinden farklıysa (Gemini steps[].content[], video uri indirme) adaptörü düzelt ve testi güncelle. Ölçülen maliyete göre src/lib/genai/costs.ts ve src/lib/image/costs.ts kredi tablolarını, kredi başına en az %50 brüt kâr kalacak şekilde güncelle ve gerekçesini DURUM.md'ye yaz. Betik her çalıştırmada ücret doğurduğu için yalnızca --confirm bayrağıyla çalışsın.
```

### P8.2 Doğrulanmış kural sayacı ve güven bölümü

```text
GÖREV: docs/KURAL_INCELEME.md tablosu dolduysa önce npm run rules:review:apply ile kararları uygula (dolmadıysa bu adımı atla ve söyle). Sonra herkese açık güven göstergesi: landing'de ve /kurallar sayfasında "N kural kartı, M'si hukukçu tarafından doğrulandı, son güncelleme <tarih>" bandı; sayılar kural kataloğundan derleme anında hesaplanır, elle yazılmaz. /kurallar sayfasında her kartın durumu (doğrulandı / incelemede) ve kaynak bağlantısı zaten var; durum süzgeci ekle. Raporun en üstündeki tek cümlelik sonuçta "mevzuat ihlali" yalnızca active karta dayanıyorsa söylensin (mevcut kural; testle koru). "Garanti" çağrıştıran ifade kullanma. Birim testi: sayaç kataloğu doğru sayar; e2e: landing bandı görünür ve axe temiz.
```

### P8.3 Fiyat sayfasında güven sözleri

```text
GÖREV: Fiyatlandırma sayfası ve krediler sayfasına sade bir "Nasıl ücretlendiriyoruz" bölümü ekle: kart istemeden 3 ücretsiz kredi, abonelik yok, kredi yalnızca iş başarıyla bitince düşer, önizleme ücretsiz indirme kredili, [KREDİLERİN SÜRESİ: "süresiz" ya da "X ay" — ben karar vereceğim, karar yoksa bu maddeyi koyma]. Bu sözlerin her biri kodda gerçekten böyle çalışıyor mu kontrol et; çalışmıyorsa sözü yazma, bana söyle. Rakip adı verme ve rakip fiyatıyla kıyaslama yapma (karşılaştırmalı reklam kuralı TR-RY-KARSILASTIRMALI). Her kredi paketinin yanında "bir kredi ne eder" örnekleri (1 analiz, 1 görsel seti indirme, video analizi 2 kredi) src/lib/payments ve maliyet tablolarından otomatik gelsin. SSS'ye "iptal nasıl olur" sorusu ekle: abonelik olmadığı için iptal gerekmez. Testler.
```

## Faz 9: Tek akış ve ilk dakika

Amaç: Rakipler kayıttan hemen sonra site adresini alıp ilk varyantları aynı ekranda gösteriyor; AdScope'ta metin, görsel, video ve kontrol ayrı sayfalarda. Bu faz hepsini tek akışa bağlar ve platformların ücretsiz araçlarına karşı konumu kurar.

### P9.1 Tek tıkla kampanya paketi

```text
GÖREV: /panel/uret içine ilk sekme olarak "Kampanya paketi". Girdi: ürün sayfası adresi ya da kısa açıklama, marka, hedef kitle, platform. Akış tek ekranda, adım adım ilerleme göstergesiyle (Stepper): 1) sayfayı mevcut SSRF korumalı tarayıcıyla oku, 2) mevcut metin üretimiyle 10 metin, 3) seçilen 3 metinle mevcut şablonlu görsel üreticiden 4 boyutta önizleme, 4) isteğe bağlı tarayıcıda kısa video (mevcut video-maker), 5) her varyant için risk rozeti (kural motoru), 6) "Paketi indir": PNG'ler + video + varyant CSV + PDF kontrol raporu tek ZIP. Önizlemeler ücretsiz; paketi indirmek tek fiyat (metin üretimi + görsel indirme kredilerinin toplamından az olmasın, costs.ts'te ayrı satır). Ücret tek işlemde, yalnızca ZIP başarıyla yazılınca, istek kimliğiyle idempotent düşer (record_generation deseni). Mevcut metin, görsel ve video sekmeleri yerinde kalsın. Birim testi (paket içeriği, ücret, idempotentlik, başarısızlıkta ücretsizlik) ve e2e (şablon modunda uçtan uca paket, bakiye, axe, 360 px).
```

### P9.2 İlk dakika: tek soruluk başlangıç

```text
GÖREV: /panel/baslangic yeniden: tek alan "Web sitenin adresi" ve "Sitem yok" bağlantısı. Adres girilince mevcut "web sitesinden doldur" ile marka kiti önerisi, sektör tahmini (sectors.ts) ve sitedeki metinden kural motorunun bulduğu ilk 3 riskli ifade aynı ekranda gelsin; kullanıcı "Kaydet ve ilk paketimi hazırla" deyince marka kaydedilir ve P9.1 kampanya paketi bu adresle açılır. Riskli ifade bulunmazsa "bulgu yok, bu onaylanacağı anlamına gelmez" yaz. Hiçbir şey kullanıcı onayı olmadan kaydedilmez. Pano'daki "Başlarken" listesini bu akışa bağla. E2e: yerel fikstür sitesiyle başlangıç, öneri, kayıt, pakete geçiş; ayrıca "Sitem yok" yolu.
```

### P9.3 Platform araçlarının ürettiğini kontrol et

```text
GÖREV: Meta Advantage+, Google Ads Asset Studio ve TikTok Symphony reklam metni üretiyor ama Türk mevzuatına bakmıyor. AdScope'a bunun için ayrı bir giriş ekle: /panel/toplu sayfasında "Platformun ürettiği varyantları yapıştır" modu (her satır bir varyant, platform seçimi; mevcut toplu kontrol motoru, kredisiz, en fazla 20). Sonuç tablosunda her varyantın riski, en kritik bulgusu ve güvenli sürümü; "en güvenli 3'ü kopyala" düğmesi. Herkese açık /reklamim-reddedilir-mi sayfasına da aynı modun oturumsuz, 5 varyantlık sürümünü ekle (mevcut hız sınırı). Landing'e bu kullanımı anlatan bir bölüm ekle; platform adlarını yalnızca tanımlayıcı olarak kullan, logo kullanma, "onaylı iş ortağı" izlenimi verme. Chrome eklentisine "Bu sayfadaki seçili metinleri toplu kontrole gönder" ekle (yalnızca kullanıcının seçtiği metin; yeni izin isteme). Testler: birim (satır ayrıştırma, sınırlar), e2e (panel ve oturumsuz mod), eklenti yardımcı testi.
```

## Faz 10: Katmanlı düzenleyici

Amaç: Rakip incelemelerinde en sık şikâyet "üretimden sonra düzenleme kısıtlı". AdScope'un 8 sabit yerleşimi de aynı sorunu taşıyor. Bu faz, yazarken uyumu gösteren tek düzenleyiciyi kurar.

### P10.1 Tuval düzenleyici

```text
GÖREV: Şablonlu görsel üreticinin her sonucunda "Düzenle" düğmesi /panel/uret/duzenle sayfasını açsın. Düzenleyici katmanlı: arka plan (renk ya da görsel), ürün görseli, logo, başlık, ana metin, rozet, çağrı düğmesi. Katman seç, sürükle, boyutlandır, sırasını değiştir, gizle; metin katmanında yazı tipi yalnızca marka kitindeki ailelerden, renk marka kitinden ya da serbest (kontrast uyarısıyla). Geri al / yinele, klavye ile taşıma (erişilebilirlik), mobilde temel düzenleme. "Tüm boyutlara uygula" bir boyuttaki değişikliği diğer üç boyuta orantılı taşır; 9:16 güvenli alan ve taşma uyarıları mevcut denetimlerle sürer. Düzenleyici durumu JSON olarak (katman listesi) saklanır, çizim sunucuda mevcut render.tsx ile yapılır; böylece önizleme ile indirilen PNG birebir aynı olur. Önizleme ücretsiz, indirme mevcut kredi kuralıyla. Yeni bir canvas kütüphanesi gerekiyorsa açık lisanslı olsun ve SOURCES.md'ye yaz. Testler: birim (katman JSON şeması, orantılı taşıma, güvenli alan), e2e (sürükle, metin değiştir, tüm boyutlara uygula, indir, axe).
```

### P10.2 Canlı uyum göstergesi

```text
GÖREV: Kural motoru (src/lib/engine) istemcide de çalışabiliyor. Düzenleyicinin metin katmanlarında, Üret metin sonuçlarında ve Yeni analiz sihirbazının metin alanlarında yazarken (300 ms gecikmeyle) riskli ifadelerin altını çiz: kırmızı/sarı düzey, üstüne gelince ya da dokununca kısa açıklama, kural kartı bağlantısı ve tek tıkla "güvenli sürümü uygula". Bu yalnızca bilgilendirmedir; kredi düşmez, sunucuya istek gitmez. Düzeyler raporla aynı olmalı: requires_review kart "dikkat" düzeyinde kalır. Ekran okuyucu için bulgu sayısı canlı bölgede duyurulsun. Testler: birim (aynı metin istemcide ve sunucuda aynı bulguları verir), e2e (yazınca uyarı çıkar, güvenli sürüm uygulanır, axe).
```

### P10.3 Markaya ait şablon kaydetme

```text
GÖREV: Düzenleyicide "Şablon olarak kaydet": katman düzeni markaya bağlı şablon olarak saklanır (yeni tablo brand_templates; RLS, revoke all, sahip ve ekip okuma deseni, en fazla marka başına 30). Üret görsel sekmesinde 8 hazır yerleşimin yanında markanın şablonları da çıkar; yeni metinler şablona yerleştirilir ve sığmazsa mevcut küçültme/kısaltma kuralı uygulanır. Entegrasyon testine sahiplik ve yetki testi, e2e'ye kaydet ve yeniden kullan senaryosu.
```

## Faz 11: Sesli video

Amaç: Meta, Google ve TikTok videoya dış ses ve dublaj ekliyor; AdScope'un videosu sessiz. Bu faz Türkçe dış sesi ve yanmış altyazıyı getirir, yapay zekâ bildirimini otomatik yapar.

Senin yapacakların: Türkçe metinden sese (TTS) sağlayıcısını seç ve belge bağlantısını hazır et.

### P11.1 Türkçe dış ses adaptörü

```text
GÖREV: src/lib/speech altına sağlayıcıdan bağımsız bir metinden sese (TTS) arayüzü ekle; ilk sağlayıcı [SAĞLAYICI ADI ve belge bağlantısı]. Anahtar yoksa özellik kapalı ve bunu söyler. Video senaryosu sekmesinde her sahnenin dış ses satırı tek tıkla seslendirilsin: 2–4 Türkçe ses seçeneği, hız ayarı, ücretsiz 5 saniyelik ön dinleme, tam seslendirme kredili (maliyeti ölç, costs.ts'e ayrı satır). Seslendirmeden önce metin kural motorundan geçer; kırmızı bulgu varsa önce düzeltilmesi istenir. Sentetik ses kullanıldığı için senaryonun ve videonun bilgisine "yapay zekâ ile üretilmiş ses" bildirimi otomatik eklenir (TR-RY-YZ kartları). Ünlü ya da gerçek kişi sesi taklidi seçeneği olmayacak. Sağlayıcıya kullanıcı adı ve e-posta gitmez; ses dosyası 90 gün sonra silinir. Sahte sağlayıcı sunucusuyla birim ve e2e testi.
```

### P11.2 Videoya ses, altyazı ve müzik

```text
GÖREV: Tarayıcıdaki video oluşturucuya (src/lib/video-maker) ses katmanı ekle: P11.1 dış sesi ya da kullanıcının yüklediği ses, isteğe bağlı fon müziği (yalnızca ticari kullanıma açık lisanslı küçük bir kütüphane; lisansları SOURCES.md'ye yaz, yoksa müzik ekleme). Dış ses zamanlaması senaryodaki sahne sürelerine göre; altyazı SRT'den videoya yakılır, 9:16 güvenli alanda kalır, sesli ve sessiz izlemede okunur. Sentetik ses varsa son karede ve video açıklama önerisinde "yapay zekâ ile üretilmiştir" ibaresi; kullanıcı bunu kapatamaz. Kayıttan sonra mevcut video kontrolü çalışır. Testler: birim (zamanlama, altyazı güvenli alanı, bildirim), e2e (6 saniyelik sesli kayıt, süre, indirme, bakiye).
```

## Faz 12: Ajans iş akışı ve entegrasyon

Amaç: Ajanslar müşteri onayı, ekip rolleri ve kendi araçlarıyla çalışmak istiyor. Bu faz AdScope'u ajansın günlük akışına sokar.

### P12.1 Müşteri onay bağlantısı ve düzenleyici rolü

```text
GÖREV: Avukat inceleme bağlantısının yanına "Müşteri onayı" bağlantısı: oturumsuz, süreli, imzalı bağlantı; müşteri her varyant (metin, görsel, video) için Onayla / Değişiklik iste / Reddet seçer ve yorum yazar; adı serbest metin, e-posta istenmez. Sonuçlar raporda ve Raporlar listesinde rozet olarak görünür; sahibine Resend tanımlıysa e-posta gider. Ekipte yeni rol "Düzenleyici": analiz başlatabilir, üretebilir, krediyi ekip sahibinin bakiyesinden kullanır; salt okunur rol olduğu gibi kalır. Kredi düşümü yine yalnızca başarıda ve idempotent. Yeni tablolar için RLS (revoke all, yalnızca gerekenler), entegrasyon testine sahiplik ve rol yetkisi testleri, e2e'ye müşteri onay akışı.
```

### P12.2 AdScope MCP sunucusu

```text
GÖREV: Kurumsal API zaten var (src/lib/api, /api/v1). Üstüne uzaktan çalışan bir MCP sunucusu ekle (/api/mcp, Streamable HTTP; resmî TypeScript SDK'nın güncel belgesini oku, lisansını SOURCES.md'ye yaz). Araçlar: check_ad (metin + platform + sektör → risk, bulgular, güvenli metin), list_rules (sektöre göre kural kartları ve durumları), get_report (kullanıcının kendi analizi). Kimlik doğrulama mevcut API anahtarıyla, aynı hız sınırı ve kredi kuralı. Araç açıklamaları ve yanıtlar Türkçe; her yanıtta "Risk değerlendirmesidir, hukuki görüş değildir". Girdi metni güvenilmezdir; yanıta talimat gibi okunacak metin ekleme. /panel/api sayfasına Claude ve ChatGPT'ye nasıl bağlanacağını anlatan kısa bölüm. Testler: birim (araç şemaları, yetki, hız sınırı), e2e ya da entegrasyon (sahte istemciyle check_ad).
```

### P12.3 Ajans için aylık yenilenen paket

```text
GÖREV: Önce Shopier'in tekrarlayan ödeme (abonelik) desteğini resmî belgeden doğrula; yoksa dur ve "ay sonu hatırlatma + tek tıkla yenileme" yolunu uygula. Ajans paketi aylık: marka başına fiyat, aylık kredi, müşteri onay bağlantısı ve düzenleyici rolü dahil. Yenileme e-postası bitişten 3 gün önce (Resend), krediler kredi defterine ayrı nedenle yazılır, iade ve çift bildirim mevcut idempotent kurallarla. Fiyatlandırma, ön bilgilendirme formu ve mesafeli satış sözleşmesindeki paket tablosu güncellensin (LEGAL_VERSIONS artar). Testler.
```

## Faz 13: Skor ve öğrenme

Amaç: Rakipler tek bir "başarı puanı" veriyor, yöntemini açıklamıyor. AdScope puanın nedenini gösterir ve kendi kullanıcı verisiyle kalibre eder.

### P13.1 Açıklamalı kalite alt puanları

```text
GÖREV: Kalite skorunu dört alt puana böl: Kanca (ilk satır ya da ilk 3 saniye), Okunabilirlik (uzunluk, cümle yapısı, görselde metin oranı), Çağrı (net bir harekete geçirici ifade), Marka (marka adı, zorunlu ibare, ton). Her alt puanın yanında hangi kurala göre verildiği ve tek cümlelik düzeltme önerisi. Hesap deterministik (src/lib/engine), yapay zekâ açıksa yalnızca açıklamayı zenginleştirir, puanı değiştirmez. Raporda, PDF'te ve kampanya paketindeki varyant kartlarında gösterilsin. "Başarı tahmini" ya da yüzde doğruluk iddiası yazma. Birim testleri her alt puan için örnek metinlerle; mevcut skor testleri gevşetilmesin.
```

### P13.2 Kullanıcı verisiyle kalibrasyon

```text
GÖREV: performance_imports.share_consent açık olan içe aktarmaların toplulaştırılmış satırlarından (risk düzeyi, alt puanlar, TO, dönüşüm başına maliyet, ROAS) aylık kalibrasyon işi: /api/cron/calibration, CRON_SECRET. Yalnızca en az 30 eşleşmiş reklam ve en az 5 farklı hesap varsa çalışır; altında "yeterli veri yok" kaydı. Çıktı: alt puanların performansla ilişkisi (basit korelasyon ve güven aralığı) yönetim panelinde gösterilir; skor ağırlıkları otomatik değişmez, yönetici onaylarsa yeni sürüm olarak kaydedilir. Kişi ya da hesap düzeyinde hiçbir şey dışarı çıkmaz. Herkese açık /nasil-calisir sayfasına "Puan nasıl hesaplanıyor" bölümü: yöntem açık, garanti yok. RLS, entegrasyon ve birim testleri.
```

### P13.3 Panoya kaydet ve kayıtlardan brif

```text
GÖREV: Chrome eklentisine "Panoma kaydet": kullanıcının açık sayfasındaki reklamın yalnızca bağlantısı, platformu, tarihi ve kullanıcının notu ilham panosuna kaydedilir; reklamın görseli ya da metni kopyalanıp saklanmaz. İlham panosunda kayıtlara etiket ve klasör. "Brif oluştur": seçilen kayıtların kullanıcı notlarından ve kullanıcının kendi markasından, kampanya paketine girdi olacak kısa bir brif üretilir (açı, kanca fikri, kitle; rakibin metnini yeniden yazma). Brif "Kampanya paketine gönder" ile P9.1'i doldurur. Eklenti en az izin ilkesini korur. Testler.
```

## Faz 14: Türkiye'ye özel genişleme

Amaç: Global rakiplerin bakmadığı yerel kanallar ve sektörler: pazaryerleri, WhatsApp, tekstil ve ihracat.

### P14.1 Pazaryeri ve mesajlaşma biçimleri

```text
GÖREV: Görsel üreticiye ve düzenleyiciye yeni hazır boyut grupları: pazaryeri ürün görseli (Trendyol, Hepsiburada, Amazon Türkiye, Google Alışveriş), WhatsApp durum, Instagram ve Facebook hikâye. Her pazaryerinin güncel görsel kurallarını (boyut, zemin, metin/logo yasağı) resmî satıcı yardım sayfasından oku; okuyamadığın kuralı yazma. Kurallar requires_review durumunda yeni kural kartları olarak eklensin (kaynak bağlantısı ve lastVerifiedAt zorunlu), görsel bu kartlara göre "dikkat" düzeyinde uyarılsın. Pazaryeri adlarını yalnızca tanımlayıcı kullan, logo kullanma. Testler: birim (boyutlar, kural eşleşmesi), e2e (pazaryeri boyutunda önizleme ve uyarı).
```

### P14.2 Kıyafeti mankene giydirme

```text
GÖREV: Görsel araçlarına "Mankende göster" aracı: kullanıcı kıyafet fotoğrafını yükler, manken özellikleri (yaş aralığı yetişkin, beden, poz, sahne) hazır listeden seçilir, Gemini görsel adaptörü ürünü referans görsel olarak kullanır. Sabit talimatlar: ürünün rengi, deseni, kesimi ve etiketi değiştirilmez; çocuk, ünlü ya da gerçek kişi benzerliği üretilmez. Her sonuçta "yapay zekâ ile üretilmiş manken" bildirimi ve TR-RY-YZ-KARAKTER kartına bağlantı; indirilen dosyanın köşesine küçük bir bildirim eklensin (varsayılan açık). Kredi maliyeti P8.1 ölçümüne göre. Sahte Gemini sunucusuyla birim ve e2e testi.
```

### P14.3 Çok dilli çıktı

```text
GÖREV: Üret metin sonuçlarına ve kampanya paketine "Başka dilde" seçeneği: İngilizce, Arapça, Almanca, Rusça. Çeviri Anthropic adaptörüyle, şemaya bağlı; platform karakter sınırları dile göre uygulanır, Arapça için sağdan sola görsel yerleşimi düzenleyicide desteklenir. Ekranda açıkça yaz: AdScope hedef ülkenin mevzuatını kontrol etmez, yalnızca platform politikası kartları uygulanır. Kredi: çeviri başına 1, yalnızca başarıda. Testler: birim (şema, sınırlar, RTL yerleşim), e2e (sahte AI ile İngilizce çıktı).
```

## İş bittiğinde kontrol (her komuttan sonra)

```text
Az önce yaptığın işi gözden geçir: CLAUDE.md'deki değişmez kurallardan hangisine dokundu ve her birine uyuldu mu (garanti dili, active kart kuralı, RLS ve yetkiler, secret'lar, loglar, kredi idempotentliği, kapalı-anahtar davranışı)? Rakip ürünün adını, şablonunu veya metnini kopyalayan bir şey var mı? Yeni davranışın testi var mı? docs/DURUM.md güncel mi? Gerçek hizmetle denenmeyen ne kaldı? Kısa bir liste halinde raporla ve bulduğun eksikleri düzelt.
```
