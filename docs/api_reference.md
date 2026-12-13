# BİST Portföy – API Referans Dokümantasyonu

Bu belge tüm REST API uç noktalarını detaylı şekilde açıklar.

> [!NOTE]
> Tüm korumalı uç noktalar `Authorization: Bearer <JWT_TOKEN>` header'ı gerektirir.
> JWT tokenları 7 gün geçerlidir. Şifre değişiminde tüm eski tokenlar geçersiz olur.

---

## Kimlik Doğrulama (Auth)

### `POST /api/auth/register`
Yeni kullanıcı hesabı oluşturur.

**İstek:**
```json
{
  "email": "kullanici@ornek.com",
  "password": "en_az_8_karakter",
  "firstName": "Ali",
  "lastName": "Yılmaz"
}
```

**Başarılı Yanıt (201):**
```json
{
  "token": "eyJhbGciOiJIUzI1NiIs...",
  "user": {
    "id": "uuid",
    "email": "kullanici@ornek.com",
    "firstName": "Ali",
    "lastName": "Yılmaz"
  }
}
```

**Hata Yanıtları:**
| Kod | Durum |
|---|---|
| 400 | Eksik veya geçersiz alan |
| 409 | E-posta zaten kayıtlı |

---

### `POST /api/auth/login`
E-posta ve şifre ile giriş yapar.

**İstek:**
```json
{
  "email": "kullanici@ornek.com",
  "password": "sifre123"
}
```

**Başarılı Yanıt (200):**
```json
{
  "token": "eyJhbGciOiJIUzI1NiIs...",
  "user": { "id": "uuid", "email": "...", "firstName": "...", "lastName": "..." }
}
```

**Hata Yanıtları:**
| Kod | Durum |
|---|---|
| 401 | Geçersiz e-posta veya şifre |

---

### `POST /api/auth/google`
Google OAuth ID token ile giriş/kayıt yapar.

**İstek:**
```json
{
  "credential": "google_id_token_string"
}
```

**Başarılı Yanıt (200):** Token ve kullanıcı bilgisi (login ile aynı format).

---

### `GET /api/auth/me` 🔐
Mevcut kullanıcı bilgilerini döner.

**Yanıt (200):**
```json
{
  "id": "uuid",
  "email": "kullanici@ornek.com",
  "firstName": "Ali",
  "lastName": "Yılmaz",
  "hasPassword": true
}
```

---

### `PUT /api/auth/profile` 🔐
Kullanıcı profil bilgilerini günceller.

**İstek:**
```json
{
  "firstName": "Ali",
  "lastName": "Yılmaz",
  "email": "yeni@ornek.com"
}
```

**Yanıt (200):** Güncellenmiş token ve kullanıcı bilgisi.

---

### `PUT /api/auth/password` 🔐
Şifre değiştirir. Diğer tüm oturumları geçersiz kılar.

**İstek:**
```json
{
  "currentPassword": "eski_sifre",
  "newPassword": "yeni_sifre_en_az_8"
}
```

**Yanıt (200):** Yeni token (mevcut oturum devam eder).

**Hata Yanıtları:**
| Kod | Durum |
|---|---|
| 400 | Yeni şifre çok kısa (<8) veya çok uzun (>72 UTF-8 bayt) |
| 401 | Mevcut şifre yanlış |

> [!IMPORTANT]
> Şifre değişiminde `token_version` artırılır. Tüm eski JWT'lar geçersiz olur.

---

## Portföy

### `GET /api/portfolios` 🔐
Varsayılan portföy bilgisini döner.

**Yanıt (200):**
```json
{
  "id": "uuid",
  "name": "Portföyüm",
  "userId": "uuid"
}
```

---

### `PATCH /api/portfolios/:id` 🔐
Portföy adını günceller.

**İstek:**
```json
{
  "name": "Yeni Portföy Adı"
}
```

---

### `GET /api/positions` 🔐
Hesaplanmış açık pozisyonları döner.

