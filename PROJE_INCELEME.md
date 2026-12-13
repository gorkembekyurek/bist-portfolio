# BİST Portföy: Proje İnceleme Raporu

> İnceleme tarihi: 13 Aralık 2026
> Kapsam: Proje klasöründeki mevcut kodun tamamı (frontend, sunucu, testler, yapılandırma ve Git durumu). Derleme, lint ve tüm test takımları çalıştırıldı (bkz. bölüm 5).
> Ayrıntılı API ve veritabanı belgeleri için `docs/` klasörüne bakın. Bu rapor ise projenin şu anki durumunu, güçlü yönlerini ve dikkat edilmesi gereken noktaları özetler.

---

## 1. Kısa Özet

**BİST Portföy**, Borsa İstanbul hisseleri ve değerli metaller için kişisel bir portföy takip uygulamasıdır. Hem tarayıcıda hem de (Capacitor ile) mobil uygulama olarak çalışacak şekilde kurulmuştur.

| Konu | Durum |
| --- | --- |
| Arayüz | React 19 + Ionic 8 + TypeScript (Vite 5) |
| Sunucu | Node.js + Express 4 + SQLite (better-sqlite3) |
| Mobil | Capacitor 8 (henüz Android/iOS platformu eklenmemiş) |
| Kimlik doğrulama | E-posta/şifre (bcrypt + JWT) ve isteğe bağlı Google ile giriş |
| Fiyat verisi | Yahoo Finance (sunucu üzerinden vekil, 60 sn önbellek) |
| Testler | Vitest (birim), `node --test` (sunucu), Cypress (uçtan uca). **39 testin tamamı geçiyor.** |
| Kod büyüklüğü | Yaklaşık 5.200 satır (testler dahil) |
| Git | Kodun tamamı GitHub'da, `master` dalında (PR #1 ile birleştirildi). |

---

## 2. Uygulama Ne Yapıyor?

Alt sekme çubuğunda beş ana bölüm vardır: **Portföy, Takip, Ara, İşlemler, Ayarlar.**

- **Portföy:** Açık pozisyonları, ortalama maliyeti, güncel değeri ve kâr/zararı gösterir.
- **İşlemler:** Tarihli alış, satış ve açılış kaydı ekleme, düzenleme ve silme. CSV ile içe ve dışa aktarma (önizleme ve tamamen geri alınabilir aktarım).
- **Performans:** İşlem geçmişi ve günlük kapanış fiyatlarından TL bazında toplam kâr/zarar grafiği (30/90/365 gün, tüm dönem).
- **Takip listesi ve fiyat alarmları:** Hedef fiyat ve günlük yüzde değişim alarmları. Uygulama açıkken yaklaşık dakikada bir kontrol edilir.
- **Arama ve hisse detayı:** Sabit sembol listesi, haftalık taramayla bulunan yeni halka arzlarla genişletilir. Fiyat grafiği gösterilir.
- **Ayarlar:** Profil, şifre değiştirme, tema (açık/koyu) gibi uygulama tercihleri.
- **Emtialar:** Altın, gümüş, platin ve paladyum fiyatları, vadeli işlem fiyatı ile USD/TRY kurundan yaklaşık olarak hesaplanır.

---

## 3. Mimari

```
Tarayıcı / Mobil (React + Ionic)
        │  /api/...  (Vite geliştirme vekili veya aynı sunucu)
        ▼
Express API (server/index.js)
  ├─ ledger.js       → işlemler, pozisyonlar, maliyet ve K/Z hesabı
  ├─ records.js      → alarmlar ve takip listesi
  ├─ market.js       → Yahoo fiyatları, performans grafiği
  └─ ipoScraper.js   → haftalık yeni sembol taraması (cron)
        │
        ▼
SQLite (server/portfolio.db, WAL modu)
```

### Öne çıkan klasörler

