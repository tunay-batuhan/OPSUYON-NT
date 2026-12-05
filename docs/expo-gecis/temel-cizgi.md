# Temel çizgi: bugünkü web'de kırmızı testler

Eşdeğerlik testleri (tests-e2e/, 1006 test) ilk kez bugünkü Next.js paneline karşı koşturuldu (`TARGET=eski`). Aşağıdaki
tablo o koşuda kırmızı çıkan testleri ve her birinin nedenini listeler.

**Sonuç (koşu bitti):** 785 geçti, 136 kırmızı, 85 atlandı. Atlananların 20'si bilinçli (`bordrolar-bayrak`, bayrak
kapalı), 65'i hiç koşmadı (aşağıda "Koşmayan 65 test"). Kırmızıların alanlara dağılımı: operasyon 44, projeler-personel
38, finans 22, portal-giris-kabuk-api 18, merkez 14. Tablolar koşu sürerken yazıldı: ilk tablo 1–57, "İkinci bölüm"
58–91, "Üçüncü bölüm" 92–136. Bu belgedeki düzeltmeler bu koşudan sonra yapıldı; eski panelde yeniden koşunca A/B
satırlarının yeşile dönmesi beklenir (B satırlarında ortam yine yavaşsa tekrar kırılabilir).

Kategoriler:

- **A — test hatası:** yanlış seçici, yanlış beklenen metin, zamanlama, veri hakkında yanlış varsayım ya da başka testin
  bıraktığı veriye bağımlılık. Test düzeltildi, aynı davranışı ve aynı senaryo kimliğini denetlemeye devam ediyor.
- **B — veri / ortam:** seed eksiği, saat dilimi, koşu sırasında yeniden seed ya da yavaş test veritabanı. Testte bir şey
  yanlış değil; gerekiyorsa bekleme süresi uzatıldı.
- **C — gerçek web hatası:** web kendi amaçladığı davranışla çelişiyor. Test olduğu gibi bırakıldı (kırmızı kalır);
  karar için aşağıdaki "Gerçek web hataları" bölümüne bakın.

Yeni panelde (`TARGET=yeni`) kırmızı çıkan bir test bu listede **C** olarak duruyorsa sorun eski paneldedir; yeni paneli
o test için şimdilik suçlamayın. **A** ve **B** satırları düzeltildi; eski panelde yeniden koşunca yeşil olmaları beklenir.

## Ortak nedenler

1. **Akışla gelen sayfa (A).** Sayfaların çoğunda `loading.tsx` var: `page.goto` bittiğinde önce iskelet görünür, tablo biraz
   sonra yerleşir. Anlık okuyan yardımcılar (`columnTexts`, `cellOf`, `tableRows`, `locator.count()`) boş sonuç alıyordu.
   Düzeltme: `finans/_helpers.ts` (`tableReady`, `cellOf`, `columnTexts`), `merkez/_helpers.ts` (`tableReady`, `permRow`),
   `projeler-personel/_helpers.ts` (`columnTexts`) ve tek tek testlerde, okumadan önce tablo başlığı / satır beklenir.
2. **İndirme yönlendirmesi 307 (A).** `/api/documents/[id]`, `/api/forms/[id]` vb. `NextResponse.redirect` kullanır, durum
   kodu 307'dir; testler 302 bekliyordu (envanter "302" yazıyor ama kod 307 döner).
3. **Süzgeç çubuğundaki açılır listeler (A).** `FilterBar` `<label>` ile `<select>`'i sarar; etiket metnine seçeneklerin
   metni de eklenir, `getByLabel(exactLabel("Ay"))` eşleşmez. Yeni yardımcı: `operasyon/_helpers.ts` `filterSelect`
   (`getByRole("combobox", { name, exact: true })`).
4. **İşçi yeniden başlayınca veri sıfırlanır (A).** Bir test kırılınca Playwright işçiyi yeniden başlatır, `freshData`
   veriyi yeniden yükler; önceki testin eklediği kayda dayanan sonraki testler de kırılıyordu (DNT-6/7/8, DEV-45).
   Bu testler artık kaydı yoksa kendileri ekliyor.
5. **Yavaş sunucu eylemi (B).** Test veritabanı uzakta; sunucu eylemi + sayfa yenilemesi 5 sn'yi aştı (izlerde eylem
   yanıtı 5 sn içinde bitmemiş). Aynı dönemde yeniden seed de "statement timeout" / "deadlock" verdi. Eylem sonrası ilk
   denetime 20 sn süre verildi; seed hataları ortam kaynaklı, dosyada değişiklik yok.
6. **Başta boşluk olan metin (A).** Simgeli satırlarda (`<Simge /> {metin}`) JSX bir boşluk düğümü bırakır. Playwright
   `getByText(/^…/)` düzenli ifadesi metnin ham hâline uygulanır; `^Personel sorun bildirdi` bu yüzden eşleşmez.
   Desen `^\s*…` yapıldı (ISP-28/33/34).
