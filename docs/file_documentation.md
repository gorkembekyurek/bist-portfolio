# BİST Portföy – Dosya Bazlı Dokümantasyon

Bu belge projedeki her kaynak dosyayı detaylı şekilde açıklar.

---

## Frontend Dosyaları

### Giriş Noktaları

#### [index.html](file:///c:/Users/User/Desktop/borsa/bist-portfolio/index.html)
- **Amaç**: SPA giriş noktası HTML dosyası
- **İçerik**: React uygulamasını bağlayan `<div id="root">` ve `main.tsx` script referansı
- **Meta**: SEO meta etiketleri, viewport, favicon tanımları

#### [src/main.tsx](file:///c:/Users/User/Desktop/borsa/bist-portfolio/src/main.tsx)
- **Amaç**: React DOM render giriş noktası
- **İçerik**: `App` bileşenini `#root` elementine render eder
- **Bağımlılıklar**: `react-dom`, `App.tsx`

#### [src/App.tsx](file:///c:/Users/User/Desktop/borsa/bist-portfolio/src/App.tsx)
- **Amaç**: Ana uygulama bileşeni, routing ve auth guard
- **İçerik**:
  - `IonApp` + `IonReactRouter` ile Ionic tab navigasyonu
  - 4 ana tab: Portföy, Arama, Takip Listesi, Ayarlar
  - Auth guard: Giriş yapılmamışsa tüm route'lar `/login`'e yönlendirir
  - `AuthProvider`, `AppSettingsProvider` context sarmalayıcıları
  - `AlertMonitor` global alarm bileşeni
- **Route'lar**:
  - `/portfolio` → PortfolioPage
  - `/portfolio/transactions` → TransactionsPage
  - `/portfolio/performance` → PerformancePage
  - `/search` → SearchPage
  - `/stock/:symbol` → StockDetailPage
  - `/watchlist` → WatchlistPage
  - `/settings` → SettingsPage
  - `/settings/app` → AppSettingsPage
  - `/settings/profile` → ProfileSettingsPage
  - `/holding/edit/:symbol` → EditHoldingPage
  - `/login` → LoginPage

---

### Veri Modelleri (src/models/)

#### [Alert.ts](file:///c:/Users/User/Desktop/borsa/bist-portfolio/src/models/Alert.ts)
- **Amaç**: Fiyat alarmı TypeScript tipi
- **İçerik**:
  ```typescript
  interface Alert {
    id: number;
    symbol: string;
    targetPrice: number;
    condition: 'above' | 'below';
    enabled: boolean;
    fired: boolean;
    version: number;
    createdAt: string;
  }
  ```

#### [Holding.ts](file:///c:/Users/User/Desktop/borsa/bist-portfolio/src/models/Holding.ts)
- **Amaç**: Pozisyon/portföy veri tipi
- **İçerik**:
  ```typescript
  interface Holding {
    symbol: string;
    quantity: number;
    avgCost: number;      // Ağırlıklı ortalama maliyet
    totalCost: number;    // Toplam maliyet
    realizedPnl: number;  // Gerçekleşen K/Z
  }
  ```

#### [Transaction.ts](file:///c:/Users/User/Desktop/borsa/bist-portfolio/src/models/Transaction.ts)
- **Amaç**: İşlem kaydı tipi
- **İçerik**:
  ```typescript
  interface Transaction {
    id: number;
    symbol: string;
    type: 'buy' | 'sell' | 'opening';
    quantity: number;
    price: number;
    commission: number;
    date: string;         // YYYY-MM-DD
    createdAt: string;
  }
  ```

---

### Servisler (src/services/)

#### [api.ts](file:///c:/Users/User/Desktop/borsa/bist-portfolio/src/services/api.ts)
- **Amaç**: Merkezi HTTP istek wrapper'ı
- **İçerik**: `apiFetch()` fonksiyonu – tüm isteklere JWT `Authorization: Bearer` header'ı ekler
- **Özellikler**: 401 yanıtında otomatik logout tetikleme, JSON parse