| Klasör / dosya | İçerik |
| --- | --- |
| `src/pages/` | Ekranlar. En büyükleri `StockDetailPage` (509 satır), `WatchlistPage`, `PortfolioPage` |
| `src/services/` | API çağrıları, fiyat servisi, alarm motoru, CSV ayrıştırıcı |
| `src/contexts/` | Oturum (`AuthContext`) ve uygulama ayarları |
| `src/data/symbols.ts` | Sabit BİST ve emtia sembol listesi |
| `server/` | API, iş mantığı ve sunucu testleri |
| `cypress/e2e/` | Uçtan uca tarayıcı testleri |
| `scripts/e2e.cjs` | E2E testleri için bellek içi veritabanıyla geçici sunucu başlatır |
| `docs/` | API, veritabanı şeması, dosya açıklamaları ve önceki analiz raporu |

### Veri modeli (özet)

Pozisyonlar elle tutulmaz, **işlem geçmişinden türetilir.** Her işlem eklendiğinde, düzenlendiğinde veya silindiğinde yalnızca etkilenen sembolün geçmişi yeniden hesaplanır. Bu, tek bir SQLite transaction içinde yapılır. Geçmişte eldeki adetten fazla satış oluşursa değişiklik bütünüyle geri alınır.

Ana tablolar: `users`, `portfolios`, `portfolio_transactions`, `portfolio_positions`, `price_alerts`, `watchlist_items`. Eski JSON tabanlı model (`user_data`) için otomatik ve geri alınabilir taşıma kodu vardır.

---

## 4. Güçlü Yönler

1. **Doğru muhasebe mantığı:** Ağırlıklı ortalama maliyet. Alış komisyonu maliyete eklenir, satış komisyonu gelirden düşer. Kısmi satışlarda gerçekleşen K/Z ayrı tutulur.
2. **Veri bütünlüğü:** İşlem yazmaları atomik. Taşımalar sayım kontrolüyle yapılıyor ve hata olursa geri alınıyor. Yabancı anahtarlar kullanıcılar arası karışmayı engelliyor.
3. **Güvenlik temelleri iyi:**
   - Üretimde en az 32 karakterlik `JWT_SECRET` zorunlu. Geliştirmede anahtar otomatik üretilip Git dışında tutuluyor.
   - Şifre değişince `token_version` artıyor ve diğer oturumlar düşüyor.
   - Giriş denemelerinde IP başına hız sınırı var. Girdi uzunluğu ve türü kontrol ediliyor.
   - Sunucu varsayılan olarak yalnızca `127.0.0.1` üzerinde dinliyor.
   - Google ile giriş ve şifreli hesap aynı e-postada otomatik birleştirilmiyor (hesap ele geçirme riskine karşı).
4. **Dürüst veri gösterimi:** Eksik fiyatlar sıfır sayılmıyor. Halka arz fiyatı uydurulmuyor. Bölünme olan semboller için uyarı veriliyor.
5. **Test altyapısı mevcut:** Birim, sunucu ve E2E testleri var. E2E testleri gerçek veritabanına dokunmuyor.
6. **Belgeleme:** README ve `docs/` Türkçe ve ayrıntılı.

---

## 5. Test ve Derleme Sonuçları

13 Aralık 2026'da, Node.js 22.14.0 ile Windows 11 üzerinde çalıştırıldı. Tüm testler bellek içi ayrı bir veritabanı kullanır. Gerçek `server/portfolio.db` dosyasına dokunulmadı.

| Adım | Komut | Sonuç |
| --- | --- | --- |
| Derleme | `npm run build` | ✅ Başarılı (17 sn). Büyük dosya uyarısı var (bkz. 5.2) |
| Lint | `npm run lint` | ✅ 0 hata, 2 uyarı (bkz. 5.3) |
| Birim testleri | `npm run test.unit -- --run` | ✅ **10 / 10** geçti (3 dosya) |
| Sunucu testleri | `npm run test.server` | ✅ **21 / 21** geçti |
| Uçtan uca testler | `npm run test.e2e` | ✅ **8 / 8** geçti (Cypress, Electron, 16 sn) |
| **Toplam** | | **39 / 39 test geçti** |

### 5.1 Testlerin kapsadığı alanlar

