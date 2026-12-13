# BİST Portföy: Geliştirme ve Tasarım Önerileri

> Hazırlanma tarihi: 13 Aralık 2026
> Dayanak: Kod incelemesi ([PROJE_INCELEME.md](PROJE_INCELEME.md)), tema dosyaları (`src/theme/`) ve uçtan uca testlerin aldığı ekran görüntüleri (`cypress/screenshots/`, masaüstü 1280×720 ve mobil 390×720, test verisiyle).
> **Güncelleme (13 Aralık 2026):** 2–5 numaralı hızlı düzeltmeler yapıldı. 1 numara yanlış alarm çıktı, uygulamada bir hata yok (bkz. 1.1). Diğer maddeler henüz yapılmadı. Aşağıdaki ekran görüntüleri düzeltmelerden **önceki** hali gösteriyor.

**Emek tahmini:** 🟢 Küçük (birkaç saat) · 🟡 Orta (1–2 gün) · 🔴 Büyük (birkaç gün ve üzeri)

---

## Özet: Önerilen sıra

| Sıra | Öneri | Tür | Emek | Durum |
| --- | --- | --- | --- | --- |
| 1 | ~~Masaüstündeki yatay kaydırma çubuğunu gider~~ | Tasarım (hata) | 🟢 | ➖ Yanlış alarm |
| 2 | Tasarıma uymayan kontrolleri yenile (dönem seçici, dosya seçici) | Tasarım | 🟢 | ✅ Yapıldı |
| 3 | Tarih ve sayı biçimlerini tutarlı hale getir | Tasarım | 🟢 | ✅ Yapıldı |
| 4 | Kâr/zarar renklerini her yerde uygula | Tasarım | 🟢 | ✅ Yapıldı |
| 5 | İşlem türü için renkli etiketler | Tasarım | 🟢 | ✅ Yapıldı |
| 6 | Performans grafiğini zenginleştir | Tasarım | 🟡 | |
| 7 | Enflasyon ve kıyaslamalara göre getiri | Özellik | 🔴 | |
| 8 | Yüzdesel ve yıllık getiri | Özellik | 🟡 | |
| 9 | Varlık dağılımı grafiği | Özellik | 🟡 | |
| 10 | Masaüstünde yan menü | Tasarım | 🟡 | |
| 11 | Hisse bölünmesi düzeltmesi | Özellik | 🔴 | |
| 12 | Temettü kaydı | Özellik | 🟡 | |
| 13 | Veritabanı yedekleme / geri yükleme | Özellik | 🟡 | |
| 14 | Telefon bildirimleri | Özellik | 🔴 | |
| 15 | Birden fazla portföy | Özellik | 🔴 | |

### Yapılan hızlı düzeltmeler (2–5)

- **Ortak biçimlendirme:** Yeni `src/utils/format.ts` dosyası para, tarih, adet ve K/Z gösterimini tek yerde topluyor. Birim testleri `src/utils/format.test.ts` içinde.
- **Performans ekranı:** Tarayıcının varsayılan açılır listesi yerine **30G · 90G · 1Y · Tümü** düğmeleri geldi. Tarihler "13 Ara 2026" biçiminde, Toplam K/Z kartı ve veri tablosu renkli ve işaretli (+/-).
- **İşlemler ekranı:** Gri "Dosya Seç" düğmesi yerine tıklanabilen ve dosya sürüklenebilen bir **bırakma alanı** geldi; seçilen dosyanın adı alanın içinde görünüyor. Tablolarda tarihler Türkçe, tutarlar "₺" işaretli ve sağa hizalı, işlem türleri renkli etiketli (Alış yeşil, Satış kırmızı, Açılış gri), gerçekleşen K/Z renkli.
- **Portföy ekranı:** Günlük değişimin altında yüzde var. Satışlardan gerçekleşen K/Z artık renkli ve işaretli.
- **Geri kaydırma:** Bırakma alanından başlayan sağa kaydırma hareketi de önceki sayfaya dönüyor. Kaydırma dosya penceresini açmadığı için güvenli.
- **Doğrulama:** Derleme, lint (0 hata), 15 birim testi, 21 sunucu testi ve 8 uçtan uca test geçti. Değişiklikler masaüstü (1280×800) ve mobil (375×812) görünümde tarayıcıda kontrol edildi.

