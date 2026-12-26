# BİST Portföy

React / Ionic / TypeScript arayüzü, Express API ve SQLite ile kişisel portföy takibi.

## Çalıştırma

Node.js 22 ile doğrulandı. İlk kurulumda proje kökünde `npm ci`, ardından `npm --prefix server ci` çalıştırın. Mevcut `.env` dosyanız varsa koruyun; yeni kurulumda `.env.example` dosyasını `.env` olarak kopyalayabilirsiniz.

İki terminal açın:

```sh
npm --prefix server start
```

```sh
npm run dev
```

Arayüz: http://localhost:5173. API varsayılan olarak yalnızca 127.0.0.1:3001 üzerinde dinler. Vite `/api` isteklerini sunucuya yönlendirir. Google istemci kimliği olmadan e-posta/şifre ile kayıt ve giriş kullanılabilir.

Üretimde `npm run build` sonrasında `NODE_ENV=production` ve en az 32 karakterlik rastgele `JWT_SECRET` ortam değişkenlerini ayarlayıp sunucuyu başlatın. Sunucu `dist` dosyalarını, sayfa yönlendirmelerini ve API'yi birlikte sunar. Dış erişim için HOST, HTTPS ters vekili ve CORS_ORIGINS değerlerini ortama göre yapılandırın. `.env`, `.jwt-secret` ve SQLite dosyalarını paylaşmayın.

## Yeni iş akışı

- **İşlemler:** Tarihli alış/satış ekleme, düzeltme ve onayla silme. Aynı sembolün kayıtları tek pozisyonda birleşir. Aynı gün içindeki işlemler eklenme sırasıyla hesaplanır.
- **Hesaplama:** Alış komisyonu ağırlıklı ortalama maliyete eklenir; satış komisyonu satış gelirinden düşülür. Kısmi satışın gerçekleşen kâr/zararı ayrı tutulur. Eldeki adetten fazla satış, geçmiş tarihli düzenleme ve silme dahil sunucuda engellenir.
- **CSV:** İşlemler ekranındaki “CSV ile yükle” butonu ayrı bir sayfa açar; orada şablon indirin, dosya seçin, tüm satırları önizleyin ve aktarımı onaylayın. Hatalı aktarımın tamamı geri alınır. Dosya en fazla 1 MB / 2000 işlem olabilir. CSV dışa aktarımı da desteklenir.
- **Performans:** Günlük fiyatlardan, alış maliyetleri ve net satış gelirleri dikkate alınarak TL bazında toplam kâr/zarar grafiği hesaplanır. 30/90/365 gün ve tüm dönem seçenekleri ile erişilebilir veri tablosu vardır. Dönem seçimi görüntüyü daraltır; başlangıçtan itibaren toplam K/Z hesabını sıfırlamaz.

## Eski portföyün korunması

İlk yetkili portföy isteğinde eski `user_data/holdings` kayıtları tek bir SQLite işlemi içinde `opening` (açılış) kayıtlarına dönüştürülür. Eski JSON hem yerinde tutulur hem `portfolio_migrations.original_json` alanında saklanır. Taşıma kullanıcı başına bir kez yapılır. Geçersiz eski kayıt varsa taşıma bütünüyle durur; kısmi veri yazılmaz.

Eski modelde alış tarihi bulunmadığından açılış tarihi taşımanın yapıldığı İstanbul günüdür. Geçmiş tarihler uydurulmaz. Gerçek tarihi biliyorsanız İşlemler ekranında açılış kaydını düzenleyebilirsiniz. Gerçek alış geçmişini CSV ile eklemeden önce aynı miktarı temsil eden açılış kayıtlarını kaldırın/düzeltin; aksi halde varlıklar iki kez sayılır. Orijinal kayıt yedeği korunur.