**Yanıt (200):**
```json
[
  {
    "symbol": "THYAO",
    "quantity": 100,
    "avgBuyPrice": 253.50,
    "totalCost": 25350.00,
    "realizedPnl": 500.00
  }
]
```

---

### `GET /api/portfolio` 🔐
Tam portföy özetini (pozisyonlar + işlemler + toplam K/Z) döner.

**Yanıt (200):**
```json
{
  "holdings": [...],
  "transactions": [...],
  "realizedPnl": 1250.00,
  "netInvested": 50000.00
}
```

---

## İşlemler (Transactions)

### `GET /api/transactions` 🔐
Tüm işlemleri tarih sırasıyla döner.

**Yanıt (200):**
```json
[
  {
    "id": "uuid",
    "symbol": "THYAO",
    "type": "buy",
    "date": "2026-01-05",
    "quantity": 10,
    "price": 250.50,
    "fee": 2.50,
    "sequence": 1,
    "realizedPnl": 0
  }
]
```

---

### `GET /api/transactions/:id` 🔐
Tekil işlem kaydını döner.

---

### `POST /api/transactions` 🔐
Yeni işlem ekler.

**İstek:**
```json
{
  "symbol": "THYAO",
  "type": "buy",
  "date": "2026-01-05",
  "quantity": 10,
  "price": 250.50,
  "fee": 2.50
}
```

**type değerleri:** `buy` (alış), `sell` (satış), `opening` (açılış)

**Başarılı Yanıt (201):** Oluşturulan işlem kaydı.

**Hata Yanıtları:**
| Kod | Durum |
|---|---|
| 400 | Geçersiz giriş (gelecek tarih, negatif adet, vb.) |
| 400 | Eldeki adetten fazla satış |

---

### `PUT /api/transactions/:id` 🔐
Mevcut işlemi günceller. Etkilenen sembollerin pozisyonları yeniden hesaplanır.

**İstek:** POST ile aynı format.

**Hata Yanıtları:**
| Kod | Durum |
|---|---|
| 400 | Geçersiz giriş veya güncelleme sonrası bakiye bozuluyor |
| 404 | İşlem bulunamadı |

---

### `DELETE /api/transactions/:id` 🔐
İşlemi siler. Etkilenen sembolün pozisyonu yeniden hesaplanır.

**Başarılı Yanıt (200):**
```json
{
  "id": "uuid",
  "deleted": true
}
```

**Hata Yanıtları:**
| Kod | Durum |
|---|---|
| 400 | Silme sonrası bakiye bozuluyor (sonraki satışlar envanter aşıyor) |
| 404 | İşlem bulunamadı |

---

### `POST /api/transactions/import` 🔐
CSV verilerini toplu olarak ekler. Atomiktir – hata varsa tamamı geri alınır.

**İstek:**
```json
{
  "transactions": [
    {
      "symbol": "THYAO",
      "type": "buy",
      "date": "2026-01-05",
      "quantity": 10,
      "price": 250.50,
      "fee": 2.50
    }
  ]
}
```

**Başarılı Yanıt (200):**
```json
{
  "imported": 5,
  "skipped": 2,
  "transactions": [...]
}
```

> [!TIP]
> Mükerrer işlemler (tarih/sembol/tür/adet/fiyat/komisyon aynı) otomatik atlanır. Maks. 2000 işlem/1 MB dosya limiti vardır.

---

## Performans

### `GET /api/portfolio/performance` 🔐
Portföy performans zaman serisini hesaplar.

**Yanıt (200):**
```json
{
  "points": [
    {
      "date": "2026-01-05",
      "value": 25000.00,
      "netInvested": 24000.00,
      "pnl": 1000.00,
      "missing": []
    }
  ],
  "warnings": ["EREGL: split detected"]
}
```

> [!NOTE]
> Bu uç nokta hesaplama yoğun olabilir. İstek timeout'u 180 saniyedir.

