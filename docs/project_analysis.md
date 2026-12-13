# BİST Portföy – Proje Analiz Raporu

## 1. Genel Bakış

**BİST Portföy**, Borsa İstanbul'da işlem gören hisse senetlerini takip etmek için geliştirilmiş kişisel bir portföy yönetim uygulamasıdır. React/Ionic/TypeScript tabanlı modern bir SPA arayüzü, Express.js REST API'si ve SQLite veritabanı ile çalışır.

> [!NOTE]
> Proje hem web tarayıcısında hem de Capacitor üzerinden mobil uygulama olarak çalışabilecek şekilde yapılandırılmıştır.

---

## 2. Teknoloji Yığını

| Katman | Teknoloji | Versiyon |
|---|---|---|
| **Frontend Framework** | React | 19.0.0 |
| **UI Framework** | Ionic React | ^8.5.0 |
| **Dil** | TypeScript | ~5.9.0 |
| **Build Tool** | Vite | ^5.0.0 |
| **Router** | React Router v5 | ^5.3.4 |
| **Mobil** | Capacitor | 8.1.0 |
| **Backend** | Express.js (Node.js 22) | — |
| **Veritabanı** | SQLite (better-sqlite3) | — |
| **Kimlik Doğrulama** | JWT + bcrypt + Google OAuth | — |
| **Test** | Vitest (unit), Cypress (e2e), Jest (server) | — |
| **Lint** | ESLint 9 + typescript-eslint | — |

---

## 3. Proje Yapısı

```
bist-portfolio/
├── index.html                  # SPA giriş noktası
├── vite.config.ts              # Vite yapılandırması (proxy, legacy)
├── capacitor.config.ts         # Capacitor mobil yapılandırması
├── package.json                # Frontend bağımlılıkları
├── tsconfig.json               # TypeScript yapılandırması
│
├── src/
│   ├── main.tsx                # React DOM render giriş noktası
│   ├── App.tsx                 # Ana routing, auth guard, tab yapısı
│   ├── App.test.tsx            # Uygulama render testi
│   │
│   ├── models/                 # TypeScript veri modelleri
│   │   ├── Alert.ts            # Fiyat alarmı tipi
│   │   ├── Holding.ts          # Pozisyon/portföy tipi
│   │   └── Transaction.ts      # İşlem kaydı tipi
│   │
│   ├── services/               # İş mantığı ve API servisleri
│   │   ├── api.ts              # Merkezi fetch wrapper (JWT enjeksiyonu)
│   │   ├── authService.ts      # Kayıt, giriş, Google OAuth, token yönetimi
│   │   ├── priceService.ts     # Fiyat sağlayıcı (önbellek + sembol eşleme)
│   │   ├── portfolioStorage.ts # Pozisyon ve portföy API çağrıları
│   │   ├── alertEngine.ts      # Alarm kontrol döngüsü
│   │   ├── alertStorage.ts     # Alarm CRUD API çağrıları
│   │   ├── csv.ts              # CSV ayrıştırma ve dışa aktarım
│   │   ├── ipoService.ts       # Halka arz verileri
│   │   └── watchlistStorage.ts # Takip listesi API çağrıları
│   │
│   ├── contexts/               # React Context'ler
│   │   ├── AuthContext.tsx      # Oturum durumu ve token yönetimi
│   │   └── AppSettingsContext.tsx # Uygulama tema ve birim ayarları
│   │
│   ├── components/             # Yeniden kullanılabilir bileşenler
│   │   ├── AlertMonitor.tsx    # Global alarm izleme bileşeni
│   │   ├── StockPriceChart.tsx # Mum/çizgi grafik bileşeni
│   │   └── StockPriceChart.css
│   │
│   ├── pages/                  # Sayfa bileşenleri
│   │   ├── PortfolioPage.tsx   # Ana portföy sayfası
│   │   ├── TransactionsPage.tsx # İşlem geçmişi sayfası
│   │   ├── StockDetailPage.tsx  # Hisse detay + alarm + işlem
│   │   ├── WatchlistPage.tsx    # Takip listesi
│   │   ├── SearchPage.tsx       # Hisse arama
│   │   ├── PerformancePage.tsx  # Performans grafiği
│   │   ├── LoginPage.tsx        # Giriş/kayıt sayfası
│   │   ├── EditHoldingPage.tsx  # İşlem düzenleme sayfası
│   │   ├── SettingsPage.tsx     # Ayarlar menüsü
│   │   ├── AppSettingsPage.tsx  # Tema/görünüm ayarları
│   │   └── ProfileSettingsPage.tsx # Profil ve şifre yönetimi
│   │
│   ├── data/
│   │   └── symbols.ts          # BIST sembol sabit listesi (~120 hisse)
│   │
│   └── theme/
│       └── variables.css       # Ionic tema değişkenleri
│
├── server/                     # Express.js backend
│   ├── index.js                # Ana sunucu: Express app, tüm route'lar, auth middleware
│   ├── ledger.js               # Muhasebe motoru: maliyet hesaplama, pozisyon türetme
│   ├── records.js              # SQLite şema, migration, CRUD operasyonları
│   ├── market.js               # Fiyat sağlayıcı proxy (Yahoo Finance vb.)
│   ├── ipoScraper.js           # KAP halka arz scraper
│   ├── migrate-records.js      # v1→v2 veri göçü script'i
│   ├── package.json            # Server bağımlılıkları
│   ├── portfolio.db            # SQLite veritabanı dosyası
│   ├── .jwt-secret             # Kalıcı JWT gizli anahtarı
│   ├── api.test.js             # API entegrasyon testleri
│   ├── ledger.test.js          # Muhasebe motor testleri
│   └── records.test.js         # Kayıt CRUD testleri
│
├── scripts/
│   └── e2e.cjs                 # E2E test runner
│
├── cypress/                    # Cypress E2E test dosyaları
├── public/                     # Statik dosyalar
└── dist/                       # Üretim build çıktısı
```