#### [authService.ts](file:///c:/Users/User/Desktop/borsa/bist-portfolio/src/services/authService.ts)
- **Amaç**: Kimlik doğrulama servisi
- **Fonksiyonlar**:
  - `register(email, password)` – Yeni hesap oluşturma
  - `login(email, password)` – E-posta/şifre ile giriş
  - `googleLogin(credential)` – Google OAuth token ile giriş
  - `changePassword(currentPassword, newPassword)` – Şifre değiştirme
  - `getToken()` / `setToken()` / `removeToken()` – localStorage token yönetimi
  - `isAuthenticated()` – Token varlık kontrolü
  - `getUserEmail()` – Token'dan e-posta çözme

#### [priceService.ts](file:///c:/Users/User/Desktop/borsa/bist-portfolio/src/services/priceService.ts)
- **Amaç**: Fiyat veri servisi
- **Fonksiyonlar**:
  - `fetchPrices(symbols)` – Canlı fiyat çekme (önbellekli, 15sn TTL)
  - `fetchPriceHistory(symbol, range)` – Tarihsel fiyat verisi
  - `mapSymbol(symbol)` – BIST sembolünü sağlayıcı formatına eşleme (`.IS` soneki)
- **Özellikler**: İstek birleştirme (batch), önbellek, hata toleransı

#### [portfolioStorage.ts](file:///c:/Users/User/Desktop/borsa/bist-portfolio/src/services/portfolioStorage.ts)
- **Amaç**: Portföy API çağrıları
- **Fonksiyonlar**:
  - `getPositions()` – Açık pozisyonları getir
  - `getPortfolio()` – Portföy bilgisi
  - `updatePortfolioName(id, name)` – Portföy adını güncelle

#### [alertEngine.ts](file:///c:/Users/User/Desktop/borsa/bist-portfolio/src/services/alertEngine.ts)
- **Amaç**: Fiyat alarmı kontrol motoru
- **Fonksiyonlar**:
  - `startAlertLoop(onFire)` – ~60sn aralıklı alarm kontrol döngüsü
  - `stopAlertLoop()` – Döngüyü durdur
  - `checkAlerts()` – Tüm aktif alarmları fiyatlarla karşılaştır
- **Özellikler**: Çoklu sekme koruması (`POST /fire` atomik), bildirim callback

#### [alertStorage.ts](file:///c:/Users/User/Desktop/borsa/bist-portfolio/src/services/alertStorage.ts)
- **Amaç**: Alarm CRUD API çağrıları
- **Fonksiyonlar**: `getAlerts()`, `createAlert()`, `updateAlert()`, `deleteAlert()`, `fireAlert()`

#### [csv.ts](file:///c:/Users/User/Desktop/borsa/bist-portfolio/src/services/csv.ts)
- **Amaç**: CSV ayrıştırma ve oluşturma
- **Fonksiyonlar**:
  - `parseCSV(text)` – CSV metnini Transaction dizisine ayrıştırma
  - `exportCSV(transactions)` – Transaction dizisini CSV metnine dönüştürme
  - `downloadCSVTemplate()` – Boş şablon indirme
- **Desteklenen formatlar**: UTF-8/BOM, `;` veya `,` ayırıcı, tırnaklı alanlar, `TR/EN` tür isimleri

#### [ipoService.ts](file:///c:/Users/User/Desktop/borsa/bist-portfolio/src/services/ipoService.ts)
- **Amaç**: Halka arz bilgileri
- **Fonksiyonlar**: `getUpcomingIPOs()` – Yaklaşan halka arzları getir

#### [watchlistStorage.ts](file:///c:/Users/User/Desktop/borsa/bist-portfolio/src/services/watchlistStorage.ts)
- **Amaç**: Takip listesi API çağrıları
- **Fonksiyonlar**: `getWatchlist()`, `addToWatchlist(symbol)`, `removeFromWatchlist(symbol)`

---

### Context'ler (src/contexts/)

#### [AuthContext.tsx](file:///c:/Users/User/Desktop/borsa/bist-portfolio/src/contexts/AuthContext.tsx)
- **Amaç**: Global kimlik doğrulama durumu yönetimi
- **Sağlanan değerler**:
  - `isAuthenticated` – Giriş durumu
  - `userEmail` – Kullanıcı e-postası
  - `login(token)` – Token kaydetme ve state güncelleme
  - `logout()` – Çıkış ve temizleme
  - `refreshToken(token)` – Token yenileme (şifre değişiminde)

