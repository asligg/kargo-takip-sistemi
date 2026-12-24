# Test raporu

Son çalıştırma: 24 Aralık 2026 · Node.js 24 · PostgreSQL 17 · örnek verilerle ayrı bir test veritabanı

| Komut | Kapsam | Sonuç |
|---|---|---|
| `npm test` | Birim: ücret, otomatik sevk, takip numarası, girdi doğrulama | 17 / 17 geçti |
| `npm run test:api` | REST API: oturum, takip, şubeler, adresler | 14 / 14 geçti |
| `npm run lint`, `npx tsc --noEmit` | Kod kalitesi ve tipler | Hatasız |

## Nasıl çalıştırılır?

`npm test` veritabanı ve sunucu gerektirmez. `npm run test:api` için uygulama örnek verilerle çalışıyor olmalıdır
(`npm run dev`); testler oluşturdukları kayıtları siler. Başka bir yerel port için `API_URL` ortam değişkeni kullanılır.

## API testlerinde denenen durumlar

| Durum | Beklenen |
|---|---|
| Ekle → oku → güncelle → sil (şube ve adres) | 201 → 200 → 200 → 204, sonra 404 |
| Geçersiz alan, bozuk JSON | 400 |
| Oturumsuz istek, yanlış parola, değiştirilmiş çerez | 401 |
| Yetkisiz rol | 403 |
| Olmayan kayıt, başka müşterinin adresi, SQL benzeri kimlik | 404 |
| Desteklenmeyen metot | 405 |
| Kullanımdaki şubeyi silme | 409 |
| JSON olmayan gövde | 415 |

## Elle yapılan testler

| Test | Sonuç |
|---|---|
| İletişim formunu geçersiz bilgiyle gönderme: alan hataları çıkar, kayıt oluşmaz | Geçti |
| Yanlış teslimat kodu reddedilir, doğru kodla gönderi teslim edilir | Geçti |
| Kurye atanınca 6 haneli kod alıcının Gmail kutusuna ulaşır | Geçti |
| Başka şubenin gönderisini kuryeye atama sunucuda reddedilir | Geçti |
| Aynı günün 101. gönderisine yeni takip numarası verilir | Geçti (önceki hata düzeltildi) |
| Malatya → Sivas: 25 kg Adana üzerinden, 760 kg doğrudan gider | Geçti |
| Şube ve adres düzenleme ekranları: hatalı değer reddedilir, doğru değer kaydedilir | Geçti |
| Ana sayfa, takip, ücret hesaplama ve şube paneli 375 px genişlikte taşmaz | Geçti |
