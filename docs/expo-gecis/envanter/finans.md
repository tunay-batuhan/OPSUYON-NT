# Envanter — Finans: Teklifler, Bordrolar, Cari Hesap, Faturalar, Puantaj, Sözleşmeler

> Kaynak: `src/app/(app)/{teklifler,bordrolar,cari-hesap,faturalar,puantaj,sozlesmeler}` ve izlenen importlar
> (`src/components`, `src/lib`, `src/app/actions`, `src/app/api`, ilgili `supabase/migrations`).
> Kod okunarak çıkarıldı (dev sunucu / veritabanı çalıştırılmadı). Hesap örnekleri `lib/offer-calc.ts` ve
> `lib/payroll-engine.ts` birebir Node ile çalıştırılarak üretildi.
> UI metinleri kaynak koddaki gibidir (Türkçe, aynen). Bu dosya Expo sürümünün kabul sözleşmesidir.

---

## 0. Ortak kurallar (tüm sayfalar için geçerli)

### 0.1 Uygulama kabuğu ve kapılar
- **`src/app/(app)/layout.tsx`** (kapsam dışı ama her sayfanın üstünde): `requireUser()` → oturum yoksa `redirect("/")`. Personel hesabı (`kind === "personnel"`) → `redirect("/gorevlerim")`. Yani bu envanterdeki hiçbir sayfa personel hesabına açılmaz.
- Kapı fonksiyonları (`src/lib/auth.ts`, `src/lib/modules.ts`, `src/lib/payroll.ts`):
  | Fonksiyon | Davranış |
  |---|---|
  | `requireUser()` | oturum yok / profil pasif → `/` |
  | `requireStaff(perm?)` | müşteri → `/panel`, personel → `/gorevlerim` (`homePathFor`); izin verilmiş ama yoksa → `/merkez?yetki=yok` |
  | `hasPermission(user, p)` | yalnızca staff için true olabilir; `roleCode === "super_admin"` her izne sahip; aksi halde `user.permissions` (global) içinde olmalı |
  | `canAnywhere(user, p)` | staff ve global izin varsa true; yoksa `allPermissions` (herhangi bir projedeki izin birleşimi, `my_permission_union` RPC) içinde mi |
  | `requireAccess(module, perm)` | oturum yok → `/`; müşteri ve modül kapalı → `notFound()` (404); `canAnywhere(perm)` yoksa → `notFound()` |
  | `requirePayrollAccess(perms)` | oturum yok → `/`; **`PAYROLL_CALC_ENABLED === false` olduğu için HER ZAMAN `redirect("/bordrolar")`** (bkz. 0.6) |
  | `assertStaff(perm)` (server action) | staff değil / izin yok → `throw new Error("Bu işlem için yetkiniz yok.")` |
- `/merkez?yetki=yok` açıldığında merkez ana sayfasında uyarı: **"Bu bölüme erişim yetkiniz bulunmuyor."** (Notice, warning).
- `notFound()` → `src/app/not-found.tsx`: "404" / **"Sayfa bulunamadı"** / "Aradığınız sayfa yok ya da bu hesapta kullanıma açık değil." / düğme **"Ana sayfaya dön"** (→ `/`).
- Kapsamdaki ağaçlarda `error.tsx` YOK. Server action içindeki `throw` (ör. `removeLedgerFile`, `deleteFirmLedgerEntry` hata durumunda) Next.js'in varsayılan hata ekranına düşer (BELIRSIZ-1).

