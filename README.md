# Yeşil Kargo · Kargo Takip Sistemi

Yeşil Kargo; bir kargo firmasının gönderi kabulünden teslimata kadar tüm süreçlerini yöneten, müşterilerin gönderilerini anlık olarak takip edebildiği web tabanlı kargo takip sistemi.

> İnternet Programlama dersi dönem projesi — Aslı Geçer (2023141068)

**Canlı site:** https://kargo-takip-sistemi-virid.vercel.app
(demo hesapların parolası `demo1234`; örnek: `musteri@demo.com`, `sube@demo.com`, `kurye@demo.com`, `yonetici@demo.com`)

## Özellikler

| Rol | İşlevler |
|---|---|
| **Ziyaretçi** | Takip numarası ile üye olmadan kargo sorgulama, rota haritası, ücret hesaplama, şube listesi |
| **Müşteri** | Üyelik, gönderi oluşturma, QR kodlu kargo etiketi, "Kargolarım" (gönderilen ve gelen), adres defteri, teslimat ve kurye puanlama |
| **Şube Personeli** | QR okutarak durum güncelleme, şubede gönderi kabulü, kuryeye gönderi atama |
| **Kurye** | Atanan gönderiler, alıcının 6 haneli doğrulama kodu ile teslimat, teslim edilemedi kaydı |
| **Yönetici** | Dashboard, şube / personel / kurye yönetimi, ücret tarifesi, tüm gönderiler, raporlar |

## Özgün özellikler

**Alıcı kontrolü — "Kargom yolda, planım değişti":** Alıcı, kargo dağıtıma çıkmadan önce teslimatı yönetir:
başka bir iş günü seçer, "şubeden kendim alacağım" der, komşusuna bıraktırır veya yeşil teslimat gününü seçer.
Üye alıcı bunu gönderi detayından, üye olmayan alıcı ise e-postadaki bağlantıdan (`/teslimat-yonet/<takip-no>`)
telefon numarasının son 4 hanesiyle doğrulayarak yapar. Tercih kurye ve şube ekranlarında görünür; "şubeden alacağım"
seçilen gönderiler kuryeye atanmaz, şube personeli doğrulama koduyla şubede teslim eder.

