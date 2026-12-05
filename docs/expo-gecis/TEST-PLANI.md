# Expo geçişi — test planı ve kabul kriterleri

Amaç: Panel (yönetim + müşteri + personel portalı) tek Expo koduyla web, Android ve iOS'ta çalışacak.
İş bittiğinde **web'deki her özellik bugünküyle aynı çalışacak**. Bu belge bunun nasıl kanıtlanacağını tanımlar.

## 1. Mimari (testin dayandığı varsayımlar)

| Parça | Nerede | Ne olacak |
|---|---|---|
| Tanıtım sitesi (`src/app/(site)`) | Next.js | Değişmez. |
| Eski panel (`src/app/(app)`, `(portal)`) | Next.js | Geçiş bitene kadar canlıda **olduğu gibi** çalışır. Yeni panel tamamlanıp kabul testlerini geçince devreden çıkar; geri dönüş için bir süre yerinde kalır. |
| İş mantığı (server actions, PDF/Excel üretimi, yetki kontrolleri) | Next.js | Yeniden yazılmaz. Yeni panel aynı fonksiyonları `/api/v1/...` köprüsüyle çağırır. Böylece kurallar tek yerde kalır. |
| Veritabanı, RLS, RPC'ler | Supabase | Değişmez. Yeni panel aynı kurallarla bağlanır. |
| Yeni panel | `uygulama/` (Expo, expo-router) | Web (statik çıktı), Android, iOS. |
| Ortak kod | `src/lib` içindeki saf modüller (zod şemaları, hesaplamalar, biçimlendirme) | İki taraf da aynı dosyayı kullanır; kopya yok. |

Next.js tarafında yapılacak değişiklikler bilerek küçük tutulur:
1. Supabase istemcisinin çereze ek olarak `Authorization: Bearer` başlığını da kabul etmesi.
2. `/api/v1/` altında köprü rotaları (mevcut fonksiyonları çağırır, mantık eklemez).
Bu iki değişiklik dışında eski panelin dosyalarına dokunulmaz.

## 2. Test ortamı

- **Canlı veritabanına hiçbir test yazmaz.** Yerel `.env.development.local` canlıyı gösterdiği için testler ayrı bir dosyadan (`.env.test.local`) okur ve test betiği canlı proje ref'ini görürse çalışmayı reddeder.
- **Test veritabanı:** Ayrı, ücretsiz bir Supabase projesi (`opsuyon-test`). 47 migration bu projeye uygulanır. Bu makinede Docker yok ve bellek 8 GB; yerel Supabase yığını simülatörle birlikte makineyi kilitler, bu yüzden bulut test projesi seçildi.
- **Sabit test verisi (seed):** Her çalıştırmadan önce aynı veri yüklenir. Roller:
  - `admin` (merkez, tüm yetkiler)
  - `kisitli` (merkez, birkaç yetki; ret davranışlarını test etmek için)
  - `musteri` (müşteri hesabı, 1–2 proje)
  - `personel` (saha personeli)
  - Her modül için en az bir kayıt: proje, personel, teklif, bordro dönemi, cari, izin, devriye turu, görev, ziyaretçi, form, eğitim, denetim, vb.