Canlı verilerle ilk kullanımdan önce SQLite yedeği alın. Sunucu kapalıyken veritabanını ve varsa `-wal`/`-shm` dosyalarını birlikte koruyun; çalışan veritabanı için SQLite backup API kullanın.

Eski sabit JWT anahtarı kaldırıldı. Bu sürüme geçince yeniden giriş gerekir. Geliştirme anahtarı yerel dosyada kalıcı tutulur; tokenlar 7 gün geçerlidir. Şifre değişimi diğer oturumları iptal eder ve mevcut oturumun tokenını yeniler. Yeni şifre en az 8 karakter ve bcrypt sınırı nedeniyle en fazla 72 UTF-8 bayt olabilir. Mevcut kısa şifreli hesaplar giriş yapabilir. Aynı e-posta üzerinden Google ve şifreli hesaplar otomatik birleştirilmez.

## CSV biçimi

```csv
tarih;sembol;tur;adet;fiyat;komisyon
2026-01-05;THYAO;alis;10;250,50;2,50
2026-01-06;THYAO;satis;4;270;1
```

UTF-8/BOM, noktalı virgül veya virgül sütun ayırıcı, tırnaklı alanlar desteklenir. Ondalıklar nokta veya virgül olabilir; binlik ayırıcı kullanılmaz. Virgülle ayrılmış CSV'de ondalık virgül içeren alanı tırnak içine alın. Türler: `alis`, `satis`, `acilis` (ve İngilizce karşılıkları). Tarih YYYY-AA-GG, gelecek olmayan geçerli bir tarih olmalıdır. Komisyon boşsa sıfır kabul edilir.

Tarih/sembol/tür/adet/fiyat/komisyon alanlarının tamamı aynı olan mevcut işlemler, mevcut tekrar sayısı kadar atlanır. Aynı dosyadaki gerçek mükerrer işlemler korunur; aynı dosya ikinci kez yüklenince tekrar eklenmez. Düzeltme için dosyayı değiştirilmiş tutarlarla yeniden aktarmak yerine işlem satırındaki **Düzenle** düğmesini kullanın.

## Kayıt bazlı veri modeli (v2)

Toplu geçiş için API sunucusu kapalıyken `npm --prefix server run migrate` çalıştırın. Komut önce SQLite yedeği alır, ardından tüm kullanıcıları tek transaction içinde taşır; mevcut işlemleri ve veritabanı bütünlüğünü doğrular. Hata olursa geçiş geri alınır.

| Tablo | İçerik |
| --- | --- |
| `portfolios` | Kullanıcının varsayılan portföy kimliği ve adı (bu sürümde kullanıcı başına bir portföy) |
| `portfolio_transactions` | Portföye ve kullanıcıya bağlı tekil alış/satış/açılış kayıtları |
| `portfolio_positions` | Sembol bazında işlem geçmişinden türetilen bakiye, maliyet ve sonuçlar |
| `price_alerts` | Tekil fiyat alarmları, sürüm ve tetiklenme durumu |
| `watchlist_items` | Kullanıcı/sembol başına tek takip kaydı |

İşlem kaydı tek bir INSERT/UPDATE/DELETE ile değişir. Aynı SQLite transaction içinde yalnızca etkilenen sembollerin geçmişi kontrol edilir ve pozisyonları güncellenir. Bir işlemde sembol değişirse eski ve yeni sembol birlikte hesaplanır. Geçmiş satışların bakiyesi bozulursa kayıt değişikliği ve pozisyon güncellemesi birlikte geri alınır. Pozisyonlar ayrıca elle düzenlenmez; kaynak işlem geçmişidir.

Yeni API'ler (hepsi Bearer oturumu gerektirir):