#### [AppSettingsContext.tsx](file:///c:/Users/User/Desktop/borsa/bist-portfolio/src/contexts/AppSettingsContext.tsx)
- **Amaç**: Uygulama ayarları (tema, birim) yönetimi
- **Sağlanan değerler**:
  - `theme` – `light` / `dark` / `system`
  - `setTheme()` – Tema değiştirme
  - `currencyFormat` – Para birimi formatı
  - `setCurrencyFormat()` – Format değiştirme
- **Persistans**: localStorage'da kalıcı

---

### Bileşenler (src/components/)

#### [AlertMonitor.tsx](file:///c:/Users/User/Desktop/borsa/bist-portfolio/src/components/AlertMonitor.tsx)
- **Amaç**: Arka planda çalışan alarm izleme bileşeni
- **İçerik**: Auth durumuna bağlı olarak `alertEngine` döngüsünü başlatır/durdurur
- **Özellikler**: Ionic toast bildirimi ile tetiklenen alarm gösterimi

#### [StockPriceChart.tsx](file:///c:/Users/User/Desktop/borsa/bist-portfolio/src/components/StockPriceChart.tsx)
- **Amaç**: Hisse fiyat grafiği bileşeni
- **İçerik**: Canvas tabanlı mum (candlestick) ve çizgi grafik
- **Props**: `symbol`, `range`, `chartType`
- **Özellikler**: Responsive, dokunmatik etkileşim, yükleme durumu

---

### Sayfalar (src/pages/)

#### [PortfolioPage.tsx](file:///c:/Users/User/Desktop/borsa/bist-portfolio/src/pages/PortfolioPage.tsx)
- **Amaç**: Ana portföy sayfası
- **İçerik**:
  - Pozisyon listesi (sembol, adet, maliyet, güncel değer, K/Z)
  - Toplam portföy özeti
  - Yenileme (pull-to-refresh)
  - İşlem ve performans sayfalarına navigasyon
  - Hisse detaya tıklama

#### [TransactionsPage.tsx](file:///c:/Users/User/Desktop/borsa/bist-portfolio/src/pages/TransactionsPage.tsx)
- **Amaç**: İşlem geçmişi sayfası
- **İçerik**:
  - Tarih sıralı işlem listesi
  - CSV şablon indirme ve dosya yükleme
  - İşlem düzenleme ve silme (onaylı)
  - CSV dışa aktarım

#### [StockDetailPage.tsx](file:///c:/Users/User/Desktop/borsa/bist-portfolio/src/pages/StockDetailPage.tsx)
- **Amaç**: Hisse detay sayfası
- **İçerik**:
  - Canlı fiyat ve değişim bilgisi
  - Fiyat grafiği (mum/çizgi, çoklu dönem)
  - Pozisyon bilgileri (varsa)
  - Alarm yönetimi (ekleme, düzenleme, silme)
  - İşlem ekleme kısayolu
  - Takip listesine ekleme/çıkarma
  - Halka arz bilgileri

#### [WatchlistPage.tsx](file:///c:/Users/User/Desktop/borsa/bist-portfolio/src/pages/WatchlistPage.tsx)
- **Amaç**: Takip listesi sayfası
- **İçerik**:
  - Takip edilen sembollerin canlı fiyatları
  - Sembol ekleme/çıkarma
  - Hisse detaya navigasyon

#### [SearchPage.tsx](file:///c:/Users/User/Desktop/borsa/bist-portfolio/src/pages/SearchPage.tsx)
- **Amaç**: Hisse arama sayfası
- **İçerik**:
  - Metin tabanlı sembol/isim arama
  - ~120 BIST sembolü içinden filtreleme
  - Hisse detaya navigasyon

#### [PerformancePage.tsx](file:///c:/Users/User/Desktop/borsa/bist-portfolio/src/pages/PerformancePage.tsx)
- **Amaç**: Portföy performans grafiği
- **İçerik**:
  - TL bazında toplam K/Z zaman serisi grafiği
  - Dönem seçici: 30/90/365 gün, tüm zamanlar
  - Erişilebilir veri tablosu

#### [LoginPage.tsx](file:///c:/Users/User/Desktop/borsa/bist-portfolio/src/pages/LoginPage.tsx)
- **Amaç**: Giriş ve kayıt sayfası
- **İçerik**:
  - E-posta/şifre formu (giriş ve kayıt modları)
  - Google OAuth butonu
  - Form doğrulama ve hata gösterimi
  - Şifre kuralları bilgilendirmesi

