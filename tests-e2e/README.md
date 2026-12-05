# Eşdeğerlik testleri

Aynı senaryolar iki hedefe karşı koşar:

- `npm run test:eski`: bugünkü Next.js paneli (test veritabanıyla, port 3112). Önce burada yeşil olmalı.
- `npm run test:yeni`: Expo web paneli (port 3113). Geçiş, burada da yeşil olunca tamamlanmış sayılır.

Yalnızca `.env.test.local`'daki test veritabanına bağlanır; canlı proje ref'i görülürse çalışmaz.

## Komutlar

| Komut | Ne yapar |
|---|---|
| `npm run db:push` | Migration'ları test veritabanına uygular |
| `npm run seed` | Test verisini yükler (koşu başında otomatik) |
| `npm run seed:verify` | Seed'i çevrimdışı (PGlite) doğrular |
| `node scripts/kapsam.mjs --ayrinti` | Envanterdeki her senaryonun bir testi ya da gerekçeli istisnası var mı |
| `E2E_LIST_ONLY=1 npx playwright test --list` | Sunucusuz test listesi / derleme kontrolü |

## Yazım kuralları

1. Test başlığı envanter ID'siyle başlar: `test("MRK-12 Pasif filtresi yalnız pasifleri listeler", ...)`. Bir test birden çok ID taşıyabilir.
2. Eleman bulma yalnızca erişilebilir yollarla: `getByRole`, `getByLabel`, `getByText`, `getByPlaceholder`. CSS sınıfı, `data-*`, etiket adı yok.
3. Seed'deki ad, sayı ve tarihler `fx` (lib/fixtures.mjs) üzerinden; metin sabiti olarak yazılmaz. Arayüz metinleri (düğme, başlık, hata mesajı) envanterdeki gibi birebir yazılır.
4. Her spec dosyası `freshData()` ile başlar.
5. Otomatikleştirilemeyen senaryo (ör. gerçek kamera) ilgili klasörün `kapsam-disi.json` dosyasına gerekçesiyle yazılır.

## Yeni panel (Expo web) için erişilebilirlik sözleşmesi

Testler bugünkü panelin erişilebilir adlarına dayanır. Yeni panel aynılarını üretmeli:

- Form alanları görünen etiketle ilişkilendirilir (`aria-label` / `accessibilityLabel` = etiket metni).
- Tablolar `role="table"`, satırlar `row`, başlıklar `columnheader`, hücreler `cell`.
- Düğmeler `role="button"` ve görünen metinle aynı ad; bağlantılar `role="link"`.
- Sekmeler, diyaloglar ve uyarılar `tab`/`dialog`/`alert` rolleriyle.
- Sayfa başlığı `heading` (seviye 1).
