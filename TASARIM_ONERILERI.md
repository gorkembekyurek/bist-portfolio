# Tasarım Önerileri: Renk Paleti, Tema ve Akış

> **Durum:** Adım 1–4 (renk paleti, koyu tema düzeltmesi, hizalamalar) **uygulandı**; renkler artık `src/theme/variables.css` içinde tek yerde. Adım 5–8 (akış değişiklikleri) henüz yapılmadı. "Önce/sonra" görselleri uygulamadan önce, önerilen tema dosyası ([docs/tasarim/oneri-tema.css](docs/tasarim/oneri-tema.css)) önizlemeye geçici yüklenerek alındı; akış görselleri taslak çizimdir ([docs/tasarim/akis-onerisi.html](docs/tasarim/akis-onerisi.html)).

Öneriler üç başlıkta:

1. **Renk paleti:** Marka rengini kâr/zarar renklerinden ayırmak ve beşer farklı yeşil/kırmızıyı teke indirmek.
2. **Tema:** Şu an hiç görünmeyen koyu temayı onarmak; açık temada toplam değeri odak noktası yapmak.
3. **Akış:** 5 sekmeyi 4'e indirmek, işlem eklemeyi her ekrandan tek bir alt panelle yapmak, performansı ana ekrana almak.

---

## 1. Renk paleti

![Önerilen palet ve şu an kullanılan renkler](docs/tasarim/00-palet.jpg)

### 1.1 Şu anki sorunlar

| # | Sorun | Nerede | Durum |
|---|---|---|---|
| 1 | Marka rengi yeşil (`#256B60`), kâr rengi de yeşil. "İşlem ekle" butonu ile "+%1,20" aynı renkte: kullanıcı renkten hangisinin para, hangisinin buton olduğunu ayıramıyor. | `design.css` | ✅ Yapıldı |
| 2 | Kâr için **5 farklı yeşil** (`#15805F`, `#16A34A`, `#059669`, `#4ADE80`, `#76CBB0`), zarar için **5 farklı kırmızı** var. Aynı bilgi sayfadan sayfaya farklı renkte görünüyor. | `PortfolioPage.css`, `WatchlistPage.css`, `StockDetailPage.css`, `StockPriceChart.css`, `design.css` | ✅ Yapıldı |
| 3 | `variables.css` içinde eski bir **mavi palet** (`#1A56DB`) duruyor ama `design.css` bunu tamamen eziyor; ölü kod. | `variables.css` | ✅ Yapıldı |
| 4 | Yükleme ekranı **lacivert** (`#1A2A6C`), giriş ekranı **koyu yeşil** (`#182F28`), uygulama **açık gri**. Açılışta üç farklı renk görülüyor. | `App.tsx`, `design.css` | ✅ Yapıldı |
| 5 | Giriş formunda sabit `#F0F2F5` ve `#1A1A2E` renkleri var; koyu temaya uyum sağlamıyor. | `LoginPage.css` | ✅ Yapıldı |

### 1.2 Öneri: "Mürekkep" paleti

**İlke:** Marka rengi nötr ve koyu (mürekkep). **Yeşil yalnızca kâr, kırmızı yalnızca zarar** demektir; asla buton rengi olmaz. Kehribar rengi yalnızca "seçili" durumunu ve klavye odağını gösterir.

| Rol | Açık tema | Koyu tema | Not |
|---|---|---|---|
| Zemin | `#F4F5F7` | `#0C1016` | |
| Kart | `#FFFFFF` | `#151B24` | |
| Yumuşak yüzey | `#EEF0F4` | `#1D2430` | Çip, segment arka planı |
| Çizgi | `#E2E5EB` | `#29313D` | |
| Ana metin / marka | `#131A26` | `#E9EDF3` | Ana buton bu renk |
| İkincil metin | `#5D6777` | `#98A2B3` | |
| Kehribar (vurgu) | `#E0952A` | `#F2B457` | Seçili sekme, odak halkası |
| **Kâr** | `#0D8A4E` | `#3FD68B` | Beyaz üzerinde 4,7:1 kontrast |
| **Zarar** | `#CF3A43` | `#FF6B72` | Beyaz üzerinde 4,6:1 kontrast |