---

## Fiyat Alarmları (Alerts)

### `GET /api/alerts` 🔐
Kullanıcının tüm alarmlarını döner.

**Yanıt (200):**
```json
[
  {
    "id": "uuid",
    "type": "price_target",
    "symbol": "THYAO",
    "direction": "above",
    "targetValue": 300.00,
    "enabled": true,
    "fired": false,
    "version": 1,
    "createdAt": "2026-01-05T10:00:00Z"
  }
]
```

---

### `POST /api/alerts` 🔐
Yeni alarm oluşturur.

**İstek:**
```json
{
  "type": "price_target",
  "symbol": "THYAO",
  "direction": "above",
  "targetValue": 300.00
}
```

---

### `PATCH /api/alerts/:id` 🔐
Alarmı günceller. Yalnızca gönderilen alanlar değişir.

**İstek:**
```json
{
  "enabled": false,
  "version": 1
}
```

**Hata Yanıtları:**
| Kod | Durum |
|---|---|
| 409 | Version çakışması (iyimser kilitleme) |

> [!WARNING]
> İsteğe bağlı `version` alanı gönderilirse, mevcut sürümle eşleşmiyorsa 409 Conflict döner. Bu, çoklu istemci çakışmalarını önler.

---

### `DELETE /api/alerts/:id` 🔐
Alarmı siler.

---

### `POST /api/alerts/:id/fire` 🔐
Alarmı atomik olarak tetikler. Yalnızca `enabled=true` ve `fired=false` olan alarmlar tetiklenebilir.

**Yanıt (200):**
```json
{
  "claimed": true
}
```

> [!IMPORTANT]
> `claimed: true` dönen sekme bildirimi gösterir. Bu, çoklu sekme/cihaz koruması sağlar.

---

## Takip Listesi (Watchlist)

### `GET /api/watchlist` 🔐
Takip listesindeki sembolleri döner.

**Yanıt (200):**
```json
[
  { "symbol": "THYAO" },
  { "symbol": "ASELS" }
]
```

---

### `POST /api/watchlist` 🔐
Takip listesine sembol ekler.

**İstek:**
```json
{
  "symbol": "THYAO"
}
```

---

### `DELETE /api/watchlist/:symbol` 🔐
Takip listesinden sembol çıkarır.

---

## Piyasa Verileri

### `GET /api/yahoo/v8/finance/chart/:symbol`
Yahoo Finance API proxy'si. Fiyat grafiği verisi döner.

**Query Parametreleri:**
| Parametre | Açıklama | Örnek |
|---|---|---|
| `range` | Zaman aralığı | `5d`, `1mo`, `3mo`, `6mo`, `1y` |
| `interval` | Bar aralığı | `1d`, `1h` |
| `includePrePost` | Pre/post market | `false` |

---

### `GET /api/ipo-symbols`
Dinamik olarak keşfedilen halka arz sembollerini döner.

**Yanıt (200):**
```json
[
  { "code": "NEWCO", "name": "Yeni Şirket A.Ş." }
]
```

---

## Rate Limiting

| Uç Nokta Grubu | Limit |
|---|---|
| `/api/auth/*` (POST) | 40 istek / 15 dakika (IP bazlı) |
| Diğer uç noktalar | Sınırsız |

---

## Hata Formatı

Tüm hata yanıtları aşağıdaki JSON formatındadır:

```json
{
  "error": "Açıklayıcı hata mesajı"
}
```

Genel HTTP durum kodları:
| Kod | Anlam |
|---|---|
| 200 | Başarılı |
| 201 | Oluşturuldu |
| 400 | Geçersiz istek |
| 401 | Yetkisiz (geçersiz/eksik token) |
| 404 | Bulunamadı |
| 409 | Çakışma (version uyumsuzluğu veya mükerrer kayıt) |
| 429 | Çok fazla istek (rate limit) |
| 500 | Sunucu hatası |