---

## 1. Görünüm ve Tasarım

### Genel izlenim

Uygulamanın tasarım temeli sağlam:
- Koyu ve açık tema var, sistem ayarına göre otomatik geçiş yapılıyor (`AppSettingsContext.tsx`).
- Yeşil tonlarda tutarlı bir renk paleti kullanılıyor (`src/theme/design.css`).
- Büyük, okunaklı sayılar ve yuvarlatılmış kartlar var.
- Boş durum ekranları özenli. Örneğin boş takip listesinde simge, başlık ve yönlendirme metni var.

Sorunlar çoğunlukla **tutarlılıkla** ilgili: Bazı ekranlar bu temelin gerisinde kalmış.

### Ekran görüntüleri

Aşağıdaki görüntülerde kırmızı kutular sorunlu yerleri gösteriyor. Kutuların üstündeki numaralar bu bölümdeki madde numaralarıdır. Görüntüler uçtan uca testlerden alındı, bu yüzden test verisi ("Merhaba, Test") içeriyor.

**Portföy ekranı (masaüstü):** Yatay kaydırma çubuğu (1.1), K/Z renkleri ve eksik yüzde (1.4), özet kartındaki boşluk ve masaüstünde alt sekme çubuğu (1.7), saniyeli saat (1.8).

![Portföy ekranı, masaüstü](docs/gorseller/portfoy-masaustu.png)

**Portföy ekranı (mobil):** Günlük değişimde yüzde yok, gerçekleşen K/Z renksiz (1.4).

![Portföy ekranı, mobil](docs/gorseller/portfoy-mobil.png)

**Performans ekranı (masaüstü):** Varsayılan görünümde kalmış dönem seçici (1.2), ISO biçimli tarih ve renksiz K/Z (1.3, 1.4), tarih ekseni ve etkileşimi olmayan grafik (1.6).

![Performans ekranı, masaüstü](docs/gorseller/performans-masaustu.png)

**İşlemler ekranı, CSV aktarımı (masaüstü):** Varsayılan gri dosya seçici (1.2), ISO tarih ve biçimlendirilmemiş fiyatlar (1.3), düz metin işlem türleri (1.5).

![İşlemler ekranı, masaüstü](docs/gorseller/islemler-masaustu.png)

### 1.1 ➖ Masaüstünde yatay kaydırma çubuğu (yanlış alarm)

**İlk gözlem:** Masaüstü ekran görüntülerinin hepsinde altta yatay kaydırma çubuğu görünüyordu.

**Sonuç:** Uygulamada bir hata yok. Gerçek tarayıcıda 1024 ve 1280 piksel genişlikte portföy, performans ve işlemler sayfaları ölçüldü; hiçbir öğe sayfa genişliğini aşmıyor. Çubuğun nedeni test düzeni: Cypress testi pencereyi 1280×1000 (veya 1280×850) boyutuna ayarlıyor, ekran görüntüsünü ise 1280×720'lik pencerede alıyor. Bu yüzden test çerçevesi kendi kaydırma çubuklarını gösteriyor. Kodda değişiklik gerekmedi.

### 1.2 🟢 Tasarıma uymayan kontroller

**Gözlem:**
- Performans sayfasındaki **"Dönem"** seçici, tarayıcının varsayılan açılır listesi olarak kalmış (`PerformancePage.tsx`, `<select>`). Küçük ve sayfadaki diğer öğelerle uyumsuz.
- CSV ekranındaki **"Dosya Seç"** düğmesi tarayıcının varsayılan gri düğmesi (`TransactionsPage.tsx`, `<input type="file">`).