- **Birim (Vitest):** CSV ayrıştırma (`csv.test.ts`, 4 test), fiyat servisi (`priceService.test.ts`, 5 test), uygulamanın açılması (`App.test.tsx`, 1 test).
- **Sunucu (`node --test`):** Maliyet ve K/Z hesabı, fazla satışın engellenmesi ve geri alınması, eski veriden taşıma, CSV aktarımında tümüyle geri alma, kullanıcılar arası veri izolasyonu, şifre değişince oturumların düşmesi, alarmların yalnızca bir kez tetiklenmesi, takip listesi.
- **Uçtan uca (Cypress):** Masaüstü (1280×720) ve mobil (390×720) görünümlerde gerçek kullanıcı akışları: alış ekleme, fazla satışın reddedilmesi, kısmi satış ve düzenleme; CSV önizleme ve tekrar aktarımda mükerrerlerin atlanması; eksik fiyatlarda grafikte boşluk gösterilmesi; profil ayarlarının kaydedilmesi; sekme gezinmesi, geri kaydırma hareketi ve erişilebilirlik. Fiyatlar testte sabit yanıtlarla taklit edilir; gerçek Yahoo bağlantısı test edilmez. Ekran görüntüleri `cypress/screenshots/` altına kaydedilir (Git dışında).

### 5.2 Derleme uyarısı: Ana JavaScript dosyası büyük

Ana dosya sıkıştırılmadan yaklaşık **1 MB**, gzip ile yaklaşık **250 KB**. Vite, 500 KB üstü dosyalar için uyarı veriyor. Uygulamanın tamamı tek parça yükleniyor. Bu, özellikle mobilde ve yavaş bağlantıda ilk açılışı uzatır.

**Öneri:** Sayfaları `React.lazy` ile ayrı parçalara bölün. Örneğin hisse detayı ve performans sayfaları ilk açılışta gerekmiyor.

### 5.3 Lint uyarıları

`AuthContext.tsx` ve `AppSettingsContext.tsx` dosyaları hem bileşen hem de yardımcı fonksiyon (hook) dışa aktarıyor. Bu yalnızca geliştirme sırasında "anlık yenileme" özelliğini etkiler, uygulamanın çalışmasına etkisi yoktur. İstenirse hook'lar ayrı dosyaya taşınarak giderilebilir.

### 5.4 Testlerin kapsamadığı alanlar

- Eksik fiyatta grafikte boşluk bırakılması test ediliyor. Ancak **bölünme bulunan bir hissenin portföyde uzun süre tutulması** durumu test edilmiyor (bkz. 6.1).
- Google ile giriş, halka arz taraması (`ipoScraper.js`) ve gerçek Yahoo yanıtları test edilmiyor.
- Alarm motorunun (`alertEngine.ts`) kendi birim testi yok.
- Mobil cihazda (Capacitor) çalıştırma test edilmedi.

---

## 6. Dikkat Edilmesi Gereken Noktalar

Önem sırasına göre listelenmiştir. 6.1 dışındakiler kod okunarak çıkarılmıştır.

> Önceki sürümde en önemli madde olan "kodun büyük kısmı Git'te değil" sorunu çözüldü. Kodun tamamı GitHub'daki `master` dalına birleştirildi.

### 6.1 Bölünme olan bir hisse performans grafiğini tamamen boşaltıyor (doğrulandı)

`server/market.js` içindeki `buildPerformance`, herhangi bir gün için **tek bir sembolün** fiyatı eksikse o günün toplam değerini ve K/Z'sini `null` yapıyor. Bu **bilinçli bir tasarım**: Eksik fiyatı sıfır sayıp sahte bir "-%100 zarar" göstermek yerine grafikte boşluk bırakılıyor. Bu davranış hem sunucu testinde hem de uçtan uca testte doğrulanıyor. Kısa süreli veri kesintilerinde doğru yaklaşım budur.

Sorun **bölünme (split) bulunan hisselerde** çıkıyor. Bu hisselerin fiyat listesi bilerek tamamen boş bırakılıyor. Böyle bir hisse portföyde tutulduğu sürece her gün "eksik" sayılıyor ve **grafiğin tamamı boş** görünüyor. Kullanıcı yalnızca "bu sembolün tarihsel değeri gösterilmedi" uyarısını görüyor; README de "bu sembol dışarıda bırakılır" diyor. Gerçekte ise dışarıda kalan yalnızca o sembol değil, grafiğin tamamı.

**Doğrulama:** `buildPerformance` fonksiyonu doğrudan çağrılarak denendi. Portföyde fiyatı bilinen THYAO ve fiyat listesi boş ikinci bir sembol varken, üç günün üçünde de sonuç `pnl = null` çıktı.

