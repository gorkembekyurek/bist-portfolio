# BİST Portföy – Veritabanı Şema Dokümantasyonu

Bu belge projenin SQLite veritabanı şemasını, tablo ilişkilerini ve veri göçü süreçlerini açıklar.

---

## Genel Bilgiler

| Özellik | Değer |
|---|---|
| **Veritabanı** | SQLite (better-sqlite3) |
| **Dosya** | `server/portfolio.db` |
| **Mod** | WAL (Write-Ahead Logging) |
| **Yabancı Anahtarlar** | `PRAGMA foreign_keys = ON` |
| **Bütünlük** | `PRAGMA integrity_check` migration sonrası çalışır |

---

## Entity-Relationship Diyagramı

```mermaid
erDiagram
    users ||--o{ portfolios : "has"
    users ||--o{ price_alerts : "owns"
    users ||--o{ watchlist_items : "tracks"
    portfolios ||--o{ portfolio_transactions : "contains"
    portfolios ||--o{ portfolio_positions : "has"
    users ||--o{ portfolio_migrations : "migrated"
    users ||--o{ record_migrations : "migrated"

    users {
        TEXT id PK "UUID"
        TEXT email UK "Benzersiz e-posta"
        TEXT password_hash "bcrypt hash"
        TEXT google_id "Google OAuth ID"
        TEXT first_name
        TEXT last_name
        INTEGER token_version "Oturum iptal sayacı"
        TEXT created_at "ISO 8601"
    }

    portfolios {
        TEXT id PK "UUID"
        TEXT user_id FK "users.id"
        TEXT name "Portföy adı"
        TEXT created_at
    }

    portfolio_transactions {
        TEXT id PK "UUID"
        TEXT portfolio_id FK "portfolios.id"
        TEXT user_id FK "users.id"
        TEXT symbol "Hisse sembolü"
        TEXT type "buy|sell|opening"
        TEXT date "YYYY-MM-DD"
        REAL quantity "Adet"
        REAL price "Birim fiyat"
        REAL fee "Komisyon"
        INTEGER sequence "Sıra numarası"
        REAL realized_pnl "Gerçekleşen K/Z"
        TEXT created_at
    }

    portfolio_positions {
        TEXT id PK "UUID"
        TEXT portfolio_id FK "portfolios.id"
        TEXT user_id FK "users.id"
        TEXT symbol UK "Benzersiz sembol"
        REAL quantity "Eldeki adet"
        REAL avg_buy_price "Ağırlıklı ortalama maliyet"
        REAL total_cost "Toplam maliyet"
        REAL realized_pnl "Toplam gerçekleşen K/Z"
        TEXT updated_at
    }

    price_alerts {
        TEXT id PK "UUID"
        TEXT user_id FK "users.id"
        TEXT type "price_target|daily_change"
        TEXT symbol "Hisse sembolü"
        TEXT direction "above|below"
        REAL target_value "Hedef değer"
        INTEGER enabled "0 veya 1"
        INTEGER fired "0 veya 1"
        INTEGER version "İyimser kilitleme"
        TEXT created_at
    }

    watchlist_items {
        TEXT id PK "UUID"
        TEXT user_id FK "users.id"
        TEXT symbol UK "Benzersiz sembol"
        TEXT created_at
    }

    portfolio_migrations {
        TEXT id PK "UUID"
        TEXT user_id FK "users.id"
        TEXT original_json "Eski JSON yedeği"
        TEXT migrated_at
    }

    record_migrations {
        TEXT id PK "UUID"
        TEXT user_id FK "users.id"
        TEXT record_type "alerts|watchlist"
        TEXT original_json "Eski JSON yedeği"
        TEXT migrated_at
    }
```

---

## Tablo Detayları

### `users`
Kullanıcı hesap bilgileri.

| Sütun | Tip | Kısıtlamalar | Açıklama |
|---|---|---|---|
| `id` | TEXT | PRIMARY KEY | UUID |
| `email` | TEXT | UNIQUE, NOT NULL | Kullanıcı e-postası |
| `password_hash` | TEXT | — | bcrypt hash (Google kullanıcılarında null) |
| `google_id` | TEXT | UNIQUE | Google OAuth kimliği |
| `first_name` | TEXT | — | Ad |
| `last_name` | TEXT | — | Soyad |
| `token_version` | INTEGER | DEFAULT 0 | Şifre değişiminde artırılır |
| `created_at` | TEXT | DEFAULT CURRENT_TIMESTAMP | Oluşturma tarihi |