- **Hızlı SQL/RLS testleri:** Mevcut PGlite düzeneği (Supabase'e gerek yok).

## 3. Test katmanları

### K1 — Ortak mantık birim testleri (Vitest)
Hesaplamalar (tazminat, izin günleri, bordro motoru, teklif hesabı), zod şemaları, tarih/para biçimlendirme.
Aynı dosyalar iki tarafta kullanıldığı için tek sefer test edilir.

### K2 — Köprü sözleşme testleri
Her `/api/v1` rotası için: yetkisiz istek → 401, yetkisi olmayan rol → aynı hata mesajı, geçerli istek → eski panelin aynı işlemiyle **aynı veritabanı sonucu**.

### K3 — Eşdeğerlik testleri (çekirdek katman, Playwright)
- Senaryolar `docs/expo-gecis/envanter/*.md` dosyalarındaki test maddelerinden yazılır (her madde bir ID taşır: `MRK-12`, `PRS-4`…).
- Senaryolar arayüz teknolojisinden bağımsız yazılır: rol, etiket ve görünen metinle (`getByRole`, `getByLabel`, `getByText`) eleman bulunur.
- **Aynı test paketi iki hedefe karşı koşar:**
  1. Eski panel (Next.js): önce burada yeşil olmalı. Bu, senaryonun doğru yazıldığının kanıtıdır.
  2. Yeni panel (Expo web): burada da yeşil olmalı. Bu, eşdeğerliğin kanıtıdır.
- **Veri karşılaştırması:** Liste ve detay ekranlarında görünen satırlar/alanlar iki hedeften metin olarak çıkarılır ve karşılaştırılır (aynı seed, aynı filtre → aynı satırlar, aynı sayılar, aynı tarih/para biçimi).
- **Yetki matrisi:** Her rol × her ekran için sonuç (açılır / şu adrese yönlenir) iki hedefte aynı olmalı.
- **Çıktılar:** PDF/Excel aynı uç noktadan üretilir; dosya adı, sayfa sayısı ve metin içeriği karşılaştırılır.

### K4 — Mobil testleri (Maestro)
- Envanterin kritik akışları (giriş, görev kabul/bitir + fotoğraf, devriye QR, izin talebi, bordro PDF görüntüleme, bildirim) iOS simülatöründe, sonra Android emülatöründe.
- **İki simülatör asla aynı anda açılmaz** (makine donuyor). Önce iOS, kapat, sonra Android.
- Kamera/QR, dosya seçme ve anlık bildirim gerçek cihazda elle de denenir (simülatör bunları tam taklit etmiyor).

### K5 — Eski web bozulmadı testi (her adımda)
Next.js tarafında her değişiklikten sonra:
1. `next build` hatasız.
2. K3 paketi eski panele karşı tamamen yeşil.
3. Tanıtım sitesi, `/giris`, `/api/health` duman testi.
Biri kırmızıysa o değişiklik canlıya gitmez.

### K6 — Pilot
- Yeni web paneli canlıda ayrı bir adreste açılır, eski panel varsayılan olarak kalır.
- Mobil: iOS TestFlight + Google Play iç test kanalı.
- 2 hafta gerçek kullanıcıyla paralel kullanım; bulunan her fark envantere senaryo olarak eklenir.

## 4. "Sorunsuz geçti" kararının kriterleri

Hepsi sağlanmadan eski panel kapatılmaz:

1. Envanterdeki senaryoların **%100'ü** yeni web panelinde yeşil.
2. Aynı paket eski panelde de yeşil (senaryolar doğru ve eski panel bozulmamış).
3. Yetki matrisi iki tarafta birebir aynı.
4. Kritik mobil akışlar iOS ve Android'de yeşil, gerçek cihazda elle doğrulanmış.
5. Pilot süresinde açık kritik hata yok.
6. Geri dönüş denenmiş: tek ayarla eski panele dönülebildiği test edilmiş.

## 5. Sürümleme kuralları

- Tek sürüm numarası (kök `package.json` + `uygulama/app.json`).
- JS değişiklikleri: EAS Update (aynı gün, mağaza onayı yok). Yerel modül değişince yeni mağaza sürümü (`runtimeVersion: fingerprint`).
- Telefonlarda eski sürüm bir süre kalır: veritabanı ve `/api/v1` değişiklikleri **yalnızca ekleyerek** yapılır, var olan alan/rota anlamı değiştirilmez.
- `/api/v1/surum` uç noktası en düşük desteklenen sürümü döner; altındaki uygulama güncellemeye zorlanır.

## 6. Sıra — önce web, sonra mobil

**Aşama A — web (simülatör yok):**
1. Envanter (`envanter/`), seed ve test projesi.
2. Eşdeğerlik paketini eski panele karşı yaz ve yeşile getir. Bu, bugünkü web'in kayıt altına alınmış hâlidir; sonraki her adım buna göre ölçülür.
3. Next.js: Bearer desteği + `/api/v1` köprüsü (K2 + K5).
4. Expo iskeleti: giriş, kabuk, menü, yetki (GIR/KBK senaryoları), yalnızca web hedefinde.
5. Modül modül ekranlar: her modül, kendi senaryoları yeni web panelinde yeşil olunca "bitti" sayılır.
6. Web pilotu ve geçiş (K6'nın web kısmı).

Aşama A boyunca kod yalnızca React Native bileşenleriyle yazılır (HTML/DOM yok). Böylece aynı ekranlar Aşama B'de değişmeden telefonda da çalışır. Sürpriz olmasın diye her modül bittiğinde iOS simülatöründe tek bir açılış kontrolü yapılır.

**Aşama B — mobil:**
7. Cihaz özellikleri (bildirim, kamera/QR, dosya, biyometrik giriş), Maestro akışları (önce iOS, sonra Android, hiçbir zaman aynı anda).
8. TestFlight + Play iç test, mağaza yayını.