7. **Rol kaydı bitmeden bağlam kapanıyordu (A).** `setRolePerms` yardımcıları "Rolü kaydet"ten sonra herhangi bir
   `status` öğesini bekliyordu; sayfada zaten görünür bir `status` olduğu için bekleme hemen bitiyor, yönetici bağlamı
   kapanınca kayıt yarıda kalıyordu (izde rol POST'u yanıtsız). Artık "Rol kaydedildi." mesajı beklenir
   (operasyon/_helpers.ts, projeler-personel/_helpers.ts, mesajlar.spec.ts, panel.spec.ts).
8. **Silinen kaydın dosyası geri gelmiyor (B).** `reseed()` yalnız veritabanını yükler (`--no-files`); dosyalar koşu
   başında bir kez yüklenir. Bir spec belgeyi / cari kaydı silince (SZL-5, CAR-28) dosya Storage'dan da silinir, satır
   geri gelir ama dosyası gelmez; sonraki indirme testleri 404 alır. Bu testler hazırlıkta `restoreSeedFiles()`
   (portal-giris-kabuk-api/_helpers.ts → seed/files.mjs, upsert) çağırır.
9. **Büyük harfli tablo başlıkları (A).** Ortak `Table` bileşeni başlıklara CSS `uppercase` uygular; `innerText` bunu
   yansıtır ("AD SOYAD"). `projeler-personel/_helpers.ts` `columnTexts` başlık adlarını `innerText` ile okuduğu için
   hiçbir sütunu bulamıyordu ("Ad soyad sütunu -1"; projeler-personel'deki kırmızıların yarısı). Başlıklar artık
   `textContent` ile okunur (finans yardımcısı zaten böyle yapıyordu).
10. **`has` iç seçicisi kapsamdan kurulmuştu (A).** `taskCard(taskGroup(...), başlık)` kartı
    `filter({ has: bölüm.getByRole("heading") })` ile arıyordu; iç seçici kartın içinde "bölüm >> başlık" olarak
    aranır ve hiç eşleşmez. Kök artık sayfadır (portal-giris-kabuk-api/_helpers.ts; PRT-11/14/16/18/22).

## Tablo

| Test | Dosya:satır | Kat. | Neden | Yapılan düzeltme |
|---|---|---|---|---|
| BRD-13 | finans/bordrolar.spec.ts:73 | A | Tablo akışla gelmeden `columnTexts` okudu, boş dizi | `columnTexts`/`cellOf` önce tablo başlığını bekler (finans/_helpers.ts) |
| BRD-11 | finans/bordrolar.spec.ts:147 | A | İndirme 307 döner, test 302 bekliyordu | 302 → 307 |
| BRD-16 | finans/bordrolar.spec.ts:248 | A | Aynı (307) | 302 → 307 |
| CAR-35 CAR-36 | finans/cari-giris.spec.ts:84 | B | Oturum düştü, sayfa tanıtım ana sayfasına gitti; o sırada seed eşzamanlı çalıştırılmıştı | Yok (yeniden koşulacak) |
| CAR-33 | finans/cari-giris.spec.ts:222 | A | `archiveOrg` satırı akış bitmeden saydı (0), hiçbir firma arşivlenmedi | Önce "{n} firma" başlığı beklenir |
| CAR-13 CAR-14 | finans/cari-hesap.spec.ts:177 | A | Akış: `columnTexts` boş | Ortak yardımcı düzeltmesi |
| CAR-17…20 | finans/cari-hesap.spec.ts:228 | A | Akış: `columnTexts` boş | Ortak yardımcı düzeltmesi |
| CAR-24 CAR-25 | finans/cari-hesap.spec.ts:333 | B | Dosya yükleme eylemi 5 sn'de bitmedi ("Yükleniyor…") | Eylem sonrası denetime 20 sn |
| CAR-26 CAR-27 | finans/cari-hesap.spec.ts:360 | B | Testin başındaki `reseed()`: "statement timeout" | Yok |
| CAR-28 | finans/cari-hesap.spec.ts:400 | B | Silme eylemi 5 sn'de bitmedi; tablo bir an boşalınca `row` 0 sayıldı | 2 satır beklemesi öne alındı, 20 sn |
| CAR-15 | finans/cari-hesap.spec.ts:428 | B | `reseed()`: deadlock | Yok |
| PNT-14 | finans/puantaj.spec.ts:277 | A | 307 | 302 → 307 |
| SZL-6 | finans/sozlesmeler.spec.ts:55 | A | Akış: `columnTexts` boş | Ortak yardımcı düzeltmesi |
| SZL-8 | finans/sozlesmeler.spec.ts:80 | A | 307 | 302 → 307 |
| SZL-10 | finans/sozlesmeler.spec.ts:165 | B | Test 11 sözleşmeyi tek tek yüklüyor; yeni panelde 60 sn'lik test süresi yetmedi (10. yüklemede süre doldu) | Yalnız bu teste `test.setTimeout(120_000)`; denetlenen davranış aynı |
| TKL-71 TKL-76 | finans/teklifler-detay.spec.ts:195 | A | Yeni teklif formundaki kişisiz hizmet satırları da kaydediliyor; düzenlemede onların bedel kutusu var, `price(0)` onlardan birini buldu | Bedel kutusu sayısı = satır − 1 (yalnız hesaplanan satırda kutu yok) |
| TKL-32 | finans/teklifler-form.spec.ts:149 | A | Fareyle art arda "Hizmet ekle": boş satır odak kaybedince "Hizmet adı zorunlu" çıkıyor, düğme kayıyor, her ikinci tıklama boşa düşüyor (16/30) | Düğmeye klavyeyle (Enter) basılır |
| TKL-33 | finans/teklifler-form.spec.ts:163 | B | İşçi yeniden başlarken seed: "statement timeout" | Yok |
| TKL-15 | finans/teklifler-liste.spec.ts:59 | A | Akış: `cellOf` başlıkları boş okudu ("Sütun yok") | Ortak yardımcı düzeltmesi |
| TKL-21 | finans/teklifler-liste.spec.ts:81 | A | Aynı | Ortak yardımcı düzeltmesi |
| TKL-7 | finans/teklifler-liste.spec.ts:97 | A | Akış: `columnTexts` boş | Ortak yardımcı düzeltmesi |
| TKL-9 | finans/teklifler-liste.spec.ts:115 | A | Aynı | Ortak yardımcı düzeltmesi |
| TKL-12 | finans/teklifler-liste.spec.ts:145 | A | Aynı | Ortak yardımcı düzeltmesi |
| MRK-15 | merkez/firmalar.spec.ts:79 | A | Akış: `?durum=xyz` sonrası `tableRows` boş | `listedOrgs` önce tabloyu bekler |
| MRK-19 | merkez/firmalar.spec.ts:126 | A | Akış: `tableRows` boş | `tableReady` |
| MRK-34 | merkez/firmalar.spec.ts:298 | A | Üst çubuktaki genel "Ara" kutusu da textbox | Denetim `main` içiyle sınırlandı |
| MRK-45 | merkez/firmalar.spec.ts:445 | A | Akış: satır bulunamadı (`undefined.split`) | Önce satır beklenir. Ayrıca `uniq()` harfle başlarsa "Ad soyad" alanı büyütüyordu (v8yrh → V8yrh): ad artık rakamla başlıyor |
| MRK-18 | merkez/firmalar.spec.ts:466 | **C** | `?sayfa=5` son sayfaya (2) değil 1. sayfaya yönleniyor | Yok (test kırmızı kalır; aşağıya bakın) |
| MRK-60 | merkez/iletisim-islem.spec.ts:241 | A | Son kişiye özel ayar kaldırılınca sayfa yenilenip yetki grubu kapanıyor (`details open` = grupta istisna var mı); düğme gizli kalınca "pressed" bulunamadı | `clickOverride`: durum gizli öğede beklenir, grup gerekirse yeniden açılır (merkez/_helpers.ts) |
| MRK-113 | merkez/kullanicilar-detay.spec.ts:264 | A | Aynı (grup kapanıyor; ayrıca eski satır yenilenmeden okundu) | `clickOverride` |
| MRK-78 | merkez/kullanicilar.spec.ts:274 | A | Akış: "Arşivle" düğmeleri tablo gelmeden sayıldı, firma arşivlenmedi | Önce satır beklenir |
| MRK-169 MRK-170 | merkez/personel-detay.spec.ts:147 | A | `GROUP_RE` kart başlığını ("Evraklar" + "17 belge") da eşliyordu | Desen "Evraklar…" kapsayıcısını dışlar |
| MRK-172 | merkez/personel-detay.spec.ts:256 | A | Aynı | Aynı |
| MRK-151 | merkez/personel-detay.spec.ts:291 | A | Akış: `tableRows` boş | Önce satır beklenir |
| MRK-117 | merkez/personel.spec.ts:194 | A | MRK-60 ile aynı (grup kapanıyor) | `clickOverride` |
| MRK-211 | merkez/yetkiler-roller.spec.ts:139 | A | "Görüntüle" adı tam eşleşmesiz: "Firma Görüntüleyici" bağlantısını da saydı | `exact: true` |
| MRK-203 | merkez/yetkiler-roller.spec.ts:203 | A | Yetkisiz merkez rolünde de menüde "İş Planlama" var (her merkez kullanıcısı görür, src/lib/menu.ts); uyarı merkez rolünde hiç çıkmaz | Merkez boş rolünde önizleme = yalnız "İş Planlama", uyarı yok; uyarı boş müşteri rolüyle denetlenir |
| BLD-4 | operasyon/bildirimler.spec.ts:162 | A | Başsız Chromium PDF'i sekmede açmaz; yeni sekmenin adresi boş, `new URL("")` hata | Sekmenin isteği (`context` "request" olayı) denetlenir |
| BLD-7 | operasyon/bildirimler.spec.ts:183 | B | İşçi yeniden başlarken seed: "statement timeout" | Yok |
| DNT-1 | operasyon/denetimler.spec.ts:52 | A | FilterBar seçimi `getByLabel(exactLabel)` ile bulunamaz | `filterSelect` |
| DNT-4 | operasyon/denetimler.spec.ts:145 | A | Aynı | `filterSelect` |
| DNT-5 | operasyon/denetimler.spec.ts:165 | A | DNT-4 kırılınca veri sıfırlandı (DNT-11/12 kayıtları gitti) + akış | Liste testleri `describe` içinde; `beforeAll` kayıtları yoksa ekler; okumadan önce bağlantı beklenir |
| DNT-6 | operasyon/denetimler.spec.ts:174 | A | DNT-11/12 kayıtlarına bağımlılık (sıfırlandı) | Aynı (`ensureInspections`) |
| DNT-8 | operasyon/denetimler.spec.ts:186 | A | Aynı | Aynı |
| DNT-7 | operasyon/denetimler.spec.ts:202 | A | Aynı | Aynı |
| DEV-47 | operasyon/devriye-noktalar.spec.ts:164 | A | FilterBar seçimi | `filterSelect` |
| DEV-35 | operasyon/devriye-noktalar.spec.ts:264 | B | "PIN'i değiştir" eylemi 5 sn'de bitmedi (izde yanıt gövdesi tamamlanmamış) | 20 sn |
| DEV-44 | operasyon/devriye-noktalar.spec.ts:314 | B | "Pasife al" eylemi 5 sn'de bitmedi | 20 sn |
| DEV-45 | operasyon/devriye-noktalar.spec.ts:343 | A | DEV-39'un eklediği "Yangın Kapısı"na bağımlı; veri sıfırlanınca yok | Nokta yoksa test kendisi ekler; sayım başlıktan okunur |
| DEV-1 | operasyon/devriye-rapor.spec.ts:43 | A | `statBox` "(?!\d)" kullanıyor; ipucu rakamla başlıyor ("0 eksik · …") | `statBox`'a `hint` parametresi |
| DEV-15 | operasyon/devriye-rapor.spec.ts:67 | A | Seed açık turda 2. noktayı (B Blok otopark) okutmuş; test 3. nokta sanıyordu | Beklenen "Henüz okutulmayan: Ana giriş kapısı, Yangın merdiveni" |
| DEV-10 | operasyon/devriye-rapor.spec.ts:90 | A | FilterBar seçimi (ayrıca tarih aralığı ipucu rakamla başlıyor) | `filterSelect`, `statBox` ipucu |
| DEV-5 | operasyon/devriye-rapor.spec.ts:149 | A | FilterBar seçimi | `filterSelect` |
| DEV-12 | operasyon/devriye-rapor.spec.ts:196 | A | FilterBar seçimi | `filterSelect` |
| DEV-17 | operasyon/devriye-rapor.spec.ts:265 | **C** | `?sayfa=99` sunucu hatası sayfası ("This page couldn't load") | Yok (test kırmızı kalır) |
| DEV-18 | operasyon/devriye-rapor.spec.ts:274 | A | BLD-4 ile aynı (PDF sekmesinin adresi boş) | Sekmenin isteği denetlenir |
| EGT-11 | operasyon/egitimler.spec.ts:174 | A | 307 | 302 → 307 |
| FRM-7 | operasyon/formlar.spec.ts:90 | A | 307 | 302 → 307 |

Henüz koşmamış testlerde aynı kalıplar önceden düzeltildi: `savunmalar` (307), `ziyaretciler` / `vardiya` / `izinler` /
`devriye-rapor` (`filterSelect`), `panel` ("Yaklaşan Sözleşme" ipucu "60 gün…" rakamla başlıyor), `merkez` ve
`projeler-personel` tablo okuyucuları (akış).

## İkinci bölüm (58–91)

İlk tablodan sonra eklenen kalıp düzeltmeleri (307, `filterSelect`, `statBox` ipucu) koşu başladıktan sonra yazıldığı için
IZN-4, VRD-1, VRD-9, ZYR-2, PNL-3 ve SVN-6 eski kodla kırıldı; hata metinleri eski seçiciyi gösteriyor, dosyalar zaten
düzeltilmişti.

| Test | Dosya:satır | Kat. | Neden | Yapılan düzeltme |
|---|---|---|---|---|
| ISP-28 | operasyon/is-planlama-detay.spec.ts:225 | A | Sorun kutusu metni boşlukla başlıyor, `/^Personel sorun bildirdi · /` eşleşmiyor (ortak neden 6) | `^\s*` |
| ISP-33 | operasyon/is-planlama-detay.spec.ts:280 | A | Aynı (`Sorun bildirdiniz · `) | `^\s*` |
| ISP-34 | operasyon/is-planlama-detay.spec.ts:300 | A | ISP-33 kırılınca veri sıfırlandı, görev yine "Onay bekliyor": "İşi bitirdim" yok. 308/313. satırlarda da ortak neden 6 | Görev bekliyorsa önce kabul edilir; `^\s*` |
| ISP-10 | operasyon/is-planlama.spec.ts:341 | B | 4 dosyalı atama 5 sn'de bitmedi (izde POST yanıtsız, düğme hâlâ kapalı) | Sonuç mesajlarına 20 sn |
| ISP-2 | operasyon/is-planlama.spec.ts:367 | B | İşçi yeniden başlarken seed zaman aşımı | Yok |
| IZN-4 | operasyon/izinler.spec.ts:111 | A | Eski `exactLabel` süzgeç seçicisi (dosya zaten düzeltilmişti) | `filterSelect` (önceden) |
| IZN-5 | operasyon/izinler.spec.ts:120 | A | "İzin türü" süzgeci `getByLabel(exactLabel)` | `filterSelect` |
| MSJ-1 | operasyon/mesajlar.spec.ts:32 | B | İşçi yeniden başlarken seed zaman aşımı | Yok (rol yardımcısı ayrıca sağlamlaştırıldı, ortak neden 7) |
| MSJ-2 | operasyon/mesajlar.spec.ts:92 | A | Test sırası: aynı dosyada önce koşan MSJ-12 `geceVardiyasi` konusunu merkez olarak açıp okundu yazıyordu; MSJ-2 konuyu okunmamış bekliyordu (koşu 1'de dosya atlandı; MSJ-12 yeşile dönünce görüldü, eski panelde de aynı) | MSJ-2 MSJ-11/12'den önceye alındı |
| PNL-3 | operasyon/panel.spec.ts:95 | A | Eski `statBox` (ipucu rakamla başlıyor; dosya zaten düzeltilmişti) | `statBox` ipucuyla (önceden) |
| PNL-4 | operasyon/panel.spec.ts:115 | A | Görünür projesi olmayan müşteri girişte reddediliyor ("Hesabınıza henüz proje tanımlanmamış", auth.ts; GIR-26 da bunu bekler). Test önce yetkiyi kaldırıp sonra giriş yapıyordu | Önce giriş, sonra yetki kaldırılır, sonra /panel; rol kaydı "Rol kaydedildi." ile beklenir |
| RSK-1 | operasyon/risk-analizi.spec.ts:69 | A | Süzgeç seçicisi `getByLabel(exactLabel)` | `filterSelect` |
| RSK-2 | operasyon/risk-analizi.spec.ts:173 | A | Süzgeç seçicisi; ayrıca RSK-11/14 kaydına bağımlı | `filterSelect`; liste testleri `ensureRisks` ile kaydı kendisi ekler |
| RSK-4 | operasyon/risk-analizi.spec.ts:185 | A | Aynı | Aynı |
| RSK-6 | operasyon/risk-analizi.spec.ts:228 | A | RSK-1 kırılınca veri sıfırlandı, RSK-11/14 kayıtları yok | `ensureRisks` (beforeAll) |
| RSK-5 | operasyon/risk-analizi.spec.ts:242 | A | Aynı | `ensureRisks` (beforeAll) |
| SVN-6 | operasyon/savunmalar.spec.ts:136 | A | 307 (dosya zaten düzeltilmişti) | 302 → 307 (önceden) |
| VRD-1 | operasyon/vardiya.spec.ts:55 | A | Eski süzgeç seçicisi; 68. satırdaki fırça deseni de kırıktı (aşağıda) | `filterSelect` (önceden), fırça deseni |
| VRD-9 | operasyon/vardiya.spec.ts:74 | A | Eski süzgeç seçicisi; ayrıca sabit Şubat, delta atamalarının başladığı günden (startDays -200) önce kalıyor, ızgara boş ve sütunsuz | `filterSelect`; ay fixtures'tan seçilir: bu aydan geriye, başı atama penceresinde olan en yakın ay |
| VRD-5 | operasyon/vardiya.spec.ts:161 | A | Fırça deseni `^N\s*Gece (8 saat)`: parantez kaçışsız, grup sayılıyor | `esc()` ile kaçış |
| VRD-7 | operasyon/vardiya.spec.ts:196 | A | `setRolePerms` kaydı beklemeden bağlamı kapattı, yetki kalkmadı, hücre boyandı (ortak neden 7) | "Rol kaydedildi." beklenir |
| ZYR-2 | operasyon/ziyaretciler.spec.ts:80 | A | Eski süzgeç seçicisi (dosya zaten düzeltilmişti) | `filterSelect` (önceden) |
| ZYR-8 | operasyon/ziyaretciler.spec.ts:168 | B | "Çıkış yaptı" eylemi 5 sn'de bitmedi (izde POST yanıtsız) | 20 sn |
| ZYR-9 | operasyon/ziyaretciler.spec.ts:185 | B | İşçi yeniden başlarken seed zaman aşımı | Yok |
| API-T6 | portal-giris-kabuk-api/api.spec.ts:129 | B | SZL-5 sözleşmeleri silince dosyalar Storage'dan gitti; reseed geri koymaz, kendi belgesi 404 (ortak neden 8) | `restoreSeedFiles()` hazırlığı |
| API-T8 | portal-giris-kabuk-api/api.spec.ts:175 | **C** | Logo yanıtında `Content-Security-Policy` `default-src 'none'` değil, `frame-ancestors 'self'` | Yok (test kırmızı kalır) |
| API-T9 | portal-giris-kabuk-api/api.spec.ts:196 | **C** | 11 MB yükleme 400 yerine 500 | Yok (test kırmızı kalır) |
| API-T15 | portal-giris-kabuk-api/api.spec.ts:355 | B | CAR-28 dosyalı faturayı silince dosya Storage'dan gitti; cari dosyası 404 | `restoreSeedFiles()` hazırlığı |
| GIR-56 | portal-giris-kabuk-api/giris.spec.ts:251 | A | `getByText("Nokta okutuldu")` "1 / 2 nokta okutuldu" ile de eşleşiyor (katı mod) | `exact: true` |
| GIR-57 | portal-giris-kabuk-api/giris.spec.ts:259 | A | GIR-56 kırılınca işçi yeniden başladı; paylaşılan telefon sayfası (`p`) tanımsız | GIR-56 düzeltmesiyle çözülür |
| GIR-60 | portal-giris-kabuk-api/giris.spec.ts:265 | A | Aynı | Aynı |
| GIR-62 | portal-giris-kabuk-api/giris.spec.ts:281 | A | Aynı | Aynı |
| GIR-61 | portal-giris-kabuk-api/giris.spec.ts:293 | A | GIR-56 ile aynı katı mod çakışması | `exact: true` |
| GIR-59 | portal-giris-kabuk-api/giris.spec.ts:330 | A | Aynı | `exact: true` |
| GIR-54 (kilit) | portal-giris-kabuk-api/giris.spec.ts:353 | A | GIR-59 kırılınca veri sıfırlandı; GIR-63'ün açtığı 2. tur yok, "2 devriye sürüyor" çıkmıyor | GIR-59 düzeltmesiyle çözülür |

## Üçüncü bölüm (92–136)

| Test | Dosya:satır | Kat. | Neden | Yapılan düzeltme |
|---|---|---|---|---|
| KBK-6 | portal-giris-kabuk-api/kabuk-menu.spec.ts:462 | A | KBK-12 ve KBK-13 iki süre uyarısını kalıcı kapatır; zil toplamı seed değerinden 2 düşük | Toplam canlı sayaçtan (`/api/notifications/count`) alınır, okunmamış konu sayısı seed'e karşı denetlenir |
| GIR-11 | portal-giris-kabuk-api/oturum-yonlendirme.spec.ts:94 | A | Ana sayfanın (tanıtım sitesi) üst çubuğunda da "Ana menü" adlı gezinme var | Panel menüsünün yönetim bağlantısı ve "Çıkış yap" düğmesi yok denetlenir |
| PRT-11 | portal-giris-kabuk-api/portal-gorevlerim.spec.ts:68 | A | `taskCard` iç seçicisi bölümden kuruluyordu (ortak neden 10) | Kök sayfa |
| PRT-22 | …:194 | A | Aynı | Aynı |
| PRT-14 | …:211 | A | Aynı | Aynı |
| PRT-16 | …:223 | A | Aynı | Aynı |
| PRT-18 | …:285 | A | Aynı; ayrıca PRT-14'ün kabul ettiği göreve bağlı | Aynı |
| PRS-30 | projeler-personel/personel-detay.spec.ts:135 | A | `cellTexts` akışla gelen satırı beklemeden okudu | `cellTexts` önce satırı bekler |
| PRS-24 | …:192 | A | 6 ekran + 2 rol değişikliği, her biri ayrı yönetici oturumu: 60 sn yetmedi | `test.setTimeout(180_000)` |
| PRS-35 | …:215 | B | "Hesap aç" sonucu 5 sn'de gelmedi | 20 sn |
| PRS-36 | …:243 | A | PRS-35 kırılınca veri sıfırlandı, hesap yok | `ensureAccount`: hesap yoksa önce açılır |
| PRS-37 | …:260 | A | Aynı | Aynı |
| PRS-5, PRS-12, PRS-13, PRS-18 | projeler-personel/personel-liste.spec.ts:55/97/105/145 | A | Başlık büyük harf (ortak neden 9) | `columnTexts` `textContent` okur |
| PRS-10 | …:78 | A | `selectOptions` kutu yerleşmeden okudu (boş dizi) | Önce kutu beklenir |
| PRS-14 | …:229 | A | Görevden alma döngüsü düğmeleri tablo gelmeden saydı, hiç atama sonlanmadı | Önce tablo / boş durum beklenir; sonuca 20 sn |
| PRS-40, PRS-45 | projeler-personel/personel-ozluk.spec.ts:27/56 | A | Ortak neden 9 | `columnTexts` |
| PRS-48 | …:151 | A | Satırlar tablo gelmeden sayıldı | Önce ilk satır beklenir |
| PRS-49 | …:169 | A | `cellTexts` akış | `cellTexts` bekler |
| PRS-68 | projeler-personel/personel-yonlendirme.spec.ts:10 | B | Giriş 30 sn'de yönlenmedi (dosyanın yeniden seed'inden hemen sonra); aynı dosyada PRS-69 aynı girişle geçti | Yok |
| PRJ-112 | projeler-personel/projeler-aktar.spec.ts:128 | A | sr-only radyoya `check({ force: true })` noktaya tıklayıp başka yere düştü | Kartın başlığına tıklanır ("1 · Ne aktarılacak?" grubu), sonra radyonun seçili olduğu denetlenir |
| PRJ-115 | …:159 | **C** | 10 MB üstü dosyada uyarı yerine sunucu hatası (API-T9 ile aynı kök) | Yok (test kırmızı kalır) |
| PRJ-117 | …:173 | A | Ortak neden 9 | `columnTexts` |
| PRJ-123 | …:232 | A | "Hatalı" sütunu `?? "—"` ile yazılır: 0 "0" görünür; test 0 için "—" bekliyordu (işleniyor satırında sayılar boş → "—") | Beklenen değerler seed'e göre (`null` → "—") |
| PRJ-80, PRJ-82 | projeler-personel/projeler-belgeler.spec.ts:88/175 | A | Ortak neden 9 | `columnTexts` |
| PRJ-94 | …:204 | A | `uploadAy` sayfadaki her "Ay" kutusunu tutuyordu; "Tümü" görünümünde filtre çubuğunda da "Ay" var | `uploadAy` "Tümü" seçeneği olan (filtre) kutuyu dışlar |
| PRJ-93 | …:239 | A | Aynı | Aynı |
| PRJ-93 (kayıt) | …:254 | A | Kategori, form etkileşime hazır olmadan seçildi; "Denetim tarihi" hiç çıkmadı | `uploadDocument` türün alanı görünene kadar seçimi yineler (20 sn) |
| PRJ-89 | …:324 | A | PRJ-76 "Diğer"i 12 belgeye tamamlıyor; silinecek seed belgesi 2. sayfaya düştü | Belge adıyla süzülerek açılır |
| PRJ-74 | …:335 | A | `chipNames` çipler gelmeden okudu | Önce çip beklenir |
| PRJ-101 | projeler-personel/projeler-finans.spec.ts:64 | A | Ortak neden 9 | `columnTexts` |
| PRJ-32 | projeler-personel/projeler-genel.spec.ts:242 | A | Alan hatası simgeyle başlıyor, `/^Bu proje kodu…$/` eşleşmiyor (ortak neden 6) | `^\s*` |
| PRJ-25 | …:295 | A | `tabNames` sekmeler gelmeden okudu | Önce sekme beklenir |
| PRJ-9 | projeler-personel/projeler-liste.spec.ts:144 | A | PNL-4 ile aynı: görünür projesi olmayan müşteri girişte reddedilir | Önce giriş, sonra proje kapatılır |
| PRJ-35, PRJ-38, PRJ-41 | projeler-personel/projeler-personel.spec.ts:28/63/99 | A | Ortak neden 9 | `columnTexts` |
| PRJ-42 | …:111 | B | PRJ-41'den sonra yeni işçinin `beforeAll`'u (`setModule`) iz dosyası hatasıyla kırıldı ("file data stream has unexpected number of bytes", iz zip'i kesik); aynı anda başka bir koşu `test-results/`'ı kullanıyordu | Yok (bkz. "Koşmayan 65 test") |
| PRJ-59, PRJ-66 | projeler-personel/projeler-puantaj-izin.spec.ts:63/134 | A | Ortak neden 9 | `columnTexts` |
| PRJ-67 | …:154 | B | PRJ-66'dan sonra yeni işçinin `beforeAll`'u (`setModule`) 5 sn'de anahtarın yeni hâlini göremedi | `setModule` bekleyişi 20 sn (üç alanın yardımcısında) |

## Koşmayan 65 test

Hepsi aynı mekanizma: bir test kırılınca Playwright işçiyi yeniden başlatır, yeni işçi dosyanın `beforeAll`
kancalarını yeniden çalıştırır. Kanca kırılırsa hata o anki teste yazılır, dosyanın kalan testleri "did not run" olur.
`test.describe.serial` kullanılan dosya yok.

| Dosya | Koşmayan | Kırılan kanca (hata yazılan test) | Neden |
|---|---|---|---|
| finans/teklifler-form.spec.ts | 16 | `freshData` → seed (TKL-33) | Seed "statement timeout" (B) |
| operasyon/mesajlar.spec.ts | 16 | `freshData` → seed (MSJ-1) | Seed "statement timeout" (B) |
| projeler-personel/projeler-personel.spec.ts | 12 | `setModule("projeler")` (PRJ-42) | İz dosyası hatası, eşzamanlı koşu (B) |
| operasyon/ziyaretciler.spec.ts | 9 | `freshData` → seed (ZYR-9) | Seed "statement timeout" (B) |
| projeler-personel/projeler-puantaj-izin.spec.ts | 7 | `setModule("projeler")` (PRJ-67) | Yavaş anahtar, 5 sn bekleme (B; bekleme 20 sn yapıldı) |
| operasyon/bildirimler.spec.ts | 3 | `freshData` → seed (BLD-7) | Seed "statement timeout" (B) |
| finans/cari-hesap.spec.ts | 2 | `freshData` → seed (CAR-15) | Seed "deadlock detected" (B) |

Test tarafında yapılanlar: kancayı tetikleyen önceki kırmızılar (TKL-32, MSJ, ZYR-8, PRJ-41/66 vb.) düzeltildi, böylece
işçi yeniden başlamaz; `setModule`'ün bekleyişi uzatıldı. Seed zaman aşımı / kilitlenme `lib/harness.ts` `reseed()` ve
paylaşılan test veritabanındaki yükten geliyor; bu dosyalara dokunulmadı. Öneri (harness sahibine): `reseed()` "statement
timeout" ve "deadlock detected" hatalarında bir kez yeniden denesin, ve aynı anda iki koşu aynı `test-results/`
klasörünü kullanmasın (`outputDir` koşu başına ayrı).

### Koşmayan testler koşunca çıkan sıra bağımlılığı: PRJ-51

PRJ-51 (`projeler-personel/projeler-personel.spec.ts:246`, "Başlamış görevde Görevden al") temel çizgide koşmadı
(dosya PRJ-42'den sonra "did not run"). Yeni panelde koşunca kırıldı, ama neden panel değil test sırası (A):
aynı dosyada önce koşan PRJ-44, sayfalamayı denemek için alfa projesine bugün başlayan 8 kişi aktarır (`runImport`).
"Tümü" listesi aktifleri başlangıç tarihine göre sıraladığı için bu 8 kişi öne geçer, Mehmet Öztürk 2. sayfaya düşer;
PRJ-51 `endBtn(page, "Mehmet Öztürk")` ile 1. sayfada satırı arar, bulamaz, 60 sn'de zaman aşımı (iz: "12 aktif · 1
ayrılan", satırlar bugünün tarihli). Eski panel aynı sırayla koşulsa aynı sonuç çıkar. Öneri (test sahibine): PRJ-51
kişiyi `?durum=tumu&ad=mehmet` ile süzerek arasın ya da PRJ-44 kendi eklediği atamaları geri alsın. Yeni panelde
düzeltilecek bir şey yok.

## Gerçek web hataları (C)

İlk ikisinin kökü aynı: liste sorgusu `.range(from, to)` ile sayfalanıyor; sayfa numarası kayıt sayısını aşınca PostgREST
416 (PGRST103 "Requested range not satisfiable") döner. supabase-js hata yanıtında `count`'u doldurmaz (`null`).

1. **MRK-18, Merkez › Firmalar `?sayfa=5`** (11 aktif firma): `src/lib/loaders/merkez-firmalar.ts`'te `count` `null`
   gelince `total = 0` olur ve `redirect(pageHref(..., total ? pageCount(total) : 1))` **1. sayfaya** yönlendirir.
   Kodun yorumu ve envanter (merkez.md MRK-18: "`?sayfa=5` açılınca `?sayfa=2`'ye yönlenir") son sayfayı söylüyor.
   Test izi: `?sayfa=5` → `/merkez/firmalar` (sayfa parametresi yok). Aynı kalıp (`range` + boş sayfada yönlendirme)
   kullanıcılar, iletişim talepleri ve işlem geçmişi listelerinde de var. Silme sonrası son sayfanın boşaldığı durumda
   (offset = toplam) PostgREST 200 döndüğü için o senaryo çalışıyor.
2. **DEV-17, Devriye Kayıtları `?bas=…&bit=…&sayfa=99`** (4 tur): `src/lib/loaders/operasyon-devriye.ts`
   `if (list.error) throw list.error;` 416 hatasını fırlatıyor; sayfa "This page couldn't load / A server error
   occurred" gösteriyor. Envanter (operasyon.md DEV-17) son sayfaya yönlendirme diyor. Commit'li sürümde de aynı satır var
   (bu, taşıma sırasında eklenmiş bir hata değil).

Öneri: sayfa sınır dışındaysa önce `count`'u ayrı ( `head: true` ) sorguyla alıp son sayfaya yönlendirmek ya da
PGRST103 hatasında son sayfayı hesaplamak. Karar verilene kadar iki test kırmızı kalır; KARAR-LISTESI.md'ye eklenebilir.

Diğer iki hata birbirinden bağımsız:

3. **API-T8, `/api/firma-logo/[id]` güvenlik başlığı ezilir.** Rota yanıta `Content-Security-Policy: default-src 'none'`
   koyuyor (logo yanıtında betik / gömülü içerik çalışmasın diye). `next.config.ts` `headers()` ise tüm yollara
   (`/:path*`) `Content-Security-Policy: frame-ancestors 'self'` ekliyor ve yanıtta bu kalıyor; rotanın değeri
   kayboluyor. Test: beklenen `default-src 'none'`, gelen `frame-ancestors 'self'`. Çözüm seçenekleri:
   `headers()` kaynağını `/api/firma-logo` dışında bırakmak ya da iki yönergeyi tek başlıkta birleştirmek.
4. **API-T9, `/api/imports` 10 MB sınırı ulaşılamaz.** Rota dosyayı `req.formData()` ile okuyup sonra
   `file.size > 10 MB` ise 400 "Dosya 10 MB'tan büyük olamaz." döndürüyor. Ama `src/proxy.ts` eşleyicisi `/api/imports`'u
   da kapsıyor ve Next 16 proxy'den geçen gövdeyi 10 MB'ta kesiyor (sunucu günlüğü: "Request body exceeded 10MB for
   /api/imports…", ardından "TypeError: Failed to parse body as FormData"). `formData()` `try` içinde olmadığı için
   yanıt 500. Kullanıcı 10 MB'tan büyük dosya yükleyince anlaşılır uyarı yerine sunucu hatası görür. Çözüm seçenekleri:
   proxy eşleyicisinden `/api/imports`'u çıkarmak ya da `middlewareClientMaxBodySize`'ı büyütmek, ve `formData()`
   hatasını 400 ile yakalamak.
   Aynı hata arayüzde de görünür: PRJ-115 (Projeler › Excel aktar, 11 MB dosya) "Dosya 10 MB'tan büyük olamaz."
   uyarısını alamaz.

Not (C değil, bilgi): TKL-32'deki kayan düğme gerçek kullanıcıda da olur (boş Hizmet satırından "Hizmet ekle"ye
tıklayınca uyarı çıkıp düğme kayar, tıklama boşa düşer). Test klavyeyle bastığı için bundan etkilenmez.

## 2026-12-04: yerel veritabanı ve Next.js 16.4.6 ile tam turlar

Bulut test projesi disk kotasını bitirince (sorgular 15–80 sn) turlar yerel Supabase'te (OrbStack) koşuldu; Next.js
16.4.3 → 16.4.6 (güvenlik). Sonuç: **eski 970 geçti / 16 kırmızı**, **yeni 977 geçti / 9 kırmızı** (20 bilinçli atlandı).

- Ortak kırmızılar karar listesinde: MRK-18 (#15), DEV-17 (#16), API-T8 (#17), API-T9 ve PRJ-115 (#18), PRT-14/16/18 (#20);
  bilinen: PRS-14, PRJ-51.
- Yerel sunucu çok hızlı olduğu için ortaya çıkan test yarışları (A), düzeltildi ve iki panelde 3'er kez yeşil:
  - PRJ-64, PRJ-73: ikinci kayıttan sonra ilk kaydın mesajı hâlâ ekranda olduğundan tablo yenilenmeden okunuyordu →
    tablo `toPass()` ile beklenir.
  - DEV-15: eski panelde "1 / 3" mobil "Nokta" etiketiyle aynı kutuda; tam metin yerine `toContainText`.
- Yalnız eski panelde, tek başına koşunca geçen (sıra/zamanlama): CAR-5, PRJ-9, MRK-109, MRK-68, MRK-213.
- MRK-203, MRK-208 (eski): #20 (rol mesajı hızlı sunucuda kaybolur). Next 16.4.3 ve 16.4.6'da 3'er tekrar: ikisinde de
  ara sıra kırmızı; sürüm farkı yok.
