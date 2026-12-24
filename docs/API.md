# Yeşil Kargo REST API

Yerel adres: `http://localhost:3000` · Canlı adres: `https://kargo-takip-sistemi-virid.vercel.app`

İstek ve yanıtlar JSON'dur. Gövdeli isteklerde `Content-Type: application/json` gerekir.
Yetki isteyen uçlar, `POST /api/oturum` ile alınan `httpOnly` oturum çerezini kullanır.

## Uç noktalar

| Metot | Adres | Yetki | Açıklama | Başarılı yanıt |
|---|---|---|---|---|
| GET | `/api/takip/:no` | Herkes | Gönderinin güncel durumu (kişisel bilgi içermez) | 200 |
| GET | `/api/oturum` | Giriş yapan | Oturumdaki kullanıcı | 200 |
| POST | `/api/oturum` | Herkes | Giriş (`email`, `password`) | 200 |
| DELETE | `/api/oturum` | Herkes | Çıkış | 204 |
| GET | `/api/subeler` | Herkes | Şube listesi; isteğe bağlı `?sehir=Sivas&tur=sube` (`sube` / `transfer`) | 200 |
| GET | `/api/subeler/:id` | Herkes | Tek şube | 200 |
| POST | `/api/subeler` | Yönetici | Şube ekler | 201 + `Location` |
| PUT | `/api/subeler/:id` | Yönetici | Şubeyi günceller (tür değişmez) | 200 |
| DELETE | `/api/subeler/:id` | Yönetici | Hiç kullanılmamış şubeyi siler | 204 |
| GET | `/api/adresler` | Müşteri | Kendi adres defteri | 200 |
| GET | `/api/adresler/:id` | Müşteri | Kendi adresi | 200 |
| POST | `/api/adresler` | Müşteri | Adres ekler | 201 + `Location` |
| PUT | `/api/adresler/:id` | Müşteri | Adresi günceller | 200 |
| DELETE | `/api/adresler/:id` | Müşteri | Adresi siler | 204 |

PUT isteğinde tüm zorunlu alanlar gönderilir. "Adres defterim" sayfasındaki düzenleme formu `PUT /api/adresler/:id` ucunu,
takip sayfası `GET /api/takip/:no` ucunu kullanır. Diğer formlar Server Actions ile çalışır.

## Alanlar

**Şube:** `name`, `city`, `address` (en az 10 karakter), `phone`, `lat` (35–43), `lng` (25–45) zorunlu; `type` (`sube` / `transfer`) eklerken isteğe bağlı, varsayılan `sube`.

**Adres:** `title`, `name`, `phone` (05XX XXX XX XX), `city`, `district`, `address` (en az 10 karakter) zorunlu; `email` isteğe bağlı.

## Hata kodları

| Kod | Anlamı |
|---|---|
| 400 | Geçersiz alan veya bozuk JSON |
| 401 | Giriş yapılmamış ya da e-posta/parola hatalı |
| 403 | Rol bu işleme yetkili değil ya da hesap pasif |
| 404 | Kayıt yok (başka müşterinin adresi için de 404) |
| 405 | Uç nokta bu metodu desteklemiyor (gövdesiz yanıt) |
| 409 | Şube kullanımda, silinemez |
| 415 | Gövde JSON değil |
| 429 | Çok sayıda hatalı giriş, hesap geçici olarak kilitli |
| 500 | Beklenmeyen hata |

```json
{ "error": "Bazı alanlar geçersiz.", "fieldErrors": { "lat": "Enlem 35–43 arasında olmalıdır." } }
```

## Örnek

```bash
# Giriş yap ve çerezi kaydet
curl -c cerez.txt -H "Content-Type: application/json" \
  -d '{"email":"yonetici@demo.com","password":"demo1234"}' http://localhost:3000/api/oturum

# Şube ekle (201)
curl -b cerez.txt -H "Content-Type: application/json" \
  -d '{"name":"Zara Şube","city":"Sivas","address":"Cumhuriyet Cad. No:5 Zara","phone":"0346 111 22 33","lat":39.89,"lng":37.75}' \
  http://localhost:3000/api/subeler

# Sil (204)
curl -b cerez.txt -X DELETE http://localhost:3000/api/subeler/<id>
```