- `GET /api/portfolios`, `PATCH /api/portfolios/:id` (`{name}`): varsayılan portföy ve adı.
- `GET /api/positions`: hesaplanmış açık pozisyonlar.
- `GET /api/transactions`, `GET /api/transactions/:id`, `POST /api/transactions`, `PUT /api/transactions/:id`, `DELETE /api/transactions/:id`.
- `POST /api/transactions/import` (`{transactions}`): atomik CSV toplu ekleme, `imported`/`skipped` sayıları ve yeni kayıtlar.
- `GET/POST /api/alerts`, `GET/PATCH/DELETE /api/alerts/:id`: tekil alarm işlemleri. PATCH, yalnızca gönderilen alanları değiştirir; isteğe bağlı `version` eskiyse 409 döner.
- `POST /api/alerts/:id/fire`: yalnızca etkin ve henüz tetiklenmemiş alarmı atomik olarak kapatır. `claimed: true` dönen sekme bildirim gösterir.
- `GET/POST /api/watchlist` (`{symbol}`), `DELETE /api/watchlist/:symbol`.

Yeni işlem yazma uçları bütün portföyü döndürmez: ekleme/düzeltme tek kaydı, silme kimlik ve sonucu döndürür. Ekran özeti gerektiğinde ayrı GET yapılır. Eski `/api/portfolio/transactions` ve `/api/data/alerts/items` gibi adresler geçiş uyumluluğu için aynı yeni tabloları kullanan karşılıklar olarak tutulur. JSON dizisinin tamamını değiştiren eski PUT uçları kapalıdır.

Mevcut işlem tablosu ilk açılışta kimlik, sıra, tarih ve tutarlar korunarak portföy yabancı anahtarıyla yükseltilir. Pozisyon tablosu bir kez oluşturulur. Alarm/takip JSON kayıtları ilk erişimde atomik ve kullanıcı bazlı taşınır; eski JSON hem yerinde hem `record_migrations` içinde saklanır. Yedekler `server/backups/` altında Git dışında tutulur. Yabancı anahtarlar ve kullanıcı filtreleri farklı kullanıcıların kayıtlarını birbirine bağlamayı engeller.

## Veri sınırları

- Fiyatlar dış sağlayıcıdan gelir; erişim hatası veya gecikme olabilir. Eksik fiyatlar sıfır sayılmaz. Grafik eksik günlerde kesilir; tatillerde en çok 7 gün önceki kapanış taşınır.
- Grafik toplam TL kâr/zararıdır; yıllıklandırılmış/yüzdesel getiri değildir. Nakit hesap, temettü, vergi ve enflasyon bu sürüme dahil değildir.
- Bölünme/sermaye işlemi tespit edilen sembolün tarihsel grafiği uyarıyla dışarıda bırakılır; otomatik adet/maliyet düzeltmesi henüz yoktur. Güncel pozisyonları böyle bir işlem sonrası kullanıcı doğrulamalıdır.
- Emtia fiyatları vadeli işlem fiyatı ve USD/TRY kurundan hesaplanan yaklaşık değerlerdir.
- Otomatik sembol keşfi doğrulanmış halka arz fiyatı üretmez. İlk borsa açılış fiyatı arz fiyatı olarak kullanılmaz.
- Alarmlar uygulama açıkken sayfadan bağımsız olarak yaklaşık dakikada bir kontrol edilir. Uygulama kapalıyken push bildirimi yoktur.

## Doğrulama

```sh
npm run build
npm run lint
npm run test.unit -- --run
npm run test.server
npm run test.e2e
```

Tarayıcı testlerinden önce güncel `dist` için build çalıştırın. E2E komutu rastgele portta, **bellek içi ayrı SQLite veritabanı** kullanan üretim test sunucusu başlatır ve bittiğinde kapatır. Gerçek `server/portfolio.db` dosyasına dokunmaz. Fiyatlar tarayıcı testlerinde deterministik yanıtlarla taklit edilir; gerçek dış veri sağlayıcı erişimi bu testlerin parçası değildir. Sunucu testleri maliyet, taşıma, geri alma, oturum iptali ve HTTP kullanıcı izolasyonunu kapsar.