Tüm sayfalar bu renkleri tek bir yerden, değişkenlerle alır: `var(--gain)`, `var(--loss)`, `var(--accent)` … Sayfa CSS'lerindeki sabit renk kodları bu değişkenlerle değiştirilir.

> **Alternatif:** Yeşil kimlik korunmak istenirse, marka yeşili daha koyu ve gri bir tona (örn. `#1F3B34`) çekilip kâr yeşili belirgin şekilde daha parlak tutulabilir. Ancak bu, sorun 1'i yalnızca azaltır, ortadan kaldırmaz. Önerim mürekkep paleti.

---

## 2. Tema

### 2.1 Açık tema: toplam değer kartı odak noktası olsun

![Portföy açık tema önce/sonra](docs/tasarim/01-portfoy-acik.jpg)

- Toplam değer kartı koyu mürekkep zeminde olur. Göz önce **toplam değere**, sonra kâr/zarara gider. Şu an kart diğer kartlarla aynı beyazlıkta ve sayfada bir hiyerarşi yok.
- Seçili sekme göstergesi büyük gri kutu yerine **ikonun arkasında küçük kehribar hap** olur (Android/iOS'un güncel tab bar dili).
- **Hizalama hatası:** "Varlıklarım" listesi üstteki karttan 16 px daha geniş taşıyor (soldaki görselde liste kartın dışına çıkıyor). Öneride kenarlar hizalandı.
- Rakamlar tek genişlikte (`tabular-nums`) gösterilir, böylece sütunlar alt alta düzgün hizalanır.

### 2.2 Koyu tema: şu an projenin kendi renkleri görünmüyor (hata)

![Portföy koyu tema önce/sonra](docs/tasarim/02-portfoy-koyu.jpg)

`design.css` koyu tema için yeşil tonlu renkler tanımlıyor (`#131B19` zemin, `#1C2723` kart). Ancak Ionic'in kendi `.ion-palette-dark.md` kuralı **daha özgül** olduğu için bunları eziyor. Tarayıcıda ölçülen gerçek değerler şunlar:

| Değişken | Kodda yazan | Ekranda görünen |
|---|---|---|
| `--ion-background-color` | `#131B19` | `#121212` (Ionic grisi) |
| `--ion-card-background` | `#1C2723` | `#1E1E1E` (Ionic grisi) |
| `--ion-text-color` | `#E4ECE8` | `#FFFFFF` |

**Düzeltme (tek satır):** Seçici `.ion-palette-dark` yerine `:root.ion-palette-dark` yazılır. Önerilen tema dosyası bunu yapıyor; sağdaki görselde koyu mavi-mürekkep tonları doğru uygulanmış.

### 2.3 Mobil

![Mobil önce/sonra](docs/tasarim/03-portfoy-mobil.jpg)

- Tüm kâr değerleri tek yeşilde. Kart koyu olduğu için ekranın en üstü net bir "özet" bölgesi oluyor.
- **Ek sorun:** Mobilde sıralama kutusunda "Değer: yüksekten düşüğe" yazısı kesiliyor. Kısa bir etiket ("Değer ↓") veya bir ikon menüsü önerilir.

### 2.4 Hisse detayı

![Hisse detay önce/sonra](docs/tasarim/04-hisse-detay.jpg)

- Şu an bu sayfada kâr rengi `#4ADE80` (açık neon yeşil), grafik rengi ise `#059669`; öneride ikisi de aynı `--gain`.
- Akışla ilgili sorunlar için 3.3'e bakın: fiyat iki kez yazılıyor ve sayfadan işlem eklenemiyor.

---

## 3. Site içi akış

![Önerilen akış taslakları](docs/tasarim/05-akis-onerisi.jpg)

### 3.1 Sekmeler: 5 → 4

| Şimdi | Öneri | Neden |
|---|---|---|
| Portföy | **Portföy** | Aynı |
| Ara | **Piyasa** (Ara + Takip) | İkisi de "hisse bul, fiyatına bak" işini yapıyor. Arama üstte, takip listesi altta, sekme içinde "Takip ettiklerim / Tümü / Halka arz" seçimi (taslak **B**). |
| İşlemler | **İşlemler** | Aynı |
| Takip | (Piyasa'ya taşındı) | |
| Ayarlar | **Profil** | Profil + uygulama ayarları; avatar ikonu |

Dört sekme mobilde daha geniş dokunma alanı bırakır ve "nereye bakmalıyım" kararını kolaylaştırır.

### 3.2 Portföy: performans ana ekrana gelsin (taslak **A**)

- Şu an performans grafiğine yalnızca "Performans grafiği" kısayolu ile ulaşılıyor, yani grafik gizli kalıyor.
- Öneri: toplam değer kartının içine **küçük bir alan grafiği** ve dönem seçici (30G / 90G / 1Y / Tümü) eklensin; "Detay ›" tam performans sayfasını açsın.
- Bu sayede iki büyük kısayol butonu kalkar ve varlık listesi ekrana daha erken girer (mobilde özellikle önemli).
- Toplam değerin hemen altında **bugünkü değişim** görünsün; kullanıcının ilk sorduğu soru "bugün ne oldu?".

### 3.3 Hisse detayı: fiyat bir kez, işlem buradan (taslak **C**)

- Şu an fiyat iki kartta tekrar ediyor (üst kart **ve** "Fiyat geçmişi" kartı). Öneri: tek başlık + grafik.
- Kullanıcının o hissedeki pozisyonu ("Pozisyonum": adet, ortalama maliyet, değer, K/Z) grafiğin altında görünsün.
- Altta sabit **Al / Sat / ☆ Takibe ekle** çubuğu olsun. Şu an bir hisse için işlem girmek için detaydan çıkıp İşlemler → Yeni işlem yoluna gitmek gerekiyor.

### 3.4 İşlem ekleme: ayrı sayfa yerine alt panel (taslak **D**)

- Şu an "İşlem ekle" tam sayfa bir forma (`/add`) gidiyor ve kaydedince kullanıcı **İşlemler** sayfasına atılıyor; geldiği yere (Portföy, hisse detayı) dönmüyor.
- Öneri: **Her yerde aynı alt panel** (Ionic `IonModal` + `breakpoints`).
  - Hisse detayından açılırsa sembol ve güncel fiyat **hazır dolu** gelir.
  - Alış / Satış büyük bir anahtar olur (yeşil / kırmızı).
  - **Toplam tutar** yazarken anında hesaplanır.
  - Kaydedince panel kapanır ve kullanıcı olduğu ekranda kalır; altta "İşlem kaydedildi · Geri al" bildirimi çıkar.

### 3.5 Küçük akış iyileştirmeleri

- **Açılış:** Yükleme ekranı (`#1A2A6C` lacivert) ile giriş ekranı aynı renkte olsun; uygulama ikonuyla aynı renk bir "splash" ekranı.
- **Boş durumlar:** Takip listesi boşken "Hisse ekle" butonu ortadaki boş alanda da olsun (şu an yalnızca sağ üstte).
- **Ayarlar:** Ayarlar ekranındaki "Otomatik yenileme" segmenti Android (alt çizgili) stilde, diğerleri iOS (hap) stilinde. Tek stile (`mode="ios"`) geçilmeli. Liste kartları da profil kartından taşıyor; hizalanmalı.
- **Sayfa başlıkları:** Sekme sayfalarında büyük, kayan başlık var; hisse detayı ve "Yeni işlem" ise eski üst çubuğu (toolbar) kullanıyor. Hepsi aynı başlık stiline geçmeli.

---

## 4. Uygulama planı (önerilen sıra)

| Adım | İş | Efor | Risk | Durum |
|---|---|---|---|---|
| 1 | Koyu tema hatasını düzelt (`:root.ion-palette-dark`) | Çok düşük | Düşük | ✅ Yapıldı |
| 2 | Renk tokenlarını tek dosyada topla, 5 yeşil/5 kırmızıyı `--gain`/`--loss` yap, eski mavi paleti sil | Düşük | Düşük | ✅ Yapıldı |
| 3 | Mürekkep paletine geç (açık + koyu), giriş ve yükleme ekranlarını eşitle | Düşük–orta | Düşük | ✅ Yapıldı |
| 4 | Hizalama hataları, mobil sıralama etiketi, segment stili | Düşük | Düşük | ✅ Yapıldı |
| 5 | İşlem ekleme alt paneli (`/add` yerine modal) | Orta | Orta: e2e testleri güncellenir | Bekliyor |
| 6 | Hisse detayında Al/Sat çubuğu + "Pozisyonum" | Orta | Düşük | Bekliyor |
| 7 | Portföy kartına mini performans grafiği | Orta | Düşük | Bekliyor |
| 8 | Ara + Takip → Piyasa sekmesi | Orta–yüksek | Orta: rotalar ve testler değişir | Bekliyor |

Adım 1–4 yalnızca CSS işidir ve bir oturumda bitirilebilir. Adım 5–8 bileşen değişikliği gerektirir ve ayrı ayrı yapılıp test edilmelidir.

## 5. Dosyalar

- [docs/tasarim/oneri-tema.css](docs/tasarim/oneri-tema.css): önerilen tema (uygulamaya bağlı değil)
- [docs/tasarim/palet.html](docs/tasarim/palet.html): renk paleti sayfası
- [docs/tasarim/akis-onerisi.html](docs/tasarim/akis-onerisi.html): akış taslakları
- `docs/tasarim/00…05-*.jpg`: bu dosyadaki görseller

---

## 6. Modern tasarım yönleri (A / B / C)

Mevcut görünümün eski hissi vermesinin asıl nedenleri paket (Ionic) değil, tasarım kararlarıdır:

- Sistem yazı tipi kullanılıyor; Windows'ta bu Segoe UI.
- Her bölüm çerçeveli bir kutu içinde.
- Veri görselleştirme az.
- Açılır menü ve tarih seçici tarayıcının hazır form elemanları.
- Ionic masaüstünde varsayılan olarak "md" (Material) görünümünü kullanıyor.

Aşağıdaki üç yön, aynı örnek veriyle çizilmiş **taslak ekranlardır**: [docs/tasarim/yonler/](docs/tasarim/yonler/). Gerçek uygulamaya bağlı değiller.

![Üç yönün mobil karşılaştırması](docs/tasarim/yonler/karsilastirma-mobil.jpg)

### A · Sade ve ferah

![Yön A](docs/tasarim/yonler/A-sade.jpg)

- Yazı tipi **Inter**; toplam değer çok büyük gösterilir ve kuruş kısmı soluk olur.
- Çerçeve yok: bölümler boşluk ve ince çizgilerle ayrılır.
- Sayfanın en büyük öğesi performans grafiği. Dönem seçici altında, ayrı bir sayfaya gerek kalmaz.
- Her hisse satırında 30 günlük küçük trend çizgisi ve renkli bir harf logosu var.
- Masaüstünde yanda dağılım çubukları; mobilde alt sekme çubuğu.

### B · Yoğun ve profesyonel

![Yön B](docs/tasarim/yonler/B-yogun.jpg)

- Koyu tema öncelikli. Rakamlar **IBM Plex Mono** ile gösterilir; sütunlar milimetrik hizalanır.
- Üstte 5 gösterge: değer, maliyet, açık K/Z, gerçekleşen K/Z, **BIST 100 farkı**.
- Performans grafiğinde portföy, **BIST 100** ve **TÜFE** aynı grafikte karşılaştırılır.
- Tam veri tablosu: ortalama maliyet, günlük değişim, 30 günlük trend, ağırlık çubuğu.
- Masaüstünde sol tarafta ikonlu menü ve `Ctrl K` ile hisse arama.
- Tek hissede yoğunlaşma uyarısı var (ASELS %57,6).

### C · Sıcak ve yumuşak

![Yön C](docs/tasarim/yonler/C-sicak.jpg)

- Yazı tipi **Plus Jakarta Sans**, krem zemin ve büyük köşe yuvarlaklıkları.
- Ana kart gradyanlı. Al / Sat / Performans / CSV kısayolları doğrudan kartın üstünde.
- "Nereye yatırdın?" dağılım halkası ve sade bir çeşitlendirme uyarısı.
- Samimi bir dil kullanılır: "Yatırdığın", "Kazancın", "Hisselerin".
- Mobilde yüzen, koyu sekme çubuğu; ortada belirgin bir "+" butonu.

### Karşılaştırma

| | A · Sade | B · Yoğun | C · Sıcak |
|---|---|---|---|
| Kime uygun | Herkese; günde birkaç kez bakan yatırımcıya | Çok işlem yapan, detay isteyen kullanıcıya | Yeni başlayana, keyifli bir uygulama isteyene |
| Masaüstü | İyi | **En iyi** | İyi |
| Mobil | **En iyi** | Orta (sıkışık) | Çok iyi |
| Uzun ömür | **Yüksek**; sade tasarım zor eskir | Yüksek | Orta; gradyanlar moda olarak çabuk eskiyebilir |
| Mevcut koda uyarlama | **Kolay**; renk tokenları zaten hazır | Orta; tablo ve göstergeler yeniden düzenlenir | Orta; kart ve renk sistemi değişir |
| Yeni özellik gerektirir mi | Hayır (trend çizgisi için fiyat geçmişi zaten var) | **Evet**: BIST 100 / TÜFE kıyası için veri kaynağı | Hayır |

### Notlar

- Şirket logoları için gerçek logolar kullanılmadı; telif ve marka hakları nedeniyle renkli harf rozetleri önerilir.
- Taslaklarda yazı tipleri Google Fonts'tan yükleniyor. Gerçek uygulamada `@fontsource` paketiyle uygulamanın içine gömülür; dışarıya istek gitmez ve çevrimdışı da çalışır.
- B'deki "BIST 100 farkı" ve TÜFE çizgisi örnek değerlerdir; bu kıyas henüz uygulamada yok ([ONERILER.md](ONERILER.md)'deki "kıyaslama" önerisi).
- Seçilen yön mevcut Ionic yapısı korunarak uygulanır. Ek olarak `setupIonicReact({ mode: 'ios' })` ile tüm bileşenler aynı sade dile geçer.

### Uygulanan: A + C'nin alt menüsü (yalnızca mobil)

![Uygulanan tasarım](docs/tasarim/uygulanan-a.jpg)

**Genel**
- Uygulama yalnızca telefon için tasarlandı. Geniş ekranda açılırsa ortada telefon genişliğinde bir sütun olarak görünür.
- Inter yazı tipi uygulamanın içine gömüldü (`@fontsource-variable/inter`); dışarıya istek gitmez.
- Tüm uygulama iOS görünümüne alındı: `setupIonicReact({ mode: 'ios' })`.
- Kartlar çerçevesiz, açık gri dolgulu.

**Alt menü:** C'deki koyu, yüzen çubuk. Sekmeler sırasıyla Portföy, Takip, ortada gradyanlı **+** (yeni işlem), İşlemler ve Ayarlar. Arama, portföy ekranının sağ üst köşesine taşındı.

**Portföy ekranı**
- Büyük toplam değer; bugünkü değişim ve toplam getiri hemen altında.
- Dönem seçicili kâr/zarar grafiği.
- Maliyet, açık K/Z ve gerçekleşen K/Z özeti.
- Her hisse satırında renkli harf rozeti, 30 günlük trend çizgisi, değer ve K/Z.
- Grafik toplam değeri değil **toplam kâr/zararı** çizer. Böylece yeni bir alım, grafikte kazanç gibi sıçrama yapmaz.