---

## 4. Mimari Yapı

```mermaid
graph TB
    subgraph "Frontend - React/Ionic"
        A[App.tsx - Router] --> B[Pages]
        A --> C[AuthContext]
        A --> D[AppSettingsContext]
        A --> E[AlertMonitor]
        B --> F[Services]
        F --> G[api.ts - Fetch Wrapper]
    end

    subgraph "Backend - Express.js"
        H[index.js - Routes & Auth]
        H --> I[ledger.js - Hesaplama]
        H --> J[records.js - CRUD]
        H --> K[market.js - Fiyat Proxy]
        H --> L[ipoScraper.js - KAP]
    end

    subgraph "Veri Katmanı"
        M[(SQLite - portfolio.db)]
    end

    G -->|"/api/*" Proxy| H
    J --> M
    I --> J
```

### 4.1 Frontend Mimarisi

- **Tab-based Navigation**: Ionic tab yapısı ile Portföy, Arama, Takip Listesi ve Ayarlar ana sekmeleri
- **Auth Guard**: Giriş yapılmamışsa tüm route'lar `/login`'e yönlendirilir
- **Context Pattern**: `AuthContext` (JWT token, kullanıcı durumu) ve `AppSettingsContext` (tema, birim) global state yönetimi
- **Service Layer**: Tüm API çağrıları service dosyalarında merkezileştirilmiş, `api.ts` JWT token enjeksiyonu sağlar
- **AlertMonitor**: Uygulama açıkken ~1 dakikada bir fiyat alarmlarını kontrol eden arka plan bileşeni

### 4.2 Backend Mimarisi

- **Monolitik Express**: Tek `index.js` dosyasında tüm route'lar, middleware'ler ve auth
- **Muhasebe Motoru (ledger.js)**: FIFO/ağırlıklı ortalama maliyet hesaplama, kısmi satış kâr/zarar, açık pozisyon türetme
- **Kayıt Yönetimi (records.js)**: SQLite şema oluşturma, migration, atomik CRUD, CSV toplu içe aktarım
- **Fiyat Proxy (market.js)**: Dış sağlayıcılardan fiyat çekme, önbellekleme, emtia USD→TRY dönüşümü
- **JWT Auth**: bcrypt şifre hash, 7 günlük JWT token, Google OAuth desteği, `iat`-based oturum iptali