### 0.2 Yükleniyor iskeletleri (`loading.tsx`, `PageSkeleton`)
`PageSkeleton({stats, header})`: `role="status"`, `aria-busy`, `aria-label="Yükleniyor"`, üstte ilerleme çubuğu; `header` → başlık kemikleri; `stats` → 4 sayaç kartı kemiği; her zaman tablo iskeleti (5 satır); sr-only "Yükleniyor…".
| Dosya | stats | header |
|---|---|---|
| teklifler/loading.tsx | true | false |
| teklifler/yeni, ayarlar, maliyet, [id], [id]/duzenle /loading.tsx | false | false |
| bordrolar/loading.tsx ve maas, ucretler, ekle, sablon, avans /loading.tsx | false | false |
| cari-hesap/loading.tsx, fatura-ekle, tahsilat-ekle /loading.tsx | false | false |
| cari-hesap/faturalar, faturalar | loading yok (yalnızca redirect) | |
| puantaj/loading.tsx, puantaj/ekle/loading.tsx | false | false |
| sozlesmeler/loading.tsx | false | **true** (varsayılan; bu sayfanın layout'u yok, başlığı sayfa çiziyor) |

### 0.3 Biçimlendirme (`src/lib/format.ts`, `src/lib/payroll-shared.ts`)
- `formatMoney(n)` → `Intl.NumberFormat("tr-TR",{style:"currency",currency:"TRY"})`: `260000` → **`₺260.000,00`**, `-1234.5` → **`-₺1.234,50`**, `0` → `₺0,00`; `null/undefined` → `—`.
- `formatNumber(n)` → tr-TR, en fazla 2 ondalık: `66.7` → `66,7`, `7500` → `7.500`, `58333.33` → `58.333,33`.
- `formatDate(v)` → `dd.MM.yyyy` (`2026-12-03` → `03.12.2026`); boş → `—`. Saat dilimi verilmez → sunucunun TZ'si kullanılır (BELIRSIZ-2: timestamp alanlarında, ör. `created_at` 21:00–24:00 UTC aralığında, İstanbul gününden bir gün geri görünebilir; Expo aynı sonucu vermeli).
- `formatDateTime(v)` → `dateStyle:"short", timeStyle:"short"`: `2026-12-03T11:05Z` (UTC TZ) → **`3.12.2026 11:05`**.
- `formatPeriod(y,m)` → `"Kasım 2026"`; ay yoksa yalnızca yıl; yıl yoksa `—`. `MONTHS = Ocak…Aralık`.
- `formatBytes` → `"512 B"`, `"1.5 MB"` (nokta ile, 1 ondalık); boş → `—`.
- `tl(n)` (bordro) → 2 ondalık zorunlu: `28075.5` → `28.075,50`; sayfalarda arkasına `" ₺"` eklenir. `periodLabel(y,m)` → `"Kasım 2026"`.
- `formatRate(n)` → `20` → `20`, `18.5` → `18,5`.
- `isoDayInTurkey(offset)` / `istanbulNow()` → Europe/Istanbul günü / `{date:"YYYY-MM-DD", time:"HH:MM"}`.

### 0.4 Elle girilen sayı/tutar ayrıştırma (`src/lib/parse.ts`, `src/lib/schemas.ts`)
- `toMoney(s)`: binlik ayraçlı tam sayı `^-?\d{1,3}(\.\d{3})+$` → noktalar atılır: `"12.000"` → 12000, `"1.250.000"` → 1250000; diğerleri `toNumber`: `"12.500,75"` → 12500.75, `"12,5"` → 12.5, `"12.5"` → 12.5, `"abc"` → null. Boşluklar silinir.
- `toNumber(s)`: hem `,` hem `.` varsa noktalar silinip virgül ondalık; yalnız virgül → ondalık; `^-?\d+(\.\d+)?$` değilse null.
- Zod yapı taşları (mesajlar aynen):
  - `money(label,{required,min,max})`: `"{label} zorunlu"`, `"{label} geçerli bir tutar olmalı (ör. 12.500,75)"`, `"{label} en az {min} olmalı"`, `"{label} en fazla {max} olabilir"`.
  - `decimal(label,…)`: `"{label} zorunlu"`, `"{label} geçerli bir sayı olmalı"`, `"{label} en az {min} olmalı"`, `"{label} en fazla {max} olabilir"`.
  - `opt(label,max)`: `"{label} en fazla {max} karakter olabilir"`. `uuid(label)`: boş → `"{label} seçin"`, biçim → `"{label} geçersiz"`.
  - `date(label, required)`: `"{label} zorunlu"`, `"{label} geçerli bir tarih olmalı"`.
  - `email`: max 120 `"E-posta çok uzun"`, `"Geçerli bir e-posta adresi girin"` (`^[^\s@]+@[^\s@]+\.[^\s@]{2,}$`).
  - `phone`: `^\+?[0-9\s()-]{7,20}$` → `"Geçerli bir telefon numarası girin (örn. 0532 123 45 67)"`.
  - `month` = decimal("Ay", required, 1..12); `year()` = decimal("Yıl", required, 2000..2100) + `"Yıl tam sayı olmalı"`.
  - Zod varsayılan mesajları Türkçe (`z.config(z.locales.tr())`).

### 0.5 Ortak UI davranışları
- **Form** (`components/forms/form.tsx`): react-hook-form + aynı zod şeması tarayıcıda (`mode:"onTouched"`) ve sunucuda (`validate()`). İstemci doğrulaması geçmezse action çağrılmaz, hatalar alan altında (`role="alert"`, kırmızı). Sunucu doğrulaması düşerse banner **"Lütfen işaretli alanları düzeltin."** + alan hataları (yalnızca `path[0]` anahtarına). Action `{error}` → formun altında kırmızı banner; `{ok, message}` → yeşil banner (`role="status"`, metin seçilebilir). `resetOnSuccess` varsayılan true (form varsayılanlara döner). Action içinden `redirect` → hata gösterilmez, yönlenir. Beklenmeyen istisna → `"İşlem tamamlanamadı. Lütfen tekrar deneyin."`. Zorunlu alan etiketinde kırmızı `*`. `titleCase` alanlarda odak çıkınca `toTitleCase` (her kelimenin ilk harfi büyük; ≤4 harfli tamamen büyük kelimeler kısaltma sayılır).
  - **Bilinen davranış:** `useField` hatayı `formState.errors[name]` ile okur; `params.fee_vat` gibi iç içe adlı alanların hatası alan altında GÖRÜNMEZ (BELIRSIZ-3). Teklif formunda bu durum "Oranlar" düğmesindeki **"hata"** rozetiyle ve pencerenin otomatik açılmasıyla belli olur.
  - `SearchSelect` (searchable SelectField): yazınca Türkçe harf duyarsız (`fold`: ğ→g, ü→u, ş→s, ı→i, ö→o, ç→c) sözcük eşleşmesi; en fazla N sonuç, fazlası için "`{n} kişi daha; yazarak daraltın.`"; eşleşme yoksa `"{q}" ile eşleşen yok`; seçenek yoksa "Seçenek yok"; placeholder "Yazarak arayın veya seçin…"; "Seçimi temizle" (X) ve "Listeyi aç" düğmeleri.
  - `SubmitButton`: gönderimde disabled + dönen simge.
- **FilterBar** (`components/filter-bar.tsx`): GET formu (NavForm). Sabit **"Filtrele"** düğmesi. Gönderimde TÜM form alanları (boş olanlar dahil, ör. `?durum=`) adrese yazılır; `sayfa` parametresi taşınmaz (filtreleyince 1. sayfaya döner). Alan türleri:
  - `select`: `all` verilmişse ilk seçenek o etiket (`value=""`).
  - `text`: `type="search"`, `maxLength=60`, `autoComplete="off"`.
  - `searchable` (FilterCombo): yazarak aranır, seçilince/temizlenince form **kendiliğinden gönderilir**; placeholder varsayılan "Yazarak arayın…".
  - `daterange` (DateRangeField): takvimde iki güne tıklanınca (sıra fark etmez, küçük olan başlangıç) form **kendiliğinden gönderilir**; hazır aralıklar: "Bugün", "Dün", "Son 7 gün", "Bu ay", "Son 30 gün" (`min` verilmişse "Son 1 ay"); "bugün" = `max` verilmişse o, yoksa tarayıcının bugünü. Esc / dışarı tıklama yarım seçimi bırakır. Değerler gizli `name`/`nameTo` alanlarıyla gider.
  - `yearOptions()` = [bu yıl+1, bu yıl, −1, −2] (4 seçenek; ör. 2026'da 2027, 2026, 2025, 2024).
- **Pagination** (`components/pagination.tsx`, `lib/paging.ts`): sayfa boyu **10**, parametre `?sayfa=N` (geçersiz/≤0 → 1; aralık dışı → son sayfaya sıkıştırılır). `total <= 10` ise gösterilmez. Metin `"{ilk}–{son} / {toplam} kayıt"`; önceki/sonraki ("Önceki sayfa"/"Sonraki sayfa", ilk/son sayfada pasif), numaralar `1 … c-1 c c+1 … N`; mevcut filtreler korunur.
- **ConfirmDialog / ConfirmSubmit** (`components/confirm-dialog.tsx`): Radix AlertDialog; başlık, açıklama, madde kutusu; düğmeler **"Vazgeç"** ve onay etiketi (varsayılan **"Sil"**; danger tonunda çöp kutusu simgesi). Esc kapatır. Onaylanınca formu gönderir; gönderim sürerken tetikleyici düğme disabled + dönen simge.
- **DeleteDocButton**: düğme metni **"Sil"** (aria `"{başlık} — sil"`), onay başlığı varsayılan `“{başlık}” silinsin mi?`, açıklama varsayılan "Kayıt ve yüklenen dosya kalıcı olarak silinir. Bu işlem geri alınamaz." Varsayılan action `deleteDocument` (`src/app/actions/documents.ts`), gizli alanlar `id`, `back`.
- **DownloadLink** (`components/doc-ui.tsx`): `<a href="{base}/{id}">` (varsayılan base `/api/documents`, etiket "PDF indir", indirme simgesi) + yanında **"Görüntüle"** (ViewButton). ViewButton, kabuktaki `DocViewerProvider` içinde: belgeyi sayfanın en altındaki görüntüleyicide (`iframe src="{base}/{id}/view"`) açar, oraya kaydırır; başlıkta belge adı, **"PDF indir"** (indirme bağlantısı) ve **"Kapat"**; aktif düğme vurgulu (`aria-pressed`). Sayfa değişince görüntüleyici kapanır. Provider yoksa yeni sekmede açar.
- **/view uç noktaları** (`lib/inline-file.ts`): önizlenebilir (PDF, image/*, .pdf/.png/.jpg/.jpeg) değilse küçük HTML sayfası: dosya adı, "Bu dosya türü sayfada görüntülenemez. İndirerek açabilirsiniz." ve **"İndir"** düğmesi. Görselde sığdırılmış HTML sayfası (tıklayınca büyür/küçülür), görselin kendisi `?ham=1` ile.
- **SectionHeader** (layout'larda): başlık + açıklama (adrese en uzun eşleşen `descriptions` anahtarı, yoksa `description`) + sekmeler (yalnızca **1'den fazla** sekme varsa çizilir).
- Rozet tonları: neutral (gri), brand (mavi), success (yeşil), danger (kırmızı).

### 0.6 Maaş hesaplama bayrağı
`src/lib/payroll-shared.ts`: `export const PAYROLL_CALC_ENABLED: boolean = false;` (23 Kasım 2026 müşteri isteği). Sonuçları:
- `/bordrolar/maas`, `/bordrolar/avans`, `/bordrolar/ucretler`, `/bordrolar/sablon` → `requirePayrollAccess` ile **her kullanıcı için `/bordrolar`'a yönlenir** (bugünkü davranış).
- Bordrolar sekmelerinde bu 4 sekme yok (`payrollPages`).
- Kodları duruyor; bayrak `true` yapılırsa geri gelir. Bu envanterde her biri için "bugünkü davranış" + "bayrak açıkken (uyuyan) davranış" ayrı yazıldı. Expo'da bugünkü davranış zorunlu; uyuyan davranış aynı bayrakla korunmalı.

### 0.7 Paylaşılan hesap kodu — TEKLİF (`src/lib/offer-calc.ts`, `src/lib/schemas-offers.ts`)
Saf fonksiyonlar; tarayıcıdaki canlı hesap, sunucudaki kayıt ve PDF **aynı kodu** kullanır → Expo'da paylaşılan paket olarak taşınmalı.
- `r2(n) = Math.round((n + sign(n)·EPSILON)·100)/100` (kuruşa yuvarlama).
- **CostParams varsayılanları** (`DEFAULT_COST_PARAMS`): sgk_employer 19.75, sgk_employee 14, unemp_employer 2, unemp_employee 1, income_tax 15, stamp 0.759, min_gross 33030, min_net 28075.5, net_ratio 0.7149, ot_divisor 225, ot_multiplier 1.5, severance 0, severance_pct 100, leave 0, holiday 0, leave_days 16, holiday_days 15.5, fee_vat 20. Etiketler `COST_PARAM_LABELS` (ör. "SGK işveren payı (%)", "Asgari ücret brüt (₺)", "Netten brüte oran", "Fazla mesai: aylık saat", "OPSUYON bedeli KDV oranı (%)").
- `normalizeCostParams(raw, legacy)`: eksik/geçersiz/negatif alanlar varsayılanla (ve `legacy` ile) dolar; `net_ratio<=0`, `ot_divisor<=0` → varsayılan; `severance_pct` en fazla 100. Kayıtlı tekliflerde `legacy = { fee_vat: 0 }` (OPSUYON KDV'si eklenmeden önceki teklifler KDV'siz kalır).
- **calcCost(input, p, profitPct)** (kişi başı maliyet, yuvarlamasız zincir):
  - g = brüt; sgkEr = g·sgk_employer%, sgkEe = g·sgk_employee%, unEr, unEe benzer.
  - taxBase = g − sgkEe − unEe; incomeTax = taxBase ≤ min_net ? 0 : (taxBase − min_net)·income_tax%; stamp = g ≤ min_gross ? 0 : (g − min_gross)·stamp%.
  - netSalary = g − sgkEe − unEe − incomeTax − stamp; salaryCost = g + sgkEr + unEr.
  - Yol: tGross = net_transport / net_ratio; tTax = (tGross − tSgkEe − tUnEr)·income_tax% (Excel'deki gibi işveren işsizlik düşülür); transportCost = tGross + tSgkEr + tUnEr + tTax + tStamp.
  - Fazla mesai: oGross = g / ot_divisor · ot_multiplier · saat; oNet = oGross·net_ratio; overtimeCost = oGross + oSgkEr + oUnEr + oUnEe + oTax + oStamp.
  - Fonlar: kıdem = (g + tGross + oGross + card)/12 · severance · severance_pct/100; izin = ((salaryCost+transportCost+overtimeCost+card)/30·leave_days)/12·leave; resmi tatil = ((salaryCost+tGross)/30·holiday_days)/12·holiday.
  - Şirket giderleri = kıyafet + teçhizat + İSG + eğitim + sigorta (negatifler 0).
  - **subtotal** = salaryCost + transportCost + overtimeCost + fonlar + şirket + card + extra; **profit** = subtotal·profitPct%; **unit** = subtotal + profit; **take_home** = netSalary + tNet + oNet + card + extra.
  - `rows`: 50 satırlık (tutarı 0 olanlar dahil, hep aynı sıra) "MALİYET ANALİZ TABLOSU" (bölüm başlıkları MAAŞ GİDERLERİ / YOL GİDERLERİ / FAZLA MESAİ GİDERLERİ / KIDEM, YILLIK İZİN, RESMİ TATİL FONLARI / ŞİRKET GİDERLERİ / TOPLAM; `info` satırları soluk; `count` satırı adet; "ARA TOPLAM", "Şirket kâr payı (%5)", "GENEL TOPLAM (kişi başı bedel)", "Net ele geçen maaş"). Fon etiketleri "(dahil)" / "(dahil değil)" / "(%70 dahil)".
  - Örnek: brüt 33.030, diğerleri 0, kâr %5, varsayılan oranlar → subtotal 40.214,025; profit 2.010,70125; unit 42.224,72625; take_home 28.075,50 (SGK işveren 6.523,425; gelir vergisi 0; damga 0).
  - Örnek 2: brüt 40.000, net yol 3.000, FM 10 saat, kıyafet 500, teçhizat 200, İSG 100, eğitim 50, sigorta 150, kart 2.000, üç fon açık, kâr %5 → unit **₺73.520,47**, profit ₺3.500,97, take_home ₺39.964,82.
- **costTerms(p)** ("Şartlar ve koşullar"): `sgk_employer === 15.5` ise "SGK işveren payı %5 indirim uygulanarak %15,5 üzerinden hesaplanmıştır."; kıdem açık ve <%100 → "Kıdem tazminatı fonu %{oran} oranında fiyata dahil edilmiştir."; aksi halde her fon için açık → "{Ad} fiyata dahil edilmiştir. Ek olarak fatura edilmeyecektir.", kapalı → "{Ad} fiyata dahil değildir. Oluştuğunda veya mahkeme kararı gereği ödenmesi kararlaştırıldığında tamamı ek olarak fatura edilecektir." Sıra: (SGK), Kıdem tazminatı fonu, Resmi tatil mesaisi fonu, Yıllık izin fonu.
- **calcOffer(lines, vatRate, feePerPerson, profitPct, params)**:
  - satır: people = max(0, trunc); cost varsa unitRaw = cost.unit, profitRaw = cost.profit; yoksa unitRaw = unit_price, profitRaw = unit·pct/(100+pct) (bedelin içinden). `unit_price = r2(unitRaw)`, `monthly_total = r2(unitRaw·people)`, `profit_unit = r2(profitRaw)`.
  - total_people = Σ people; monthly_base = r2(Σ monthly_total); monthly_vat = r2(base·vat/100).
  - offer_net = r2(total_people·fee); offer_vat = r2(offer_net·fee_vat/100); offer_total = r2(net+vat).
  - profit_share_total = r2(Σ (cost ? cost.profit : profit_unit)·people) — maliyetsiz satırda **yuvarlanmış** profit_unit kullanılır.
  - vat_saving = r2(monthly_vat − offer_total); monthly_profit = r2(vat_saving + profit_share_total); yearly_profit = r2(monthly·12); current_total = r2(base + vat); opsuyon_total = r2(current_total − monthly_profit).
  - **Örnek A** (Güvenlik 4×50.000, Temizlik 2×30.000, KDV 20, ücret 7.500, kâr 5, fee_vat 20): base 260.000; KDV 52.000; offer_net 45.000; offer_vat 9.000; offer_total 54.000; vat_saving −2.000; profit_share 12.380,94 (2.380,95×4 + 1.428,57×2); monthly_profit 10.380,94; yearly 124.571,28; current_total 312.000; opsuyon_total 301.619,06.
  - **Örnek B** (Güvenlik 10×60.000 + Temizlik 0 kişi): base 600.000; KDV 120.000; offer_total 90.000; vat_saving 30.000; profit_share 28.571,40; monthly_profit **₺58.571,40**; yearly **₺702.856,80**; opsuyon_total ₺661.428,60.
  - **Örnek C** (maliyetli: Güvenlik 3 kişi, brüt 33.030): unit 42.224,73; monthly_total 126.674,18; KDV 25.334,84; offer_total 27.000; vat_saving −1.665,16; profit_share 6.032,10; monthly_profit 4.366,94; yearly 52.403,28.
  - **Örnek Zarar** (Bahçıvan 1×10.000): vat_saving −7.000; profit_share 476,19; monthly_profit −6.523,81; yearly −78.285,72 (zarar uyarısı gösterilir).
  - **Örnek Eski teklif** (fee_vat 0; Güvenlik 4×50.000): offer_total 30.000; vat_saving 10.000; monthly_profit 19.523,80.
- `OFFER_STATUS`: draft "Taslak" (neutral), sent "Gönderildi" (brand), accepted "Kabul edildi" (success), rejected "Reddedildi" (danger).
- Şema yardımcıları: `offerLines(lines, compare)` (cost yalnızca `compare && brüt>0` ise), `hasCost` (brüt>0), `withFunds`, `offerParams` (formdaki oranlar + fon kutuları → normalize), `paramsFromForm` (geçersizler varsayılan; severance_pct/fee_vat en fazla 100), `paramsToForm` (tr-TR, en fazla 4 ondalık, gruplama yok: `19,75`), `serviceList(text)` (satır satır, trim, boşlar ve tekrarlar atılır, en fazla 30).
- DB: `offer_no` varsayılanı `'OPS-' || YYYY(İstanbul) || '-' || 4 haneli sıra` (ör. `OPS-2026-0012`). Tetikleyici: insert'te `created_by = auth.uid()`; durum değişince `decided_at = now()` (accepted/rejected) yoksa null. RLS: okuma `offers.read` veya `offers.manage` (global), yazma `offers.manage`.

### 0.8 Paylaşılan hesap kodu — BORDRO MOTORU (`src/lib/payroll-engine.ts`) — yalnızca bayrak açıkken kullanılır
- Şablon = sütun listesi `{code, label, group: bilgi|kazanc|kesinti|odeme, kind: input|formula|text, formula?, total?}`. Grup etiketleri: Bilgi, Kazançlar, Kesintiler, Ödeme. Tür etiketleri: "Giriş (elle)", "Formül", "Metin".
- Hazır değişkenler: `tanim_net_maas, tanim_yol, tanim_destek, tanim_ticket, tanim_fazla_mesai, tanim_ek, tanim_bes` (ücret tanımı) ve `avans_kayit` (o ay o projedeki avans toplamı, r2).
- Varsayılan şablon (22 sütun): net_maas(input=tanim_net_maas), gun(input=30), normal = net_maas/30·gun, yol = tanim_yol/30·gun, destek, ticket aynı, emekli(input=tanim_ek), bayram_not(text), bayram(input 0), fmesai_gun(input 0), fmesai = net_maas/30·1.5·fmesai_gun, ek_toplam, kazanc_toplam, avans = avans_kayit, ceza(input 0), bes = tanim_bes/30·gun, diger(input 0), kesinti_toplam, bankadan = normal+yol+emekli+bayram+fmesai−kesinti_toplam, destek_odeme, ticket_odeme, net = bankadan+destek_odeme+ticket_odeme.
- Formül dili: sayı (nokta ondalık), `+ - * / ( )`, `×` `÷`, `%` sonek (5% = 0.05), karşılaştırma `< > <= >= = <>` (1/0), `;` ve `,` argüman ayıracı; işlevler `MIN, MAX, ROUND/YUVARLA(x;d≤6), ABS/MUTLAK, IF/EĞER/EGER(k;a;b)`; sıfıra bölme 0; hata veren formül 0.
- `computeRow`: hücrede sayı varsa o (formül sütunuysa "ezilmiş" sayılır), yoksa formül; input sütununun ilk değeri yalnızca değişkenlerle hesaplanır.
- `validateTemplate` hataları (aynen): "Şablonda en az bir sütun olmalı.", "Şablonda en fazla 60 sütun olabilir.", "“{code}” sütununun başlığı boş.", "“{ad}”: kod küçük harfle başlamalı; yalnızca küçük harf, rakam ve alt çizgi (ör. yol_odeme).", "“{ad}”: “{code}” hazır bir değişken adı; başka bir kod seçin.", "“{code}” kodu birden çok sütunda kullanılmış.", "“{ad}”: formül boş.", "“{label}”: formüldeki “{r}” tanımlı bir sütun ya da değişken değil.", "“{label}”: giriş sütununun ilk değeri başka sütuna başvuramaz (yalnızca sayı ya da tanim_… değişkeni).", "“{code}” formülü kendine dönüyor (döngüsel başvuru).", ayrıştırma hataları ("Formülde tanınmayan karakter: “x”", "Formül eksik", "Bilinmeyen işlev: X", "Formülde “)” bekleniyor", "EĞER(koşul, doğruysa, yanlışsa) üç değer ister").
- `sumRows`: `total` işaretli sütunlarda ham değerler toplanıp r2. `netColumn`: kodu `net` olan; yoksa ödeme grubunun son sayısal sütunu. `cellFmt`: bilgi grubunda kodu maas/ucret/tutar içermeyen sütun → gün biçimi (en fazla 2 ondalık), diğerleri `tl`.
- **Örnek** (net maaş 28.075,50; yol 2.748; destek 4.630,70; ticket 2.748; BES 990,90; avans 5.000; gün 30): normal 28.075,50; ek_toplam 10.126,70; kazanc_toplam 38.202,20; kesinti_toplam 5.990,90; bankadan 24.832,60; **net 32.211,30**. Gün 25 ile: normal 23.396,25; bankadan 19.860,50; net 26.009,42 (ham 26009.4166…).

### 0.9 Cari hesap veri modeli (`supabase/migrations/20261111000100_firm_ledger.sql`, `20261114000100_ledger_files.sql`)
- `firm_ledger_entries`: organization_id, kind (`fatura`|`tahsilat`), entry_date, entry_time (saniyesiz), description (≤500), amount (>0, numeric 14,2), file_path/file_name/file_mime/file_size, created_by, created_at.
- `firm_ledger_balances` (view): firma başına total_invoiced, total_collected, **balance = Σfatura − Σtahsilat**, entry_count, first/last_entry_date.
- `firm_ledger_movements` (view): hareket + `running_balance` = firma içinde `entry_date, entry_time, created_at, id` sırasıyla kümülatif (fatura +, tahsilat −). Tür/tarih süzgeçleri pencere fonksiyonunun dışında kaldığı için yürüyen bakiye **tüm hareketlere göre** kalır.
- RLS: okuma global `ledger.read` veya (kendi firması `app.my_org_id()` ve herhangi bir projede `ledger.read`); yazma global `finance.manage`. Dosyalar `documents` kovasında `ledger/{orgId}/{uuid}-{slug}.{ext}`.
- Bakiye işaret kuralı (ekran ve PDF): `>0` → "Firma borçlu" (kırmızı), `<0` → "Firma alacaklı" (yeşil), `0` → "Hesap kapalı".

---

# A. TEKLİFLER

**Ortak layout** (`src/app/(app)/teklifler/layout.tsx`): `requireStaff()` → müşteri `/panel`, personel `/gorevlerim`, oturumsuz `/`. Staff `offers.manage` da `offers.read` da yoksa → `/merkez?yetki=yok`. SectionHeader başlık **"Teklifler"**; açıklamalar:
- varsayılan (liste, detay, düzenle): "Müşteriye verilen teklifler ve teklif raporu. Bir teklife tıklayınca hesap tablosu, PDF ve durum açılır."
- `/teklifler/yeni`: "1. adım: müşteri ve bugün satın aldığı hizmetler; bu haliyle kaydedip gönderebilirsiniz. 2. adım isteğe bağlı: maliyet karşılaştırma (OPSUYON tutarı, KDV, şirket kâr payı ve maliyet kalemleri). Tablette kullanmak için tasarlandı."
- `/teklifler/ayarlar`: "Yeni tekliflerin varsayılanları (kişi başı tutar, KDV, şirket kâr payı, hizmet satırları), fiyata dahil fonlar ve maliyet tablosu oranları."
- Sekmeler yalnızca `offers.manage` varsa: **Teklifler** (`/teklifler`, exact) · **Yeni teklif** · **Ayarlar**. Yalnızca `offers.read` olan kullanıcıda sekme çubuğu yok.
- Menü: merkez menüsünde "Teklifler" (`offers.read` veya `offers.manage`). Müşteri menüsünde yok.

Veri katmanı: `src/app/(app)/teklifler/data.ts` (`loadOffers`, `loadOfferSummary`, `loadCreatorNames` [servis anahtarı, yalnızca `profiles.full_name`], `loadCreatorOptions`, `loadOffer`, `loadOfferSettings`, `offerFiltersFrom`, `offerFilterQuery`, `hasFilters`). Server action'lar: `src/app/actions/offers.ts` (`saveOffer`, `setOfferStatus`, `deleteOffer`, `saveOfferSettings`).

## /teklifler  (`src/app/(app)/teklifler/page.tsx`)
- **Erişim:** layout + sayfa: `requireStaff()`; `hasPermission(user,"offers.manage")` veya `"offers.read"` yoksa `redirect("/merkez?yetki=yok")`. Müşteri → `/panel`. `manage` (= offers.manage) yalnızca "Yeni teklif" düğmesini ve boş durum açıklamasını etkiler. Okuma RLS ile (global offers.read/manage).
- **URL parametreleri:** (`offerFiltersFrom`; geçersiz değer sessizce yok sayılır)
  - `bas`, `bit`: `YYYY-MM-DD` ve parse edilebilir → `created_at >= {bas}T00:00:00+03:00` ve `created_at < {bit+1 gün}T00:00:00+03:00` (İstanbul günü, bitiş dahil).
  - `durum`: `draft|sent|accepted|rejected` → `status = …`.
  - `hazirlayan`: UUID → `created_by = …`.
  - `musteri`: `% _ * , ( )` karakterleri silinir, trim, en fazla 60 karakter → `customer_name ILIKE %q%`.
  - `sayfa`: sayfalama (10'ar).
  - Sıralama sabit: `created_at DESC, offer_no DESC`.
- **Gösterilen veri:**
  - FilterBar alanları: "Tarih aralığı" (daterange `bas`/`bit`), "Durum" (ilk seçenek "Tümü"; Taslak / Gönderildi / Kabul edildi / Reddedildi), "Hazırlayan" (ilk seçenek "Herkes"; teklif hazırlamış profiller `created_by` → ad, Türkçe alfabetik), "Müşteri" (metin, placeholder "Müşteri / site adı…"). Süzgeç varken çubuğun sağında **"Temizle"** bağlantısı (→ `/teklifler`).
  - 4 sayaç (`loadOfferSummary`, aynı süzgeçler, en fazla 10.000 satır, sayfalamadan bağımsız):
    1. **"Toplam teklif"** = `formatNumber(total)`; ipucu `"{open} bekleyen (taslak + gönderildi)"` (mavi, FileText simgesi).
    2. **"Kabul / red"** = `"{accepted} / {rejected}"`; ipucu karar yoksa "Henüz karar verilmiş teklif yok", varsa `"Kabul oranı %{formatNumber(round(oran·1000)/10)}"` (oran = kabul ÷ (kabul+red)). Ör. 2 kabul 1 red → "Kabul oranı %66,7" (yeşil).
    3. **"Kabul edilen aylık tutar"** = formatMoney(Σ `offer_total`, status=accepted); ipucu "Kabul edilen tekliflerin aylık OPSUYON tutarı (KDV dahil)" (mor). Not: karşılaştırmasız tekliflerde `offer_total` 0 saklanır → toplama 0 katkı.
    4. **"Yıllık kâr potansiyeli"** = formatMoney(Σ `yearly_profit`, tüm süzülen); ipucu "Tüm tekliflerde müşterilere gösterilen yıllık net kâr" (amber).
  - Liste kartı: başlık `"{total} teklif"`; açıklama süzgeç varsa "Süzgeçlere uyan teklifler, en yeni üstte", yoksa "En yeni üstte". Kaynak `offers` (kolonlar `ROW_COLS`, `count: exact`, `.range(from,to)`).
  - Tablo sütunları: **Teklif no** (bağlantı, mavi) · **Müşteri** (bağlantı; altında yetkili adı, varsa) · **Kişi** (`formatNumber`) · **Aylık matrah** (formatMoney `monthly_base`) · **OPSUYON aylık (KDV dahil)** (`with_comparison` ise formatMoney `offer_total`, değilse gri "—" ve title "Yalnızca teklif (maliyet karşılaştırma eklenmedi)") · **Aylık kâr** (karşılaştırmalıysa formatMoney `monthly_profit`, <0 ise kırmızı; değilse "—") · **Yıllık kâr** (kalın; <0 kırmızı, ≥0 amber `#b45309`; karşılaştırmasızsa "—") · **Durum** (Badge: OFFER_STATUS) · **Tarih** (formatDate `created_at`) · **Hazırlayan** (ad ya da "—"). Sayısal sütunlar (Kişi..Yıllık kâr) sağa hizalı.
  - Boş durum: başlık süzgeç varsa **"Süzgeçlere uyan teklif yok"**, yoksa **"Henüz teklif yok"**; açıklama yalnızca `manage && !filtered`: "“Yeni teklif” ile müşterinin yanında tabletten teklif hazırlayabilirsiniz."
  - Altta Pagination (`path="/teklifler"`).
- **Eylemler:** bu sayfada veri değiştiren eylem yok. **"Yeni teklif"** düğmesi (yalnızca manage) → `/teklifler/yeni`.
- **İndirme/çıktı:** **"Rapor PDF"** → `GET /api/teklifler/rapor?{bas,bit,durum,hazirlayan,musteri}` (yalnızca dolu süzgeçler; sayfa yok). Route (`src/app/api/teklifler/rapor/route.ts`): kullanıcı yok ya da offers.read/manage yok → 404 "Not found". Süzgeçlere uyan TÜM teklifler (en fazla 2000), `Content-Disposition: attachment; filename="teklif-raporu-{YYYY-MM-DD İstanbul}.pdf"`, `?goster=1` → inline. PDF (A4 yatay): başlık "TEKLİF RAPORU", "Oluşturma {tarih saat}", süzgeç künyesi (`Tarih: dd.MM.yyyy – dd.MM.yyyy` [eksik uç "…"], `Durum: …`, `Hazırlayan: …`, `Müşteri: …`; yoksa "Süzgeç yok (tüm teklifler)"), 6 özet kutusu ("Toplam teklif", "Bekleyen (taslak + gönderildi)", "Kabul / red", "Kabul oranı" [yoksa "—"], "Kabul edilen aylık OPSUYON", "Yıllık kâr potansiyeli"), tablo sütunları Teklif no / Müşteri / Kişi / Aylık matrah / OPSUYON aylık / Aylık kâr / Yıllık kâr / Durum / Tarih / Hazırlayan (karşılaştırmasızda tutarlar "—"; negatif kırmızı; kabul yeşil, red kırmızı), boşsa "Süzgeçlere uyan teklif yok", altbilgi "Bu rapor OPSUYON teklif kayıtlarından otomatik oluşturulmuştur." ve "Sayfa i / n".
- **Gezinme:** satırdaki teklif no / müşteri adı → `/teklifler/{id}`; "Yeni teklif" → `/teklifler/yeni`; sekmeler.
- **Özel davranışlar:** tarih aralığı ikinci tıklamada formu kendiliğinden gönderir; "Durum"/"Hazırlayan" select'leri ve "Müşteri" metni "Filtrele" ile gönderilir. Rapor PDF bağlantısı ekrandaki süzgeçlerin aynısını taşır (sayfa hariç). Hazırlayan adları servis anahtarıyla okunur (offers.read kullanıcısı `profiles` okuyamasa da adlar görünür).
- **Test senaryoları:**
  - TKL-1: offers.read yetkili merkez kullanıcısı `/teklifler` açar → başlık "Teklifler", sayaçlar ve liste görünür; sekme çubuğu YOK; "Yeni teklif" düğmesi YOK.
  - TKL-2: offers.manage yetkili kullanıcı → sekmeler "Teklifler / Yeni teklif / Ayarlar" ve kart başlığında "Rapor PDF" + "Yeni teklif" görünür.
  - TKL-3: offers izni olmayan merkez kullanıcısı → `/merkez?yetki=yok`'a yönlenir ve "Bu bölüme erişim yetkiniz bulunmuyor." uyarısı görünür.
  - TKL-4: müşteri hesabı `/teklifler` → `/panel`'e yönlenir. Oturumsuz → `/`.
  - TKL-5: hiç teklif yokken (manage) → "0 teklif", boş durum "Henüz teklif yok" + "“Yeni teklif” ile müşterinin yanında tabletten teklif hazırlayabilirsiniz."; sayaçlar "0", "0 / 0" + "Henüz karar verilmiş teklif yok", "₺0,00", "₺0,00".
  - TKL-6: yalnızca offers.read, teklif yok → boş durum başlığı var, açıklama YOK.
  - TKL-7: `?durum=accepted` → yalnızca "Kabul edildi" rozetli satırlar; kart açıklaması "Süzgeçlere uyan teklifler, en yeni üstte"; "Temizle" görünür ve tıklanınca `/teklifler`.
  - TKL-8: `?durum=xyz` → süzgeç yok sayılır (tüm teklifler, "Temizle" yok, açıklama "En yeni üstte").
  - TKL-9: `?bas=2026-11-01&bit=2026-11-30` → 01.11.2026 00:00 İstanbul ile 30.11.2026 23:59:59 İstanbul arasında oluşturulanlar; 30.11.2026 23:30 (İstanbul) oluşturulan teklif listede, 01.12.2026 00:10 olan yok.
  - TKL-10: `?bas=2026-13-45` → geçersiz, süzgeç uygulanmaz.
  - TKL-11: `?hazirlayan={uuid}` → yalnızca o kişinin teklifleri; "Hazırlayan" açılır listesinde yalnızca en az bir teklif hazırlamış kişiler, alfabetik.
  - TKL-12: `?musteri=yıldız` → müşteri adında "yıldız" geçenler (büyük/küçük harf duyarsız ILIKE); `?musteri=%25` (yalnız `%`) → temizlenince boş → süzgeç yok.
  - TKL-13: 2 kabul + 1 red + 2 taslak + 1 gönderildi → "Toplam teklif 6", ipucu "3 bekleyen (taslak + gönderildi)", "Kabul / red 2 / 1", "Kabul oranı %66,7".
  - TKL-14: kabul edilen iki teklif (karşılaştırmalı offer_total 54.000 ve karşılaştırmasız) → "Kabul edilen aylık tutar" ₺54.000,00.
  - TKL-15: karşılaştırmasız teklif satırında OPSUYON aylık / Aylık kâr / Yıllık kâr "—"; karşılaştırmalı Örnek A teklifinde "₺54.000,00", "₺10.380,94", "₺124.571,28" (amber); Örnek Zarar teklifinde aylık "-₺6.523,81" ve yıllık "-₺78.285,72" kırmızı.
  - TKL-16: 23 teklif → 1. sayfada 10 satır, "1–10 / 23 kayıt"; `?sayfa=3` → 3 satır "21–23 / 23 kayıt"; `?sayfa=0` veya `?sayfa=abc` → 1. sayfa.
  - TKL-17: süzgeç değiştirip "Filtrele" → adreste `sayfa` kalmaz (1. sayfa).
  - TKL-18: "Rapor PDF" süzgeç yokken → `/api/teklifler/rapor` indirilir, dosya adı `teklif-raporu-YYYY-MM-DD.pdf`, künyede "Süzgeç yok (tüm teklifler)".
  - TKL-19: `?durum=sent&musteri=Atlas` iken "Rapor PDF" bağlantısı `/api/teklifler/rapor?durum=sent&musteri=Atlas`; PDF künyesi "Durum: Gönderildi · Müşteri: Atlas"; 25 kayıt olsa da PDF'te 25 satır (sayfalama yok).
  - TKL-20: offers izni olmayan oturumla `/api/teklifler/rapor` → 404.
  - TKL-21: Hazırlayan profili silinmiş teklif → "Hazırlayan" sütununda "—".
  - TKL-22: satırdaki teklif no tıklanınca `/teklifler/{id}` açılır.

## /teklifler/yeni  (`src/app/(app)/teklifler/yeni/page.tsx`)
- **Erişim:** layout kapısı + `requireStaff()`; `offers.manage` yoksa `redirect("/teklifler")`. Müşteri → `/panel`.
- **URL parametreleri:** yok.
- **Gösterilen veri:** `loadOfferSettings()` (`offer_settings` id=true; satır yoksa varsayılanlar: kişi başı 7.500, KDV 20, geçerlilik 30 gün, hizmetler [Güvenlik, Temizlik, Teknik Personel, Bahçıvan], kâr %5, oranlar DEFAULT). Form varsayılanları (`newOfferDefaults`): `compare=false`; fon kutuları ayarlardaki severance/leave/holiday > 0; `params = paramsToForm(ayarlar)`; müşteri alanları boş; `vat_rate`, `fee_per_person`, `profit_pct` = formatNumber(ayar) (ör. "20", "7.500", "5"); `valid_until = isoDayInTurkey(validity_days)` (bugün İstanbul + gün); her ayar hizmeti için boş satır (hizmet adı dolu, kişi/bedel boş).
- **Eylemler:** `OfferForm` (`src/components/offers/offer-form.tsx`), şema `offerSchema` (`src/lib/schemas-offers.ts`), action `saveOffer` (`src/app/actions/offers.ts`), `resetOnSuccess=false`, `autoComplete="off"`.
  - **Adım gezintisi** (`nav aria-label="Teklif adımları"`): kart 1 "Teklif" / "Müşteri ve satın aldığı hizmetler"; kart 2 "Maliyet karşılaştırma" / alt metin `compare` ise "Teklife eklendi", değilse "İsteğe bağlı". Tıklanınca adım değişir ve sayfa üste kayar. İki adım da DOM'da kalır (gizlenen adımın değerleri korunur).
  - **1. adım — "Müşteri" bölümü:**
    | Alan | Etiket | Kural / mesaj |
    |---|---|---|
    | customer_name | "Müşteri / site adı" * (büyük kutu, titleCase, placeholder "Örn. Yıldız Sitesi Yönetimi") | trim, min 2 → "Müşteri / site adı zorunlu"; max 160 → "En fazla 160 karakter" |
    | contact_name | "Yetkili" (titleCase, placeholder "Ad soyad") | max 120 → "Yetkili en fazla 120 karakter olabilir" |
    | phone | "Telefon" (tel, placeholder "0532 123 45 67") | boş ya da `^\+?[0-9\s()-]{7,20}$` |
    | email | "E-posta" | email kuralı |
    | valid_until | "Teklif geçerlilik tarihi" (DateField, takvim) | boş ya da geçerli tarih → "Geçerlilik tarihi geçerli bir tarih olmalı" |
    | address | "Adres" | max 400 → "Adres en fazla 400 karakter olabilir" |
    | notes | "Not (isteğe bağlı)" (textarea 2 satır) | max 2000 → "Not en fazla 2000 karakter olabilir" |
  - **1. adım — hizmet satırları** (legend "Müşterinin bugün satın aldığı hizmetler"; masaüstünde başlıklar "Hizmet | Kişi sayısı | Kişi başı bedel (KDV hariç) | Aylık bedel"):
    - `service` (placeholder "Örn. Güvenlik"): trim min 1 → "Hizmet adı zorunlu"; max 80 → "Hizmet adı en fazla 80 karakter".
    - `people` (placeholder "0", numeric): boş ya da `^\d{1,6}$` → "Kişi sayısı tam sayı olmalı".
    - `unit_price` (placeholder "0", sonek ₺): money("Kişi başı bedel", min 0, max 999.999.999.999). **2. adımda karşılaştırma açık ve satırın brüt maaşı > 0 ise** bu kutu yerine salt okunur kutu: formatMoney(hesaplanan kişi başı bedel) + altında "maliyet tablosundan" (title "2. adımdaki maliyet kalemlerinden hesaplanır").
    - "Aylık bedel": kişi > 0 ise formatMoney(monthly_total), değilse "—".
    - Çöp kutusu (aria `"{hizmet adı ya da 'Satırı'} kaldır"`): satır sayısı 1 iken disabled.
    - **"Hizmet ekle"**: boş satır ekler; 30 satırda disabled.
    - Alt bilgi: "Kişi başı bedeli müşterinin son ayki faturasından (KDV hariç) yazın; aylık bedel kendiliğinden hesaplanır. Kuruş için virgül: 58.333,33".
    - Satır listesi hataları (listenin altında): "En az bir hizmet satırı girin", "En fazla 30 hizmet satırı", **"En az bir hizmette kişi sayısı girin"** (hiçbir satırda kişi > 0 yoksa), **"Kişi sayısı girilen her hizmette kişi başı bedeli yazın (ya da 2. adımda o hizmetin brüt maaşını girin)"** (kişi > 0, maliyet yok ve bedel 0 olan satır varsa).
  - **2. adım:**
    - Kutucuk **"Maliyet karşılaştırmasını teklife ekle"**; ipucu "İşaretliyse teklif sayfasında ve PDF'te kazanç kartları, “Bugün / OPSUYON ile” karşılaştırması ve maliyet dökümü yer alır. İşaretli değilse yalnızca teklif (hizmetler ve bedeller) gönderilir."
    - Kapalıyken alttaki bölümler soluk (opacity) ama düzenlenebilir.
    - Bölüm **"OPSUYON teklifi ve oranlar"** + **"Oranlar"** düğmesi:
      - `fee_per_person` "OPSUYON kişi başı tutar (aylık)" * ₺; ipucu `"KDV hariç. Toplam teklif = toplam kişi × bu tutar + %{fee_vat} KDV"`; money("Kişi başı teklif tutarı", zorunlu, 0..99.999.999).
      - `profit_pct` "Şirket kâr payı" * %; ipucu "Maliyetin üstüne eklenen kâr; maliyet kalemi girilmeyen hizmette bedelin içinden ayrılır"; decimal("Şirket kâr payı", zorunlu, 0..100).
      - `vat_rate` "KDV oranı" * %; ipucu "Hizmet faturasındaki KDV"; decimal("KDV oranı", zorunlu, 0..100).
      - Bu üç alan karşılaştırma kapalı olsa da doğrulanır (ayarlardan dolu gelir).
      - Fieldset "Fiyata dahil fonlar": kutular `fund_severance` (etiket: kıdem oranı <100 ise `"Kıdem tazminatı fonu (%{oran})"`, değilse "Kıdem tazminatı fonu"), `fund_leave` "Yıllık izin fonu", `fund_holiday` "Resmi tatil mesaisi fonu"; açıklama "İşaretlenen fon kişi başı maliyete eklenir; işaretlenmeyen PDF'teki şartlarda “fiyata dahil değildir” olarak yazılır. SGK, vergi ve fon oranları yukarıdaki **Oranlar** düğmesinden bu teklife özel değiştirilir."
    - **"Oranlar" penceresi** (`<dialog>`, başlık "Bu teklifin oranları", açıklama "Varsayılanlar Teklifler → Ayarlar'dan gelir. Burada değiştirdikleriniz yalnızca bu teklife uygulanır ve teklifle kaydedilir; Ayarlar değişmez."): alanlar `params.fee_vat` (%), `params.severance_pct` (%), fieldset "Maliyet tablosu oranları": sgk_employer, sgk_employee, unemp_employer, unemp_employee, income_tax, stamp, min_gross, min_net, net_ratio, ot_divisor, ot_multiplier, leave_days, holiday_days (etiketler `COST_PARAM_LABELS`). Kural: decimal("Oran", zorunlu, 0..99.999.999); fee_vat ve severance_pct > 100 → "En fazla %100 olabilir". Düğme rozeti: hata varsa kırmızı **"hata"**, yoksa ayarlardan farklı alan sayısı **"{n} değişti"**. Alt düğmeler **"Ayarlardaki varsayılanlara dön"** (değişiklik yoksa disabled; tüm oranları ayar değerlerine döndürür) ve **"Tamam"** (kapatır). Pencere dışına tıklayınca kapanır; içinde Enter formu göndermez. Kaydet denendiğinde `params` hatası varsa pencere kendiliğinden açılır.
    - Bölüm **"Maliyet kalemleri (kişi başı, aylık)"**: açıklama "Brüt maaşı yazdığınız hizmette kişi başı bedel maliyet tablosundan (SGK, vergi, yol, giderler ve şirket kâr payı dahil) hesaplanır ve tablonun tamamı PDF'e eklenir. Boş bıraktığınız hizmette 1. adımda yazdığınız bedel kullanılır." Yalnızca adı dolu ve kişi > 0 olan satırlar için kart; hiç yoksa "Önce 1. adımda hizmetleri ve kişi sayılarını girin; maliyet kalemleri kişi sayısı yazılan hizmetler için açılır." Kart başlığı `"{hizmet} · {n} kişi"`; 10 alan (₺, fazla mesai saati "sa"): "Brüt maaş", "Net yol ücreti", "Fazla mesai saati", "Kıyafet giderleri", "Teçhizat giderleri", "İş sağlığı ve güvenliği", "Eğitim, denetim, kırtasiye", "Mali mesuliyet sigortası", "Alışveriş kartı (ticket)", "Ek ödeme (istisna tutar)". Kurallar: money 0..99.999.999 (hata etiketleri "Brüt maaş", "Net yol", "Kıyafet", "Teçhizat", "İSG", "Eğitim", "Sigorta", "Alışveriş kartı", "Ek ödeme"); fazla mesai decimal("Fazla mesai saati", 0..400). Brüt > 0 ise özet şeridi: "Kişi başı bedel: **{unit}** (kâr payı {profit} dahil)", "Net ele geçen: **{take_home}**", "Aylık bedel: **{monthly_total | —}**" ve açılır "Maliyet analiz tablosunu göster" (CostTable). Brüt boşsa: `"Brüt maaş boş: bu hizmette 1. adımdaki kişi başı bedel ({₺… | yazılmadı}) kullanılır."`. Maliyet kalemleri yalnızca **karşılaştırma açıkken** hesaba girer.
  - **Sağ sütun (yapışkan):** `OfferResult` canlı (her tuşta `calcOffer` yeniden hesaplanır; bkz. /teklifler/[id] "Gösterilen veri" — aynı bileşen) + gönder düğmesi + adım düğmesi:
    - Gönder metni: düzenlemede "Değişiklikleri kaydet"; yeni + karşılaştırma açık "Teklifi karşılaştırmayla kaydet"; yeni + kapalı **"Teklifi kaydet"**. Gönderimde disabled + dönen simge.
    - 1. adımdayken: karşılaştırma kapalıysa **"Maliyet karşılaştırma ekle (isteğe bağlı)"** (tıklanınca `compare=true` yapar ve 2. adıma geçer), açıksa "Maliyet karşılaştırmaya geç". 2. adımdayken **"Teklife dön (1. adım)"**.
  - **Kaydetme:** istemci doğrulaması hata verirse form hatanın olduğu adıma döner (1. adım alanları ya da satırların service/people/unit_price hataları → 1; diğerleri → 2). `saveOffer`: `assertStaff("offers.manage")`; şemayı sunucuda yeniden doğrular; satırlardan adı boş olanları atar; tutarları **sunucu** `calcOffer` ile yeniden hesaplar; karşılaştırma kapalıysa `offer_total, monthly_profit, yearly_profit, vat_saving, profit_share_total` **0** saklanır; `cost_params = offerParams(form)`; `status="draft"` ile `offers` insert, ardından `offer_lines` insert (her satır: service, people, monthly_total, unit_price, profit_unit, cost [karşılaştırmalı ve brüt>0 ise maliyet girdileri, aksi halde null], sort_order). Satır insert'i hata verirse teklif silinir ve hata gösterilir. Başarıda `redirect("/teklifler/{id}")` (mesaj "Teklif kaydedildi." gösterilmez). Hatalar: "Bu işlem için yetkiniz yok.", pgMessage (23505 "Bu kayıt zaten mevcut.", 23503 "İlişkili kayıt bulunamadı ya da kayıt başka verilerle ilişkili.", 23514 "Girilen değerler geçerli değil.", 42501 "Bu işlem için yetkiniz yok.", diğer → DB mesajı ya da "Beklenmeyen bir hata oluştu.").
  - Kişi sayısı 0 olan satırlar da kaydedilir (ekranda/PDF'te kişi>0 satır varsa gizlenir).
- **İndirme/çıktı:** yok.
- **Gezinme:** sekmeler; kayıttan sonra `/teklifler/{id}`.
- **Özel davranışlar:** tablet için büyük kutular (h-12); canlı hesap; adım geçişleri; Oranlar penceresi; hesap `offerParams` ile (formdaki oranlar + fon kutuları) yapılır — ekrandaki tutar ile kaydedilen tutar aynıdır.
- **Test senaryoları:**
  - TKL-23: offers.read (manage yok) kullanıcı `/teklifler/yeni` → `/teklifler`'e yönlenir.
  - TKL-24: Ayarlarda hizmetler "Güvenlik, Temizlik" ve geçerlilik 30 iken yeni teklif açılır → 2 satır (adlar dolu, kişi/bedel boş), "Teklif geçerlilik tarihi" = bugün+30 (İstanbul), adım 2 alt başlığı "İsteğe bağlı", gönder düğmesi "Teklifi kaydet".
  - TKL-25: Müşteri adı boş, kaydet → "Müşteri / site adı zorunlu" (1. adımda kalır). Tek harf "A" → aynı mesaj (min 2).
  - TKL-26: Müşteri adı "yıldız sitesi yönetimi" yazıp alandan çıkınca "Yıldız Sitesi Yönetimi" olur.
  - TKL-27: Telefon "abc" → "Geçerli bir telefon numarası girin (örn. 0532 123 45 67)"; e-posta "a@b" → "Geçerli bir e-posta adresi girin".
  - TKL-28: Hiçbir satırda kişi yok → "En az bir hizmette kişi sayısı girin".
  - TKL-29: Güvenlik kişi 4, bedel boş, karşılaştırma kapalı → "Kişi sayısı girilen her hizmette kişi başı bedeli yazın (ya da 2. adımda o hizmetin brüt maaşını girin)".
  - TKL-30: Kişi "2,5" → "Kişi sayısı tam sayı olmalı"; "1234567" → aynı mesaj (en fazla 6 hane).
  - TKL-31: Kişi başı bedel "12.000" → 12.000 olarak yorumlanır; aylık bedel 4 kişide "₺48.000,00". "12.500,75" → 12.500,75. "abc" → "Kişi başı bedel geçerli bir tutar olmalı (ör. 12.500,75)".
  - TKL-32: Tek satır varken çöp kutusu pasif; "Hizmet ekle" 30 satıra ulaşınca pasif.
  - TKL-33: Hizmet adı boş bir satır bırakılıp kaydet → o satırda "Hizmet adı zorunlu".
  - TKL-34: Örnek A satırları (karşılaştırma kapalı) → sağda başlık "HİZMET TEKLİFİ", tablo TOPLAM 6 kişi "₺260.000,00", "KDV %20" "₺52.000,00", "GENEL TOPLAM" "₺312.000,00"; kâr kartları YOK.
  - TKL-35: "Maliyet karşılaştırma ekle (isteğe bağlı)" → 2. adıma geçer, kutucuk işaretli, adım alt metni "Teklife eklendi", gönder metni "Teklifi karşılaştırmayla kaydet"; sağda başlık "OPSUYON İLE KÂR'A GEÇİN", "Aylık net kâr'ınız" "₺10.380,94", "Yıllık net kâr'ınız" "₺124.571,28", "KDV farkı" "-₺2.000,00" (kırmızı) ve alt metin "KDV ₺52.000,00 − OPSUYON ₺54.000,00 (KDV dahil)", "Şirket kâr payı" "₺12.380,94" + "%5 kâr payı × 6 personel".
  - TKL-36: Karşılaştırma açık, Örnek Zarar (1×10.000) → kartlar kırmızı, "Aylık net kâr" "-₺6.523,81", ve uyarı "OPSUYON teklif tutarı, müşterinin kazancını (KDV + şirket kâr payı) aşıyor: bu teklifle müşteri kâr etmez. Kişi başı tutarı ya da kişi sayısını kontrol edin."
  - TKL-37: Karşılaştırma tablosu (Örnek B): "Personel maliyeti" iki sütunda ₺571.428,60; "Şirket kâr payı (%5)" ₺28.571,40 / "—"; "KDV (%20)" ₺120.000,00 / "—"; "OPSUYON hizmet bedeli (10 kişi × ₺7.500,00)" "—" / ₺75.000,00; "OPSUYON hizmet bedeli KDV (%20)" "—" / ₺15.000,00; "Aylık toplam" ₺720.000,00 / ₺661.428,60; "Aylık net kâr" ₺58.571,40.
  - TKL-38: Oranlar penceresinde fee_vat 0 yapılırsa "OPSUYON hizmet bedeli KDV" satırı kaybolur, KDV farkı alt metninde "(KDV dahil)" görünmez, düğmede "1 değişti" rozeti. "Ayarlardaki varsayılanlara dön" → rozet kalkar, düğme pasifleşir.
  - TKL-39: Oranlarda fee_vat "150" ve kaydet → kayıt yapılmaz, "Oranlar" düğmesinde "hata" rozeti, pencere kendiliğinden açılır (alan altı mesajı görünmeyebilir: BELIRSIZ-3; şemanın mesajı "En fazla %100 olabilir").
  - TKL-40: Oranlarda bir alanı boşaltmak → "Oran zorunlu" hatası → "hata" rozeti.
  - TKL-41: 2. adımda Güvenlik için brüt maaş 33.030 (kişi 3) → kart özeti "Kişi başı bedel: ₺42.224,73 (kâr payı ₺2.010,70 dahil)", "Net ele geçen: ₺28.075,50", "Aylık bedel: ₺126.674,18"; 1. adımda o satırın bedel kutusu salt okunur "₺42.224,73" + "maliyet tablosundan".
  - TKL-42: Aynı satırda karşılaştırma kutucuğu kaldırılırsa satır yine yazılan bedeli kullanır (maliyet yok sayılır) ve 1. adımda düzenlenebilir bedel kutusu geri gelir.
  - TKL-43: "Maliyet analiz tablosunu göster" → 50 satırlık tablo, başlık "Güvenlik · maliyet analizi (kişi başı)", "ARA TOPLAM ₺40.214,03", "GENEL TOPLAM (kişi başı bedel) ₺42.224,73".
  - TKL-44: "Yıllık izin fonu" işaretlenince kişi başı bedel artar (izin fonu > 0) ve fon satırı etiketi "Yıllık izin fonu (dahil)".
  - TKL-45: Brüt maaş "abc" → "Brüt maaş geçerli bir tutar olmalı (ör. 12.500,75)"; fazla mesai "500" → "Fazla mesai saati en fazla 400 olabilir" ve form 2. adıma döner.
  - TKL-46: KDV oranı "101" → "KDV oranı en fazla 100 olabilir"; boş → "KDV oranı zorunlu"; kâr payı "-1" → "Şirket kâr payı en az 0 olmalı"; kâr payı "abc" → "Şirket kâr payı geçerli bir sayı olmalı".
  - TKL-47: Geçerli yeni teklif kaydı → `/teklifler/{yeniId}` açılır; teklif no `OPS-{YYYY}-{NNNN}`, durum "Taslak", "Hazırlayan" = giriş yapan.
  - TKL-48: Karşılaştırmasız kaydedilen teklif listede OPSUYON aylık/kâr sütunlarında "—"; DB'de offer_total/monthly_profit/yearly_profit = 0, monthly_base dolu.
  - TKL-49: Kaydetmede DB hatası (ör. RLS 42501) → form altında "Bu işlem için yetkiniz yok."

## /teklifler/ayarlar  (`src/app/(app)/teklifler/ayarlar/page.tsx`)
- **Erişim:** layout + `requireStaff()`; `offers.manage` yoksa `redirect("/teklifler")`.
- **URL parametreleri:** yok.
- **Gösterilen veri:** kart başlığı **"Yeni teklif varsayılanları ve maliyet oranları"**, açıklama "Her teklifte ayrıca değiştirilebilir. Kayıtlı teklifler bu ayardan etkilenmez." Form varsayılanları `loadOfferSettings()` → `fee_per_person`, `vat_rate`, `profit_pct` formatNumber; `validity_days` String; `services` satırlarla birleştirilmiş; `params` paramsToForm; fon kutuları ayarda > 0 ise işaretli.
- **Eylemler:** `OfferSettingsForm` (`src/components/offers/offer-settings-form.tsx`), şema `offerSettingsSchema`, action `saveOfferSettings`, `resetOnSuccess=false`.
  | Alan | Etiket | Kural |
  |---|---|---|
  | fee_per_person | "OPSUYON kişi başı tutar (aylık)" * ₺, ipucu "KDV hariç" | money("Kişi başı teklif tutarı", zorunlu, 0..99.999.999) |
  | params.fee_vat | "OPSUYON bedeli KDV oranı" * %, ipucu "OPSUYON bedeline eklenir" | decimal("Oran", zorunlu, 0..99.999.999) + >100 → "En fazla %100 olabilir" |
  | profit_pct | "Şirket kâr payı" * %, ipucu "Teklifte ayrıca değiştirilebilir" | decimal("Şirket kâr payı", zorunlu, 0..100) |
  | vat_rate | "KDV oranı (hizmet faturası)" * % | decimal("KDV oranı", zorunlu, 0..100) |
  | validity_days | "Teklif geçerlilik süresi" * "gün" | decimal("Geçerlilik süresi", zorunlu, 1..365) + tam sayı → "Gün sayısı tam sayı olmalı" |
  | services | "Hizmet satırları" (textarea 5 satır), ipucu "Her satıra bir hizmet adı. Yeni teklif bu satırlarla açılır; teklifte satır eklenip silinebilir." | max 2000 → "Liste çok uzun"; temizlenmiş liste boş → "En az bir hizmet adı yazın"; bir ad > 80 → "Her hizmet adı en fazla 80 karakter" |
  | fund_severance | Fieldset "Fiyata dahil fonlar" (açıklama "Yeni teklifte bu kutular işaretli gelir; her teklifte ayrıca değiştirilebilir. İşaretlenmeyen fon PDF'teki şartlarda “fiyata dahil değildir” olarak yazılır.") — "Kıdem tazminatı fonu" | boolean |
  | params.severance_pct | "Kıdem fon oranı" * %, ipucu "Fonun fiyata yansıyan kısmı (ör. 70)" | decimal + >100 → "En fazla %100 olabilir" |
  | fund_leave / fund_holiday | "Yıllık izin fonu" / "Resmi tatil mesaisi fonu" | boolean |
  | params.{13 oran} | Fieldset "Maliyet tablosu oranları" (açıklama "Maliyet karşılaştırma ekranındaki hesap bu oranları kullanır (asgari ücret, SGK, vergi oranları değişince buradan güncelleyin). Kayıtlı teklifler kendi oranlarını korur.") | decimal("Oran", zorunlu, 0..99.999.999) |
  - Düğme **"Varsayılanları kaydet"**. Sunucu: `assertStaff("offers.manage")`; `offer_settings` id=true update: fee = toMoney ?? 0, vat = toNumber ?? 20, validity = toNumber ?? 30, services = serviceList (tekrar/boş atılır, en fazla 30), profit = toNumber ?? 5, cost_params = `paramsFromForm(params, fonlar)`, updated_by. Başarı: **"Varsayılanlar kaydedildi. Yeni tekliflerde kullanılır; mevcut teklifler değişmez."** Satır güncellenmediyse "Ayarlar kaydedilemedi."; DB hatası pgMessage. `revalidatePath("/teklifler","layout")`.
- **İndirme/çıktı:** yok.
- **Gezinme:** sekmeler.
- **Özel davranışlar:** kayıtlı teklifler kendi `cost_params`'ını sakladığı için etkilenmez.
- **Test senaryoları:**
  - TKL-50: offers.read kullanıcı `/teklifler/ayarlar` → `/teklifler`.
  - TKL-51: Sayfa açılınca değerler ayardan dolu gelir (ör. "7.500", "20", "5", "30", hizmetler satır satır, oranlar "19,75" gibi virgüllü).
  - TKL-52: Geçerlilik "0" → "Geçerlilik süresi en az 1 olmalı"; "366" → "Geçerlilik süresi en fazla 365 olabilir"; "10,5" → "Gün sayısı tam sayı olmalı".
  - TKL-53: Hizmet satırları boş (ya da yalnız boşluk) → "En az bir hizmet adı yazın"; 81 karakterlik ad → "Her hizmet adı en fazla 80 karakter".
  - TKL-54: Hizmetler "Güvenlik\nGüvenlik\n\nTemizlik" kaydedilir → sonraki yeni teklif yalnızca 2 satırla açılır (Güvenlik, Temizlik).
  - TKL-55: Kıdem fon oranı "120" → "En fazla %100 olabilir" (alan altında görünmeyebilir: BELIRSIZ-3).
  - TKL-56: Başarılı kayıt → yeşil "Varsayılanlar kaydedildi. Yeni tekliflerde kullanılır; mevcut teklifler değişmez."; form değerleri korunur.
  - TKL-57: Kişi başı tutar 8.000 yapılıp kaydedilince yeni teklif formunda "8.000" gelir; var olan teklifin detayında tutarlar değişmez.
  - TKL-58: "Yıllık izin fonu" işaretli kaydedilir → yeni teklifte 2. adımda "Yıllık izin fonu" kutusu işaretli gelir.

## /teklifler/maliyet  (`src/app/(app)/teklifler/maliyet/page.tsx`)
- **Erişim:** layout kapısı (requireStaff + offers.read/manage; yoksa `/merkez?yetki=yok`, müşteri `/panel`). Sayfa koşulsuz `redirect("/teklifler/yeni")`; oradaki kapı (offers.manage yoksa `/teklifler`) uygulanır.
- **URL parametreleri:** yok (yok sayılır).
- **Gösterilen veri:** yok (eski adres; maliyet karşılaştırma artık Yeni teklif'in 2. adımı).
- **Eylemler:** yok. **İndirme/çıktı:** yok. **Gezinme:** → `/teklifler/yeni`.
- **Özel davranışlar:** yalnızca yönlendirme.
- **Test senaryoları:**
  - TKL-59: offers.manage kullanıcı `/teklifler/maliyet` → `/teklifler/yeni` formu (1. adım) açılır.
  - TKL-60: offers.read kullanıcı `/teklifler/maliyet` → sonuçta `/teklifler` listesi.
  - TKL-61: offers izni olmayan merkez kullanıcısı → `/merkez?yetki=yok`.

## /teklifler/[id]  (`src/app/(app)/teklifler/[id]/page.tsx`)
- **Erişim:** layout + `requireStaff()`; offers.manage ve offers.read yoksa `/merkez?yetki=yok`. `manage` = offers.manage → "Düzenle", "Durum" kartı ve silme yalnızca manage'de.
- **URL parametreleri:** dinamik segment `id`: UUID değilse ya da kayıt yoksa (RLS dahil) → `notFound()` (404).
- **Gösterilen veri:** `loadOffer(id)` → `offers` (ROW_COLS + phone, email, address, notes, vat_rate, fee_per_person, updated_at, profit_pct, cost_params [legacy fee_vat 0 ile normalize]) + `offer_lines` (sort_order sırası; `unit_price` null ise monthly_total/people) + hazırlayan adı/telefonu (servis anahtarı). Ekrandaki tutarlar kayıtlı satırlardan **yeniden hesaplanır** (`calcOffer(lines, vat_rate, fee_per_person, profit_pct, cost_params)`).
  - Geri bağlantı "‹ Teklifler" → `/teklifler`.
  - Üst kart: başlık `"{offer_no} · {customer_name}"`; açıklama `"{total_people} kişi · aylık matrah {₺base} · "` + karşılaştırmalıysa `"maliyet karşılaştırmalı · yıllık net kâr {₺yearly}"`, değilse `"KDV dahil {₺current_total} · yalnızca teklif"`; sağda durum rozeti.
  - Künye (dt/dd): "Yetkili", "Telefon" (`tel:` bağlantısı; rakam ve + dışındakiler silinir), "E-posta" (`mailto:`), "Adres", "Geçerlilik" (formatDate), "Hazırlayan", "Oluşturma" (formatDateTime), "Karar tarihi" (formatDateTime `decided_at`); boş olanlar "—". Not varsa "Not" (satır sonları korunur).
  - **OfferResult** (`src/components/offers/offer-result.tsx`) sağ sütunda:
    - Karşılaştırmalıysa: kartlar **"Aylık net kâr'ınız"** (lacivert; zararda kırmızı) ve **"Yıllık net kâr'ınız"** (amber; zararda kırmızı); "KDV farkı" (`vat_saving`, <0 kırmızı; alt metin `"KDV {₺monthly_vat} − OPSUYON {₺offer_total}"` + offer_vat>0 ise `" (KDV dahil)"`); "Şirket kâr payı" (`profit_share_total`; alt metin `"%{pct} kâr payı × {kişi} personel"`).
    - Teklif tablosu: şerit başlığı karşılaştırmalıysa **"OPSUYON İLE KÂR'A GEÇİN"**, değilse **"HİZMET TEKLİFİ"**; sütunlar "Satın alınan hizmet | Kişi sayısı | Kişi başı bedel | Aylık bedel (KDV hariç)"; satırlar: adı dolu satırlardan, en az biri kişi>0 ise yalnız kişi>0 olanlar; hiç yoksa "Hizmet satırı yok"; altta "TOPLAM" (toplam kişi, matrah), `"KDV %{vat}"` (monthly_vat), "GENEL TOPLAM" (current_total).
    - Karşılaştırmalıysa ayrıca "Aylık maliyet karşılaştırması | Hizmet satın alma | OPSUYON ile" tablosu (TKL-37'deki satırlar; "Aylık net kâr (hizmet satın alma − OPSUYON ile)" satırı amber, zararda kırmızı) ve zarar uyarısı.
  - Karşılaştırmalı teklifte maliyetli her satır için açılır kutu `"{hizmet} · maliyet analiz tablosu"` (CostTable) ve en az biri varsa **"Şartlar ve koşullar"** listesi (`costTerms(cost_params)`).
- **Eylemler:**
  - **"Düzenle"** (manage) → `/teklifler/{id}/duzenle`.
  - **Durum kartı** (manage): başlık "Durum", açıklama "Teklif müşteriye iletilince “Gönderildi”, müşteri karar verince “Kabul edildi” ya da “Reddedildi” yapın. Raporlar bu duruma göre sayar." Mevcut durum HARİÇ şu düğmeler (sırayla): **"Gönderildi"** (sent), **"Kabul edildi"** (accepted, yeşil kenar), **"Reddedildi"** (rejected, kırmızı kenar), **"Taslağa al"** (draft, ghost). Her biri ayrı form → `setOfferStatus` (`src/app/actions/offers.ts`; hidden `id`, `status`). Onay penceresi yok, mesaj yok; sayfa yenilenir. Sunucu: `assertStaff("offers.manage")`; geçersiz id/durum sessizce yok sayılır; DB tetikleyicisi accepted/rejected'te `decided_at=now()`, diğerlerinde null.
  - **"Teklifi sil"** (manage, kırmızı küçük düğme) → ConfirmSubmit: başlık `“{offer_no}” teklifi silinsin mi?`, açıklama "Teklif ve hizmet satırları kalıcı olarak silinir; raporlardan da çıkar.", madde `"{offer_no} · {customer_name}"`, onay **"Sil"** → `deleteOffer` (hidden `id`). Başarıda `redirect("/teklifler")`; DB hatasında sessizce sayfada kalır.
- **İndirme/çıktı:**
  - **"PDF indir"** → `GET /api/teklifler/{id}/pdf` (attachment), **"PDF görüntüle"** → `GET /api/teklifler/{id}/pdf?goster=1` (yeni sekme, inline). Her iki düğme offers.read kullanıcısında da var. Route: kullanıcı yok / offers.read-manage yok → 404; teklif yok → 404. Dosya adı `teklif-{offer_no}-{slugify(customer_name)[0..40] || "musteri"}.pdf`.
  - PDF içeriği (`buildOfferPdf`, A4 dikey, sayfa arası bölünmeyen tablolar): her sayfada OPSUYON başlığı; "HİZMET TEKLİFİ" + alt başlık karşılaştırmalıysa "OPSUYON ile fiyat avantajınız" değilse "Hizmet bedeli teklifi"; künye "Teklif no", "Tarih" (created_at), "Geçerlilik" ("—"); müşteri kartı (Yetkili/Telefon/E-posta varsa); teklif tablosu ("Satın alınan hizmet, Kişi sayısı, Kişi başı bedel, Aylık bedel (KDV hariç)", KDV, GENEL TOPLAM; karşılaştırmasızda not "Tutarlar aylıktır; kişi başı bedeller KDV hariçtir."; not varsa "Not: …"). Karşılaştırmalıda: "OPSUYON'DAN HİZMET ALIRSANIZ / AYLIK|YILLIK NET KÂRINIZ" kartları, "TEKLİF EDİLEN HİZMETLER", "OPSUYON FİYAT TEKLİFİ" (Seçilen personel…, KDV %fee_vat [>0 ise], GENEL TOPLAM), "MALİYET ANALİZ TABLOSU" / "Bu hizmeti dışarıdan satın alırsanız" ("DIŞARIDAN SATIN ALINAN HİZMETLER" + maliyet dökümleri yan yana + "ŞARTLAR VE KOŞULLAR"). 1. sayfa altında imza alanı: "Müşteri onayı" / "Ad soyad · imza · kaşe" ve "Saygılarımızla," / "OPSUYON" / hazırlayan adı / (ad varsa) telefonu. Son sayfa "OPSUYON ile kazan" ("Aynı personel, aynı hizmet; daha düşük maliyet ve sahada tam kontrol."), karşılaştırmalıysa "AYLIK MALİYET KARŞILAŞTIRMASI", "OPERASYONEL AVANTAJLAR" (8 kart: Personel temini ve işbaşı eğitimi; İşe giriş ve resmi evrak takibi; Çalışma planı ve puantaj; Gece-gündüz denetim, anlık rapor; Devriye sistemi; İzin, devamsızlık ve bordro; KDV cebinizde kalır; OPSUYON ile her yerden takip), "Daha Güvenli, Daha Düzenli, Daha Verimli…", "Sistemin tüm özellikleri için kataloğumuzu isteyin · www.opsuyon.com"; altbilgi "Teklif no {no} · opsuyon.com · {tarih saat}" ve "Sayfa i / n".
- **Gezinme:** "‹ Teklifler" → `/teklifler`; "Düzenle" → `/teklifler/{id}/duzenle`; silince `/teklifler`.
- **Özel davranışlar:** ≥xl ekranda iki sütun (sağ sütun yapışkan). Maliyet tabloları `<details>` ile katlanır.
- **Test senaryoları:**
  - TKL-62: `/teklifler/abc` → 404 "Sayfa bulunamadı". Var olmayan geçerli UUID → 404.
  - TKL-63: offers.read kullanıcı detay açar → "PDF indir", "PDF görüntüle" var; "Düzenle", "Durum" kartı ve "Teklifi sil" YOK.
  - TKL-64: Karşılaştırmasız teklif (Örnek A satırları) → açıklama "6 kişi · aylık matrah ₺260.000,00 · KDV dahil ₺312.000,00 · yalnızca teklif"; şerit "HİZMET TEKLİFİ"; kâr kartları ve karşılaştırma tablosu yok.
  - TKL-65: Karşılaştırmalı Örnek B → açıklama "10 kişi · aylık matrah ₺600.000,00 · maliyet karşılaştırmalı · yıllık net kâr ₺702.856,80".
  - TKL-66: Taslak teklifte durum düğmeleri "Gönderildi, Kabul edildi, Reddedildi" (Taslağa al yok). "Kabul edildi" → rozet "Kabul edildi" (yeşil), "Karar tarihi" dolar (şimdiki zaman); düğmeler "Gönderildi, Reddedildi, Taslağa al".
  - TKL-67: Kabul edilmiş teklif "Taslağa al" → "Karar tarihi" "—" olur.
  - TKL-68: "Teklifi sil" → pencere başlığı "“OPS-2026-0001” teklifi silinsin mi?", madde "OPS-2026-0001 · {müşteri}"; "Vazgeç" → hiçbir şey olmaz; "Sil" → `/teklifler`'e döner, satır listede yok, sayaçlar azalır.
  - TKL-69: "PDF indir" → `teklif-OPS-2026-0001-yildiz-sitesi-yonetimi.pdf` iner; "PDF görüntüle" yeni sekmede inline açılır.
  - TKL-70: offers izni olmayan oturumla `/api/teklifler/{id}/pdf` → 404.
  - TKL-71: Maliyetli (brüt girilmiş) karşılaştırmalı teklifte sağda "Güvenlik · maliyet analiz tablosu" katlanır kutusu ve "Şartlar ve koşullar" (varsayılan oranlarla 3 madde, "…fiyata dahil değildir…") görünür.
  - TKL-72: fee_vat alanı olmayan eski teklif (cost_params'ta fee_vat yok) → OPSUYON KDV'si 0 hesaplanır (Örnek Eski teklif: offer_total ₺30.000,00).
  - TKL-73: Telefon "0532 123 45 67" → bağlantı `tel:05321234567`.

## /teklifler/[id]/duzenle  (`src/app/(app)/teklifler/[id]/duzenle/page.tsx`)
- **Erişim:** layout + `requireStaff()`; offers.manage yoksa `redirect("/teklifler/{id}")`. Teklif yok / UUID değil → 404.
- **URL parametreleri:** `id` (UUID).
- **Gösterilen veri:** geri bağlantı `"‹ {offer_no} · {customer_name}"` → `/teklifler/{id}`. `OfferForm` varsayılanları `editOfferDefaults(offer, lines)`: `id`, `compare = with_comparison`, fon kutuları ve `params` teklifte saklanan `cost_params`'tan; metin alanları (null → ""); `vat_rate, fee_per_person, profit_pct` formatNumber; `valid_until` (null → ""); satırlar: hizmet, kişi (String), **bedel** = maliyeti olan (cost.gross>0) satırda "" (yazılmaz), diğerlerinde formatNumber(r2(unit_price)) (0 → ""); maliyet alanları formatNumber (0 → ""). Satır yoksa tek boş satır. `settings` = güncel Ayarlar oranları (yalnızca "Ayarlardaki varsayılanlara dön" ve "{n} değişti" karşılaştırması için).
- **Eylemler:** /teklifler/yeni ile aynı form; gönder düğmesi **"Değişiklikleri kaydet"**. `saveOffer` `id` dolu: `offers` update (durum DEĞİŞMEZ), tüm `offer_lines` silinip yeniden yazılır. Hatalar: kayıt bulunamazsa **"Teklif bulunamadı."**; satır silme hatası pgMessage; satır yazma hatası **"Hizmet satırları kaydedilemedi ({pg}). Lütfen yeniden kaydedin."**. Başarı → `/teklifler/{id}`.
- **İndirme/çıktı:** yok.
- **Gezinme:** geri bağlantı; kayıttan sonra detay.
- **Özel davranışlar:** "Oranlar" penceresindeki "{n} değişti" rozeti teklifin oranlarını GÜNCEL ayarlarla kıyaslar (ayarlar sonradan değiştiyse rozet görünür).
- **Test senaryoları:**
  - TKL-74: offers.read kullanıcı `/teklifler/{id}/duzenle` → `/teklifler/{id}`.
  - TKL-75: Düzenleme açılınca tüm alanlar kayıttaki değerlerle dolu; bedel 58.333,33 olan satır "58.333,33" gösterir; karşılaştırmalı teklifte adım 2 alt metni "Teklife eklendi".
  - TKL-76: Maliyetli satırın 1. adım bedel kutusu salt okunur hesaplanan değeri gösterir; 2. adımda brüt maaş silinirse bedel kutusu BOŞ gelir ve kişi>0 ise kaydetmede "Kişi sayısı girilen her hizmette kişi başı bedeli yazın…" hatası.
  - TKL-77: Kabul edilmiş teklif düzenlenip kaydedilince durum "Kabul edildi" kalır; tutarlar güncellenir; satır sırası formdaki sırayla aynı.
  - TKL-78: Ayarlarda SGK işveren oranı sonradan değiştirilmiş teklif düzenlenince "Oranlar" düğmesinde "1 değişti" rozeti; kaydedince teklif kendi (eski) oranlarıyla kalır.
  - TKL-79: Başka sekmede silinmiş teklif kaydedilirse → "Teklif bulunamadı."

---

# B. BORDROLAR

**Ortak layout** (`src/app/(app)/bordrolar/layout.tsx`): kapı YOK (yalnızca `getCurrentUser()`; kapı her sayfada). SectionHeader başlık **"Bordrolar"**; açıklama müşteride "Bordrolar hizmet bazında toplu olarak yüklenir. Hizmet, ay ve yılı seçin; bordroyu indirin veya altta görüntüleyin.", merkezde "Tüm projelerin aylık bordroları. İndirebilir, Görüntüle ile açabilir veya silebilirsiniz."; `/bordrolar/ekle` için "Proje, ay ve yıl seçip bordro dosyasını (Excel ya da PDF) ekleyin; işaretliyse müşteri Bordrolar ekranında görür." Sekmeler `payrollPages(user)` (`src/lib/menu.ts`):
- "Bordrolar" (`/bordrolar`, exact): `canAnywhere("payroll.read")` veya (staff ve `documents.manage`).
- "Bordro ekle" (`/bordrolar/ekle`): staff ve `documents.manage`.
- (Yalnızca `PAYROLL_CALC_ENABLED` true iken) "Maaş bordrosu" (payroll.run|payroll.read), "Avanslar" (payroll.advances|payroll.read), "Ücret tanımları" (payroll.manage|payroll.read), "Bordro şablonu" (staff ve payroll.manage).
- Sekme çubuğu yalnızca ≥2 sekmede. Menü: merkezde "Bordrolar" (ilk izinli sekmeye gider); müşteride `personel_bordro` modülü açık ve en az bir sekme varsa.

## /bordrolar  (`src/app/(app)/bordrolar/page.tsx`)
- **Erişim:** `requireAccess("personel_bordro", "payroll.read")` → oturum yok `/`; müşteri ve `personel_bordro` modülü kapalı → 404; `canAnywhere("payroll.read")` yoksa → 404. **Dikkat:** yalnızca `documents.manage` olan (payroll.read'siz) merkez kullanıcısı sekmede "Bordrolar"ı görür ama sayfa 404 verir (BELIRSIZ-4). `manage` = `hasPermission("documents.manage")` → "Sil" düğmesi ve boş durum açıklaması.
- **Müşteri görünümü** (`user.kind === "customer"`): `ServiceDocuments` (`src/components/service-documents.tsx`) `category="bordro"`, `headless` (başlığı layout çizer), `filters={hat, period}`, `preview`, `emptyText="Seçtiğiniz hizmet ve dönem için bordro yüklenmemiş."`, silme yok.
  - **URL parametreleri:** `hat` (hizmet kodu → `projects.service_line = hat`), `ay` → `period_month = Number(ay)`, `yil` → `period_year = Number(yil)` (doğrulama yok; BELIRSIZ-5), `belge` (önizlenecek belge id), `sayfa`. Sıra: period_year DESC, period_month DESC (null'lar sonda), created_at DESC.
  - **Gösterilen veri:** FilterBar: "Hizmet" (ilk "Tümü"; müşterinin projelerinde bulunan hizmet alanları, `service_lines` aktif, sort_order), "Ay" ("Tümü" + Ocak..Aralık), "Yıl" ("Tümü" + yearOptions). Kart başlığı `"{total} belge"`. Tablo: **Belge** (başlık + altında dosya adı) · **Hizmet / proje** (proje adı) · **Dönem** (formatPeriod) · **Boyut** (formatBytes) · **Yükleme** (formatDate created_at) · eylemler. Önizlenen satır vurgulu. Boş: **"Belge bulunamadı"** + "Seçtiğiniz hizmet ve dönem için bordro yüklenmemiş." Kaynak `documents` (`category_code='bordro'`, `projects!inner(name, service_line)`), RLS `app.can_read_document`: müşteri yalnızca `customer_visible=true` ve ilgili projede `payroll.read` (document_categories.permission_code) olan belgeleri görür; personele bağlı belgede personelin o projede ataması olmalı.
  - Satır eylemleri: önizlenmeyen satırda **"Görüntüle"** bağlantısı (`?…&belge={id}`, diğer parametreler korunur); **"PDF indir"** (`/api/documents/{id}`; Excel dosyasında da etiket "PDF indir"); Görüntüle düğmesi yok (`view=false`).
  - Önizleme (`DocPreview`, tablonun altında): seçili belge bu sayfadaysa o, değilse sayfadaki ilk belge. Başlık + Excel ise "Excel Aç" değilse "PDF indir" bağlantısı; PDF/görsel ise `iframe src="/api/documents/{id}/view#toolbar=1"`, değilse "Bu dosya türü sayfada önizlenemez. Yukarıdaki düğmeyle açabilirsiniz."
- **Merkez görünümü:**
  - **URL parametreleri:** `proje` (UUID → `project_id`), `firma` (UUID → `projects.organization_id`), `ay` (`^\d{1,2}$`), `yil` (`^\d{4}$`), `baslik` (`%_*,()` silinir, trim → `title ILIKE`), `durum` (`yayinda` → customer_visible=true, `gizli` → false), `sayfa`. Geçersiz değer süzgeç uygulamaz ama "filtered" sayılabilir (`filtered = Boolean(proje||firma||ay||yil||baslik||durum)` ham değerlerle).
  - **Gösterilen veri:** FilterBar: "Proje" ("Tüm projeler"; erişilebilir projeler, ad sırası, en fazla 500), "Firma" ("Tüm firmalar"; `organizations` ad sırası), "Ay" ("Tümü"), "Yıl" ("Tümü"), "Başlık" (metin, "Belge adı…"), "Görünürlük" ("Tümü" / "Yayında" / "Gizli"). Kart başlığı `"{total} bordro"`, açıklama "Dönem sırasıyla, en yeni üstte". Tablo: **Belge** (başlık; altında personel varsa `"{ad} · {dosya}"` yoksa dosya adı) · **Proje** · **Firma** (yoksa "—", gri) · **Dönem** (formatPeriod) · **Yükleme tarihi** (formatDate) · **Durum** (Badge "Yayında" success / "Gizli" neutral) · eylemler. Boş: süzgeç varsa **"Filtrelere uyan bordro yok"**, yoksa **"Henüz bordro yüklenmemiş"**; açıklama manage ise "“Bordro ekle” sekmesinden proje ve dönem seçip dosya yükleyebilirsiniz."
  - Satır eylemleri: DownloadLink etiketi dosya `.xls/.xlsx/.csv` ise **"Excel indir"**, değilse **"PDF indir"** + **"Görüntüle"** (alt görüntüleyici; Excel'de "Bu dosya türü sayfada görüntülenemez. İndirerek açabilirsiniz." + "İndir"); manage ise **"Sil"** (DeleteDocButton, `back="/bordrolar"`).
- **Eylemler:** "Sil" → onay `“{başlık}” silinsin mi?` / "Kayıt ve yüklenen dosya kalıcı olarak silinir. Bu işlem geri alınamaz." / "Sil" → `deleteDocument` (`src/app/actions/documents.ts`): `assertStaff("documents.manage")`; satırı okur, siler, Storage'dan dosyayı kaldırır; `revalidatePath("/bordrolar")`. Mesaj yok; satır listeden kalkar.
- **İndirme/çıktı:** `GET /api/documents/{id}` (oturum yoksa 401 "Unauthorized"; RLS'den geçmezse 404; 60 sn'lik imzalı adrese 302, `download=file_name`), `GET /api/documents/{id}/view` (inline; `?ham=1` görsel ham).
- **Gezinme:** sekmeler; "Bordro ekle".
- **Özel davranışlar:** müşteri önizlemesi URL'deki `belge` ile; merkez "Görüntüle" sayfa altı görüntüleyici.
- **Test senaryoları:**
  - BRD-1: payroll.read'li merkez kullanıcısı (documents.manage yok) `/bordrolar` → liste görünür, "Sil" yok, yalnızca customer_visible=true bordrolar (RLS), sekme çubuğu yok (tek sekme).
  - BRD-2: documents.manage + payroll.read merkez → sekmeler "Bordrolar / Bordro ekle", satırlarda "Sil", gizli bordrolar da listede "Gizli" rozetiyle.
  - BRD-3: payroll.read'i hiçbir projede olmayan müşteri → 404.
  - BRD-4: `personel_bordro` modülü kapalıyken müşteri → 404.
  - BRD-5: yalnızca documents.manage'li (payroll.read yok) merkez → 404 (BELIRSIZ-4).
  - BRD-6: merkez, bordro yokken → "0 bordro", "Henüz bordro yüklenmemiş" (+ manage ise sekme açıklaması).
  - BRD-7: `?durum=gizli` → yalnızca "Gizli" rozetliler; sonuç yoksa "Filtrelere uyan bordro yok".
  - BRD-8: `?firma={orgId}` → yalnızca o firmanın projelerindeki bordrolar; "Firma" sütunu hep o firma.
  - BRD-9: `?ay=11&yil=2026` → dönemi "Kasım 2026" olanlar. `?yil=26` → süzgeç uygulanmaz ama boş durumda başlık "Filtrelere uyan bordro yok" olur.
  - BRD-10: `?baslik=Bordro 11` → başlığında geçenler (ILIKE).
  - BRD-11: `.xlsx` dosyalı satırda "Excel indir", `.pdf`'te "PDF indir"; "Görüntüle" PDF'i sayfanın altında açar, "Kapat" kapatır; Excel'de görüntüleyicide "İndir" sayfası.
  - BRD-12: "Sil" → onay penceresi → "Sil" → satır listeden kalkar, toplam 1 azalır; "Vazgeç" → değişiklik yok.
  - BRD-13: 12 bordro → 2 sayfa; sıralama yıl/ay azalan, aynı dönemde yükleme tarihi azalan; dönemi olmayan belge en sonda.
  - BRD-14: personele bağlı bordro satırında alt satır "{personel adı} · {dosya adı}".
  - BRD-15: müşteri `/bordrolar` → "Hizmet/Ay/Yıl" süzgeçleri, "N belge", ilk belge altta önizlenir; ikinci satırdaki "Görüntüle" → adres `?belge={id}` ve o belge önizlenir/vurgulanır.
  - BRD-16: müşteri, gizli (customer_visible=false) bordroyu göremez; doğrudan `/api/documents/{gizliId}` → 404.
  - BRD-17: müşteri, hiç belge yokken → "0 belge", "Belge bulunamadı" + "Seçtiğiniz hizmet ve dönem için bordro yüklenmemiş."
  - BRD-18: müşteri `?hat=temizlik` → yalnızca hizmet alanı temizlik olan projelerin bordroları; "Hizmet" listesinde yalnızca müşterinin projelerindeki hizmetler.
  - BRD-19: müşteri önizlemesi Excel bordroda "Bu dosya türü sayfada önizlenemez. Yukarıdaki düğmeyle açabilirsiniz." ve düğme "Excel Aç".
  - BRD-20: oturumsuz `/api/documents/{id}` → 401.

## /bordrolar/ekle  (`src/app/(app)/bordrolar/ekle/page.tsx`)
- **Erişim:** `requireStaff("documents.manage")` → müşteri `/panel`; izinsiz merkez `/merkez?yetki=yok`.
- **URL parametreleri:** yok.
- **Gösterilen veri:** Kart **"Bordro ekle"**, açıklama "Projeyi ve dönemi seçin, bordro dosyasını yükleyin. Başlık otomatik oluşur; müşteri, işaretliyse Bordrolar ekranında görür." Proje seçenekleri `getAccessibleProjects()` (ad). Ay/yıl varsayılanı sunucunun `new Date()` ayı/yılı (UTC; BELIRSIZ-6: ayın ilk günü 00:00–03:00 İstanbul arasında bir önceki ay gelir).
- **Eylemler:** `PayrollUploadForm` (`src/components/forms/ops-upload-forms.tsx`, `PeriodUploadForm kind="bordro"`), şema `timesheetDocSchema` (`src/lib/schemas-ops.ts`), action `addPayrollDocument` (`src/app/actions/ops-docs.ts`), resetOnSuccess=true.
  | Alan | Etiket | Kural |
  |---|---|---|
  | project_id | "Proje adı" * (aranabilir) | uuid("Proje") → "Proje seçin" / "Proje geçersiz". Değişince yüklenmiş dosya temizlenir. |
  | period_month | "Ay" * (Ocak..Aralık, boş seçenek yok) | month: 1..12 |
  | period_year | "Yıl" * (yearOptions) | year(): 2000..2100, tam sayı |
  | dosya (storage_path, file_name, mime_type, size_bytes) | "Dosya" * — kutu metni: proje seçili değilse "Önce projeyi seçin" (pasif), seçiliyse "Bordro dosyasını seçin (PDF, Excel veya görsel — en fazla 50 MB)" + "Gözat"; yüklenirken "Yükleniyor…"; sonra "{ad} yüklendi" (yeşil tik). accept `.pdf,.xls,.xlsx,image/*` | storage_path min 1 → "Önce bir dosya seçin"; >50 MB → "Dosya 50 MB'tan büyük olamaz"; proje yokken seçim → "Önce projeyi seçin"; yükleme hatası → hata metni ya da "Dosya yüklenemedi" |
  | customer_visible | kutucuk "Müşteri görebilsin" (varsayılan işaretli), ipucu "İşaretliyse müşteri Bordrolar ekranında bu dosyayı görür (yetkisi varsa)." | boolean |
  - Önizleme satırı: "Başlık (otomatik): " + `"Bordro {AA}/{YYYY} – {Proje adı}"` (ay 2 haneli) ya da "alanlar doldurulunca oluşur".
  - Dosya yükleme akışı: seçilince `prepareUpload({projectId, category:"bordro", fileName})` (`src/app/actions/documents.ts`; `documents.manage` ya da `leaves.manage`; yol `{projectId}/bordro/{uuid}-{slug}.{ext}`) → imzalı adrese `PUT` (FormData `cacheControl=3600`, dosya; başlık `apikey`, `x-upsert:false`) → gizli alanlar dolar.
  - Gönder **"Bordroyu ekle"** (dosya simgesi). Sunucu: `assertStaff("documents.manage")`; şema; proje adını okur (yoksa "Proje bulunamadı." + alan "Proje bulunamadı"); başlık `fit("Bordro {AA}/{YYYY} – {proje}")` (140 karakteri aşarsa 139 + "…"); `registerDocument` (yol proje klasöründe değilse "Geçersiz dosya yolu."; insert hata verirse dosya başka belgeye ait değilse Storage'dan silinir). Başarı: **"Bordro eklendi: Bordro 11/2026 – {Proje}"**; form sıfırlanır (proje boş, ay/yıl varsayılan, kutucuk işaretli), dosya kutusu yenilenir.
- **İndirme/çıktı:** yok.
- **Gezinme:** sekme "Bordrolar".
- **Özel davranışlar:** dosya sunucudan geçmeden doğrudan Storage'a yüklenir; proje değişince yüklenmiş dosya alanları temizlenir (Storage'daki dosya silinmez — BELIRSIZ-7: yetim dosya kalır).
- **Test senaryoları:**
  - BRD-21: müşteri `/bordrolar/ekle` → `/panel`; documents.manage'siz merkez → `/merkez?yetki=yok`.
  - BRD-22: Proje seçilmeden dosya kutusu pasif ve "Önce projeyi seçin" yazar.
  - BRD-23: Proje + Kasım + 2026 seçilince önizleme "Başlık (otomatik): Bordro 11/2026 – Atlas Plaza".
  - BRD-24: Dosya seçmeden "Bordroyu ekle" → "Önce bir dosya seçin".
  - BRD-25: 60 MB dosya → "Dosya 50 MB'tan büyük olamaz", yükleme yapılmaz.
  - BRD-26: Dosya yüklendikten sonra proje değiştirilince "… yüklendi" kaybolur, dosya yeniden istenir.
  - BRD-27: Başarılı kayıt → yeşil "Bordro eklendi: Bordro 11/2026 – Atlas Plaza"; form sıfırlanır; `/bordrolar` listesinde yeni satır, "Yayında".
  - BRD-28: "Müşteri görebilsin" kaldırılarak eklenen bordro listede "Gizli"; müşteri göremez.
  - BRD-29: Proje adı 140 karakteri aşacak kadar uzunsa başlık 140 karakterde "…" ile biter.

## /bordrolar/maas  (`src/app/(app)/bordrolar/maas/page.tsx`)
- **Erişim (BUGÜN):** `requirePayrollAccess(["payroll.run","payroll.read"])` → oturum yoksa `/`; aksi halde **her kullanıcı `redirect("/bordrolar")`** (`PAYROLL_CALC_ENABLED=false`). Sonra `/bordrolar` kapısı uygulanır.
- **Erişim (bayrak açık):** personel → `/gorevlerim`; müşteri ve `personel_bordro` kapalı → 404; payroll.run/payroll.read hiçbir yerde yoksa → 404. `staff` = merkez; `canRun` = staff ∧ payroll.run; `canManage` = staff ∧ payroll.manage.
- **URL parametreleri (bayrak açık):** `yil` (2020..2100 tam sayı; yoksa bu yıl İstanbul), `ay` (1..12; yoksa bu ay), `proje` (UUID ve erişilebilir projelerden; yoksa ilk proje).
- **Gösterilen veri (bayrak açık):**
  - FilterBar: "Proje" (tümü seçeneği yok; merkezde etiket `"{proje} · {firma}"`; >8 projede aranabilir), "Ay", "Yıl" (tümü yok).
  - Proje yoksa: **"Erişebildiğiniz proje yok"** / "Maaş bordrosu için hesabınıza proje tanımlanmalı."
  - Kart başlığı `"{proje} · {Ay YYYY}"`.
  - Müşteri ve dönem yok/onaysız: Hourglass + "Bu dönemin bordrosu henüz onaylanmadı. Merkez bordroyu hazırlayıp onayladığında burada görünür."
  - Dönem yok (merkez): açıklama "Bu ay için bordro henüz başlatılmamış."; canRun ise metin "Başlatınca o ay projede görevli tüm personel listelenir. Sütunlar ve formüller projenin bordro şablonundan, ilk değerler ücret tanımlarından, avanslar da avans kayıtlarından gelir; her hücreyi sonradan elle değiştirebilirsiniz." + düğme `"{Ay YYYY} bordrosunu başlat"`; değilse "Bu dönemin bordrosu hazırlandığında burada görünür."
  - Dönem var: onaylıysa yeşil şerit `"Onaylandı · {formatDateTime(approvedAt)}{ · onaylayan}"` + "Bu dönem kilitli; site yönetimi bordroyu görebilir." (merkez) / "Bu dönem kilitli." (müşteri) + canManage ise " Düzeltme için “Kilidi aç”."; taslaksa "**Taslak.** Değerleri girip kaydedin; kontrol ettikten sonra “Onayla ve kilitle”. Site yönetimi taslağı görmez."
  - Uyarılar: merkezde ücret tanımı olmayan personel sayısı > 0 → kırmızı `"{n} personelin ücret tanımı yok; ücret tanımından gelen tutarlar 0 hesaplanıyor. "` + (canManage ? "Ücret tanımları sekmesinden girin ya da hücreleri elle doldurun." : "Merkezden ücret tanımlarının girilmesini isteyin."); net sütunu eksi olan personel → sarı `"{n} personelde {net etiketi küçük harf} eksiye düştü (kesintiler kazancı aşıyor)."`; merkezde formülü ezilmiş satır → mavi `"{n} personelde formülü elle ezilmiş hücre var (tabloda sarı; dışa aktarımda * ile işaretlenir)."`.
  - Dönem kartı: açıklama `"{n} personel · {Net etiketi} toplam {tl} ₺"`; personel yoksa "Bu dönemde personel yok" / "O ay projede görevli personel bulunamadı. Personel atandıysa “Eksik personeli ekle”ye basın."
  - **PayrollTable** (`src/components/payroll/payroll-table.tsx`): iki satırlı başlık (grup başlıkları renkli: Bilgi gri, Kazançlar yeşil, Kesintiler kırmızı, Ödeme mavi; formül sütunu başlığında title `= formül`); yapışkan "Adı soyadı" sütunu (ücret tanımı yoksa kırmızı "Ücret tanımı yok" bağlantısı → `/bordrolar/ucretler`, varsa unvan); her sayısal hücre `cellFmt`; eksi değer kırmızı; ezilmiş formül hücresi yanında `*`; satır sonunda "PDF" (`/api/bordro/satir/{lineId}`); alt "TOPLAM · {n} kişi" satırı (total işaretli sütunlar).
  - Merkez alt notu: "Sütunlar ve formüller **Bordro şablonu** sekmesinden değiştirilir (formülü görmek için sütun başlığının üstüne gelin). Şablon değişince açık taslakta “Şablonu yenile”ye basın. Onaylı bordro, onaylandığı andaki şablon ve ücret tanımlarıyla donar."
- **Eylemler (bayrak açık; `src/app/actions/payroll.ts`):**
  - `StartRunButton` → `startPayrollRun({project_id, year, month})` (payroll.run): başarı `"Bordro başlatıldı: {n} personel listelendi. Günleri ve değerleri kontrol edip “Kaydet ve hesapla”ya basın."` / "Bordro başlatıldı ancak bu ay projede görevli personel yok."; çift kayıt → "Bu dönemin bordrosu zaten başlatılmış."; "Geçersiz istek.". Satırlar: o ay projede ataması kesişen herkes; giriş sütunları `initialCells`; puantajda devamsızlık varsa `gun = 30 − devamsızlık`.
  - `RunToolbar` (`src/components/payroll/run-actions.tsx`): **"Toplu PDF"** (`/api/bordro/donem/{runId}?format=pdf`), **"Excel indir"** (`?format=xlsx`); taslak ve canRun: **"Eksik personeli ekle"** → `syncPayrollRun` ("{n} personel eklendi." / "Eksik personel yok; listede o ay projede görevli herkes var." / "Onaylı (kilitli) döneme personel eklenemez." / "Dönem bulunamadı."); **"Şablonu yenile"** (title "Bordro şablonundaki güncel sütun ve formülleri bu döneme uygular") → `refreshRunTemplate` ("Dönem, güncel şablonun sütun ve formülleriyle yeniden hesaplandı." / "Onaylı dönemin şablonu değişmez; önce kilidi açın."); **"Onayla ve kilitle"** (0 personelde pasif) → uyarı onayı başlık `"{Ay YYYY} bordrosu onaylansın mı?"`, açıklama "Tüm satırlar güncel ücret tanımı ve avanslarla son kez hesaplanır, sonra dönem kilitlenir. Kilitli bordroyu site yönetimi görür; değerler ve avanslar değiştirilemez. Kilidi yalnızca merkez açabilir.", madde `"{n} personel"`, onay "Onayla ve kilitle" → `approvePayrollRun` ("Bordro onaylandı ve kilitlendi. Site yönetimi bordroyu artık görebilir." / "Dönem zaten onaylı." / "Onaylanamadı: dönem zaten onaylı ya da yetkiniz yok."); **"Dönemi sil"** → onay `"{Ay YYYY} bordrosu silinsin mi?"`, "Dönemin tüm satırları (girilen günler, tutarlar, kesintiler) silinir. Avanslar ve ücret tanımları silinmez.", onay "Dönemi sil" → `deletePayrollRun` ("Dönem silindi." / "Silinemedi: dönem onaylı ya da yetkiniz yok."). Onaylı ve canManage: **"Kilidi aç"** → uyarı onayı `"{Ay YYYY} bordrosu kilidi açılsın mı?"`, "Dönem yeniden taslak olur; değerler ve avanslar değiştirilebilir. Site yönetimi bordroyu yeniden onaylanana kadar göremez. İşlem geçmişine yazılır.", onay "Kilidi aç" → `unlockPayrollRun` (payroll.manage; "Kilit açıldı; dönem yeniden düzenlenebilir. Site yönetimi yeniden onaylanana kadar göremez." / "Kilit açılamadı: dönem onaylı değil."). Sonuç satırı (yeşil/kırmızı) düğmelerin altında; başarıda sayfa yenilenir.
  - Tablo düzenleme (taslak ve canRun): her hücre input; giriş sütunu doğrudan; formül sütununa sayı yazmak formülü ezer (sarı), "↺" (title "Formüle dön") geri alır; metin sütunu en fazla 120 karakter; boş = formüle/ilk değere dön; geçersiz sayı (toNumber null ya da |n|>99.999.999) kırmızı + "Kırmızı işaretli hücrelerde geçersiz değer var (sayı yazın; kuruş için virgül: 1.234,56)." Üst şerit: değişiklik varsa `"{n} satırda kaydedilmemiş değişiklik var."` + **"Vazgeç"**, yoksa "Her hücre değiştirilebilir. Formüllü hücreye sayı yazarsanız o personel için formül ezilir (sarı); ↺ ile formüle dönersiniz."; **"Kaydet ve hesapla"** (değişiklik yoksa ya da geçersiz hücre varsa pasif) → `savePayrollLines({run_id, rows:[{id, cells}]})` (şema `linesSaveSchema`: en az 1 satır "Değişiklik yok", en fazla 1000; kod `^[a-z][a-z0-9_]{0,29}$`; değer sayı ±99.999.999, metin ≤120 ya da null) → `"{n} satır kaydedildi ve yeniden hesaplandı."` / "Bu dönemin bordrosu onaylandı (kilitli). Değişiklik için önce kilidi açın." / "Kaydedilemedi: bu dönemde değişiklik yetkiniz yok.". Toplamlar yazarken canlı.
- **İndirme/çıktı (bayrak açık):** `GET /api/bordro/donem/{runId}?format=pdf|xlsx` (personel/oturumsuz 404; müşteri yalnızca onaylı; dosya `maas-bordrosu-{firma|proje}-{Ay-YYYY}.pdf|.xlsx`, `?goster=1` inline), `GET /api/bordro/satir/{lineId}` (bordro pusulası PDF; oturumsuz 401; personel 404; müşteri yalnızca onaylı; `bordro-{ad}-{Ay-YYYY}.pdf`). Bu uçlar bayraktan BAĞIMSIZ olarak bugün de canlıdır (BELIRSIZ-8).
- **Gezinme:** "Ücret tanımı yok" → `/bordrolar/ucretler`.
- **Özel davranışlar:** onaylı dönem satırdaki dondurulmuş `vars` ile; taslak güncel ücret tanımı + avanslarla; 19 Kasım 2026 öncesi (şablonsuz) dönemler eski sütunlardan hücreye çevrilerek gösterilir.
- **Test senaryoları:**
  - BRD-30 (BUGÜN): payroll.read'li merkez `/bordrolar/maas?proje=…&ay=11&yil=2026` → `/bordrolar`'a yönlenir.
  - BRD-31 (BUGÜN): müşteri `/bordrolar/maas` → `/bordrolar` (sonra modül/izin kapısı).
  - BRD-32 (BUGÜN): oturumsuz `/bordrolar/maas` → `/`.
  - BRD-33 [BAYRAK]: payroll.run'lı merkez, dönem yok → "Bu ay için bordro henüz başlatılmamış." + "Kasım 2026 bordrosunu başlat"; basınca "Bordro başlatıldı: 12 personel listelendi. …"; tablo açılır.
  - BRD-34 [BAYRAK]: varsayılan şablon + Örnek (0.8) personel → Net ödenen 32.211,30; gün 25 yazılınca canlı 26.009,42; "Kaydet ve hesapla" → "1 satır kaydedildi ve yeniden hesaplandı."
  - BRD-35 [BAYRAK]: hücreye "abc" → kırmızı + uyarı, "Kaydet ve hesapla" pasif.
  - BRD-36 [BAYRAK]: formül sütununa 1000 yazılır → sarı + "↺"; ezilmiş sayacı uyarısı kayıttan sonra görünür; "↺" ile formüle döner.
  - BRD-37 [BAYRAK]: "Onayla ve kilitle" → onay penceresi → yeşil "Onaylandı · …" şeridi; tablo salt okunur; müşteri artık görür.
  - BRD-38 [BAYRAK]: müşteri taslak dönemi açar → "Bu dönemin bordrosu henüz onaylanmadı. …"; `/api/bordro/donem/{id}` → 404.
  - BRD-39 [BAYRAK]: payroll.manage'li merkez "Kilidi aç" → taslak şeridi geri gelir.
  - BRD-40 [BAYRAK]: ücret tanımı olmayan 2 personel → "2 personelin ücret tanımı yok; …" ve satırda "Ücret tanımı yok" bağlantısı.
  - BRD-41 [BAYRAK]: "Dönemi sil" → "Dönem silindi." ve "Bu ay için bordro henüz başlatılmamış." görünümüne dönüş.

## /bordrolar/avans  (`src/app/(app)/bordrolar/avans/page.tsx`)
- **Erişim (BUGÜN):** `requirePayrollAccess(["payroll.advances","payroll.read"])` → oturum yoksa `/`, aksi halde **`/bordrolar`**.
- **Erişim (bayrak açık):** personel `/gorevlerim`; müşteri + modül kapalı 404; izin yok 404. Yazma projeleri `projectsWith(user,"payroll.advances", …)` (merkezde global ise hepsi; müşteride proje bazında `my_project_permissions`).
- **URL parametreleri (bayrak açık):** `proje` (erişilebilir UUID), `ay`, `yil`, `ad` (`%_*,()` silinir). İlk açılış (ay ve yil parametresi hiç yok) → bu ay/bu yıl; parametre gönderildiyse "Tümü" (boş) seçilebilir; yalnız ay verilirse yıl = bu yıl.
- **Gösterilen veri (bayrak açık):** yazma projesi varsa kart **"Avans gir"** ("Ödeme tarihinin ayındaki maaştan otomatik düşülür. O ayın bordrosu onaylandıysa (kilitli) avans girilemez.") + `AdvanceForm`. FilterBar: "Proje" ("Tüm projeler"), "Ay" ("Tümü"), "Yıl" ("Tümü"), "Personel" (metin, "Ad soyad…"). Kart başlığı ay+yıl → `"{Ay YYYY} avansları"`, yalnız yıl → `"{YYYY} avansları"`, yoksa "Avanslar"; açıklama `"{n} kayıt · Toplam {tl} ₺"`. Tablo (en fazla 1000, `paid_on DESC, created_at DESC`): Personel · Proje · Ödeme tarihi · Tutar (`{tl} ₺`, kalın) · Bordro ayı (periodLabel) · Açıklama ("—") · eylem: onaylı dönemde "Kilitli" (kilit simgesi, title "Bu ayın bordrosu onaylandı; avans değiştirilemez."), yazma yetkisi varsa çöp kutusu. Boş: "Avans kaydı yok" + (yazabiliyorsa) "Yukarıdaki formdan avans girebilirsiniz."
- **Eylemler (bayrak açık):** `AdvanceForm` (`src/components/payroll/advance-form.tsx`), şema `advanceSchema` (`src/lib/schemas-payroll.ts`), action `createAdvance`: "Proje" * (değişince personel temizlenir; tek proje varsa ön seçili; `?proje` yazılabilir projeyse ön seçili) uuid("Proje"); "Personel" * (aranabilir; yalnızca seçili projede aktif ataması olanlar; proje seçili ve kimse yoksa ipucu "Bu projede görevli personel yok.") uuid("Personel"); "Ödeme tarihi" * (varsayılan bugün İstanbul; ipucu "Avans bu tarihin ayındaki maaştan düşülür.") date zorunlu; "Tutar" * ₺ (placeholder "0,00", ipucu "Kuruş için virgül (ör. 2.500,50)") money 0,01..9.999.999; "Açıklama" (placeholder "İsteğe bağlı", max 300). Gönder **"Avansı kaydet"** → "Avans kaydedildi; o ayın maaşından düşülecek." (form sıfırlanır, sayfa yenilenir); kilitli ayda DB reddeder → pgMessage. Sil: `DeleteAdvanceButton` → onay "Avans silinsin mi?", madde `"{ad} · {tarih} · {tl} ₺"`, açıklama "Kayıt silinir; o ayın taslak bordrosu yeniden hesaplanır.", "Sil" → `deleteAdvance(id)` ("Avans silindi." / "Silinemedi: kayıt bulunamadı ya da yetkiniz yok."; hata satırda gösterilir).
- **İndirme/çıktı:** yok. **Gezinme:** sekmeler.
- **Özel davranışlar:** avans `period_year/month` ödeme tarihinden (DB) türetilir; avans toplamı bordroda `avans_kayit` değişkeni.
- **Test senaryoları:**
  - BRD-42 (BUGÜN): `/bordrolar/avans` → `/bordrolar`.
  - BRD-43 [BAYRAK]: ilk açılış → başlık bu ayın "{Ay YYYY} avansları"; "Ay=Tümü, Yıl=Tümü" ile Filtrele → başlık "Avanslar", tüm kayıtlar.
  - BRD-44 [BAYRAK]: tutar "0" → "Tutar en az 0.01 olmalı"; boş → "Tutar zorunlu"; personel seçilmeden → "Personel seçin".
  - BRD-45 [BAYRAK]: geçerli avans 2.500,50 → "Avans kaydedildi; o ayın maaşından düşülecek."; listede "2.500,50 ₺", açıklama başlığı toplamı artar.
  - BRD-46 [BAYRAK]: onaylı ayın avansında "Kilitli" görünür, silme yok.
  - BRD-47 [BAYRAK]: `?ad=ali` → adında "ali" geçen personelin avansları; eşleşme yoksa "Avans kaydı yok".

## /bordrolar/ucretler  (`src/app/(app)/bordrolar/ucretler/page.tsx`)
- **Erişim (BUGÜN):** `requirePayrollAccess(["payroll.manage","payroll.read"])` → oturum yoksa `/`, aksi halde **`/bordrolar`**.
- **Erişim (bayrak açık):** `editable` = staff ∧ payroll.manage. Müşteri yalnızca payroll.read'i olduğu projeleri görür.
- **URL parametreleri (bayrak açık):** `proje`, `firma` (yalnız merkez; firma ADI), `ad`, `durum=eksik` (yalnızca tanımı olmayanlar).
- **Gösterilen veri (bayrak açık):** FilterBar "Proje" ("Tüm projeler"), (merkez) "Firma" ("Tüm firmalar"), "Personel" ("Ad soyad…"), "Tanım" ("Tümü" / "Tanımı olmayanlar"). Düzenleyemeyene Notice "Ücret tanımlarını merkez girer; değişiklik için merkezle iletişime geçin." Kart `"{n} personel"`; açıklama eksik varsa `"{m} personelin ücret tanımı yok; bordroda tutarları 0 hesaplanır."`, yoksa "Tutarların hepsi aylık ve nettir. Değişiklik taslak bordrolara hemen yansır; onaylı bordrolar değişmez." Tablo: Personel (ad; altında `unvan · proje`) · Net maaş (kalın) · Yol (aylık) · Destek · Ticket · F. mesai · Ek ödeme (altında ek ödeme adı) · BES — `tl`; tanım yoksa "Ücret tanımı yok" rozeti; düzenleyende "Düzenle"/"Tanımla"/"Kapat". Boş: "Personel bulunamadı" / "Seçilen projelerde görevli (aktif) personel yok ya da filtreye uyan yok." Ad sırası Türkçe.
- **Eylemler (bayrak açık):** `RatesRow` (`src/components/payroll/rates-row.tsx`) satır altı form, şema `payRatesSchema`, action `savePayRates` (payroll.manage): başlık `"{ad} · ücret tanımı (hepsi net, aylık). Bordro formülleri bu değerleri kullanır."`; alanlar "Net maaş (aylık)" * , "Net yol (aylık)" (ipucu "Formüllerde: tanim_yol"), "Destek ödeme (aylık)" (tanim_destek), "Ticket / yemek kartı (aylık)" (tanim_ticket), "Net fazla mesai (aylık)" (tanim_fazla_mesai), "BES (aylık kesinti)" (tanim_bes), "Ek ödeme (aylık sabit)" ("Örn. emekli vergi; formüllerde: tanim_ek"), "Ek ödemenin adı" (placeholder "Örn. Emekli farkı", max 60). Tutarlar money 0..9.999.999 (varsayılan değerler `28075,50` biçiminde, 0 → boş). Gönder "Kaydet" → "Ücret tanımı kaydedildi. Taslak bordrolar güncel tanımla hesaplanır; onaylı bordrolar değişmez."
- **İndirme/çıktı:** yok. **Gezinme:** sekmeler.
- **Test senaryoları:**
  - BRD-48 (BUGÜN): `/bordrolar/ucretler` → `/bordrolar`.
  - BRD-49 [BAYRAK]: müşteri → Notice görünür, "Düzenle" sütunu yok.
  - BRD-50 [BAYRAK]: `?durum=eksik` → yalnızca "Ücret tanımı yok" satırları; açıklama "{m} personelin ücret tanımı yok; …".
  - BRD-51 [BAYRAK]: "Tanımla" → net maaş boş kaydet → "Net maaş zorunlu"; 28.075,50 ile kaydet → satırda "28.075,50".

## /bordrolar/sablon  (`src/app/(app)/bordrolar/sablon/page.tsx`)
- **Erişim (BUGÜN):** `requirePayrollAccess(["payroll.manage"])` → oturum yoksa `/`, aksi halde **`/bordrolar`**.
- **Erişim (bayrak açık):** ayrıca staff değil ya da payroll.manage yoksa → 404.
- **URL parametreleri (bayrak açık):** `proje` (UUID, erişilebilir) → projeye özel şablon; yoksa varsayılan.
- **Gösterilen veri (bayrak açık):** FilterBar tek alan "Şablon" ("Varsayılan (tüm projeler)" + `"{proje} · {firma}"`, >8'de aranabilir). Kart "Maaş tablosu sütunları ve formüller" / "Sütun ekleyin, sırasını değiştirin, formülleri düzenleyin. Kaydedilen şablon yeni başlatılan dönemlerde kullanılır; açık taslakta “Şablonu yenile”ye basın." `TemplateEditor` (`src/components/payroll/template-editor.tsx`): kapsam metni (`“{proje}” projesi` ya da "Varsayılan şablon (özel şablonu olmayan tüm projeler)") + kaynak ("projeye özel şablon kullanılıyor" / "özel şablon yok; kayıtlı varsayılan şablon gösteriliyor" / "kayıtlı varsayılan şablon" / "hazır şablon (müşterinin Excel düzeni) gösteriliyor"); tablo sütunları Sıra (yukarı/aşağı) · Başlık (max 40; kod boşsa ya da başlıktan türetilmişse kod otomatik slug) · Kod (max 30) · Grup · Tür · Formül / ilk değer (max 300; metin türünde "Not sütunu (hesaba girmez)") · Toplam (kutucuk) · Örnek (örnek personel: net 28.075,50, yol 2.748, destek 4.630,7, ticket 2.748, BES 990,9, avans 5.000) · Sil. Hata listesi (validateTemplate). Yardım kutuları "Formül nasıl yazılır?" ve "Hazır değişkenler".
- **Eylemler (bayrak açık):** **"Sütun ekle"** (yeni: grup kazanc, tür input, formül "0", toplam açık); **"Bu projeye özel kaydet"** / **"Varsayılan olarak kaydet"** (hata varsa ya da değişiklik yoksa [kaynak hazır değilse] pasif) → `savePayrollTemplate` ("Şablon kaydedildi. Yeni başlatılan dönemler bu şablonu kullanır; açık taslak dönemlerde “Şablonu yenile”ye basın."); **"Özel şablonu sil"** / **"Hazır şablona dön"** (uyarı onayı; başlık "Projeye özel şablon silinsin mi?" / "Varsayılan şablon hazır düzene dönsün mü?") → `resetPayrollTemplate` ("Projeye özel şablon silindi; proje varsayılan şablonu kullanır." / "Varsayılan şablon hazır (Excel) düzenine döndü."), ardından sayfa tamamen yenilenir.
- **İndirme/çıktı:** yok. **Gezinme:** sekmeler.
- **Test senaryoları:**
  - BRD-52 (BUGÜN): payroll.manage'li merkez `/bordrolar/sablon` → `/bordrolar`.
  - BRD-53 [BAYRAK]: payroll.manage'siz merkez → 404 (ya da requirePayrollAccess kapısında 404).
  - BRD-54 [BAYRAK]: iki sütun birbirine başvurur (a=b, b=a) → hata "“a” formülü kendine dönüyor (döngüsel başvuru)." ve kaydet pasif.
  - BRD-55 [BAYRAK]: kod "Yol" → "“…”: kod küçük harfle başlamalı; …"; kod "tanim_yol" → hazır değişken hatası.

---

# C. CARİ HESAP ve FATURALAR

**Ortak layout** (`src/app/(app)/cari-hesap/layout.tsx`): kapı yok. SectionHeader başlık **"Cari Hesap"**; sekmeler `sectionPages("cari", user, enabledModules)` (`src/lib/menu.ts`):
- Merkez: "Cari Hesap" (`/cari-hesap`, exact; `canAnywhere("ledger.read")`), "Fatura girişi" (`finance.manage`), "Tahsilat girişi" (`finance.manage`).
- Müşteri: yalnızca "Cari Hesap" (modül `cari_hesap` açık ve ledger.read) → tek sekme, çubuk çizilmez.
- Açıklamalar: `/cari-hesap` "Firma bazında faturalar, tahsilatlar ve bakiye (tüm faturalar − tüm tahsilatlar). Ekli dosyaları görüntüleyin, Rapor al ile ekstre PDF alın."; `/cari-hesap/fatura-ekle` "Firmaya fatura girin: tarih, saat, açıklama, genel toplam ve isteğe bağlı fatura dosyası."; `/cari-hesap/tahsilat-ekle` "Firmadan yapılan tahsilatı girin: tarih, saat, açıklama, tahsilat tutarı ve isteğe bağlı dekont."; `/cari-hesap/faturalar` "Ay ve yıl seçin; o döneme ait faturayı PDF olarak indirin." (sayfa yönlendirdiği için görünmez).
- Menü: merkezde "Cari Hesap" (`ledger.read`); müşteride sekme listesi boş değilse.

Server action'lar: `src/app/actions/firm-ledger.ts` (`prepareLedgerUpload`, `discardLedgerUpload`, `createFirmLedgerEntry`, `attachLedgerFile`, `removeLedgerFile`, `deleteFirmLedgerEntry`). API: `/api/ledger/statement`, `/api/ledger/files/[id]`, `/api/ledger/files/[id]/view` (kapı `ledgerReader()` — `src/lib/ledger-access.ts`: ledger.read [canAnywhere]; müşteride ayrıca `organization_id` dolu ve `cari_hesap` modülü açık; aksi halde 404).

## /cari-hesap  (`src/app/(app)/cari-hesap/page.tsx`)
- **Erişim:** `requireAccess("cari_hesap", "ledger.read")` → oturum yok `/`; müşteri + modül kapalı → 404; ledger.read hiçbir yerde yok → 404. Müşteri: kendi firması (organization_id) — boşsa yalnızca kart + boş durum **"Hesabınız bir firmaya bağlı değil"**. Merkez: `manage` = `hasPermission("finance.manage")` → dosya ekle/değiştir/kaldır ve hareket silme. RLS: müşteri yalnızca kendi firmasının satırlarını okur.
- **URL parametreleri:**
  - Merkez `firma`: UUID ise o firmanın hareket görünümü (firma özeti yoksa toplamlar 0); değilse genel özet.
  - Hareket görünümünde (merkez + firma, ya da müşteri): `tur` (`fatura`|`tahsilat`, diğerleri yok sayılır), `bas`, `bit` (yalnızca `^\d{4}-\d{2}-\d{2}$`; `entry_date >= bas`, `<= bit`), `sira=eski` (en eski üstte; yoksa en yeni üstte), `sayfa` (10'ar). Sıralama `entry_date, entry_time, created_at, id` (hepsi aynı yönde).
- **Gösterilen veri — merkez genel özet (firma seçili değil):**
  - FilterBar tek alan **"Firma"** (aranabilir; "Tüm firmalar"; placeholder "Firma adı yazın…"; seçince otomatik gönderilir). Seçenekler: aktif firmalar + hareketi olan (arşivlenmiş olsa da) firmalar (+ adı bulunamayanlar `organization_name` ya da "—"), Türkçe alfabetik.
  - Sayaçlar (yalnızca en az bir firmanın hareketi varsa): **"Toplam fatura"** (Σ total_invoiced; ipucu `"{n} firma"`; mavi), **"Toplam tahsilat"** (yeşil), **"Genel bakiye"** (Σ balance; ipucu Firma borçlu/Firma alacaklı/Hesap kapalı; >0 gül rengi, değilse teal).
  - Kart **"Firma bazında cari"** / "Bakiye = tüm faturalar − tüm tahsilatlar. Hareketleri görmek için firmaya tıklayın." Kaynak `firm_ledger_balances` (organization_name sırası, en fazla 2000). Tablo: **Firma** (bağlantı `?firma={id}`; altında `"Son hareket: {formatDate(last_entry_date)}"`) · **Hareket** (entry_count) · **Toplam fatura** · **Toplam tahsilat** · **Bakiye** (kalın; >0 kırmızı, <0 yeşil; altında ipucu). Son satır **"Toplam"** (hareket toplamı, tutar toplamları, bakiye renkli).
  - Boş: **"Henüz cari hareket yok"** + manage ise "“Fatura girişi” ve “Tahsilat girişi” sekmelerinden kayıt ekleyin." değilse "Fatura veya tahsilat girildiğinde burada görünür."
- **Gösterilen veri — firma hareketleri (merkez `?firma=` ya da müşteri):**
  - FilterBar: (merkezde) "Firma" alanı, **"Tür"** ("Tümü" / "Fatura" / "Tahsilat"), **"Tarih aralığı"** (daterange; kutuda varsayılan `bas ?? firmanın ilk hareket tarihi ?? bugün` – `bit ?? son` [son = max(son hareket, bugün İstanbul)]; `max = son`). `sira=eski` ise gizli alanla korunur. Süzgeç varsa **"Süzgeçleri temizle"** → `/cari-hesap?firma={id}` (merkez) [+ `&sira=eski`]; müşteride `/cari-hesap` [veya `?sira=eski`].
  - Sayaçlar (süzgeçten bağımsız, firma geneli): **"Toplam fatura"** (ipucu `"{entry_count} hareket"`), **"Toplam tahsilat"**, **"Bakiye"** (ipucu `"{Firma borçlu|Firma alacaklı|Hesap kapalı} · faturalar − tahsilatlar"`; >0 gül, değilse teal).
  - Kart başlığı merkezde `"{firma adı} — hareketler"`, müşteride **"Cari hareketler"**; açıklama `"{total} kayıt · {en yeni üstte|en eski üstte} (sıralamak için Tarih başlığına tıklayın) · Bakiye sütunu o hareketten sonraki bakiyedir"`. Sağda: (merkez) "‹ Tüm firmalar" (→ `/cari-hesap`), **"Görüntüle"** (ekstre PDF yeni sekmede), **"Rapor al"** (ekstre PDF indir; title "Seçili firma, tarih aralığı ve türle cari ekstre (PDF)").
  - Tablo (kaynak `firm_ledger_movements`, `count: exact`): **Tarih** başlığı sıralama bağlantısı (en yeni üstteyken aşağı ok + title "En eski üstte sırala"; tersinde yukarı ok + "En yeni üstte sırala"; diğer parametreleri korur, `sayfa`'yı siler) · **Saat** (`HH:MM`) · **Tür** (rozet "Fatura" brand / "Tahsilat" success) · **Açıklama** ("—") · **Tutar** (tahsilatta başta "−" ve yeşil) · **Bakiye** (`running_balance`, kalın, >0 kırmızı/<0 yeşil; firma geneli kümülatif — tür/tarih süzgecinden ve sıralamadan etkilenmez) · **Dosya** (dosya varsa **"İndir"** [`/api/ledger/files/{id}`] + **"Görüntüle"** [alt görüntüleyici, başlık `"{Fatura|Dekont} · {tarih} · {dosya adı}"`]; dosya yoksa manage değilse "—") · (manage) silme sütunu.
  - Boş: süzgeç varsa **"Süzgeçlere uyan hareket yok"**, yoksa **"Henüz cari hareket yok"** (+ süzgeçsiz ve manage ise "“Fatura girişi” ve “Tahsilat girişi” sekmelerinden kayıt ekleyin.").
  - Pagination `path="/cari-hesap"` (firma, tür, tarih, sira korunur).
- **Eylemler (yalnızca manage, Dosya sütunu — `LedgerFileActions`, `src/app/(app)/cari-hesap/ledger-file.tsx`):**
  - Dosyasız satır: **"Dosya ekle"** (ataç simgesi; title "PDF ya da görsel ekle (en fazla 50 MB)"; aria `"{etiket} — dosya ekle"`). Dosyalı satır: yalnız simge "Değiştir" (title "Dosyayı değiştir") + **"Kaldır"** simgesi (X).
  - Dosya seçimi (accept `application/pdf,.pdf,image/jpeg,image/png,image/webp,image/gif`): istemci denetimi uzantı (pdf, jpg, jpeg, png, webp, gif) → "Yalnızca PDF ya da görsel (JPG, PNG, WEBP, GIF) yüklenebilir"; > 50 MB → "Dosya 50 MB'tan büyük olamaz"; 0 bayt → "Dosya boş". Ardından `prepareLedgerUpload({organizationId, fileName, size})` (finance.manage; hatalar "Önce firmayı seçin.", uzantı/boş/50 MB mesajları, "Yükleme hazırlanamadı."; yol `ledger/{org}/{uuid}-{slug}.{ext}`) → imzalı adrese PUT (hata "Dosya yüklenemedi") → `attachLedgerFile({id, file_path, file_name})` ("Kayıt bulunamadı.", "Geçersiz dosya yolu.", "Dosya bulunamadı; lütfen yeniden seçin.", 50 MB, pg). Yüklenirken düğme pasif + dönen simge (+ dosyasızda "Yükleniyor…"). Başarıda mesaj YOK; sayfa yenilenir (eski dosya başka kayda bağlı değilse Storage'dan silinir). Hata satır içinde kırmızı.
  - **"Kaldır"** → ConfirmSubmit başlık `"{Fatura|Dekont} dosyası kaldırılsın mı?"`, açıklama "Yalnızca dosya kalıcı olarak silinir; kayıt ve tutar değişmez.", madde satır etiketi `"{Fatura|Tahsilat} {tarih} · {₺tutar}"`, onay **"Kaldır"** → `removeLedgerFile` (hidden `id`; dosya alanlarını null yapar, dosyayı siler).
- **Eylemler (manage, son sütun):** **"Sil"** (DeleteDocButton, action `deleteFirmLedgerEntry`, aria `"{Fatura|Tahsilat} {tarih} — sil"`) → onay başlığı `"{Fatura|Tahsilat} kaydı silinsin mi?"`, açıklama `"Kayıt{ ve ekli dosyası} kalıcı olarak silinir; {firma adı} bakiyesi buna göre değişir. Bu işlem geri alınamaz."`, maddeler `"{tarih} {HH:MM} · {₺tutar}{ · açıklama}"` ve (dosya varsa) `"Dosya: {dosya adı}"`, onay **"Sil"**. Sunucu kaydı ve yetim dosyayı siler; `revalidatePath("/cari-hesap","layout")`; hata durumunda throw (BELIRSIZ-1).
- **İndirme/çıktı:**
  - **Ekstre** `GET /api/ledger/statement?firma={orgId}[&bas=][&bit=][&tur=][&goster=1]` ("Rapor al" attachment; "Görüntüle" `goster=1` inline, yeni sekme). Kapı `ledgerReader` (yoksa 404). Müşteri: `firma` başka firma ise 404; boşsa kendi firması. Merkez: `firma` UUID değilse **400 "Geçersiz istek"**. Firma da özet de yoksa 404. Dönem: `bas`/`bit` verilmezse firmanın ilk hareketi → max(son hareket, bugün); ters verilirse yer değiştirir. Dosya adı `cari-ekstre-{start}_{end}.pdf`. PDF (`lib/pdf/ledger-pdf.ts`): başlık "CARİ HESAP EKSTRESİ" + firma adı + "OPSUYON"; künye "Firma", "Dönem" (`dd.MM.yyyy – dd.MM.yyyy`), (tür varsa) "Tür: Yalnızca faturalar|tahsilatlar listelenmiştir", "Rapor oluşturma"; özet kutuları **"Dönem faturaları"**, **"Dönem tahsilatları"**, `"Dönem sonu · {Firma borçlu|Firma alacaklı|Hesap kapalı}"`; "Hareketler" tablosu Tarih / Saat / Tür / Açıklama / Fatura (borç) / Tahsilat (alacak) / Bakiye; boşsa "Bu dönemde hareket yok" ya da "Bu dönemde bu türde hareket yok"; "Dönem toplamı" satırı; notlar "Bakiye = faturalar − tahsilatlar. Pozitif bakiye firmanın borcunu, negatif bakiye fazla tahsilatı (firmanın alacağını) gösterir.", "Bakiye sütunu, dönemin ilk hareketinden itibaren o hareketten sonraki bakiyedir; hareketler kronolojik sırayla hesaplanır.", (tür varsa) "Tür süzgeci yalnızca listeyi daraltır; dönem toplamları ve bakiyeler tüm hareketlere göre hesaplanmıştır."; altbilgi "Bu ekstre OPSUYON tarafından cari hesap kayıtlarından otomatik oluşturulmuştur." **Önemli fark:** PDF'teki bakiye dönem başında 0'dan başlar (devir yok; 18 Kasım müşteri isteği), ekrandaki "Bakiye" sütunu ise firmanın tüm geçmişinden kümülatiftir. Dönem toplamları türden bağımsız.
  - **Hareket dosyası** `GET /api/ledger/files/{id}` → kayıt kullanıcı oturumuyla (RLS) okunur; dosya yoksa 404; 60 sn imzalı adrese 302 (`download=file_name`). `GET /api/ledger/files/{id}/view` → inline (PDF/görsel; görselde HTML sarmalayıcı; `?ham=1`).
- **Gezinme:** firma adı → `?firma={id}`; "‹ Tüm firmalar" → `/cari-hesap`; sekmeler "Fatura girişi", "Tahsilat girişi".
- **Özel davranışlar:**
  - Firma kutusu seçilince form kendiliğinden gönderilir; tarih aralığında ikinci gün seçilince kendiliğinden gönderilir.
  - **Dikkat:** tarih kutusu varsayılan olarak (ilk hareket – son/bugün) dolu olduğundan, "Tür" değiştirip **"Filtrele"**ye basmak `bas`/`bit` değerlerini de gönderir → süzgeç "etkin" sayılır ("Süzgeçleri temizle" görünür, ekstre bağlantısı bu tarihleri taşır). Sonuç kümesi aynıdır.
  - Satır silme / dosya işlemleri sonrası liste ve sayaçlar yenilenir.
- **Test senaryoları:**
  - CAR-1: ledger.read'li merkez, finance.manage yok → genel özet; satırlarda "Dosya ekle"/"Sil" yok; sekmeler yalnız "Cari Hesap" (çubuk yok).
  - CAR-2: ledger.read + finance.manage → sekmeler "Cari Hesap / Fatura girişi / Tahsilat girişi".
  - CAR-3: ledger.read'siz merkez → 404. Müşteri, `cari_hesap` modülü kapalı → 404.
  - CAR-4: Firmaya bağlı olmayan müşteri hesabı → "Hesabınız bir firmaya bağlı değil".
  - CAR-5: Hiç hareket yokken merkez (manage) → sayaç yok, "Henüz cari hareket yok" + "“Fatura girişi” ve “Tahsilat girişi” sekmelerinden kayıt ekleyin."; manage değilse açıklama "Fatura veya tahsilat girildiğinde burada görünür."
  - CAR-6: Firma A: fatura 10.000 + 5.000, tahsilat 12.000; Firma B: fatura 3.000, tahsilat 4.000 → A satırı "₺15.000,00 / ₺12.000,00 / ₺3.000,00 Firma borçlu" (kırmızı), B "₺3.000,00 / ₺4.000,00 / -₺1.000,00 Firma alacaklı" (yeşil); Toplam satırı hareket 5, ₺18.000,00, ₺16.000,00, ₺2.000,00; sayaçlar "Toplam fatura ₺18.000,00 · 2 firma", "Genel bakiye ₺2.000,00 · Firma borçlu" (gül).
  - CAR-7: Faturası ve tahsilatı eşit firma → "₺0,00" ve "Hesap kapalı", renk yok.
  - CAR-8: Firma kutusuna "atl" yazıp "Atlas" seçilince sayfa `?firma={id}` ile açılır (Filtrele'ye basmadan).
  - CAR-9: Arşivlenmiş ama hareketi olan firma "Firma" listesinde var; hareketi olmayan arşivli firma yok.
  - CAR-10: Firma A hareketleri (CAR-6) en yeni üstte: 3 satır; bakiye sütunu kronolojik (10.000 → 15.000 → 3.000; örn. 01.11 fatura 10.000, 05.11 fatura 5.000, 10.11 tahsilat 12.000) — tahsilat satırı tutarı "−₺12.000,00" yeşil, bakiye "₺3.000,00" kırmızı.
  - CAR-11: "Tarih" başlığına tıklanınca adres `&sira=eski`, en eski üstte, ok yukarı; bakiye değerleri aynı kalır; tekrar tıklanınca `sira` kalkar.
  - CAR-12: `?tur=tahsilat` → yalnızca tahsilatlar; bakiye sütunu yine firma geneline göre (ör. 3.000); "Süzgeçleri temizle" görünür.
  - CAR-13: `?bas=2026-11-04&bit=2026-11-30` → 05.11 ve 10.11 satırları; `?bas=04.11.2026` (biçim dışı) → süzgeç yok.
  - CAR-14: Süzgeç sonucu boş → "Süzgeçlere uyan hareket yok" (açıklamasız).
  - CAR-15: 25 hareket → 3 sayfa; sıralama değişince 1. sayfaya döner.
  - CAR-16: Sayaçlar süzgeçten etkilenmez (`?tur=fatura` iken "Toplam tahsilat" yine ₺12.000,00).
  - CAR-17: "Rapor al" (süzgeçsiz) → `/api/ledger/statement?firma={id}` indirilir; dosya adı `cari-ekstre-2026-11-01_{bugün}.pdf`; "Dönem faturaları ₺15.000,00", "Dönem tahsilatları ₺12.000,00", "Dönem sonu · Firma borçlu ₺3.000,00".
  - CAR-18: `bas=2026-11-04` ile ekstre → yalnız 05.11 ve 10.11; PDF bakiyesi 0'dan başlar: 5.000 → −7.000; "Dönem sonu · Firma alacaklı -₺7.000,00" (ekranda aynı satırların bakiyesi 15.000 ve 3.000 — fark beklenen davranış).
  - CAR-19: `tur=fatura` ile ekstre → künyede "Tür: Yalnızca faturalar listelenmiştir", tablo yalnız faturalar, toplamlar yine her iki tür; not satırı "Tür süzgeci yalnızca listeyi daraltır; …".
  - CAR-20: "Görüntüle" → ekstre yeni sekmede inline.
  - CAR-21: Müşteri `/api/ledger/statement?firma={başkaFirma}` → 404; parametresiz → kendi firmasının ekstresi.
  - CAR-22: Merkez `/api/ledger/statement?firma=abc` → 400 "Geçersiz istek"; ledger.read'siz → 404.
  - CAR-23: Müşteri `/cari-hesap` → kart başlığı "Cari hareketler", "Firma" süzgeci ve "Tüm firmalar" bağlantısı yok; yalnız kendi firmasının satırları; "Dosya ekle"/"Sil" yok; dosyasız satırda "—".
  - CAR-24: (manage) dosyasız satırda "Dosya ekle" → 2 MB PDF seçilir → "Yükleniyor…" → sayfa yenilenir; satırda "İndir" + "Görüntüle" + değiştir/kaldır simgeleri.
  - CAR-25: (manage) "Dosya ekle" ile `.docx` → satırda kırmızı "Yalnızca PDF ya da görsel (JPG, PNG, WEBP, GIF) yüklenebilir"; 60 MB PDF → "Dosya 50 MB'tan büyük olamaz"; 0 bayt → "Dosya boş".
  - CAR-26: (manage) dosyalı satırda "Değiştir" ile yeni görsel → eski dosya silinir, "Görüntüle" yeni görseli (sığdırılmış, tıklayınca büyüyen) gösterir.
  - CAR-27: (manage) "Kaldır" → pencere "Fatura dosyası kaldırılsın mı?" (tahsilatta "Dekont dosyası kaldırılsın mı?"), madde "Fatura 01.11.2026 · ₺10.000,00", "Kaldır" → dosya sütunu "Dosya ekle"ye döner; tutar ve bakiye değişmez.
  - CAR-28: (manage) "Sil" (dosyalı fatura) → pencere "Fatura kaydı silinsin mi?", açıklama "Kayıt ve ekli dosyası kalıcı olarak silinir; Atlas bakiyesi buna göre değişir. Bu işlem geri alınamaz.", maddeler "01.11.2026 09:30 · ₺10.000,00 · Ekim hizmeti" ve "Dosya: fatura.pdf"; onaylanınca satır kalkar, "Bakiye" sayacı 10.000 azalır.
  - CAR-29: `/api/ledger/files/{id}` dosyasız kayıt → 404; başka firmanın kaydı (müşteri) → 404.
  - CAR-30: Merkez `?firma={hareketsiz aktif firma}` → sayaçlar ₺0,00, "0 hareket", "Hesap kapalı · faturalar − tahsilatlar", liste "Henüz cari hareket yok"; tarih kutusu bugün–bugün.
  - CAR-31: Tür "Fatura" seçip "Filtrele" → adres `tur=fatura&bas={ilk}&bit={son}` içerir ve "Süzgeçleri temizle" görünür; tıklanınca `/cari-hesap?firma={id}`.

## /cari-hesap/fatura-ekle  (`src/app/(app)/cari-hesap/fatura-ekle/page.tsx` → `entry-page.tsx`, `entry-form.tsx`, `ledger-file.tsx`)
- **Erişim:** `LedgerEntryPage` → `requireStaff("finance.manage")`: müşteri `/panel`, izinsiz merkez `/merkez?yetki=yok`, oturumsuz `/`.
- **URL parametreleri:** yok.
- **Gösterilen veri:** kart **"Fatura girişi"**, açıklama "Firmayı seçin; fatura tarihi, saati, açıklaması ve genel toplamı girin, isterseniz fatura PDF’ini ya da görselini ekleyin. Fatura firmanın cari bakiyesini artırır." Firmalar: `organizations` status=active (en fazla 2000), Türkçe alfabetik. Aktif firma yoksa **"Aktif firma yok"** / "Önce Firmalar ekranından bir firma ekleyin."
- **Eylemler:** `LedgerEntryForm kind="fatura"`, şema `ledgerEntrySchema("fatura")` (`src/lib/schemas-ledger.ts`), action `createFirmLedgerEntry`.
  | Alan | Etiket | Kural / mesaj |
  |---|---|---|
  | organization_id | "Firma" * (aranabilir) | uuid("Firma") → "Firma seçin" / "Firma geçersiz" |
  | entry_date | "Fatura tarihi" * (takvim; varsayılan bugün İstanbul, sunucudan) | "Fatura tarihi zorunlu", "Fatura tarihi geçerli bir tarih olmalı" |
  | entry_time | "Fatura saati" * (`type=time`; varsayılan şimdi HH:MM İstanbul) | `^([01]\d|2[0-3]):[0-5]\d$` → "Fatura saati SS:DD biçiminde olmalı" |
  | description | "Açıklama" (placeholder "Örn. Ekim 2026 güvenlik hizmeti", max 500) | "Açıklama en fazla 500 karakter olabilir" |
  | amount | **"Genel toplam"** * ₺ (placeholder "0,00", ipucu "Kuruş için virgül kullanın (ör. 12.500,75)") | money: "Genel toplam zorunlu", "Genel toplam geçerli bir tutar olmalı (ör. 12.500,75)", "Genel toplam en az 0.01 olmalı", "Genel toplam en fazla 999999999999 olabilir" |
  | file_path / file_name | **"Fatura dosyası / görseli"** "(isteğe bağlı)"; kutu metni "Fatura PDF'ini ya da fotoğrafını seçin (PDF, JPG, PNG — en fazla 50 MB)" | uzantı / boyut / boş denetimleri (CAR-25 mesajları); firma seçilmeden → **"Önce firmayı seçin"** |
  - Dosya seçilince hemen yüklenir (`uploadLedgerFile`: denetim → `prepareLedgerUpload` → PUT); kutu "Yükleniyor…" → `"{ad} yüklendi"` (yeşil tik) + **"Kaldır"** düğmesi (aria "Seçilen dosyayı kaldır"; dosyayı formdan çıkarır ve `discardLedgerUpload` ile Storage'dan siler). Yeni dosya seçmek önceki yüklemeyi siler.
  - Firma değiştirilince yüklenmiş dosya yeni firmanın klasöründe değilse silinir ve hata **"Firma değişti; dosyayı yeniden seçin"**.
  - Gönder **"Faturayı kaydet"**; yükleme sürerken metin **"Dosya yükleniyor…"** ve pasif; gönderimde pasif + dönen simge.
  - Sunucu: `assertStaff("finance.manage")`; şema; tutar kuruşa yuvarlanır, ≤0 → "Tutar sıfırdan büyük olmalı." (alan "Tutar sıfırdan büyük olmalı"); firma yok/arşivde → "Firma bulunamadı veya arşivde." (alan "Aktif bir firma seçin"); dosya varsa `checkUploaded` (yol `ledger/{org}/…` ve desen; uzantı; Storage'da var mı; >50 MB ise siler) → hata hem banner hem dosya alanında; insert hata → dosya silinir + pgMessage. Başarı: **`"{Firma adı}: fatura kaydedildi ({₺tutar})"` + (dosya varsa) `", dosya eklendi ({dosya adı})"` + `"."`**; form sıfırlanır (firma boş, tarih/saat varsayılan, dosya kutusu boş), yeşil mesaj kalır.
- **İndirme/çıktı:** yok.
- **Gezinme:** sekmeler; kayıt `/cari-hesap` listesinde görünür.
- **Özel davranışlar:** dosya sunucudan geçmeden Storage'a; MIME uzantıdan belirlenir. Tarih/saat varsayılanı sayfanın sunucuda çizildiği andır (BELIRSIZ-9: başarıdan sonra form sıfırlanınca saat, sayfanın yeniden doğrulanmış [revalidate] çizimindeki değere mi yoksa ilk açılış değerine mi döner, kesin değil).
- **Test senaryoları:**
  - CAR-32: finance.manage'siz merkez `/cari-hesap/fatura-ekle` → `/merkez?yetki=yok`; müşteri → `/panel`.
  - CAR-33: Aktif firma yokken → "Aktif firma yok".
  - CAR-34: Sayfa açılınca tarih bugün (İstanbul), saat şimdiki SS:DD.
  - CAR-35: Firma seçmeden kaydet → "Firma seçin"; tutar boş → "Genel toplam zorunlu"; "0" → "Genel toplam en az 0.01 olmalı"; "abc" → "Genel toplam geçerli bir tutar olmalı (ör. 12.500,75)".
  - CAR-36: Saat "25:00" → "Fatura saati SS:DD biçiminde olmalı".
  - CAR-37: Firma seçmeden dosya seçilince → "Önce firmayı seçin", yükleme yok.
  - CAR-38: Atlas + 12.500,75 + açıklama + PDF → "Atlas: fatura kaydedildi (₺12.500,75), dosya eklendi (fatura.pdf)."; form temizlenir; `/cari-hesap?firma=Atlas` listesinde Fatura satırı, "İndir"/"Görüntüle" var, bakiye 12.500,75 artar.
  - CAR-39: Tutar "12.345" → ₺12.345,00 olarak kaydedilir (binlik ayraç).
  - CAR-40: Dosya yükledikten sonra firma değiştirilir → "Firma değişti; dosyayı yeniden seçin", dosya kutusu boş.
  - CAR-41: Yüklenen dosya "Kaldır" ile çıkarılır → kutu ipucu metnine döner; kayıt dosyasız yapılır, mesajda ", dosya eklendi" yok.
  - CAR-42: Arada arşivlenen firmaya kayıt → "Firma bulunamadı veya arşivde." ve firma alanında "Aktif bir firma seçin".

## /cari-hesap/tahsilat-ekle  (`src/app/(app)/cari-hesap/tahsilat-ekle/page.tsx`)
- **Erişim:** /cari-hesap/fatura-ekle ile aynı (`requireStaff("finance.manage")`).
- **URL parametreleri:** yok.
- **Gösterilen veri:** kart **"Tahsilat girişi"**, açıklama "Firmayı seçin; tahsilat tarihi, saati, açıklaması ve tutarı girin, isterseniz dekontu ekleyin. Tahsilat firmanın cari bakiyesini düşürür." Aktif firma yoksa "Aktif firma yok".
- **Eylemler:** fatura girişiyle aynı form ve action; farklar: etiketler **"Tahsilat tarihi"**, **"Tahsilat saati"** (mesajlar "Tahsilat tarihi zorunlu", "Tahsilat saati SS:DD biçiminde olmalı"), açıklama placeholder **"Örn. Havale / EFT"**, tutar etiketi **"Tahsilat tutarı"** (mesajlar "Tahsilat tutarı zorunlu", "Tahsilat tutarı en az 0.01 olmalı"…), dosya etiketi **"Dekont"**, ipucu "Dekontu seçin (PDF, JPG, PNG — en fazla 50 MB)", düğme **"Tahsilatı kaydet"**, başarı `"{Firma}: tahsilat kaydedildi ({₺tutar})[, dosya eklendi ({ad})]."`. `kind="tahsilat"` (şemada literal).
- **İndirme/çıktı:** yok. **Gezinme:** sekmeler.
- **Özel davranışlar:** fatura girişiyle aynı (dosya akışı, firma değişimi).
- **Test senaryoları:**
  - CAR-43: Etiketler "Tahsilat tarihi / Tahsilat saati / Tahsilat tutarı / Dekont" ve düğme "Tahsilatı kaydet".
  - CAR-44: Atlas'a 3.000 tahsilat → "Atlas: tahsilat kaydedildi (₺3.000,00)."; firmanın bakiyesi 3.000 düşer; satır "−₺3.000,00" yeşil.
  - CAR-45: Tahsilat tutarı boş → "Tahsilat tutarı zorunlu".
  - CAR-46: finance.manage'siz merkez → `/merkez?yetki=yok`.

## /cari-hesap/faturalar  (`src/app/(app)/cari-hesap/faturalar/page.tsx`)
- **Erişim:** sayfa kapısız; koşulsuz `redirect("/cari-hesap")` (ardından /cari-hesap kapısı). Uygulama kabuğu oturum ister.
- **URL parametreleri:** yok sayılır. **Gösterilen veri:** yok (18 Kasım'da kaldırıldı; fatura ve dosyası cari hareketlerinde). **Eylemler / İndirme:** yok. **Gezinme:** → `/cari-hesap`.
- **Özel davranışlar:** yalnızca yönlendirme; `cari_faturalar` modülü `getModules()`'tan gizlenir.
- **Test senaryoları:**
  - CAR-47: ledger.read'li kullanıcı `/cari-hesap/faturalar?ay=11&yil=2026` → `/cari-hesap` (parametreler taşınmaz).
  - CAR-48: ledger.read'siz merkez `/cari-hesap/faturalar` → `/cari-hesap` → 404.

## /faturalar  (`src/app/(app)/faturalar/page.tsx`)
- **Erişim:** sayfa kapısız; koşulsuz `redirect("/cari-hesap")`. Oturumsuz → `/` (kabuk); personel → `/gorevlerim` (kabuk).
- **URL parametreleri:** yok sayılır. **Gösterilen veri:** yok (Faturalar menüsü 18 Kasım'da kaldırıldı). **Eylemler / İndirme:** yok. **Gezinme:** → `/cari-hesap`.
- **Özel davranışlar:** eski bağlantılar için yönlendirme.
- **Test senaryoları:**
  - FAT-1: merkez (ledger.read) `/faturalar` → `/cari-hesap` genel özet.
  - FAT-2: müşteri (cari_hesap açık, ledger.read) `/faturalar` → `/cari-hesap` kendi hareketleri.
  - FAT-3: oturumsuz `/faturalar` → `/`.
  - FAT-4: `cari_hesap` modülü kapalı müşteri `/faturalar` → `/cari-hesap` → 404.

---

# D. PUANTAJ

**Ortak layout** (`src/app/(app)/puantaj/layout.tsx`): kapı yok. SectionHeader başlık **"Puantaj"**; açıklama müşteride "Hizmet, ay ve yıl seçin; ilgili puantaj aşağıda görünür. PDF olarak indirebilirsiniz.", merkezde "Tüm projelerin puantaj dosyaları. PDF indirebilir, indirmeden Görüntüle ile açabilir veya silebilirsiniz."; `/puantaj/ekle` "Proje, ay ve yıl seçip puantaj dosyasını ekleyin; müşteri Puantaj ekranında görür." Sekmeler yalnızca staff ∧ `documents.manage`: **"Puantajlar"** (`/puantaj`, exact) · **"Puantaj ekle"**; diğerlerinde sekme yok. Menü: merkezde "Puantaj" (`timesheets.read`); müşteride `puantaj` modülü açık ve `timesheets.read`.

## /puantaj  (`src/app/(app)/puantaj/page.tsx`)
- **Erişim:** `requireAccess("puantaj", "timesheets.read")` → oturum yok `/`; müşteri + `puantaj` modülü kapalı → 404; timesheets.read hiçbir yerde yok → 404 (yalnız documents.manage'li merkez de 404 — sekmeyi görse bile; BELIRSIZ-4 ile aynı desen). `manage` = `hasPermission("documents.manage")`.
- **Müşteri görünümü:** `ServiceDocuments` `category="puantaj"`, headless, `filters={hat, period}`, `preview`, `emptyText="Seçtiğiniz hizmet ve dönem için puantaj yüklenmemiş."`. Davranış /bordrolar müşteri görünümüyle birebir (Hizmet/Ay/Yıl süzgeçleri; "{n} belge"; Belge · Hizmet / proje · Dönem · Boyut · Yükleme; "Görüntüle" → `?belge=`; "PDF indir"; alt önizleme; RLS: customer_visible ve projede `timesheets.read`).
- **Merkez görünümü — URL parametreleri:** `proje` (UUID), `firma` (UUID → projects.organization_id), `ay` (`^\d{1,2}$`), `yil` (`^\d{4}$`), `baslik` (temizlenmiş ILIKE), `durum` (`yayinda`|`gizli`), `sayfa`. Sıra: period_year DESC, period_month DESC (null sonda), created_at DESC.
- **Gösterilen veri (merkez):** FilterBar "Proje" ("Tüm projeler"), "Firma" ("Tüm firmalar"), "Ay" ("Tümü"), "Yıl" ("Tümü"), "Başlık" ("Belge adı…"), "Görünürlük" ("Tümü"/"Yayında"/"Gizli"). Kart `"{total} puantaj"` / "Dönem sırasıyla, en yeni üstte". Tablo: **Belge** (başlık + dosya adı) · **Proje** · **Firma** ("—") · **Dönem** · **Yükleme tarihi** · **Durum** ("Yayında"/"Gizli") · eylemler. Kaynak `documents` (`category_code='puantaj'`, `projects!inner(name, organization_id, organizations(name))`, count exact). Boş: süzgeç varsa **"Filtrelere uyan puantaj yok"**, yoksa **"Henüz puantaj yüklenmemiş"**; manage ise "“Puantaj ekle” sekmesinden proje ve dönem seçip dosya yükleyebilirsiniz."
- **Eylemler:** satırda "Excel indir"/"PDF indir" (uzantıya göre) + "Görüntüle"; manage ise **"Sil"** (DeleteDocButton → `deleteDocument`, `back="/puantaj"`; onay `“{başlık}” silinsin mi?`).
- **İndirme/çıktı:** `/api/documents/{id}`, `/api/documents/{id}/view`.
- **Gezinme:** sekmeler.
- **Özel davranışlar:** /bordrolar merkez görünümüyle aynı (personel alt metni yok).
- **Test senaryoları:**
  - PNT-1: timesheets.read'li merkez (documents.manage yok) → liste, "Sil" yok, sekme çubuğu yok; yalnız customer_visible=true puantajlar.
  - PNT-2: documents.manage + timesheets.read merkez → sekmeler "Puantajlar / Puantaj ekle"; gizliler "Gizli" rozetiyle; "Sil" var.
  - PNT-3: timesheets.read'siz merkez → 404; `puantaj` modülü kapalı müşteri → 404.
  - PNT-4: Boş liste (merkez, süzgeçsiz) → "0 puantaj", "Henüz puantaj yüklenmemiş".
  - PNT-5: `?proje={id}&ay=10&yil=2026` → yalnız o proje Ekim 2026; sonuç yoksa "Filtrelere uyan puantaj yok".
  - PNT-6: `?durum=yayinda` → yalnız "Yayında".
  - PNT-7: `?firma={orgId}` → yalnız o firmanın projeleri.
  - PNT-8: `?baslik=Puantaj 10` → başlıkta geçenler.
  - PNT-9: `.csv` dosyalı satırda "Excel indir"; "Görüntüle" → görüntüleyicide "Bu dosya türü sayfada görüntülenemez. İndirerek açabilirsiniz." + "İndir".
  - PNT-10: "Sil" → onay → satır kalkar, toplam azalır.
  - PNT-11: 11 puantaj → 2 sayfa, "11–11 / 11 kayıt" 2. sayfada.
  - PNT-12: müşteri `/puantaj` → "Hizmet/Ay/Yıl" süzgeçleri, ilk belge alt önizlemede; boşsa "Belge bulunamadı" + "Seçtiğiniz hizmet ve dönem için puantaj yüklenmemiş."
  - PNT-13: müşteri `?ay=10&yil=2026&belge={id}` → o belge vurgulu ve önizlenir; "Görüntüle" bağlantısı diğer satırlarda.
  - PNT-14: müşteri başka müşterinin projesindeki puantajı göremez (RLS); doğrudan indirme 404.

## /puantaj/ekle  (`src/app/(app)/puantaj/ekle/page.tsx`)
- **Erişim:** `requireStaff("documents.manage")` → müşteri `/panel`; izinsiz merkez `/merkez?yetki=yok`.
- **URL parametreleri:** yok.
- **Gösterilen veri:** kart **"Puantaj ekle"**, açıklama "Projeyi ve dönemi seçin, puantaj dosyasını yükleyin. Başlık otomatik oluşur; müşteri, işaretliyse Puantaj ekranında görür." Ay/yıl varsayılanı sunucunun `new Date()`'i (BELIRSIZ-6).
- **Eylemler:** `TimesheetUploadForm` (`PeriodUploadForm kind="puantaj"`), şema `timesheetDocSchema`, action `addTimesheetDocument` (`src/app/actions/ops-docs.ts`). Alanlar /bordrolar/ekle ile aynı; farklar: dosya kabul `.pdf,.xls,.xlsx,.csv,image/*`, ipucu "Puantaj dosyasını seçin (PDF, Excel veya görsel — en fazla 50 MB)", kutucuk ipucu "İşaretliyse müşteri Puantaj ekranında bu dosyayı görür (yetkisi varsa).", başlık önizlemesi `"Puantaj {AA}/{YYYY} – {Proje}"`, gönder **"Ekle"**, `prepareUpload` kategori `puantaj`, başarı **"Puantaj eklendi: Puantaj {AA}/{YYYY} – {Proje}"**, `revalidatePath("/puantaj")`. Hatalar: "Proje bulunamadı.", "Geçersiz dosya yolu.", "Önce bir dosya seçin", "Dosya 50 MB'tan büyük olamaz", "Önce projeyi seçin", "Dosya yüklenemedi", pgMessage.
- **İndirme/çıktı:** yok. **Gezinme:** sekme "Puantajlar".
- **Özel davranışlar:** dosya doğrudan Storage'a (`{projectId}/puantaj/{uuid}-{slug}.{ext}`); proje değişince dosya alanları temizlenir.
- **Test senaryoları:**
  - PNT-15: müşteri → `/panel`; documents.manage'siz merkez → `/merkez?yetki=yok`.
  - PNT-16: Ay varsayılanı bu ay, Yıl bu yıl; proje boş; dosya kutusu "Önce projeyi seçin".
  - PNT-17: Proje + Ekim + 2026 → "Başlık (otomatik): Puantaj 10/2026 – {Proje}".
  - PNT-18: Dosyasız "Ekle" → "Önce bir dosya seçin"; proje boş → "Proje seçin".
  - PNT-19: Geçerli Excel ile "Ekle" → "Puantaj eklendi: Puantaj 10/2026 – {Proje}"; form sıfırlanır; `/puantaj`'da yeni satır "Excel indir".
  - PNT-20: "Müşteri görebilsin" kapalı eklenen puantaj listede "Gizli"; müşteri görmez.

---

# E. SÖZLEŞMELER

## /sozlesmeler  (`src/app/(app)/sozlesmeler/page.tsx` → `src/components/category-documents.tsx`)
- **Erişim:** `getCurrentUser()`; **müşteri → `redirect("/personel/sozlesmeler")`** (o sayfa da `/personel/ozluk`'a yönlenir; `hat` parametresi varsa `?hat=` taşınır — ama `/sozlesmeler`'den gelirken parametre taşınmaz). Merkez: `CategoryDocuments` içinde `requireUser()`; **ayrıca izin denetimi YOK** (her merkez kullanıcısı açabilir; görülen satırları RLS belirler: `documents.manage` → hepsi; değilse customer_visible=true ve projede `contracts.read`). Menüde bağlantı yok (yalnızca doğrudan adres). `manage` = `canAnywhere("documents.manage")`. Layout yok; başlığı bileşen çizer.
- **URL parametreleri:** `proje` (UUID → project_id), `yil`, `ay` (doğrulamasız `Number()`; süzgeç alanı gösterilmese de adreste varsa uygulanır — BELIRSIZ-10), `sayfa`. Sıra: period_year DESC, period_month DESC (null sonda), created_at DESC.
- **Gösterilen veri:** PageHeader **"Sözleşmeler"** / "Personel sözleşmeleri. Görüntüleyip indirebilirsiniz."; sağda (manage) proje seçiliyse **"Belge yükle"** düğmesi, seçili değilse gri metin "Belge yüklemek için bir proje seçin". FilterBar tek alan "Proje" ("Tüm projeler"). Kart `"{total} belge"`. Tablo: **Belge** (başlık + dosya adı) · **Proje** · **Personel** ("—") · **Tarih** (formatDate created_at) · **Boyut** (formatBytes) · (manage) **Görünürlük** ("Yayında"/"Gizli") · eylemler. Kaynak `documents` (`category_code='sozlesme'`, `projects(name)`, `personnel(full_name)`, count exact). Boş: **"Belge bulunamadı"** + manage ise "Proje seçip belge yükleyebilirsiniz." değilse "Merkez belge paylaştığında burada görünür."
- **Eylemler:** satırda **"İndir"** (`/api/documents/{id}`), **"Görüntüle"** (alt görüntüleyici), manage ∧ staff ise **"Sil"** (DeleteDocButton → `deleteDocument`, `back="/sozlesmeler"`; `deleteDocument` ayrıca `assertStaff("documents.manage")` — yalnız proje bazlı documents.manage'li hesapta sunucu reddeder).
- **İndirme/çıktı:** `/api/documents/{id}`, `/api/documents/{id}/view`.
- **Gezinme:** "Belge yükle" → `/projeler/{proje}/belgeler?kategori=sozlesme`.
- **Özel davranışlar:** yükleme bu ekranda değil, proje belgeleri ekranında.
- **Test senaryoları:**
  - SZL-1: müşteri `/sozlesmeler` → `/personel/sozlesmeler` → `/personel/ozluk`.
  - SZL-2: documents.manage'li merkez → başlık "Sözleşmeler", "Belge yüklemek için bir proje seçin" metni; "Görünürlük" sütunu ve "Sil" var; gizli sözleşmeler listede.
  - SZL-3: Proje seçilip "Filtrele" → yalnız o projenin sözleşmeleri; sağ üstte "Belge yükle" → `/projeler/{id}/belgeler?kategori=sozlesme`.
  - SZL-4: documents.manage'siz merkez (ör. contracts.read'li) → "Görünürlük" sütunu, "Belge yükle", "Sil" yok; yalnız customer_visible=true sözleşmeler; boşsa "Merkez belge paylaştığında burada görünür."
  - SZL-5: Hiç sözleşme yokken manage → "0 belge", "Belge bulunamadı" + "Proje seçip belge yükleyebilirsiniz."
  - SZL-6: Personele bağlı sözleşmede "Personel" sütunu personel adı; değilse "—"; "Tarih" yükleme tarihi (dd.MM.yyyy); "Boyut" ör. "1.2 MB".
  - SZL-7: "Sil" → onay "“{başlık}” silinsin mi?" → satır kalkar.
  - SZL-8: "İndir" dosyayı indirir; "Görüntüle" sayfa altında açar; "Kapat" kapatır.
  - SZL-9: `?yil=2026` (alan görünmese de) → period_year=2026 olanlar listelenir (BELIRSIZ-10).
  - SZL-10: 15 sözleşme → 2 sayfa; oturumsuz `/sozlesmeler` → `/`.

---

## Özet

- **Sayfa sayısı:** 20 `page.tsx`
  - Teklifler (6): `/teklifler`, `/teklifler/yeni`, `/teklifler/ayarlar`, `/teklifler/maliyet` (→ yeni), `/teklifler/[id]`, `/teklifler/[id]/duzenle`
  - Bordrolar (6): `/bordrolar`, `/bordrolar/ekle`, `/bordrolar/maas`, `/bordrolar/avans`, `/bordrolar/ucretler`, `/bordrolar/sablon` (son 4'ü bugün `/bordrolar`'a yönlenir; bayrakla açılır)
  - Cari Hesap (4): `/cari-hesap`, `/cari-hesap/fatura-ekle`, `/cari-hesap/tahsilat-ekle`, `/cari-hesap/faturalar` (→ /cari-hesap)
  - Faturalar (1): `/faturalar` (→ /cari-hesap)
  - Puantaj (2): `/puantaj`, `/puantaj/ekle`
  - Sözleşmeler (1): `/sozlesmeler`
  - Ek olarak: 4 layout (teklifler, bordrolar, cari-hesap, puantaj), 18 loading.tsx (bkz. 0.2), 0 error.tsx.
- **Test senaryosu sayısı:** 216 (bugünkü davranış için 196 + bayrak açıkken 20) — TKL-1…TKL-79 (79), BRD-1…BRD-55 (55; bunların 20'si [BAYRAK]: yalnız `PAYROLL_CALC_ENABLED=true` iken), CAR-1…CAR-48 (48), FAT-1…FAT-4 (4), PNT-1…PNT-20 (20), SZL-1…SZL-10 (10). Not: 0.7 / 0.8 bölümlerindeki hesap örnekleri (Örnek A/B/C/Zarar/Eski, bordro örneği) paylaşılan kodun birim testi olarak da kullanılmalı.
- **Kullanılan server action'lar:**
  - `src/app/actions/offers.ts`: `saveOffer`, `setOfferStatus`, `deleteOffer`, `saveOfferSettings`
  - `src/app/actions/firm-ledger.ts`: `prepareLedgerUpload`, `discardLedgerUpload`, `createFirmLedgerEntry`, `attachLedgerFile`, `removeLedgerFile`, `deleteFirmLedgerEntry`
  - `src/app/actions/documents.ts`: `prepareUpload`, `registerDocument` (dolaylı), `deleteDocument`
  - `src/app/actions/ops-docs.ts`: `addPayrollDocument`, `addTimesheetDocument`
  - `src/app/actions/payroll.ts` (yalnız bayrak açıkken erişilebilir ekranlardan): `startPayrollRun`, `syncPayrollRun`, `savePayrollLines`, `approvePayrollRun`, `unlockPayrollRun`, `deletePayrollRun`, `refreshRunTemplate`, `savePayrollTemplate`, `resetPayrollTemplate`, `createAdvance`, `deleteAdvance`, `savePayRates`
- **Kullanılan API route'lar:**
  - `GET /api/teklifler/rapor?bas&bit&durum&hazirlayan&musteri[&goster=1]`
  - `GET /api/teklifler/{id}/pdf[?goster=1]`
  - `GET /api/ledger/statement?firma[&bas&bit&tur&goster=1]`
  - `GET /api/ledger/files/{id}`, `GET /api/ledger/files/{id}/view[?ham=1]`
  - `GET /api/documents/{id}`, `GET /api/documents/{id}/view[?ham=1]`
  - (bayrak ekranlarından; uçlar bugün de canlı) `GET /api/bordro/donem/{runId}?format=pdf|xlsx[&goster=1]`, `GET /api/bordro/satir/{lineId}[?goster=1]`
  - Storage: imzalı yükleme adreslerine doğrudan `PUT` (`documents` kovası; `{projectId}/{kategori}/…` ve `ledger/{orgId}/…`).
- **BELIRSIZ maddeler:**
  1. **BELIRSIZ-1:** Kapsamdaki ağaçlarda `error.tsx` yok; `removeLedgerFile` / `deleteFirmLedgerEntry` DB hatasında `throw` eder → kullanıcıya Next.js varsayılan hata ekranı mı gösterilir, Expo'da ne gösterilmeli? (`deleteOffer`, `setOfferStatus`, `deleteDocument` ise hatayı sessizce yutar.)
  2. **BELIRSIZ-2:** `formatDate`/`formatDateTime` saat dilimi vermez; sunucunun TZ'si (muhtemelen UTC) kullanılır. `created_at` gibi timestamp'lerde İstanbul gününden sapma olabilir; Expo cihaz TZ'siyle farklı sonuç üretebilir. Hangi TZ esas alınacak?
  3. **BELIRSIZ-3:** Form alan bileşeni hatayı `errors[name]` ile okuduğu için `params.*` (Oranlar penceresi, Teklif ayarlarındaki oran alanları) hataları alan altında görünmüyor; yalnızca "hata" rozeti (teklif formu) ya da hiçbir görsel işaret (ayarlar formu: kayıt yapılmaz, mesaj görünmez). Hata mı, istenen mi?
  4. **BELIRSIZ-4:** `payrollPages` sekmesi "Bordrolar"ı `documents.manage`'li merkeze de gösterir ama `/bordrolar` `payroll.read` ister → 404. Aynı desen Puantaj'da (menü/sekme `timesheets.read` istese de "Puantaj ekle" sekmesi documents.manage'e bağlı). Expo aynı (404) davranışı mı korumalı?
  5. **BELIRSIZ-5:** Müşteri belge ekranlarında (`ServiceDocuments`) `ay`/`yil` doğrulanmadan `Number()`'a çevrilir; `?ay=abc` → `period_month = NaN` sorgusu (muhtemelen hata/boş liste). Davranış doğrulanmadı.
  6. **BELIRSIZ-6:** `/bordrolar/ekle` ve `/puantaj/ekle` ay/yıl varsayılanı sunucunun `new Date()` (UTC) değeridir; ay başında 00:00–03:00 İstanbul arası bir önceki ay gelir. Expo cihaz saatini mi İstanbul'u mu kullanmalı?
  7. **BELIRSIZ-7:** Dönemlik belge formunda proje değiştirilince/yeniden dosya seçilince önceki Storage dosyası silinmiyor (yetim dosya). Cari formunda ise `discardLedgerUpload` ile siliniyor. Expo'da hangisi?
  8. **BELIRSIZ-8:** `PAYROLL_CALC_ENABLED=false` iken `/api/bordro/donem/*` ve `/api/bordro/satir/*` uçları ve `app/actions/payroll.ts` action'ları hâlâ erişilebilir (yalnızca ekranlar kapalı). Expo'da bu uçlar sunulmalı mı?
  9. **BELIRSIZ-9:** Cari giriş formunda başarıdan sonra tarih/saat alanlarının döndüğü değer (ilk sayfa açılışı mı, revalidate sonrası yeni sunucu zamanı mı) kesin değil.
  10. **BELIRSIZ-10:** `/sozlesmeler` için hiçbir izin kapısı yok (yalnızca oturum + RLS) ve menüde bağlantı yok; ayrıca gizli `yil`/`ay` süzgeçleri adresten uygulanıyor. Bu ekran Expo'ya taşınacak mı, kapı eklenmeli mi?
  11. **BELIRSIZ-11:** Cari "Firma bazında cari" listesi ve süzgeç seçenekleri en fazla 2000 firma; teklif raporu en fazla 2000, teklif özeti 10.000, avans listesi 1000 kayıtla sınırlı — sınır aşımında ekran sessizce keser. Expo aynı sınırları korumalı mı?
  12. **BELIRSIZ-12:** Teklif listesindeki "Kabul edilen aylık tutar" yalnızca karşılaştırmalı tekliflerin `offer_total`'ını toplar (karşılaştırmasızda 0 saklanır); karşılaştırmasız kabul edilmiş teklifin aylık tutarı sayaca girmez. İş kuralı olarak doğru mu?
