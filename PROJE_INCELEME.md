# BİST Portföy: Proje İnceleme Raporu

> İnceleme tarihi: 13 Aralık 2026
> Kapsam: Proje klasöründeki mevcut kodun tamamı (frontend, sunucu, testler, yapılandırma ve Git durumu).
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
| Testler | Vitest (birim), `node --test` (sunucu), Cypress (uçtan uca) |
| Kod büyüklüğü | Yaklaşık 5.200 satır (testler dahil) |
| Git | **Tek commit var ("Initial commit", 17 Şubat 2026). Uygulamanın neredeyse tamamı henüz commit edilmemiş.** |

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

## 5. Dikkat Edilmesi Gereken Noktalar

Önem sırasına göre listelenmiştir. Bunlar kod okunarak çıkarılmıştır. Uygulama bu inceleme sırasında çalıştırılmadı.

### 5.1 Çok önemli: Kodun büyük kısmı Git'te değil

Git'te yalnızca Ionic şablonunun ilk hali var. **62 yeni dosya** (sunucunun tamamı, sayfaların çoğu, servisler, belgeler) ve 13 değiştirilmiş dosya henüz commit edilmemiş. Bilgisayara bir şey olursa bu çalışma kaybolur. Diğer bilgisayarlardan da erişilemez.

**Öneri:** Hemen commit edip GitHub'a gönderin. `.gitignore` zaten `.env`, `server/.jwt-secret`, veritabanı dosyalarını ve yedekleri dışarıda tutacak şekilde güncellenmiş. Gönderimden önce yine de `git status` ile kontrol edin.

### 5.2 Performans grafiği tek sembol yüzünden tamamen boş kalabilir

`server/market.js` içindeki `buildPerformance`, herhangi bir gün için **tek bir sembolün** fiyatı eksikse o günün toplam değerini ve K/Z'sini `null` yapıyor. Bölünme bulunan semboller için fiyat listesi bilerek boş bırakıldığından, böyle bir hisse portföyde tutulduğu sürece **grafiğin tamamı boş** görünür. Yahoo'dan tek bir sembolün verisi gelmediğinde de aynısı olur. README'deki "bu sembol grafikten dışarıda bırakılır" ifadesi bu davranışla örtüşmüyor.

**Öneri:** Ya sorunlu sembolü toplam hesaptan gerçekten çıkarın ve kullanıcıya bunu belirtin, ya da README'yi mevcut davranışa göre düzeltin.

### 5.3 Para değerleri ondalıklı sayı (REAL) olarak tutuluyor

Fiyat, adet ve komisyon SQLite'ta `REAL` (kayan nokta) olarak saklanıyor. Kodda tolerans payları var ve kişisel kullanım için pratikte sorun çıkarmaz. Ancak çok sayıda işlemde kuruş düzeyinde yuvarlama farkları görülebilir. İleride kuruş bazında tamsayı veya ondalık kütüphanesi düşünülebilir.

### 5.4 Mobil yayın öncesi yapılandırma

- `capacitor.config.ts` içinde `appId` hâlâ şablondaki `io.ionic.starter`. Mağazaya çıkmadan önce benzersiz bir kimlikle değiştirilmeli.
- Android/iOS platform klasörleri henüz eklenmemiş.
- Mobilde `/api` göreli adresleri çalışmaz. Uygulama içinde sunucunun tam adresinin yapılandırılması gerekecek.

### 5.5 Küçük güvenlik ve sağlamlık notları

- **Oturum anahtarı `localStorage`'da** tutuluyor. Yaygın bir yöntem, ancak olası bir XSS açığında anahtar çalınabilir. Mevcut kodda tehlikeli HTML ekleme görülmedi.
- **`POST /api/ipo-scan`**: Giriş yapmış her kullanıcı dış siteyi taramayı elle tetikleyebiliyor. Çok kullanıcılı yayında bu uç yalnızca yöneticiye açık olmalı veya hız sınırı eklenmeli.
- **Hız sınırı bellekte** tutuluyor. Sunucu yeniden başlayınca sıfırlanır. Ters vekil arkasında Express'in `trust proxy` ayarı yapılmazsa tüm kullanıcılar aynı IP gibi görünür.
- **Eski uyumluluk adresleri** (`/api/portfolio/...`, `/api/data/...`) hâlâ açık. Frontend yeni adreslere tamamen geçtiyse kaldırılabilir.

### 5.6 Kod düzeni

- `server/index.js` (407 satır) kimlik doğrulama, rotalar, cron ve statik dosya sunumunu bir arada tutuyor. Rotaları ayrı dosyalara (`routes/auth.js` vb.) bölmek okunabilirliği artırır.
- `ledger.js` ve rota tanımlarının bir kısmı çok sıkıştırılmış, tek satırlık yazılmış. Biçimlendirici (Prettier) kullanmak bakımı kolaylaştırır.
- Emtia sembol listesi hem `src/services/priceService.ts` hem `server/market.js` içinde ayrı ayrı tanımlı. Tek yerde tutulmazsa ileride birbirinden kopabilir.

---

## 6. Çalıştırma (README'den özet)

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

## 7. Önerilen Sonraki Adımlar

1. **Tüm çalışmayı commit edip GitHub'a gönderin** (bkz. 5.1).
2. Test komutlarını çalıştırıp hepsinin geçtiğini doğrulayın.
3. Performans grafiğindeki eksik fiyat davranışını düzeltin veya belgeleyin (bkz. 5.2).
4. Mobil yayın düşünülüyorsa `appId`'yi değiştirin, platformları ekleyin ve API adresini yapılandırın.
5. İsteğe bağlı: `server/index.js`'i bölün, Prettier ekleyin, emtia listesini ortaklaştırın.