> [!NOTE]
> Aynı e-posta üzerinden Google ve şifreli hesaplar otomatik birleştirilmez.

---

### `portfolios`
Kullanıcı başına varsayılan portföy. Bu sürümde her kullanıcının tek portföyü vardır.

| Sütun | Tip | Kısıtlamalar | Açıklama |
|---|---|---|---|
| `id` | TEXT | PRIMARY KEY | UUID |
| `user_id` | TEXT | FK → users.id, NOT NULL | Sahibi |
| `name` | TEXT | DEFAULT 'Portföyüm' | Portföy adı |
| `created_at` | TEXT | DEFAULT CURRENT_TIMESTAMP | Oluşturma tarihi |

---

### `portfolio_transactions`
Tekil alış/satış/açılış işlem kayıtları.

| Sütun | Tip | Kısıtlamalar | Açıklama |
|---|---|---|---|
| `id` | TEXT | PRIMARY KEY | UUID |
| `portfolio_id` | TEXT | FK → portfolios.id, NOT NULL | Ait olduğu portföy |
| `user_id` | TEXT | FK → users.id, NOT NULL | Sahibi |
| `symbol` | TEXT | NOT NULL | Hisse sembolü (örn. THYAO) |
| `type` | TEXT | CHECK(type IN ('buy','sell','opening')) | İşlem türü |
| `date` | TEXT | NOT NULL | Tarih (YYYY-MM-DD) |
| `quantity` | REAL | CHECK(quantity > 0) | Adet |
| `price` | REAL | CHECK(price > 0) | Birim fiyat (TL) |
| `fee` | REAL | DEFAULT 0, CHECK(fee >= 0) | Komisyon (TL) |
| `sequence` | INTEGER | — | Aynı gün sıra numarası |
| `realized_pnl` | REAL | DEFAULT 0 | Satış sonrası gerçekleşen K/Z |
| `created_at` | TEXT | DEFAULT CURRENT_TIMESTAMP | Kayıt tarihi |

**İndeksler:**
- `idx_transactions_user_symbol` → (`user_id`, `symbol`)
- `idx_transactions_portfolio` → (`portfolio_id`)
- `idx_transactions_date` → (`date`)

---

### `portfolio_positions`
İşlem geçmişinden türetilen materialize edilmiş pozisyon tablosu.

| Sütun | Tip | Kısıtlamalar | Açıklama |
|---|---|---|---|
| `id` | TEXT | PRIMARY KEY | UUID |
| `portfolio_id` | TEXT | FK → portfolios.id, NOT NULL | Ait olduğu portföy |
| `user_id` | TEXT | FK → users.id, NOT NULL | Sahibi |
| `symbol` | TEXT | NOT NULL | Hisse sembolü |
| `quantity` | REAL | — | Eldeki adet |
| `avg_buy_price` | REAL | — | Ağırlıklı ortalama maliyet |
| `total_cost` | REAL | — | Toplam maliyet (adet × ort. maliyet) |
| `realized_pnl` | REAL | DEFAULT 0 | Toplam gerçekleşen K/Z |
| `updated_at` | TEXT | — | Son güncelleme |

**Benzersiz Kısıtlama:** (`portfolio_id`, `symbol`)

> [!IMPORTANT]
> Bu tablo doğrudan düzenlenmez. Her işlem değişikliğinde `ledger.js` tarafından otomatik yeniden hesaplanır.

---

### `price_alerts`
Tekil fiyat alarmları.

| Sütun | Tip | Kısıtlamalar | Açıklama |
|---|---|---|---|
| `id` | TEXT | PRIMARY KEY | UUID |
| `user_id` | TEXT | FK → users.id, NOT NULL | Sahibi |
| `type` | TEXT | CHECK(type IN ('price_target','daily_change')) | Alarm tipi |
| `symbol` | TEXT | NOT NULL | Hisse sembolü |
| `direction` | TEXT | CHECK(direction IN ('above','below')) | Yön |
| `target_value` | REAL | NOT NULL | Hedef fiyat veya % değişim |
| `enabled` | INTEGER | DEFAULT 1 | Etkin durumu |
| `fired` | INTEGER | DEFAULT 0 | Tetiklenme durumu |
| `version` | INTEGER | DEFAULT 1 | İyimser kilitleme sayacı |
| `created_at` | TEXT | DEFAULT CURRENT_TIMESTAMP | Oluşturma tarihi |