**Öneri:** Bölünme bulunan sembolleri tümüyle grafik hesabının dışında tutun (hem değerden hem yatırılan tutardan) ve grafiğin üstünde "X hissesi hariç" notu gösterin. Kısa süreli veri eksikliğindeki mevcut boşluk davranışını koruyun. Bu senaryo için bir sunucu testi ekleyin.

### 6.2 Para değerleri ondalıklı sayı (REAL) olarak tutuluyor

Fiyat, adet ve komisyon SQLite'ta `REAL` (kayan nokta) olarak saklanıyor. Kodda tolerans payları var ve kişisel kullanım için pratikte sorun çıkarmaz. Ancak çok sayıda işlemde kuruş düzeyinde yuvarlama farkları görülebilir. İleride kuruş bazında tamsayı veya ondalık kütüphanesi düşünülebilir.

### 6.3 Mobil yayın öncesi yapılandırma

- `capacitor.config.ts` içinde `appId` hâlâ şablondaki `io.ionic.starter`. Mağazaya çıkmadan önce benzersiz bir kimlikle değiştirilmeli.
- Android/iOS platform klasörleri henüz eklenmemiş.
- Mobilde `/api` göreli adresleri çalışmaz. Uygulama içinde sunucunun tam adresinin yapılandırılması gerekecek.

### 6.4 Küçük güvenlik ve sağlamlık notları

- **Oturum anahtarı `localStorage`'da** tutuluyor. Yaygın bir yöntem, ancak olası bir XSS açığında anahtar çalınabilir. Mevcut kodda tehlikeli HTML ekleme görülmedi.
- **`POST /api/ipo-scan`**: Giriş yapmış her kullanıcı dış siteyi taramayı elle tetikleyebiliyor. Çok kullanıcılı yayında bu uç yalnızca yöneticiye açık olmalı veya hız sınırı eklenmeli.
- **Hız sınırı bellekte** tutuluyor. Sunucu yeniden başlayınca sıfırlanır. Ters vekil arkasında Express'in `trust proxy` ayarı yapılmazsa tüm kullanıcılar aynı IP gibi görünür.
- **Eski uyumluluk adresleri** (`/api/portfolio/...`, `/api/data/...`) hâlâ açık. Frontend yeni adreslere tamamen geçtiyse kaldırılabilir.

### 6.5 Kod düzeni

- `server/index.js` (407 satır) kimlik doğrulama, rotalar, cron ve statik dosya sunumunu bir arada tutuyor. Rotaları ayrı dosyalara (`routes/auth.js` vb.) bölmek okunabilirliği artırır.
- `ledger.js` ve rota tanımlarının bir kısmı çok sıkıştırılmış, tek satırlık yazılmış. Biçimlendirici (Prettier) kullanmak bakımı kolaylaştırır.
- Emtia sembol listesi hem `src/services/priceService.ts` hem `server/market.js` içinde ayrı ayrı tanımlı. Tek yerde tutulmazsa ileride birbirinden kopabilir.

---

## 7. Çalıştırma (README'den özet)

İlk kurulum:

```sh
npm ci
npm --prefix server ci
```

Geliştirme için iki terminal:

```sh
npm --prefix server start
```

```sh
npm run dev
```

Arayüz: http://localhost:5173. API: 127.0.0.1:3001.

Doğrulama komutları:

```sh
npm run build
npm run lint
npm run test.unit -- --run
npm run test.server
npm run test.e2e
```

---

## 8. Önerilen Sonraki Adımlar

1. **Bölünme olan hisselerin performans grafiğini boşaltmasını düzeltin** ve bunu yakalayan bir test ekleyin (bkz. 6.1).
2. Mobil yayın düşünülüyorsa `appId`'yi değiştirin, platformları ekleyin ve API adresini yapılandırın (bkz. 6.3).
3. Uygulama açılış süresini kısaltmak için sayfaları ayrı parçalara bölün (lazy loading) (bkz. 5.2).
4. İsteğe bağlı: `server/index.js`'i bölün, Prettier ekleyin, emtia listesini ortaklaştırın.

~~Tüm çalışmayı commit edip GitHub'a gönderin~~ ve ~~testleri çalıştırın~~: İkisi de tamamlandı.