#### [EditHoldingPage.tsx](file:///c:/Users/User/Desktop/borsa/bist-portfolio/src/pages/EditHoldingPage.tsx)
- **Amaç**: İşlem ekleme/düzenleme sayfası
- **İçerik**:
  - Sembol, tür (alış/satış), tarih, adet, fiyat, komisyon alanları
  - Yeni işlem oluşturma ve mevcut işlem düzenleme
  - Form doğrulama

#### [SettingsPage.tsx](file:///c:/Users/User/Desktop/borsa/bist-portfolio/src/pages/SettingsPage.tsx)
- **Amaç**: Ayarlar ana menüsü
- **İçerik**:
  - Uygulama ayarları, profil ayarları alt sayfalarına navigasyon
  - Çıkış butonu
  - Uygulama versiyonu

#### [AppSettingsPage.tsx](file:///c:/Users/User/Desktop/borsa/bist-portfolio/src/pages/AppSettingsPage.tsx)
- **Amaç**: Uygulama görünüm ayarları
- **İçerik**: Tema seçimi (açık/koyu/sistem), para birimi formatı

#### [ProfileSettingsPage.tsx](file:///c:/Users/User/Desktop/borsa/bist-portfolio/src/pages/ProfileSettingsPage.tsx)
- **Amaç**: Profil ve güvenlik ayarları
- **İçerik**:
  - E-posta gösterimi
  - Şifre değiştirme formu (mevcut şifre + yeni şifre)
  - Hesap türü bilgisi (e-posta/Google)

---

## Backend Dosyaları (server/)

#### [server/index.js](file:///c:/Users/User/Desktop/borsa/bist-portfolio/server/index.js)
- **Amaç**: Ana Express sunucusu
- **İçerik**:
  - Express app oluşturma ve middleware yapılandırması
  - JWT auth middleware (`authenticateToken`)
  - Rate limiting (auth uç noktaları: 5 req/min)
  - Tüm REST API route tanımları
  - Üretimde statik dosya sunumu ve SPA fallback
  - CORS yapılandırması
  - Eski API uyumluluk route'ları
  - Kullanıcı kayıt/giriş/Google OAuth endpointleri
  - SQLite veritabanı başlatma

#### [server/ledger.js](file:///c:/Users/User/Desktop/borsa/bist-portfolio/server/ledger.js)
- **Amaç**: Muhasebe hesaplama motoru
- **İçerik**:
  - `recomputePositions(db, userId, portfolioId, symbol)` – Bir sembolün tüm işlem geçmişini tarayarak pozisyon hesaplama
  - Ağırlıklı ortalama maliyet hesaplama (alış komisyonu dahil)
  - Kısmi satış kâr/zarar hesaplama (satış komisyonu düşülür)
  - Geçmiş tarihli düzenleme/silmede pozisyon yeniden hesaplama
  - Negatif bakiye kontrolü (short selling engellemesi)
- **Önemli**: Tüm hesaplamalar SQLite transaction içinde çalışır

#### [server/records.js](file:///c:/Users/User/Desktop/borsa/bist-portfolio/server/records.js)
- **Amaç**: Veritabanı şema ve CRUD operasyonları
- **İçerik**:
  - `initDB(db)` – Tablo oluşturma ve migration
  - `ensurePortfolio(db, userId)` – Varsayılan portföy oluşturma
  - Transaction CRUD: `insertTransaction`, `updateTransaction`, `deleteTransaction`
  - Position CRUD: `upsertPosition`, `deletePosition`
  - Alert CRUD: `insertAlert`, `updateAlert`, `deleteAlert`, `fireAlert`
  - Watchlist CRUD: `addWatchlistItem`, `removeWatchlistItem`
  - CSV import: `importTransactions` (atomik, mükerrer tespitli)
  - Eski veri göçü: `migrateUserData`, `migrateAlerts`, `migrateWatchlist`

#### [server/market.js](file:///c:/Users/User/Desktop/borsa/bist-portfolio/server/market.js)
- **Amaç**: Piyasa veri proxy'si
- **İçerik**:
  - Dış fiyat sağlayıcılarından veri çekme (Yahoo Finance API)
  - Fiyat önbellekleme
  - Emtia fiyatlarında USD→TRY dönüşümü
  - BIST sembol eşleme (`.IS` soneki)
  - Tarihsel fiyat verisi çekme

