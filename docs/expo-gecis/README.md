# Expo geçişi

> **Karar (2026-12-05): web Next.js'te kalır, Expo uygulaması (`uygulama/`) yalnız iOS ve Android içindir.**
> Kullanıcının gördüğü web (tanıtım sitesi, panel, `/giris`, `/d/[kod]`) bugünkü Next.js uygulamasıdır; Expo web
> yayınlanmaz. Ortak katman korunur: Next sayfaları veriyi `src/lib/loaders/*` ile okur, telefon aynı fonksiyonları
> `/api/v1/veri` ve eylemleri `/api/v1/eylem` üzerinden kullanır; doğrulama, biçimlendirme ve hesaplar `@/lib` ile ortaktır.
> Gerekçe: Expo web'de ana sayfanın JS yükü ~778 KB (gzip) ve Next.js'te ~212 KB; site SEO/hız ister, merkez paneli
> masaüstü ağırlıklıdır. `tests-e2e` artık web'in (TARGET=eski) gerileme testidir; TARGET=yeni (Expo web) eşdeğerliği
> ürün hedefi değildir. Aşağıdaki belgeler web taşıması sırasında yazıldı; ekran envanteri ve karar listesi geçerlidir.

- [TEST-PLANI.md](TEST-PLANI.md): test katmanları, "sorunsuz geçti" kriterleri, sıra (önce web, sonra mobil).
- [envanter/](envanter/): bugünkü web panelinin ekran ekran sözleşmesi. Her test senaryosu buradaki bir ID'ye bağlıdır.
- Test düzeneği: [`tests-e2e/`](../../tests-e2e/) (yalnızca test veritabanına bağlanır).

## Envanter özeti

| Dosya | Kapsam | Ekran | Senaryo |
|---|---|---|---|
| [merkez.md](envanter/merkez.md) | Merkez yönetimi (firmalar, kullanıcılar, yetkiler, modüller, personel, projeler) | 31 | 219 |
| [projeler-personel.md](envanter/projeler-personel.md) | Müşteri paneli: projeler ve personel | 18 | 199 |
| [finans.md](envanter/finans.md) | Teklifler, bordrolar, cari hesap, faturalar, puantaj, sözleşmeler | 20 | 216 |
| [operasyon.md](envanter/operasyon.md) | Devriye, izinler, iş planlama, mesajlar, ziyaretçiler, vardiya, formlar, eğitim, denetim, risk, savunma, profil, panel, bildirimler, arama | 28 | 261 |
| [portal-giris-kabuk-api.md](envanter/portal-giris-kabuk-api.md) | Personel portalı, giriş/oturum, kabuk ve menü, 24 API rotası | 7 | 135 |
| **Toplam** | | **104** | **1.030** |

Kapsam dışı (Next.js'te kalır): tanıtım sitesi (`src/app/(site)`, 7 sayfa).
Envanterde belirsiz kalan: `/d/[code]` (QR etiketlerinin açtığı herkese açık devriye sayfası). Basılı etiketler bu adresi gösterdiği için adresin çalışmaya devam etmesi şart.

## Belirsiz maddelerde kural

Envanterlerde `BELIRSIZ` işaretli maddeler var (tutarsız görünen ama bugün böyle çalışan davranışlar). Varsayılan kural:

1. **Bugünkü davranış aynen korunur.** Test, bugünkü davranışı kayıt altına alır; yeni panel de aynısını yapar.
2. Açıkça hata olan davranışlar (örn. `?ay=13` başlığında "undefined", hatanın kullanıcıya hiç gösterilmemesi) **ayrı bir listeye** yazılır ve düzeltilip düzeltilmeyeceğine kullanıcı karar verir. Karar verilene kadar korunur.
3. Saat dilimi: bugün tarihler sunucunun saat dilimiyle biçimleniyor. Canlı sunucu `Europe/Istanbul` (2026-12-03'te ölçüldü); envanterlerdeki "sunucu UTC olabilir" notları bu yüzden geçersiz. Test sunucusu `TZ=Europe/Istanbul` ile çalışır; yeni panel tarihleri cihazın saat diliminden bağımsız olarak açıkça `Europe/Istanbul` ile biçimler.