**Kısıtlama:** `CHECK(NOT(fired = 1 AND enabled = 1))` – Tetiklenen alarm etkin olamaz.

---

### `watchlist_items`
Takip listesi kayıtları.

| Sütun | Tip | Kısıtlamalar | Açıklama |
|---|---|---|---|
| `id` | TEXT | PRIMARY KEY | UUID |
| `user_id` | TEXT | FK → users.id, NOT NULL | Sahibi |
| `symbol` | TEXT | NOT NULL | Hisse sembolü |
| `created_at` | TEXT | DEFAULT CURRENT_TIMESTAMP | Eklenme tarihi |

**Benzersiz Kısıtlama:** (`user_id`, `symbol`)

---

### `dynamic_ipo_symbols`
Otomatik keşfedilen halka arz sembolleri (IPO scraper tarafından doldurulur).

| Sütun | Tip | Açıklama |
|---|---|---|
| `code` | TEXT | Hisse sembolü |
| `name` | TEXT | Şirket adı |
| `discovered_at` | TEXT | Keşif tarihi |

---

### `known_bist_symbols`
IPO scraper'ın bilinen sembol havuzu (ilk çalıştırmada doldurulur).

| Sütun | Tip | Açıklama |
|---|---|---|
| `code` | TEXT | Hisse sembolü |

---

### `ipo_scan_log`
IPO tarama geçmişi.

| Sütun | Tip | Açıklama |
|---|---|---|
| `id` | INTEGER | Otomatik artış |
| `scanned_at` | TEXT | Tarama zamanı |
| `found` | INTEGER | Bulunan yeni sembol sayısı |
| `details` | TEXT | Tarama detayları (JSON) |

---

### `portfolio_migrations`
Eski portföy verisi göçü yedekleri.

| Sütun | Tip | Açıklama |
|---|---|---|
| `id` | TEXT | UUID |
| `user_id` | TEXT | Kullanıcı |
| `original_json` | TEXT | Orijinal JSON verisi |
| `migrated_at` | TEXT | Göç tarihi |

---

### `record_migrations`
Alarm ve takip listesi göçü yedekleri.

| Sütun | Tip | Açıklama |
|---|---|---|
| `id` | TEXT | UUID |
| `user_id` | TEXT | Kullanıcı |
| `record_type` | TEXT | `alerts` veya `watchlist` |
| `original_json` | TEXT | Orijinal JSON verisi |
| `migrated_at` | TEXT | Göç tarihi |

---

## Veri Göçü (Migration)

### Otomatik Göçler

1. **Eski Portföy Göçü**: İlk yetkili portföy isteğinde `user_data/holdings` JSON'u → `portfolio_transactions` tablosuna `opening` kayıtları olarak taşınır.
2. **Alarm Göçü**: İlk alarm erişiminde JSON sütunundan → `price_alerts` tablosuna atomik taşıma.
3. **Takip Listesi Göçü**: İlk erişimde JSON → `watchlist_items` tablosuna taşıma.

### Toplu Göç (v1 → v2)

```sh
# Sunucu kapalıyken çalıştırın
npm --prefix server run migrate
```

**İşlem adımları:**
1. SQLite yedeği → `server/backups/before-records-[timestamp].db`
2. Tüm kullanıcılar tek transaction içinde taşınır
3. Taşıma öncesi/sonrası işlem karşılaştırması (byte-by-byte)
4. `PRAGMA foreign_key_check` ve `PRAGMA integrity_check` doğrulama
5. Hata varsa tüm göç geri alınır

> [!CAUTION]
> Canlı verilerle göç öncesi mutlaka SQLite yedeği alın. Sunucu çalışırken `.db`, `.db-wal` ve `.db-shm` dosyalarını birlikte koruyun.

---

## Güvenlik Kuralları

- **Kullanıcı İzolasyonu**: Tüm sorgular `WHERE user_id = ?` ile filtrelenir
- **Yabancı Anahtarlar**: `PRAGMA foreign_keys = ON` ile farklı kullanıcıların verileri çapraz bağlanamaz
- **İyimser Kilitleme**: Alarm güncellemelerinde `version` kontrolü (409 Conflict)
- **Atomik Tetikleme**: Alarm `fire()` → `WHERE enabled=1 AND fired=0` koşullu güncelleme
- **Transaction Bütünlüğü**: Tüm yazma işlemleri SQLite transaction içinde
