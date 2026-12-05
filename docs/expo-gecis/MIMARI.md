# Yeni panel mimarisi (Expo)

## İlke: mantık tek yerde

Veri okuma ve yazma kuralları (yetki, doğrulama, hesaplama, hata mesajları) bugün Next.js'te. **Yeniden yazılmaz.**
Expo uygulaması bunları Next.js'teki `/api/v1` üzerinden çağıran bir arayüzdür. Böylece iki panel aynı kodu çalıştırır ve aynı sonucu verir.

```
Expo (web / iOS / Android)
   │  aynı oturum çerezi (aynı alan adı)
   ▼
Next.js /api/v1
   ├─ /api/v1/veri/<ekran>?…      → src/lib/loaders/<ekran>.ts   (eski sayfa da AYNI loader'ı kullanır)
   ├─ /api/v1/eylem/<ad>          → src/app/actions/*.ts          (eski formların çağırdığı AYNI fonksiyon)
   └─ mevcut /api/* (PDF, Excel, belge) → aynen
   ▼
Supabase (RLS aynı)
```

## Next.js'te yapılan değişiklikler (küçük ve testle korunan)

1. **Oturum değişmez:** Yeni panel de eski panelle aynı çerez oturumunu kullanır (web aynı alan adında; telefon uygulamaları çerezi kendi saklar). Giriş/çıkış aynı `loginAction`/`logoutAction` ile.
2. **Loader'lar:** Her sayfanın veri çeken kısmı `src/lib/loaders/` altına taşınır; sayfa bu fonksiyonu çağırır, `/api/v1/veri` de aynı fonksiyonu JSON olarak döner. Taşınan her sayfa için eşdeğerlik testleri eski panelde yeniden koşar.
3. **Eylem köprüsü:** `/api/v1/eylem/<ad>` gövdedeki alanları `FormData`'ya çevirip aynı server action'ı çağırır; dönen `ActionState`'i (mesaj, alan hataları) aynen JSON döner. `redirect()` → `{ yonlendir: "/yol" }`, `notFound()` → 404.
4. **Köken denetimi:** köprü başka siteden gelen istekleri reddeder (aynı alan adı; CORS açılmaz).

## Expo uygulaması (`uygulama/`)

- `expo-router` (dosya tabanlı rotalar), adresler eski panelle **aynı** (`/merkez/kullanicilar/[id]` …). Böylece testler, yer imleri ve QR/derin bağlantılar aynı kalır.
- Web çıktısı: tek sayfa (SPA) statik dışa aktarım; Next.js aynı alan adında sunar (CORS gerekmez).
- Oturum: Supabase Auth (aynı kullanıcı adı → e-posta dönüşümü). Jeton web'de `localStorage`, telefonda `expo-secure-store`.
- Arayüz: yalnız React Native bileşenleri (HTML yok). Erişilebilirlik sözleşmesi: `tests-e2e/README.md` (etiketler, roller, tablolar).
- Ortak kod: `src/lib` içindeki saf modüller (zod şemaları, biçimlendirme, hesaplar) Metro ile doğrudan içe aktarılır, kopyalanmaz.
- Tarih biçimi her yerde `Europe/Istanbul`.

## Sürümleme

- Tek sürüm numarası; `uygulama/app.json` ve `/api/v1/surum` (en düşük desteklenen uygulama sürümü).
- `/api/v1` yalnızca ekleyerek değişir. Eski telefon sürümleri kırılmaz.
- JS değişiklikleri EAS Update, yerel değişiklikler mağaza sürümü (`runtimeVersion: fingerprint`).