#### [server/ipoScraper.js](file:///c:/Users/User/Desktop/borsa/bist-portfolio/server/ipoScraper.js)
- **Amaç**: KAP halka arz scraper
- **İçerik**:
  - KAP (Kamuyu Aydınlatma Platformu) web sitesinden halka arz bilgisi çekme
  - Yaklaşan halka arz listesi
  - HTML parse ve veri çıkarma

#### [server/migrate-records.js](file:///c:/Users/User/Desktop/borsa/bist-portfolio/server/migrate-records.js)
- **Amaç**: v1→v2 toplu veri göçü scripti
- **İçerik**:
  - Eski tablo yapısından yeni yapıya geçiş
  - SQLite yedek alma
  - Atomik migration (hata varsa geri alınır)
  - Mevcut işlem ve veritabanı bütünlüğü doğrulama
- **Kullanım**: `npm --prefix server run migrate`

---

## Yapılandırma Dosyaları

#### [vite.config.ts](file:///c:/Users/User/Desktop/borsa/bist-portfolio/vite.config.ts)
- **Amaç**: Vite build yapılandırması
- **İçerik**:
  - React plugin
  - Legacy browser desteği (@vitejs/plugin-legacy)
  - `/api` proxy → `http://127.0.0.1:3001` (geliştirmede)
  - Test yapılandırması (jsdom, vitest)

#### [capacitor.config.ts](file:///c:/Users/User/Desktop/borsa/bist-portfolio/capacitor.config.ts)
- **Amaç**: Capacitor mobil uygulama yapılandırması
- **İçerik**: `appId`, `appName`, `webDir: dist`

#### [tsconfig.json](file:///c:/Users/User/Desktop/borsa/bist-portfolio/tsconfig.json)
- **Amaç**: TypeScript derleyici yapılandırması

#### [eslint.config.js](file:///c:/Users/User/Desktop/borsa/bist-portfolio/eslint.config.js)
- **Amaç**: ESLint 9 flat config
- **İçerik**: React, React Hooks, TypeScript kuralları

#### [.env.example](file:///c:/Users/User/Desktop/borsa/bist-portfolio/.env.example)
- **Amaç**: Örnek ortam değişkenleri dosyası
- **İçerik**: `VITE_GOOGLE_CLIENT_ID`, `JWT_SECRET`, `HOST`, `PORT`, `CORS_ORIGINS` tanımları

#### [.gitignore](file:///c:/Users/User/Desktop/borsa/bist-portfolio/.gitignore)
- **Amaç**: Git izleme dışı dosya listesi
- **İçerik**: `node_modules`, `dist`, `.env`, `.jwt-secret`, `portfolio.db*`, `backups/`

---

## Test Dosyaları

| Dosya | Tür | Kapsam |
|---|---|---|
| [src/App.test.tsx](file:///c:/Users/User/Desktop/borsa/bist-portfolio/src/App.test.tsx) | Unit (Vitest) | Uygulama render testi |
| [src/services/csv.test.ts](file:///c:/Users/User/Desktop/borsa/bist-portfolio/src/services/csv.test.ts) | Unit (Vitest) | CSV ayrıştırma testleri |
| [src/services/priceService.test.ts](file:///c:/Users/User/Desktop/borsa/bist-portfolio/src/services/priceService.test.ts) | Unit (Vitest) | Fiyat servisi testleri |
| [server/api.test.js](file:///c:/Users/User/Desktop/borsa/bist-portfolio/server/api.test.js) | Entegrasyon (Jest) | HTTP API testleri |
| [server/ledger.test.js](file:///c:/Users/User/Desktop/borsa/bist-portfolio/server/ledger.test.js) | Unit (Jest) | Muhasebe hesaplama testleri |
| [server/records.test.js](file:///c:/Users/User/Desktop/borsa/bist-portfolio/server/records.test.js) | Unit (Jest) | Kayıt CRUD testleri |
| [scripts/e2e.cjs](file:///c:/Users/User/Desktop/borsa/bist-portfolio/scripts/e2e.cjs) | E2E Runner | Cypress test başlatıcı |
| [cypress/](file:///c:/Users/User/Desktop/borsa/bist-portfolio/cypress) | E2E (Cypress) | Tarayıcı testleri |