**Öneri:**
- Dönem için yan yana düğmeler kullanın: **30G · 90G · 1Y · Tümü** (Ionic'in `IonSegment` bileşeni hazır). Finans uygulamalarında alışılmış bir kalıptır, tek dokunuşla değişir.
- Dosya seçimi için kesikli çerçeveli bir **"CSV dosyasını buraya sürükleyin veya tıklayın"** alanı yapın. Gerçek dosya girişi gizli kalır, seçilen dosya adı ve satır sayısı alanın içinde gösterilir.

### 1.3 🟢 Tarih ve sayı biçimleri

**Gözlem:**
- Performans kartında tarih `2026-01-07` olarak yazıyor. CSV önizleme tablosunda da aynı biçim kullanılıyor.
- CSV önizlemesinde fiyatlar `100`, `120` olarak görünüyor. Diğer ekranlarda ise `100,00 ₺` biçimi var.
- Tablolarda sayılar sola hizalı.

**Öneri:**
- Ekranda gösterilen tarihleri Türkçe biçimde yazın: **7 Oca 2026**. (`StockPriceChart.tsx` zaten `toLocaleDateString('tr-TR')` kullanıyor; ortak bir yardımcı fonksiyona taşınabilir.) CSV dosyasının kendisindeki biçim değişmez.
- Tüm para değerlerini aynı biçimlendiriciden geçirin (`Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' })`).
- Tablolarda sayı sütunlarını sağa hizalayın ve `font-variant-numeric: tabular-nums` kullanın. Böylece basamaklar alt alta hizalanır.

### 1.4 🟢 Kâr/zarar renkleri

**Gözlem:**
- Portföy ekranında "Açık Pozisyon Kâr/Zarar" yeşil, ama **"Satışlardan gerçekleşen K/Z"** beyaz.
- Performans sayfasındaki **"Toplam K/Z"** kartı da beyaz.
- "Günlük Değişim" yalnızca TL gösteriyor, yüzde yok.

**Öneri:**
- Tüm K/Z değerleri için tek bir bileşen veya CSS sınıfı kullanın: Kâr yeşil, zarar kırmızı, sıfır nötr. İşaret (+ veya −) de her zaman yazılsın.
- Renk körü kullanıcılar için rengin yanında ▲ / ▼ işareti de olsun.
- Günlük değişimin altına yüzdeyi ekleyin: `+100,00 ₺ (+%20,00)`.

### 1.5 🟢 İşlem türü etiketleri

**Gözlem:** İşlem listesinde ve CSV önizlemesinde "Alış", "Satış" ve "Açılış" düz metin olarak yazıyor.

**Öneri:** Küçük renkli etiketler kullanın: **Alış** yeşil, **Satış** kırmızı ya da turuncu, **Açılış** gri. Uzun bir liste bir bakışta taranabilir hale gelir.

### 1.6 🟡 Performans grafiği

**Gözlem:** Performans grafiği (`PerformancePage.tsx`) yalnızca düz bir çizgi ve yatay kılavuz çizgilerinden oluşuyor:
- Tarih ekseni yok.
- Üzerine gelince ya da dokununca değer gösterilmiyor.
- Sıfırın altı ve üstü ayrılmıyor.

Oysa hisse detay sayfasındaki grafik (`StockPriceChart.tsx`) renkli alan dolgusu, klavyeyle gezinme ve nokta seçimi içeriyor.

**Öneri:**
- `StockPriceChart`'taki yaklaşımı ortak bir grafik bileşenine çıkarıp performans sayfasında da kullanın.
- Sıfır çizgisini belirgin yapın. Sıfırın üstündeki alan yeşil, altındaki alan kırmızı tonlu olsun.
- Alta 4–5 tarih etiketi koyun. Dokunulan noktada tarih ve K/Z değeri gösterilsin.
- Eksik fiyat olan günler kesik çizgiyle gösterilsin ve "veri yok" notu eklensin (şu anki boşluk bırakma yaklaşımı korunarak).

### 1.7 🟡 Masaüstü düzeni

**Gözlem:**
- Geniş ekranda alttaki sekme çubuğu telefon uygulaması izlenimi veriyor. Sekmeler ekranın ortasında, aralarında geniş boşluklar var.
- Portföy özet kartının sol yarısında, "600,00 ₺" yazısının altında büyük bir boşluk kalıyor.

**Öneri:**
- 1024 pikselin üstünde alt sekme çubuğu yerine **sol tarafta sabit bir menü** gösterin. Ionic'in `IonSplitPane` bileşeni bunun için hazır.
- Özet kartındaki boşluğa **son 30 günün küçük grafiği** (sparkline) veya varlık dağılımı halkası koyun (bkz. 2.3).

### 1.8 🟡 Diğer küçük iyileştirmeler

- **Yükleme durumu:** Fiyatlar gelirken boş kutu veya döner simge yerine, içeriğin şeklini taklit eden gri "iskelet" kutular kullanın (`IonSkeletonText`).
- **"Son: 18:43:42" etiketi:** Saniye gereksiz. "Son güncelleme: 18:43" ya da "2 dk önce" daha sakin durur. Piyasa kapalıysa "Piyasa kapalı" notu eklenebilir.
- **Yenile düğmeleri:** Mobilde aşağı çekerek yenileme (`IonRefresher`) eklenirse ayrı düğmeye gerek kalmaz.
- **Açılış süresi:** Ana JavaScript dosyası yaklaşık 1 MB (gzip ile 250 KB). Sayfaları `React.lazy` ile bölmek ilk açılışı hızlandırır (bkz. PROJE_INCELEME.md, 5.2).

---

## 2. Eklenebilecek Özellikler

README'de "bu sürüme dahil değil" diye listelenen eksikler (nakit, temettü, vergi, enflasyon, bölünme düzeltmesi, bildirimler) doğal bir yol haritası oluşturuyor.

### 2.1 🔴 Enflasyon ve kıyaslamalara göre getiri ⭐ En değerli öneri

**Neden:** Türkiye'de TL bazında kâr yanıltıcı olabilir. Portföy %40 kazandırmış görünürken enflasyon %45 ise gerçekte kayıp vardır. Kullanıcının asıl sorusu genelde şudur: "Bu parayı dolara, altına ya da endekse koysaydım ne olurdu?"

**Öneri:**
- Performans grafiğine kıyaslama çizgileri ekleyin: **BIST 100, USD/TRY, gram altın ve TÜFE.**
- Hesaplama yöntemi: Her alış gününde aynı tutar o kıyaslama varlığına yatırılmış, her satışta da çekilmiş gibi düşünülür. Böylece aynı nakit akışlarıyla adil bir karşılaştırma yapılır.
- Özet kartta tek satır: "Portföyünüz dolara göre %8 önde, enflasyona göre %3 geride."

**Altyapı:** Fiyat servisi zaten Yahoo'dan USD/TRY ve altın vadeli fiyatlarını alıyor, BIST 100 de (`XU100.IS`) aynı kaynakta var. TÜFE verisi için TÜİK veya TCMB EVDS'den aylık veri gerekir; aylık güncellenen bir tablo olarak tutulabilir.

### 2.2 🟡 Yüzdesel ve yıllık getiri

**Neden:** Şu an yalnızca TL tutarı gösteriliyor. 1.000 ₺ kâr, 5.000 ₺'lik bir portföyde ve 500.000 ₺'lik bir portföyde çok farklı anlamlara gelir.

**Öneri:**
- Paranın ne zaman yatırıldığını hesaba katan **zaman ağırlıklı getiri (TWR)** ekleyin. Ara alımlar ve satışlar getiriyi bozmaz.
- Bir yıldan uzun dönemler için **yıllıklandırılmış getiri** gösterin.

### 2.3 🟡 Varlık dağılımı

**Öneri:**
- Portföy ekranına bir **halka grafik** ekleyin: Her hisse portföyün yüzde kaçı.
- İsteğe bağlı olarak sektöre göre dağılım (bankacılık, havacılık, enerji...) gösterin. Bunun için `src/data/symbols.ts` dosyasına sektör bilgisi eklenmesi gerekir.
- Tek bir hisse portföyün %40'ını geçerse "yoğunlaşma" uyarısı verilebilir.

### 2.4 🔴 Hisse bölünmesi ve bedelsiz düzeltmesi

**Neden:** BIST'te bedelsiz sermaye artırımı sık görülür. Bu durumda elinizdeki adet artar ve hisse fiyatı düşer. Uygulama şu an bunu düzeltmiyor: Adet yanlış kalıyor ve performans grafiği boşalıyor (bkz. PROJE_INCELEME.md, 6.1).

**Öneri:**
- Yeni bir işlem türü ekleyin: **"Bölünme / Bedelsiz"** (tarih + oran, örneğin %100 bedelsiz = 1'e 2).
- Sunucu bu kayda göre adedi artırsın, birim maliyeti düşürsün; toplam maliyet değişmesin.
- Yahoo'dan gelen bölünme bilgisi (`events: 'splits'`, kodda zaten çekiliyor) kullanıcıya **"THYAO için 2:1 bölünme bulundu, eklemek ister misiniz?"** şeklinde önerilsin. Otomatik eklenmesin, kullanıcı onaylasın.

### 2.5 🟡 Temettü kaydı

**Öneri:**
- Yeni bir işlem türü ekleyin: **"Temettü"** (tarih, sembol, net tutar).
- Temettü gerçekleşen K/Z'ye ve performans grafiğine eklensin.
- Portföy ekranında "Bu yıl alınan temettü: X ₺" satırı gösterilsin.

### 2.6 🟡 Veritabanı yedekleme ve geri yükleme

**Neden:** Portföy verisi yalnızca tek bir bilgisayardaki SQLite dosyasında duruyor ve GitHub'a gönderilmiyor (doğru olarak). Bilgisayara bir şey olursa işlem geçmişi kaybolur.

**Öneri:**
- Ayarlar ekranına **"Tüm verilerimi indir"** ekleyin: İşlemler, alarmlar ve takip listesi tek bir dosyada (JSON veya CSV paketi).
- Karşılığında **"Yedekten geri yükle"** seçeneği olsun. Mevcut CSV içe aktarma altyapısı bunun için temel olarak kullanılabilir.
- Sunucu tarafında haftalık otomatik yedek alınabilir. `server/backups/` klasörü ve yedekleme kodu zaten var.

### 2.7 🔴 Telefon bildirimleri

**Neden:** Fiyat alarmları şu an yalnızca uygulama açıkken çalışıyor. Bir alarmın asıl işe yaradığı an, uygulamanın kapalı olduğu andır.

**Öneri:**
- Alarm kontrolünü sunucuya taşıyın: Sunucu, borsa saatlerinde (10:00–18:00) birkaç dakikada bir fiyatları kontrol etsin.
- Capacitor'ın Push Notifications eklentisi ve Firebase Cloud Messaging ile telefona bildirim gönderin.
- **Ön koşul:** Sunucunun internette sürekli çalışıyor olması gerekir. Şu an yalnızca yerel bilgisayarda çalışıyor.

### 2.8 🔴 Birden fazla portföy

**Neden:** Veritabanı buna hazır kurulmuş (`portfolios` tablosu ve `portfolio_id` alanları). Şimdilik kullanıcı başına tek portföyle sınırlı.

**Öneri:**
- "Uzun vade", "Al-sat", "Eşimin hesabı" gibi ayrı portföyler açılabilsin.
- Portföy ekranının üstünde bir seçici olsun, ayrıca tüm portföylerin toplamını gösteren bir "Tümü" görünümü bulunsun.

### 2.9 Daha sonra düşünülebilecekler

- **Vergi raporu:** Yıl sonunda gerçekleşen kâr/zarar ve temettü özeti (PDF veya CSV).
- **Nakit hesabı:** Aracı kurumdaki nakit bakiyeyi takip etmek. Böylece toplam varlık doğru hesaplanır.
- **KAP haberleri:** Takip edilen hisselerle ilgili Kamuyu Aydınlatma Platformu duyuruları.
- **Ana ekrana ekleme:** Tarayıcıdan "uygulama gibi" kurulabilen bir PWA sürümü. Mağazaya çıkmadan telefonda kullanılabilir.

---

## 3. Bağımlılıklar ve Notlar

- **2.1, 2.2 ve 1.6** aynı grafik altyapısını kullanır. Önce 1.6'daki ortak grafik bileşenini yapmak, diğerlerini kolaylaştırır.
- **2.4 (bölünme)**, PROJE_INCELEME.md'deki performans grafiği sorununu da kökten çözer.
- **2.7 (bildirimler)** sunucunun internette yayında olmasını gerektirir. Bu da güvenlik notlarının (PROJE_INCELEME.md, 6.4) önce ele alınmasını gerektirir.
- Her yeni özellik için mevcut test düzeni korunmalı: Hesaplama mantığı için sunucu testi, ekran akışı için Cypress testi.