**Yeşil Kargo:** Her gönderinin tahmini karbon ayak izi (şehirler arası taşıma + son kilometre) gösterilir.
Alıcı acil olmayan kargosu için mahallesine haftada bir yapılan toplu dağıtımı ("yeşil teslimat günü") seçebilir.
Şubeden teslim (+15) ve yeşil gün (+10) tercihleri teslimatta yeşil puan kazandırır; puanlar gönderi oluştururken
indirim olarak kullanılır (10 puan = 1 TL, en fazla ücretin %20'si). Yönetici panelinde aylık CO₂ tasarrufu grafiği yer alır.

**Otomatik sevk:** Şubedeki kargolar varış şubesine göre gruplanır ve güzergâhı sistem seçer. Yük azsa kargolar, yolu en az uzatan
transfer merkezine giden kamyonlara eklenir; aynı yere yeterince yük birikince doğrudan araç daha az CO₂ ürettiği için o seçilir.
Aynı şehirdeki şubeler arasında kargo doğrudan gider. Personel yalnızca "Sevk et" düğmesine basar (`src/lib/dispatch.ts`).

**Kurye rota optimizasyonu:** Kurye panelinde dağıtımdaki gönderiler en kısa durak sırasına göre dizilir
(kuş uçuşu mesafeyle en yakın komşu + 2-opt sezgiseli). Haritada numaralı duraklar, optimize rota ile atanma sırası
arasındaki km ve CO₂ farkı gösterilir. "Navigasyonu başlat" düğmesi durakları sırasıyla Google Haritalar'a aktarır
(API anahtarı gerekmez). Denemek için: `kurye@demo.com` (Murat Çelik, 7 duraklı Kadıköy rotası) veya `kurye5@demo.com` (Ali Vural, 7 duraklı Çankaya rotası).

**Erişilebilir takip modu:** Üst menüdeki erişilebilirlik simgesiyle tek tıkla açılır; yazılar büyür,
kontrast artar, bağlantıların altı çizilir ve animasyonlar kapanır. Tercih tarayıcıda hatırlanır. Takip ve gönderi detay
sayfalarındaki **"Sesli dinle"** düğmesi, kargonun durumunu tarayıcının konuşma sentezi (Web Speech API) ile Türkçe okur.
Yaşlı ve görme güçlüğü olan kullanıcılar düşünülerek tasarlanmıştır.

Gönderi durum akışı:

```
Gönderi Oluşturuldu → Şubeye Teslim Edildi → Transfer Merkezinde* → Varış Şubesinde → Dağıtımda → Teslim Edildi
                                                                                          ↘ Teslim Edilemedi

* Doğrudan sevkte bu adımın yerini "Varış Şubesine Yolda" alır.
```

## Kullanıcı giriş doğrulama

- Parolalar **bcrypt** ile özetlenerek saklanır; düz metin parola tutulmaz.
- Oturum çerezi (`httpOnly`, `sameSite=lax`) kullanıcı kimliği, bitiş zamanı ve **HMAC-SHA256 imzası** içerir.
  Çerez değiştirilirse imza tutmaz ve kullanıcı giriş sayfasına yönlendirilir. Oturum 8 saat geçerlidir.
- Aynı e-posta ile art arda 5 hatalı girişte hesap 15 dakika kilitlenir.
- Korumalı paneller önce `proxy.ts` ile, ardından her sayfada sunucu tarafında rol kontrolüyle (`requireRole`) korunur.
- İmza anahtarı `SESSION_SECRET` ortam değişkeninden okunur (`.env.example` dosyasına bakın).
- **Şifremi unuttum:** Giriş ekranındaki bağlantıyla e-postaya tek kullanımlık, 30 dakika geçerli sıfırlama bağlantısı gönderilir.
  Bağlantıdaki anahtarın veritabanında yalnızca SHA-256 özeti tutulur; aynı hesap için 15 dakikada en fazla 3 bağlantı üretilir.
  Kayıtlı olmayan e-posta için de aynı yanıt verilir. E-posta servisi tanımlı değilken (geliştirme) bağlantı ekranda gösterilir.
- **Parola değiştirme:** Müşteri, Profilim sayfasından mevcut parolasını doğrulayarak parolasını değiştirir.
  Parola değiştiğinde ya da sıfırlandığında önceki oturumlar (diğer cihazlar) geçersiz olur.

## E-posta bildirimleri

E-postalar **giden kutusu** yaklaşımıyla gönderilir: gönderi işlemiyle aynı veritabanı işleminde `Notification` tablosuna yazılır,
yanıt kullanıcıya döndükten sonra (`after`) **SMTP (Gmail)** veya **Resend** ile gönderilir. E-posta servisi yavaşlasa da kargo işlemi etkilenmez.

| Olay | Alıcıya giden e-posta |
|---|---|
| Her durum değişikliği | Yeni durum, şube, tahmini teslim tarihi, takip ve "teslimatı yönet" bağlantıları |
| Dağıtıma çıkış | 6 haneli teslimat doğrulama kodu |
| Teslim edildi | Teslimatı ve kuryeyi değerlendirme bağlantısı |
| Teslim edilemedi | Nedeni ve teslimatı yeniden planlama bağlantısı |
| Teslimat tercihi | Kaydedilen tercih; "şubeden alacağım" seçildiyse doğrulama kodu |
| Şifremi unuttum | Parola sıfırlama bağlantısı (içeriği kayda yazılmaz) |

`SMTP_USER` ve `SMTP_PASS` (Gmail adresi ve [uygulama parolası](https://myaccount.google.com/apppasswords)) tanımlıysa e-postalar SMTP ile,
değilse `RESEND_API_KEY` ile Resend üzerinden gönderilir. `@demo.com` adreslerine gerçek e-posta gönderilmez; kod ekranda gösterilir.
Hiçbiri tanımlı değilse e-postalar yalnızca kayda yazılır; şube panelindeki "Son gönderilen bildirimler" alanında
her e-postanın durumu (gönderildi / sırada / gönderilemedi / kayıt) görünür. Alan adı doğrulanmadan Resend yalnızca
hesabı açan kişinin kendi adresine gönderim yapar.

## Backend ile iletişim

- **Server Actions:** Formlar (giriş, kayıt, gönderi oluşturma, durum güncelleme, teslimat…) doğrudan sunucu fonksiyonlarına gönderilir;
  doğrulama sunucu tarafında yapılır ve alan bazlı hata mesajları forma geri döner.
- **REST API:** `/api/oturum`, `/api/subeler`, `/api/adresler` ve `/api/takip` uçları GET, POST, PUT ve DELETE metotlarını, JSON gövdesini
  ve uygun HTTP kodlarını kullanır. Tüm uçlar: [docs/API.md](docs/API.md). Adres düzenleme formu `PUT /api/adresler/:id` ile çalışır.
- **Canlı takip:** `GET /api/takip/<takip-no>` gönderinin güncel durumunu JSON olarak döndürür (kişisel bilgi içermez).
  Takip sayfası bu uç noktayı 5 saniyede bir sorgular ve yalnızca durum değiştiğinde sayfayı yeniler.

```json
{ "trackingNo": "KT2026110301", "status": "DAGITIMDA", "statusLabel": "Dağıtımda",
  "lastUpdate": "2026-11-03T08:45:00+03:00", "location": "İstanbul Kadıköy Şube", "eventCount": 6 }
```

## Teknolojiler

- **Next.js 16** (App Router, Server Components, Server Actions) + **TypeScript**
- **Tailwind CSS 4** — mobil uyumlu (responsive) arayüz
- **Leaflet + OpenStreetMap** — gönderi rota haritası
- **qrcode.react / html5-qrcode** — QR kod üretme ve kamerayla okuma
- **Recharts** — yönetici paneli grafikleri
- **PostgreSQL + Prisma ORM** — veritabanı, şema ve migration'lar (`prisma/schema.prisma`)
- **bcryptjs** — parola özetleme
- **Nodemailer (SMTP/Gmail)** veya **Resend** — e-posta gönderimi (isteğe bağlı)

## Proje durumu

Tüm ekranlar **PostgreSQL** veritabanı üzerinde (Prisma ORM) çalışır. Giriş doğrulama, parola sıfırlama ve değiştirme,
takip API'si, e-posta bildirimleri ve yönetici raporlarındaki müşteri değerlendirmeleri tamamlanmıştır.
Örnek veriler `npm run db:seed` ile yüklenir.

## Canlı yayın (Vercel)

Uygulama **Vercel** üzerinde, veritabanı **Prisma Postgres** (Frankfurt) üzerinde çalışır. `main` dalına her gönderimde site
kendiliğinden yeniden yayınlanır. Derleme adımı (`npm run build`) sırasıyla şunları yapar:

1. `prisma migrate deploy` — veritabanı şemasını günceller
2. `prisma/seed-if-empty.ts` — veritabanı boşsa demo verilerini yükler (doluysa dokunmaz)
3. `next build`

Vercel ortam değişkenleri: `DATABASE_URL` (veritabanı entegrasyonu ekler), `SESSION_SECRET` (zorunlu),
isteğe bağlı `APP_URL`, `SMTP_USER`, `SMTP_PASS`, `RESEND_API_KEY`, `MAIL_FROM`.

## Kurulum

Gereksinimler: Node.js 20.9 veya üzeri, PostgreSQL 15 veya üzeri

```bash
git clone https://github.com/asligg/kargo-takip-sistemi.git
cd kargo-takip-sistemi
npm install
cp .env.example .env.local   # DATABASE_URL, SESSION_SECRET (ve isteğe bağlı SMTP_USER, SMTP_PASS) değerlerini düzenleyin
npm run db:migrate           # veritabanını ve tabloları oluşturur
npm run db:seed              # örnek verileri yükler
npm run dev
```

`npm run db:studio` ile tablolar tarayıcıda görüntülenebilir.

Uygulama http://localhost:3000 adresinde açılır.

## Demo hesaplar

Tüm demo hesapların parolası: `demo1234`

Giriş sayfasındaki "Demo hesaplar" kutusundan tüm hesaplar tek tıkla seçilebilir.

| Rol | Hesaplar |
|---|---|
| Müşteri | musteri@demo.com (Elif Yılmaz), mehmet@demo.com, ayse@demo.com, kerem@demo.com |
| Şube Personeli | sube@demo.com (Sivas), kadikoy@demo.com, besiktas@demo.com, cankaya@demo.com, konak@demo.com, kayseri@demo.com, bursa@demo.com, antalya@demo.com, konya@demo.com, samsun@demo.com, trabzon@demo.com |
| Kurye | kurye@demo.com, kurye2@demo.com, kurye4@demo.com (Kadıköy) · kurye3@demo.com (Sivas) · kurye5@demo.com, kurye6@demo.com (Çankaya) · kurye7@demo.com (Konak) · kurye8@demo.com (Kayseri) · kurye9@demo.com (Beşiktaş) · kurye10@demo.com (Bursa) · kurye11@demo.com (Antalya) · kurye12@demo.com (Konya) · kurye13@demo.com (Samsun) · kurye14@demo.com (Trabzon) |
| Yönetici | yonetici@demo.com |

Örnek takip numaraları: `KT2026110301`, `KT2026110310`, `KT2026110288`, `KT2026110277`

**Ek örnek veriler:** `npm run db:seed` yukarıdaki demo verilere ek olarak `prisma/seed-extra.ts` ile
23 şube, 2 transfer merkezi, kuryeler, müşteriler ve 171 gönderi daha üretir.
Toplam: 34 şube + 5 transfer merkezi, 44 kurye, 12 müşteri, 195 gönderi. Yeni hesaplar da `demo1234` parolasını kullanır:
şube personeli `<şube>@demo.com` (ör. `uskudar@demo.com`, `kecioren@demo.com`, `bornova@demo.com`),
kuryeler `kurye15@demo.com` … `kurye44@demo.com`, müşteriler `deniz@demo.com`, `can@demo.com`, `berk@demo.com` vb.
12 müşterinin 8'inde adres defteri kayıtlıdır (toplam 15 adres; ör. `kerem@demo.com`: Ev, Ofis, Yazlık). Gönderi oluştururken
"Adres defterinden seç" ile gönderici veya alıcı bilgileri tek tıkla doldurulur.

**Demo hesaplarda denenebilecek işlemler:** Giriş sayfasındaki her demo hesabın panelinde üzerinde işlem yapılabilecek kayıtlar vardır:

| Hesap | Panelde hazır bekleyen işler |
|---|---|
| Şube personeli (`sube@`, `kadikoy@`, `cankaya@` … 11 hesap) | QR ile kabul edilecek gönderiler, transfer merkezine gönderilecek gönderi, yolda gelen (varış kaydı yapılacak) gönderi, kuryeye atanacak gönderiler, alıcının "şubeden alacağım" dediği ve şubede kodla teslim edilecek gönderi |
| Kurye (`kurye@` … `kurye14@`) | En az 3 dağıtım durağı: optimize rota, Google Haritalar navigasyonu, kodla teslim, teslim edilemedi kaydı |
| Müşteri (`musteri@`, `mehmet@`, `ayse@`, `kerem@`) | Farklı aşamalarda gönderdiği ve kendisine gelen kargolar, teslimat tercihi değiştirilebilecek kargolar, puanlanmayı bekleyen teslim edilmiş kargolar |
| Yönetici (`yonetici@`) | 195 gönderi, 39 şube/transfer merkezi ve 44 kuryeyle dashboard, raporlar ve yönetim ekranları |

Özgün özellikleri denemek için:
- `KT2026110366` ve `KT2026110381` → takip sayfasında "Alıcı mısınız? Teslimatı yönetin" (doğrulama: alıcı telefonunun son 4 hanesi)
- `KT2026110381` → alıcı "şubeden alacağım" dedi; `antalya@demo.com` ile şubede kodla teslim edilebilir
- `KT2026110345` → komşuya bırakılabilir notu (`kurye2@demo.com` ekranında)
- `musteri@demo.com` 120, `kerem@demo.com` 35 yeşil puanla başlar

Alıcısı demo hesap olan gönderilerde doğrulama kodu kurye ekranında gösterilir
(ör. `KT2026110301` için `482913`). Gerçek sistemde kod yalnızca alıcının e-postasına gönderilir.

## Test

17 birim ve 14 API testi vardır; kapsam ve sonuçlar: [docs/TEST.md](docs/TEST.md).

## Klasör yapısı

```
docs/                  # API dokümanı ve test raporu
tests/                 # birim ve API testleri
prisma/
  schema.prisma        # veritabanı şeması (12 tablo)
  migrations/          # şema değişiklik geçmişi
  seed.ts              # örnek veri yükleme
  seed-extra.ts        # ek örnek veri üretimi (şube, kurye, gönderi)
src/
  app/
    (site)/            # herkese açık sayfalar: ana sayfa, takip, giriş, kayıt, ücret hesapla…
    (panel)/
      musteri/         # müşteri paneli
      sube/            # şube personeli paneli
      kurye/           # kurye paneli
      yonetici/        # yönetici paneli
    actions/           # Server Actions (form işlemleri, sunucu tarafı doğrulama)
    api/               # REST API: oturum, subeler, adresler, takip (JSON)
  components/
    ui/                # Button, Card, Field gibi ortak bileşenler
    layout/            # site üst menüsü, panel kenar menüsü
    shipment/          # takip formu, durum zaman çizelgesi, harita, QR etiket/okuyucu
    forms/             # gönderi, durum güncelleme, teslimat, yönetim formları
  lib/
    data.ts            # veri erişim katmanı (Prisma sorguları)
    mail.ts            # e-posta gönderimi (SMTP/Resend, giden kutusu)
    password-reset.ts  # parola sıfırlama ve değiştirme
    db.ts              # PostgreSQL bağlantısı
    auth.ts            # oturum ve rol kontrolü
    mock-data.ts       # örnek veriler (seed kaynağı)
    validation.ts      # form ve API'nin ortak doğrulama kuralları
    api.ts             # REST API yardımcıları (hata yanıtı, yetki, JSON okuma)
    price.ts           # desi ve ücret hesaplama
    status.ts          # gönderi durumları
```

## Komutlar

| Komut | Açıklama |
|---|---|
| `npm run dev` | Geliştirme sunucusunu başlatır |
| `npm run build` | Üretim derlemesi alır |
| `npm run start` | Derlenmiş uygulamayı çalıştırır |
| `npm run lint` | ESLint kontrolü |
| `npm test` | Birim testleri (sunucu gerektirmez) |
| `npm run test:api` | REST API testleri (uygulama örnek verilerle çalışırken) |
| `npm run db:migrate` | Prisma şemasından veritabanı tablolarını oluşturur / günceller |
| `npm run db:seed` | Örnek verileri yükler (var olan veriler silinir) |
| `npm run db:studio` | Tabloları tarayıcıda görüntüler (Prisma Studio) |