### 4.3 Veritabanı Şeması

| Tablo | Açıklama |
|---|---|
| `users` | Kullanıcı hesapları (e-posta, bcrypt hash, Google ID) |
| `portfolios` | Kullanıcı başına varsayılan portföy |
| `portfolio_transactions` | Alış/satış/açılış işlem kayıtları |
| `portfolio_positions` | Sembol bazında hesaplanmış pozisyonlar |
| `price_alerts` | Fiyat alarmları (üst/alt eşik, tetiklenme durumu) |
| `watchlist_items` | Takip listesi kayıtları |
| `portfolio_migrations` | Eski veri göçü yedekleri |
| `record_migrations` | Alarm/takip göçü yedekleri |

---

## 5. Temel Özellikler

### 5.1 Portföy Yönetimi
- Hisse alış/satış/açılış işlemleri ekleme, düzenleme, silme
- Ağırlıklı ortalama maliyet hesaplama (komisyon dahil)
- Kısmi satışta gerçekleşen kâr/zarar ayrıştırma
- Pozisyon bakiyesi otomatik türetme (eldeki adetten fazla satış engeli)

### 5.2 CSV İçe/Dışa Aktarım
- UTF-8 CSV dosyası ile toplu işlem ekleme
- Şablon indirme, önizleme, atomik aktarım (hata varsa tamamı geri alınır)
- Mükerrer işlem tespiti ve atlama
- CSV dışa aktarım desteği
- Maks. 1 MB / 2000 işlem limiti

### 5.3 Performans Grafiği
- TL bazında toplam kâr/zarar zaman serisi grafiği
- 30/90/365 gün ve tüm dönem filtreleri
- Günlük fiyatlardan hesaplanan portföy değeri

### 5.4 Fiyat Alarmları
- Üst ve alt fiyat eşiği tanımlama
- ~1 dakikalık kontrol döngüsü (uygulama açıkken)
- Atomik tetikleme (çoklu sekme koruması)
- Bildirim gösterimi

### 5.5 Takip Listesi
- Hisse sembolü ekleme/çıkarma
- Canlı fiyat ve değişim gösterimi

### 5.6 Hisse Arama ve Detay
- ~120 BIST sembolü içinden arama
- Fiyat grafiği (mum/çizgi)
- Halka arz bilgileri
- İşlem geçmişi ve alarm yönetimi

### 5.7 Kimlik Doğrulama
- E-posta/şifre ile kayıt ve giriş
- Google OAuth ile giriş
- JWT tabanlı oturum (7 gün geçerli)
- Şifre değiştirme (diğer oturumları iptal eder)
- Şifre kuralları: min 8 karakter, max 72 UTF-8 bayt

### 5.8 Ayarlar
- Tema (açık/koyu/sistem)
- Para birimi formatı
- Profil yönetimi

---

## 6. API Uç Noktaları

### Auth
| Metod | Yol | Açıklama |
|---|---|---|
| POST | `/api/auth/register` | E-posta/şifre ile kayıt |
| POST | `/api/auth/login` | E-posta/şifre ile giriş |
| POST | `/api/auth/google` | Google OAuth ile giriş |
| POST | `/api/auth/change-password` | Şifre değiştirme |

### Portföy
| Metod | Yol | Açıklama |
|---|---|---|
| GET | `/api/portfolios` | Varsayılan portföy bilgisi |
| PATCH | `/api/portfolios/:id` | Portföy adını güncelle |
| GET | `/api/positions` | Açık pozisyonlar |

### İşlemler
| Metod | Yol | Açıklama |
|---|---|---|
| GET | `/api/transactions` | İşlem listesi |
| GET | `/api/transactions/:id` | Tekil işlem |
| POST | `/api/transactions` | Yeni işlem ekle |
| PUT | `/api/transactions/:id` | İşlem güncelle |
| DELETE | `/api/transactions/:id` | İşlem sil |
| POST | `/api/transactions/import` | CSV toplu ekleme |

### Alarmlar
| Metod | Yol | Açıklama |
|---|---|---|
| GET | `/api/alerts` | Alarm listesi |
| POST | `/api/alerts` | Yeni alarm |
| GET | `/api/alerts/:id` | Tekil alarm |
| PATCH | `/api/alerts/:id` | Alarm güncelle |
| DELETE | `/api/alerts/:id` | Alarm sil |
| POST | `/api/alerts/:id/fire` | Alarmı tetikle |

### Takip Listesi
| Metod | Yol | Açıklama |
|---|---|---|
| GET | `/api/watchlist` | Takip listesi |
| POST | `/api/watchlist` | Sembol ekle |
| DELETE | `/api/watchlist/:symbol` | Sembol çıkar |

### Piyasa Verileri
| Metod | Yol | Açıklama |
|---|---|---|
| GET | `/api/prices` | Canlı fiyatlar |
| GET | `/api/prices/history` | Tarihsel fiyatlar |
| GET | `/api/ipo/upcoming` | Yaklaşan halka arzlar |

---

## 7. Veri Akışı

```mermaid
sequenceDiagram
    participant U as Kullanıcı
    participant F as Frontend (React)
    participant A as API (Express)
    participant L as Ledger (Hesaplama)
    participant DB as SQLite

    U->>F: İşlem ekle (alış/satış)
    F->>A: POST /api/transactions
    A->>L: processTransaction()
    L->>DB: INSERT transaction
    L->>L: Maliyet/Pozisyon hesapla
    L->>DB: UPSERT position
    L-->>A: {transaction, position}
    A-->>F: 201 Created
    F-->>U: Güncellenen portföy
```

---

## 8. Güvenlik Özellikleri

- **JWT Token**: 7 gün geçerli, `iat` tabanlı iptal mekanizması
- **bcrypt**: Şifre hash'leme (salt rounds: varsayılan)
- **Kullanıcı İzolasyonu**: Tüm sorgular `user_id` filtrelemesi ile
- **Yabancı Anahtar**: Farklı kullanıcıların verileri birbirine bağlanamaz
- **Rate Limiting**: Kimlik doğrulama uç noktaları (5 istek/dakika)
- **CORS**: Yapılandırılabilir origin listesi
- **Input Validation**: İşlem tutarları, tarihler, semboller doğrulanır
- **Atomik İşlemler**: SQLite transaction ile veri tutarlılığı

---

## 9. Geliştirme ve Test

### Çalıştırma
```sh
# Kurulum
npm ci
npm --prefix server ci

# Geliştirme (2 terminal)
npm --prefix server start    # API sunucusu (127.0.0.1:3001)
npm run dev                  # Vite dev server (localhost:5173)
```

### Test Komutları
```sh
npm run build               # TypeScript + Vite üretim build
npm run lint                # ESLint
npm run test.unit -- --run  # Vitest birim testleri
npm run test.server         # Server testleri (Jest)
npm run test.e2e            # Cypress E2E testleri
```

### Ortam Değişkenleri (.env)
| Değişken | Açıklama |
|---|---|
| `VITE_GOOGLE_CLIENT_ID` | Google OAuth istemci kimliği |
| `JWT_SECRET` | JWT imzalama gizli anahtarı (üretimde zorunlu) |
| `HOST` | Sunucu dinleme adresi |
| `PORT` | Sunucu portu (varsayılan: 3001) |
| `CORS_ORIGINS` | İzin verilen origin'ler |
| `NODE_ENV` | Ortam (production/development) |

---

## 10. Veri Sınırlamaları

> [!WARNING]
> - Fiyatlar dış sağlayıcıdan gelir; erişim hatası veya gecikme olabilir
> - Bölünme/sermaye artırımı otomatik düzeltilmez
> - Push bildirimi yoktur (yalnızca uygulama açıkken)
> - Temettü, vergi ve enflasyon hesaba dahil değildir
> - Emtia fiyatları yaklaşık değerlerdir (vadeli işlem + USD/TRY)
