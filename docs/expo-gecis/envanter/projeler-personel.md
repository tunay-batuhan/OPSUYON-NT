# Özellik eşdeğerliği envanteri: Projeler ve Personel

Kapsam: `src/app/(app)/projeler/**` ve `src/app/(app)/personel/**` altındaki tüm `page.tsx` (18 adet), bu ağaçlardaki `layout.tsx` / `loading.tsx` (bu ağaçlarda `error.tsx` yok; 404 durumları kök `src/app/not-found.tsx`e düşer).
Bu belge Expo (web + iOS + Android) yeniden yazımının kabul listesidir. UI metinleri birebir Türkçe korunmuştur.

---

## 0. Ortak kurallar (tüm sayfalar için geçerli)

### 0.1 Uygulama kabuğu `src/app/(app)/layout.tsx`
- `requireUser()` (`src/lib/auth.ts`): oturum yoksa ya da profil `is_active=false` ise **`/`** adresine yönlendirir.
- `user.kind === "personnel"` ise **`/gorevlerim`** adresine yönlendirir (personel hesabı bu sayfaların hiçbirini göremez).
- Menü `menuFor()` (`src/lib/menu.ts`): Müşteri menüsünde "Projeler" yalnızca `projeler` modülü açık **ve** `canAnywhere(user,"projects.read")` ise; "Personel" öğesi `sectionPages("personel")` boş değilse görünür ve ilk sekmeye gider. Merkez menüsünde "Projeler" → `/merkez/projeler` (`projects.read`), "Personel" → `/merkez/personel` (`personnel.read`).
- Belge görüntüleyici: `DocViewerProvider` + `DocViewerHost` (`src/components/doc-viewer.tsx`) kabukta; her "Görüntüle" düğmesi belgeyi **sayfanın en altında** iframe içinde açar (başlık, "PDF indir" bağlantısı, "Kapat" düğmesi; `aria-label="Görüntüleyiciyi kapat"`), açılınca oraya yumuşak kaydırır; adres (pathname) değişince kendiliğinden kapanır. Aynı belgenin düğmesi etkinken `aria-pressed=true` ve vurgulu stilde.

### 0.2 Yetki yardımcıları
| Fonksiyon | Dosya | Davranış |
|---|---|---|
| `requireUser()` | `src/lib/auth.ts` | Oturum yoksa `redirect("/")`. |
| `getCurrentUser()` | `src/lib/auth.ts` | Oturum/aktif profil yoksa `null`. `permissions` = merkez global yetkileri (`rpc my_global_permissions`), `allPermissions` = herhangi bir projedeki yetkiler birleşimi (`rpc my_permission_union`). |
| `canAnywhere(user, perm)` | `src/lib/auth.ts` | Merkez: `super_admin` veya global yetki; aksi halde `allPermissions` içinde mi. |
| `hasPermission(user, perm)` | `src/lib/auth.ts` | Yalnızca `kind==="staff"`; `super_admin` her şeye sahip. |
| `assertStaff(perm)` | `src/lib/auth.ts` | Sunucu işlemlerinde: merkez değilse veya yetki yoksa `throw Error("Bu işlem için yetkiniz yok.")`. |
| `requireModule(code)` | `src/lib/modules.ts` | Oturum yoksa `/`; merkez her zaman geçer; müşteri için `app_modules` tablosunda modül `enabled && implemented` değilse **404**. |
| `requireAccess(code, perm)` | `src/lib/modules.ts` | Oturum yoksa `/`; müşteri ve modül kapalıysa 404; `canAnywhere(user, perm)` değilse 404 (merkez dahil). |
| `getProjectContext(id)` | `src/lib/project.ts` | `id` `/^[0-9a-f-]{36}$/i` değilse 404; `projects.select("*, organizations(id, name)")` RLS ile okunamıyorsa 404; yetkiler `rpc my_project_permissions(p_project_id)` (merkez için global yetkiler dahil). Aynı istek içinde önbelleklenir (`cache`). |
| `can(ctx, perm)` | `src/lib/project.ts` | `ctx.perms.has(perm)`. |

- RLS (migrations `20261013000200_core_access.sql`, `20261013000400_documents.sql`): müşteri bir projeyi ancak üyesi olduğu, organizasyonu `active` ve proje durumu `closed` **olmayan** projelerde görür (`projects_read` → `has_project_permission(id,'projects.read')`). Belgeyi müşteri ancak `customer_visible=true`, kategori yetkisi (`document_categories.permission_code`) projede var ve belge personele bağlıysa o personel o projede (geçmiş dahil) görevliyse görür. Merkezde `documents.manage` her belgeyi görür.
- `*.manage` yetkileri ve `yonetim` modülü (ör. `imports.manage`) müşteriye verilemez (`customer_grantable=false`, migration `20261111000700_role_management.sql`). İstisna: `personnel.accounts` müşteriye verilebilir (`20261116000100_personnel_accounts.sql`). Bu nedenle tüm "yönetim" formları pratikte yalnızca merkez kullanıcılarına görünür ve ilgili sunucu işlemleri ayrıca `assertStaff` ile korunur.

### 0.3 Ortak UI bileşen davranışları
- **FilterBar** (`src/components/filter-bar.tsx`): GET formu (`NavForm` = `next/form`); alanlar adres sorgusuna yazılır (boş alanlar da `?ad=` olarak eklenir), "Filtrele" düğmesi (`Filter` ikonu). Metin alanı `type="search"`, `maxLength=60`, `autoComplete="off"`. Seçim alanında `all` verilmişse ilk seçenek `value=""` ve etiketi `all`. Adres değişince form yeniden kurulur (değerler adresten gelir). Aynı adresle tekrar gönderimde ilerleme çubuğu başlamaz.
- **Pagination** (`src/components/pagination.tsx`): 10'ar kayıt (`PAGE_SIZE=10`, `src/lib/paging.ts`), adreste `?sayfa=N` (geçersiz/<=0 → 1). Toplam ≤ 10 ise hiç çizilmez. Sol: "`{ilk}–{son} / {toplam} kayıt`". Sağ: önceki (`aria-label="Önceki sayfa"`), numaralar `1 … c-1 c c+1 … N`, sonraki (`aria-label="Sonraki sayfa"`); ilk/son sayfada ok pasif. Bağlantılar mevcut tüm sorgu parametrelerini korur (`pageHref`), sayfa 1 için `sayfa` parametresi yazılmaz.
- **Form** (`src/components/forms/form.tsx`): react-hook-form + zod (`mode:"onTouched"`; alan hataları alanın altında `role="alert"`). Sunucu işlemi `{error}` dönerse formun altında kırmızı kutu (`role="alert"`), `{ok,message}` dönerse yeşil kutu (`role="status"`). Sunucu doğrulaması başarısızsa genel mesaj **"Lütfen işaretli alanları düzeltin."** + alan hataları. Başarıda varsayılan olarak form varsayılan değerlere sıfırlanır (`resetOnSuccess`). Gönderim sırasında "Kaydet" düğmesi pasif + dönen ikon. İstisna/ağ hatasında: "İşlem tamamlanamadı. Lütfen tekrar deneyin." (ya da hata iletisi). Postgres hata kodu eşlemesi `pgMessage` (`src/lib/form.ts`): 23505 → "Bu kayıt zaten mevcut.", 23503 → "İlişkili kayıt bulunamadı ya da kayıt başka verilerle ilişkili.", 23514 → "Girilen değerler geçerli değil.", 42501 → "Bu işlem için yetkiniz yok.".
- **SelectField `searchable`**: yazarak aranabilir kutu; yer tutucu "Yazarak arayın veya seçin…"; eşleşme yoksa "`"{sorgu}" ile eşleşen yok`", seçenek hiç yoksa "Seçenek yok"; "Seçimi temizle" ve "Listeyi aç" düğmeleri; arama Türkçe harf duyarsız (`matches`/`fold`). Aranamaz SelectField'da varsayılan yer tutucu "Seçin…" (`placeholder=""` ise yer tutucu seçeneği yok).
- **TextField `titleCase`**: alandan çıkınca (blur) her kelimenin ilk harfi büyütülür (`toTitleCase`).
- **ConfirmDialog / ConfirmSubmit** (`src/components/confirm-dialog.tsx`): Radix AlertDialog; "Vazgeç" + onay düğmesi (varsayılan etiket "Sil", ton `danger`; `warning` tonunda sarı simge). `items` verilirse madde listesi.
- **DownloadLink** (`src/components/doc-ui.tsx`): "PDF indir" bağlantısı → `/api/documents/{id}` + yanında "Görüntüle" (`/api/documents/{id}/view`, görüntüleyicide "PDF indir" → `/api/documents/{id}`).
- **Tabs** (`src/components/tabs.tsx`): `exact` sekme yalnızca tam yolda, diğerleri yol veya alt yolunda etkin (`aria-current="page"`); geçiş sırasında sekmede dönen ikon (`useLinkStatus`); yatay kaydırılabilir.
- **Biçimler** (`src/lib/format.ts`, `tr-TR`): `formatDate` → `GG.AA.YYYY`, boşsa "—"; `formatDateTime` → kısa tarih+saat (saat dilimi belirtilmemiş, bkz. BELIRSIZ); `formatMoney` → `₺` para; `formatNumber` → en fazla 2 ondalık; `formatPeriod(y,m)` → "Eylül 2026" / yalnız yıl / "—"; `formatBytes` → B/KB/MB/GB, 0/null → "—". `MONTHS` = Ocak…Aralık.
- **Yükleniyor iskeleti** `PageSkeleton` (`src/components/skeletons.tsx`): `role="status" aria-busy="true" aria-label="Yükleniyor"`, ekran okuyucu metni "Yükleniyor…", üstte ilerleme çubuğu (`RouteProgress`). Varyantlar: `stats` (4 istatistik kutusu) ve `header` (başlık iskeleti).
- **404 sayfası** (`src/app/not-found.tsx`): "404", "Sayfa bulunamadı", "Aradığınız sayfa yok ya da bu hesapta kullanıma açık değil.", düğme "Ana sayfaya dön" → `/`.

---

## Düzen: /projeler/[id]/* (`src/app/(app)/projeler/[id]/layout.tsx`)
Bu düzen `/projeler/[id]` altındaki tüm sayfaları sarar (Genel, Personel, Puantaj, Yıllık izin, Belgeler, Cari hesap, Excel aktar, Yazışma).
- **Erişim:** `requireModule("projeler")` (müşteride modül kapalıysa 404; merkez geçer). `getProjectContext(id)` → geçersiz UUID veya RLS ile görülemeyen proje → 404. Ek yetki kontrolü yok; alt sayfalar kendi kontrolünü yapar.
- **URL parametreleri:** `[id]` proje UUID.
- **Gösterilen veri:**
  - Sayfa başlığı (`PageHeader`): üst satır (eyebrow) = geri bağlantı + `ChevronRight` + firma adı (`project.organizations.name`). Geri bağlantı metni merkezde **"Projeler"** (→ `/merkez/projeler`), müşteride **"Projelerim"** (→ `/panel`). Başlık = `project.name`; açıklama = `project.address` (yoksa yok).
  - Sağda: hizmet alanı çipi (yalnızca proje hattı **aktif** hatlar arasındaysa — `getServiceLines()` aktifleri döner) beyaz yazı, arka plan `lineColor(line.code)` = `var(--line-{code}, var(--brand))`, metin `line.name`; durum rozeti: `active` → "Aktif" (success/yeşil), `paused` → "Duraklatıldı" (warning/sarı), `closed` → "Pasif" (neutral/gri).
  - Sekmeler (sırayla, koşullu):
    1. "Genel" → `/projeler/{id}` (her zaman, `exact`)
    2. "Personel" → `/projeler/{id}/personel` — `can(ctx,"personnel.read")`
    3. "Puantaj" → `/projeler/{id}/puantaj` — `timesheets.read`
    4. "Yıllık izin" → `/projeler/{id}/izinler` — `leaves.read`
    5. "Belgeler" → `/projeler/{id}/belgeler` — şu yetkilerden en az biri: `personnel.files.read`, `contracts.read`, `payroll.read`, `timesheets.read`, `leaves.read`, `invoices.read`, `payments.read`, `documents.read`, `documents.manage`
    6. "Cari hesap" → `/projeler/{id}/finans` — `ledger.read` veya `finance.manage`
    7. "Excel aktar" → `/projeler/{id}/aktar` — `imports.manage`
    8. "Yazışma" → `/projeler/{id}/mesajlar` — `messages.use` veya `messages.manage`
- **Eylemler:** yok.
- **Gezinme:** geri bağlantı (merkez `/merkez/projeler`, müşteri `/panel`), sekmeler.
- **Özel davranışlar:** Sekme değişiminde düzen yeniden çizilmez; alt içerik için `projeler/[id]/loading.tsx` ve her alt klasörün `loading.tsx` dosyası `PageSkeleton stats={false} header={false}` gösterir.
- **Test senaryoları:** (düzen senaryoları Genel sayfası bölümündedir: PRJ-20…PRJ-26.)

---

## /projeler  (`src/app/(app)/projeler/page.tsx`)
- **Erişim:** `requireUser()` (oturumsuz → `/`), `requireModule("projeler")` (müşteride modül kapalı → 404). Merkez kullanıcısı (`kind==="staff"`) **`/merkez/projeler`** adresine yönlendirilir; `?hat=X` varsa `/merkez/projeler?hat=X` (encodeURIComponent). Sayfa kendisi `projects.read` kontrolü yapmaz; görünen projeleri RLS belirler (müşteri: `projects.read` yetkisi olan, kapalı olmayan, firması aktif projeler).
- **URL parametreleri:** `hat` (hizmet alanı kodu). Yalnızca "kullanılabilir hat" listesinde ise uygulanır; aksi halde yok sayılır ("Tümü" seçili gibi davranır).
- **Gösterilen veri:**
  - Kaynaklar: `getAllServiceLines()` (pasifler dahil `service_lines`, `sort_order` sırası; DB erişilemezse sabit yedek liste), `projects.select("*").order("name")`, `organizations.select("name").eq("id", user.organization_id)`.
  - Başlık: eyebrow = kullanıcının firma adı (varsa), başlık **"Projeler"**, açıklama **"Yetkilendirildiğiniz projeler aşağıda listelenir."**
  - Hat filtresi çipleri (`role="group" aria-label="Hizmet alanı filtresi"`): kullanılabilir hatlar = `is_active` ve en az bir projesi olan hatlar. Yalnızca **1'den fazla** kullanılabilir hat varsa çizilir. İlk çip **"Tümü"** (→ `/projeler`), ardından her hat için `l.name` (→ `/projeler?hat={code}`). Seçili çip: mavi kenar + açık mavi arka plan; diğerleri gri.
  - Proje kartları (ızgara 1/2/3 sütun), her biri `/projeler/{id}` bağlantısı:
    - Sol üst: hat renginde kare (`lineColor(service_line)`) içinde hat simgesi (`LineIcon name={line.icon}`).
    - Sağ üst durum rozeti: `active` → "Aktif" (success), `paused` → "Duraklatıldı" (warning), diğer → "Pasif" (neutral).
    - Proje adı (kalın), altında hat adı (pasif hatlar dahil `allLines`), adres varsa `MapPin` simgesiyle.
    - Alt: **"Projeyi aç"** + sağ ok (hover'da kayar).
  - Boş durum (görünen proje 0): Kart içinde başlık **"Henüz size atanmış bir proje yok"**, açıklama **"Merkez projenizi tanımladığında burada görünecek."**
  - Pasif hattaki eski projeler yalnızca "Tümü" görünümünde görünür (pasif hat çipi çizilmez).
- **Eylemler:** yok.
- **İndirme/çıktı:** yok.
- **Gezinme:** kart → `/projeler/{id}`; çipler → `/projeler` / `/projeler?hat={code}`.
- **Özel davranışlar:** `loading.tsx` → `PageSkeleton` (başlık + 4 istatistik + tablo iskeleti).
- **Test senaryoları:**
  - PRJ-1: Müşteri (projeler modülü açık, 2+ projesi var) `/projeler` açar → "Projeler" başlığı, firma adı eyebrow, ada göre alfabetik proje kartları görünür.
  - PRJ-2: Merkez kullanıcısı `/projeler` açar → `/merkez/projeler` adresine yönlendirilir.
  - PRJ-3: Merkez kullanıcısı `/projeler?hat=guvenlik` açar → `/merkez/projeler?hat=guvenlik` adresine yönlendirilir.
  - PRJ-4: Müşteri, `projeler` modülü kapalıyken `/projeler` açar → 404 "Sayfa bulunamadı".
  - PRJ-5: Oturumsuz kullanıcı `/projeler` açar → `/` adresine yönlendirilir.
  - PRJ-6: Müşterinin projeleri iki farklı aktif hatta → "Tümü" + iki hat çipi görünür; tek hatta ise hiç çip görünmez.
  - PRJ-7: `?hat=temizlik` ile açılır → yalnızca temizlik projeleri listelenir, "Temizlik" çipi seçili görünür.
  - PRJ-8: `?hat=gecersiz` ile açılır → tüm projeler listelenir, "Tümü" çipi seçili.
  - PRJ-9: Hiç projesi olmayan müşteri → "Henüz size atanmış bir proje yok" boş durumu ve açıklaması görünür.
  - PRJ-10: Proje durumu `paused` olan kartta "Duraklatıldı" (sarı) rozeti; `active` olanda "Aktif" (yeşil) rozeti görünür.
  - PRJ-11: Adresi olan projede `MapPin` ile adres satırı görünür; adresi olmayanda satır yoktur.
  - PRJ-12: Karta tıklanınca `/projeler/{id}` Genel sekmesi açılır.
  - PRJ-13: Kapalı (`closed`) proje müşteri listesinde görünmez (RLS).

---

## /projeler/[id]  (`src/app/(app)/projeler/[id]/page.tsx`)
- **Erişim:** Düzen kuralları (modül `projeler`, proje RLS, geçersiz UUID → 404). Sayfa ek erişim kontrolü yapmaz; her kart kendi yetkisine bağlıdır. Düzenleme kartı yalnızca `projects.manage` (pratikte merkez).
- **URL parametreleri:** `[id]`; `erisim` (sayı). `Number(erisim) > 0` ise başarı bildirimi gösterilir (yeni proje oluşturma `createProject` işleminden sonra `?erisim=N` ile buraya yönlendirilir).
- **Gösterilen veri:**
  - Bildirim (`erisim>0`, yeşil `Notice`): **"Proje oluşturuldu. Firmanın {N} “Firma Yöneticisi” hesabına bu projeye erişim otomatik verildi; diğer hesaplara Kullanıcılar sayfasından erişim verebilirsiniz."**
  - İstatistik kutuları (1/2/4 sütun):
    - **"Aktif personel"** (`Users` simgesi) — yalnız `personnel.read`; `personnel_assignments` sayısı `project_id=id`, `end_date IS NULL` (count exact, head). Null ise 0.
    - **"Son puantaj dönemi"** (`CalendarDays`) — yalnız `timesheets.read`; `timesheets` `period_year desc, period_month desc limit 1`; değer `formatPeriod` ("Eylül 2026") yoksa "—".
    - **"Erişilebilir belge"** (`FileText`) — her zaman; `documents` sayısı `project_id=id` (RLS: müşteri yalnızca görebildiklerini sayar).
    - **"Cari bakiye"** (`Wallet`) — yalnız `ledger.read`; `rpc account_statement(p_project_id)` son satırın `balance` değeri (yoksa 0), `formatMoney`; ipucu: `>0` → "Ödenecek tutar", `<0` → "Alacak", `0` → "Bakiye yok".
  - Kart **"Proje bilgileri"** (tanım listesi): "Firma" (organizasyon adı), "Proje kodu", "Başlangıç" (`formatDate`), "Bitiş" (`formatDate`), "Adres" (2 sütun), "Notlar" (yalnız not varsa, 2 sütun). Boş değerler "—".
  - Kart **"Projeyi düzenle"** (yalnız `projects.manage`), açıklama **"Yalnızca merkez yetkilileri görür."**, içinde `ProjectEditForm`.
- **Eylemler:**
  - **Projeyi düzenle formu** — `ProjectEditForm` (`src/components/forms/admin-forms.tsx`) → `updateProject` (`src/app/actions/projects.ts`). Şema `projectUpdateSchema` (`src/lib/schemas.ts`):
    - "Proje adı" (`name`, zorunlu, ≤120, titleCase) — boş: "Proje adı zorunlu"; uzun: "Proje adı en fazla 120 karakter olabilir".
    - "Proje kodu" (`code`, isteğe bağlı, ≤40).
    - "Durum" (`status`, seçim, yer tutucu yok): "Aktif" (`active`), "Duraklatıldı" (`paused`), "Pasif (proje bitti; müşteri erişimi kapanır)" (`closed`). Geçersiz: "Durum seçin".
    - "Adres" (`address`, ≤300, titleCase).
    - "Başlangıç" (`start_date`, tarih), "Bitiş" (`end_date`, tarih) — geçersiz tarih: "{Etiket} geçerli bir tarih olmalı"; bitiş < başlangıç: "Bitiş tarihi başlangıçtan önce olamaz" (Bitiş alanında).
    - "Notlar" (`notes`, çok satır, ≤2000).
    - Canlı uyarı (`PastEndDateWarning`): Bitiş tarihi bugünden (tarayıcı yerel günü) önceyse sarı kutu: **"Bitiş tarihi geçmişte. Bu proje kaydedilince (ve her gece) otomatik Pasif olur; müşteri hesapları projeyi göremez. Yeni bir dönem için bitiş tarihini ileri bir tarih yapın."**
    - Düğme **"Kaydet"**. Sunucu: `assertStaff("projects.manage")`, adı ve adresi `toTitleCase` ile kaydeder; boş alanlar null. Başarı: **"Proje güncellendi."** (form sıfırlanmaz, `resetOnSuccess=false`); kod çakışması (23505): genel **"Bu proje kodu zaten kullanılıyor."** + "Proje kodu" alanında "Bu proje kodu zaten kullanılıyor". Başarıda `/projeler/{id}` düzeni yeniden doğrulanır (başlık/rozet güncellenir).
- **İndirme/çıktı:** yok.
- **Gezinme:** düzen sekmeleri.
- **Özel davranışlar:** Kartlar yetkiye göre gizlenir (yer kaplamaz). `loading.tsx` → `PageSkeleton stats={false} header={false}`.
- **Test senaryoları:**
  - PRJ-14: Müşteri (personnel.read, timesheets.read, ledger.read) Genel sekmesini açar → 4 istatistik kutusu ve "Proje bilgileri" kartı görünür; "Projeyi düzenle" kartı görünmez.
  - PRJ-15: `ledger.read` yetkisi olmayan kullanıcıda "Cari bakiye" kutusu görünmez; `timesheets.read` yoksa "Son puantaj dönemi" görünmez; `personnel.read` yoksa "Aktif personel" görünmez; "Erişilebilir belge" her zaman görünür.
  - PRJ-16: Puantajı olmayan projede "Son puantaj dönemi" değeri "—".
  - PRJ-17: Cari bakiye pozitifse ipucu "Ödenecek tutar", negatifse "Alacak", sıfır/ekstre yoksa "Bakiye yok" ve değer "₺0,00".
  - PRJ-18: Notu olmayan projede "Notlar" satırı yok; kodu olmayanda "Proje kodu" "—".
  - PRJ-19: `?erisim=2` ile açılınca yeşil bildirim "…Firmanın 2 “Firma Yöneticisi” hesabına…" görünür; `?erisim=0` veya `?erisim=abc` ile görünmez.
  - PRJ-20: Geçersiz id (`/projeler/abc`) → 404.
  - PRJ-21: Müşterinin üyesi olmadığı geçerli UUID → 404.
  - PRJ-22: Müşteri, `projeler` modülü kapalıyken `/projeler/{id}` → 404.
  - PRJ-23: Düzen: merkezde geri bağlantı "Projeler" → `/merkez/projeler`; müşteride "Projelerim" → `/panel`; eyebrow'da firma adı.
  - PRJ-24: Düzen: hat çipi hat adı ve rengiyle, durum rozeti "Aktif/Duraklatıldı/Pasif" görünür; pasif hattaki projede hat çipi görünmez.
  - PRJ-25: Düzen: yalnız `projects.read` yetkili müşteride yalnız "Genel" sekmesi (ve hasAnyDocs koşulu sağlanırsa "Belgeler") görünür; her yetki eklendiğinde ilgili sekme eklenir (personnel.read→Personel, timesheets.read→Puantaj, leaves.read→Yıllık izin, ledger.read/finance.manage→Cari hesap, imports.manage→Excel aktar, messages.use/manage→Yazışma).
  - PRJ-26: Düzen: alt sayfalara geçince ilgili sekme `aria-current="page"` olur; "Genel" yalnızca tam `/projeler/{id}` adresinde seçilidir.
  - PRJ-27: Merkez (`projects.manage`) "Projeyi düzenle" kartını görür; alanlar mevcut değerlerle dolu.
  - PRJ-28: Proje adı boşaltılıp "Kaydet" → "Proje adı zorunlu" alan hatası, istek gönderilmez.
  - PRJ-29: Bitiş < Başlangıç → "Bitiş tarihi başlangıçtan önce olamaz".
  - PRJ-30: Bitiş tarihi dünün tarihi seçilince sarı "Bitiş tarihi geçmişte…" uyarısı anında görünür; bugün/ileri tarihte görünmez.
  - PRJ-31: Geçerli düzenleme → "Proje güncellendi." yeşil mesajı, başlık/rozet yeni değerleri gösterir, form değerleri korunur.
  - PRJ-32: Başka projenin kodu girilince → "Bu proje kodu zaten kullanılıyor." (genel) ve alan hatası.
  - PRJ-33: "proje adı" küçük harfle yazılıp alandan çıkılınca "Proje Adı" biçimine dönüşür.
  - PRJ-34: Durum "Pasif" yapılıp kaydedilince müşteri hesapları projeyi artık göremez (liste ve detay 404).

---

## /projeler/[id]/personel  (`src/app/(app)/projeler/[id]/personel/page.tsx`)
- **Erişim:** Düzen kuralları + `can(ctx,"personnel.read")` yoksa 404. Yönetim bölümleri `personnel.manage` (pratikte merkez; işlemler `assertStaff("personnel.manage")`).
- **URL parametreleri:**
  - `durum`: `aktif` (varsayılan; geçersiz değer de `aktif`), `ayrildi`, `tumu`.
  - `ad`: ad soyad araması; kırpılır, en fazla 60 karakter; `% _ * \` karakterleri silinip `ilike %ad%` uygulanır. Ad doluysa personel eşleşmesi zorunlu (`personnel!inner`).
  - `sayfa`: sayfalama (10'ar).
- **Gösterilen veri:**
  - (Yönetici) Kart **"Personel ata"**, açıklama **"Bu projenin firmasının kadrosundaki (veya henüz bir firmaya bağlanmamış) personeli görevlendirin."** + `AssignForm` + bilgi metni: "Listede yalnızca bu projenin firmasının (**{Firma adı}**) kadrosundaki ve henüz bir firmaya bağlanmamış personel çıkar. Başka bir firmanın personeli doğrudan atanamaz: önce eski görevinden alınır, sonra Süper Yönetici personel kartından “Çalıştığı firma”yı bu firma yapar. Firmasız personel ilk atamada bu firmanın kadrosuna geçer." (firma adı yoksa "bu projenin firmasının").
    - Alt bölüm: **"Bir personel aynı anda yalnızca 1 projede görevli olabilir."** ve:
      - Başka projede görevli firma personeli yoksa: "Bu firmanın kadrosunda başka bir projede görevli personel yok; boştaki kadronun tamamı yukarıdaki listede."
      - Varsa: "Aşağıdakiler başka bir projede görevli olduğu için listede yok. Bu projeye almak için önce o projeden çıkarın (o projenin Personel sekmesinde ya da personel kartının Proje görevlendirmeleri sekmesinde \"Görevden al\")." + madde listesi "**{Ad Soyad}** — {Proje adı}" (proje adı yoksa "başka bir proje").
    - Aday listesi kaynağı: `personnel.select("id, full_name, title").neq("status","terminated").or("organization_id.is.null,organization_id.eq.{proje firması}").order("full_name")`; aktif ataması (`end_date IS NULL`, herhangi bir projede — bu proje dahil) olanlar adaylardan çıkarılır. Etiket: ünvan varsa "`{Ad Soyad} — {Ünvan}`", yoksa ad.
  - FilterBar: tek alan "Ad soyad" (metin, yer tutucu "Personel ara…"), gizli `durum` alanı (mevcut filtre korunur), düğme "Filtrele".
  - Kart **"Proje personeli"**, açıklama "`{aktif sayısı} aktif · {ayrılan sayısı} ayrılan`" (ad filtresinden bağımsız toplam sayılar). Sağda durum çipleri (`role="group" aria-label="Durum filtresi"`): "Aktif", "Ayrılan", "Tümü"; seçili olan `aria-current="true"` ve mavi. Çip bağlantısı `?durum={key}` + varsa `&ad=`, sayfa sıfırlanır.
  - Tablo (sıralama: `end_date desc nulls first`, sonra `start_date desc`): sütunlar
    - "Personel": ad soyad (yönetici ise `/merkez/personel/{personnel.id}` bağlantısı, değilse düz metin),
    - "Ünvan / görev": `position` ?? personel `title` ?? "—",
    - "Başlangıç", "Bitiş" (`formatDate`, boşsa "—"),
    - "Durum": `end_date` varsa "Ayrıldı" (neutral), yoksa "Aktif" (success) rozeti,
    - (yönetici) boş başlıklı işlem sütunu: `EndAssignmentButton`.
  - Boş durum başlığı: `ad` doluysa **"Aramaya uyan personel yok"**; aksi halde `aktif` → **"Bu projede aktif personel yok"**, `ayrildi` → **"Ayrılan personel yok"**, `tumu` → **"Bu projeye atanmış personel yok"**.
  - Pagination (`path=/projeler/{id}/personel`, toplam = sorgu sayısı).
- **Eylemler:**
  - **Ata** — `AssignForm` (`src/components/forms/admin-forms.tsx`) → `assignPersonnel` (`src/app/actions/personnel.ts`). Şema `assignSchema`:
    - "Personel" (`personnel_id`, zorunlu, aranabilir seçim) — boş: "Personel seçin"; geçersiz: "Personel geçersiz".
    - "Görev" (`position`, isteğe bağlı, ≤80, yer tutucu "Örn. Güvenlik görevlisi").
    - "Başlangıç" (`start_date`, tarih, ipucu "Boşsa bugün") — boşsa sunucu Türkiye gününü (`isoDayInTurkey()`) yazar.
    - Düğme **"Ata"**. Başarı: **"Personel projeye atandı."**, form sıfırlanır, aday listesi/sayaçlar/listeler yenilenir (`revalidateAssignmentViews`: `/projeler/[id]` düzeni, `/merkez/personel`, `/personel`, `/izinler`, `/vardiya`, `/merkez`, `/panel`). Hata: `pgMessage` (ör. aynı anda ikinci aktif atama DB kuralına takılırsa "Bu kayıt zaten mevcut." — BELIRSIZ: kesin kısıt adı/kodu).
  - **Görevden al** — `EndAssignmentButton` (`src/components/end-assignment-button.tsx`) → `endAssignment({id})` (`src/app/actions/personnel.ts`). Yalnız yönetici ve atama aktifken (`ended=false`) görünür; kırmızı metin düğmesi `UserMinus` simgesiyle "Görevden al".
    - Onay penceresi (ton `warning`): başlık "`{Ad} adlı personel bu projeden çıkarılsın mı?`" (ad yoksa "Bu personel").
      - Görev henüz başlamamışsa (`start_date > bugün (Türkiye)`): açıklama "`Görev henüz başlamadı (başlangıç {GG.AA.YYYY}); atama kaydı iptal edilir (silinir). Personel kendi firmasının başka bir projesine atanabilir.`", onay düğmesi **"Atamayı iptal et"**.
      - Aksi halde: açıklama "Görev bugünün tarihiyle sonlandırılır, kayıt geçmişte “Ayrıldı” olarak kalır. Personel kendi firmasının başka bir projesine atanabilir.", onay düğmesi **"Görevden al"**.
    - Sonuç satırın altında: başarı (yeşil) "`{Ad} {GG.AA.YYYY} itibarıyla görevden alındı. Kendi firmasının başka bir projesine atanabilir.`" veya iptal için "`{Ad} için {GG.AA.YYYY} tarihinde başlayacak görev iptal edildi. Kendi firmasının başka bir projesine atanabilir.`"; hata (kırmızı): "Geçersiz atama.", "Atama bulunamadı ya da bu atamayı görme yetkiniz yok. Sayfayı yenileyip tekrar deneyin.", "`{Ad} bu projeden zaten {tarih} tarihinde görevden alınmış. Liste yenilendi.`", "`Görevden alınamadı: {pg mesajı}`", "Görevden alınamadı: kayıt değiştirilemedi (yetkiniz olmayabilir ya da kayıt başka biri tarafından değiştirilmiş olabilir). Sayfayı yenileyip tekrar deneyin.", ağ hatası "Görevden alınamadı. Bağlantınızı kontrol edip tekrar deneyin.". İşlem sırasında düğme pasif + dönen ikon.
    - Başarıda görünümler yenilenir; "Aktif" filtresinde satır listeden çıkar, sayaçlar güncellenir; "Tümü" filtresinde satır "Ayrıldı" olur ve düğme yerine yalnız sonuç mesajı kalır (bileşen durumu korunursa).
- **İndirme/çıktı:** yok.
- **Gezinme:** yönetici için personel adı → `/merkez/personel/{id}`; durum çipleri; sayfalama.
- **Özel davranışlar:** Sayfa aralık dışındaysa (ör. `sayfa=99`) yönlendirme yapılmaz; boş durum gösterilir. `loading.tsx` → `PageSkeleton stats={false} header={false}`.
- **Test senaryoları:**
  - PRJ-35: `personnel.read` yetkili müşteri sekmeyi açar → "Proje personeli" kartı, varsayılan "Aktif" çipi seçili, yalnız aktif atamalar listelenir; "Personel ata" kartı ve işlem sütunu görünmez; adlar bağlantı değildir.
  - PRJ-36: `personnel.read` yetkisi olmayan kullanıcı `/projeler/{id}/personel` açar → 404.
  - PRJ-37: "Ayrılan" çipi → `?durum=ayrildi`, yalnız `end_date` dolu satırlar, rozet "Ayrıldı".
  - PRJ-38: "Tümü" çipi → aktifler önce (bitiş boş), sonra bitiş tarihi azalan sırada.
  - PRJ-39: `?durum=xyz` → "Aktif" filtresi uygulanır.
  - PRJ-40: Kart açıklaması "3 aktif · 2 ayrılan" gibi toplam sayıları gösterir ve ad aramasıyla değişmez.
  - PRJ-41: "Ad soyad" alanına "ayş" yazıp "Filtrele" → adres `?ad=ayş&durum=aktif`, yalnız eşleşenler; durum çipine tıklanınca `ad` korunur.
  - PRJ-42: Eşleşmeyen ad araması → "Aramaya uyan personel yok".
  - PRJ-43: Aktif personeli olmayan proje → "Bu projede aktif personel yok"; ayrılan yoksa "Ayrılan personel yok"; hiç atama yoksa (Tümü) "Bu projeye atanmış personel yok".
  - PRJ-44: 11+ atama → sayfalama görünür, "1–10 / N kayıt"; 2. sayfaya geçişte filtreler korunur.
  - PRJ-45: Görev alanı boş atamada "Ünvan / görev" sütunu personel ünvanını, o da yoksa "—" gösterir.
  - PRJ-46: Merkez (`personnel.manage`) "Personel ata" kartını görür; aday listesinde yalnız proje firmasının veya firmasız, ayrılmamış ve hiçbir projede aktif görevi olmayan personel bulunur; etiket "Ad — Ünvan".
  - PRJ-47: Başka projede aktif görevli firma personeli varsa alt bölümde "Ad — Proje adı" listesi; yoksa "Bu firmanın kadrosunda başka bir projede görevli personel yok; …" metni.
  - PRJ-48: "Ata" personel seçmeden → "Personel seçin" alan hatası.
  - PRJ-49: Personel seçip Başlangıç boş "Ata" → "Personel projeye atandı.", atamanın başlangıcı bugün (Türkiye saati), personel adaylardan çıkar, "Aktif" listesine eklenir.
  - PRJ-50: Gelecek tarihli başlangıçla atanan satırda "Görevden al" → pencere açıklaması "Görev henüz başlamadı (başlangıç …)…", onay "Atamayı iptal et"; onay sonrası kayıt silinir ve "… başlayacak görev iptal edildi…" mesajı.
  - PRJ-51: Başlamış görevde "Görevden al" → onay "Görevden al"; sonuç "… itibarıyla görevden alındı…", satır "Aktif" listesinden çıkar, ayrılan sayacı 1 artar.
  - PRJ-52: Onay penceresinde "Vazgeç" → hiçbir değişiklik olmaz.
  - PRJ-53: Başka sekmede zaten görevden alınmış atamada "Görevden al" onaylanır → "… zaten … tarihinde görevden alınmış. Liste yenilendi." hata mesajı.
  - PRJ-54: Merkez görünümünde personel adı `/merkez/personel/{personelId}` bağlantısıdır.

---

## /projeler/[id]/puantaj  (`src/app/(app)/projeler/[id]/puantaj/page.tsx`)
- **Erişim:** Düzen kuralları + `can(ctx,"timesheets.read")` yoksa 404. Giriş formu `timesheets.manage` (pratikte merkez; işlem `assertStaff("timesheets.manage")`).
- **URL parametreleri:** `ay` (varsayılan bugünün ayı 1–12), `yil` (varsayılan bugünün yılı). Değerler `Number(...)` ile doğrudan kullanılır, aralık doğrulaması yoktur (bkz. BELIRSIZ).
- **Gösterilen veri:**
  - Kart başlığı "`{Ay adı} {yıl} puantajı`" (ör. "Eylül 2026 puantajı"). Sağda dönem seçici (`NavForm`, aynı sayfaya GET): "Ay" seçimi (Ocak…Aralık, değer 1–12), "Yıl" seçimi (bu yıl+1, bu yıl, −1, −2), düğme **"Göster"**.
  - Kaynak: `timesheets.select("id, personnel_id, worked_days, leave_days, absence_days, overtime_hours, note, personnel(full_name)")` `project_id`, `period_year`, `period_month` eşit; personel adına göre Türkçe (`localeCompare 'tr'`) sıralı.
  - Tablo: "Personel", "Çalışılan gün", "İzin", "Devamsızlık", "Fazla mesai (sa)" (sayısal, sağa hizalı, `formatNumber`), "Not" (gri). Son satır **"Toplam"** (gri arka plan, kalın): dört sayısal sütunun toplamı.
  - Boş durum: **"Bu dönem için puantaj girilmemiş"**, açıklama **"Puantaj dosyalarını Belgeler sekmesinden de indirebilirsiniz."**, bağlantı **"Puantaj belgelerine git"** → `/projeler/{id}/belgeler?kategori=puantaj`.
  - (Yönetici) Kart **"Puantaj gir / güncelle"**, açıklama **"Aynı personel ve dönem için kayıt varsa güncellenir."**
- **Eylemler:**
  - **Puantaj kaydet** — `TimesheetForm` (`src/components/forms/ops-forms.tsx`) → `upsertTimesheet` (`src/app/actions/personnel.ts`), şema `timesheetSchema`:
    - "Personel" (`personnel_id`, zorunlu, aranabilir; seçenekler: projede **aktif** atamalı personel) — "Personel seçin".
    - "Çalışılan gün" (0–31, ek "gün", yer tutucu "0"), "İzin" (0–31, "gün"), "Devamsızlık" (0–31, "gün"), "Fazla mesai" (0–400, ek "sa") — hepsi isteğe bağlı; hatalar "{Etiket} geçerli bir sayı olmalı", "{Etiket} en az 0 olmalı", "{Etiket} en fazla 31 olabilir" / "Fazla mesai en fazla 400 olabilir". Ondalık (virgül/nokta) kabul (`toNumber`).
    - "Not" (≤300).
    - Gizli: `project_id`, `period_year` (2000–2100 tam sayı), `period_month` (1–12) = ekranda seçili dönem.
    - Bilgi satırı: "`Dönem: {Ay} {yıl}. Aynı personel ve dönem için kayıt varsa güncellenir.`"
    - Düğme **"Kaydet"**. Sunucu `upsert` (çakışma anahtarı `project_id,personnel_id,period_year,period_month`), boş sayılar 0. Başarı **"Puantaj kaydedildi."**, form sıfırlanır, tablo yenilenir. Dönem değişince form yeniden kurulur (`key`).
- **İndirme/çıktı:** yok (boş durumda Belgeler'e bağlantı).
- **Gezinme:** `/projeler/{id}/belgeler?kategori=puantaj`.
- **Özel davranışlar:** Dönem seçici `key` ile adres değişince yeniden kurulur. `loading.tsx` → `PageSkeleton stats={false} header={false}`.
- **Test senaryoları:**
  - PRJ-55: `timesheets.read` yetkili müşteri sekmeyi açar → başlık içinde bulunulan ay/yıl ("{Ay} {Yıl} puantajı"); giriş kartı görünmez.
  - PRJ-56: `timesheets.read` yetkisiz kullanıcı → 404.
  - PRJ-57: Ay "Mart", Yıl geçen yıl seçilip "Göster" → adres `?ay=3&yil={yıl-1}`, başlık "Mart {yıl-1} puantajı", o dönemin kayıtları.
  - PRJ-58: Kaydı olmayan dönem → "Bu dönem için puantaj girilmemiş" + "Puantaj belgelerine git" bağlantısı `/projeler/{id}/belgeler?kategori=puantaj` adresine gider.
  - PRJ-59: Kayıtlı dönemde satırlar ad sırasına (Türkçe) göre, "Toplam" satırı sütun toplamlarını doğru gösterir (ör. 22+20=42).
  - PRJ-60: Yıl seçicisinde tam olarak 4 yıl (bu yıl+1 … bu yıl−2) bulunur.
  - PRJ-61: Merkez (`timesheets.manage`) "Puantaj gir / güncelle" kartını görür; Personel listesinde yalnız aktif atamalı personel.
  - PRJ-62: Personel seçmeden "Kaydet" → "Personel seçin".
  - PRJ-63: Çalışılan gün "32" → "Çalışılan gün en fazla 31 olabilir"; "-1" → "Çalışılan gün en az 0 olmalı"; "abc" → "Çalışılan gün geçerli bir sayı olmalı"; Fazla mesai "401" → "Fazla mesai en fazla 400 olabilir".
  - PRJ-64: Geçerli giriş → "Puantaj kaydedildi.", tabloda satır görünür; aynı personel/dönem ikinci kayıt mevcut satırı günceller (çift satır oluşmaz).
  - PRJ-65: Yalnız personel seçilip kaydedilince tüm sayılar 0 olarak kaydedilir.

---

## /projeler/[id]/izinler  (`src/app/(app)/projeler/[id]/izinler/page.tsx`)
- **Erişim:** Düzen kuralları + `can(ctx,"leaves.read")` yoksa 404. Giriş formu `leaves.manage` (pratikte merkez; işlem `assertStaff("leaves.manage")`).
- **URL parametreleri:** `yil` (varsayılan bu yıl; doğrulama yok).
- **Gösterilen veri:**
  - Kart başlığı "`{yıl} yıllık izin durumu`"; sağda `NavForm`: "Yıl" seçimi (bu yıl+1, bu yıl, −1, −2) + **"Göster"**.
  - Kaynak: projede **aktif** atamalı personel (`personnel_assignments … end_date IS NULL`) → `leave_balances.select("id, year, entitled_days, carried_days, used_days, remaining_days, personnel(full_name)")` `.in(personnel_id).eq(year)`; ada göre Türkçe sıralı. Aktif personel yoksa sorgu atlanır.
  - Tablo: "Personel", "Hak edilen", "Devreden", "Kullanılan", "Kalan" (sayısal). "Kalan" kalın; negatifse kırmızı.
  - Boş durum: **"Bu yıl için izin bilgisi girilmemiş"**.
  - (Yönetici) Kart **"İzin bakiyesi gir / güncelle"**.
- **Eylemler:**
  - **İzin bakiyesi kaydet** — `LeaveForm` (`src/components/forms/ops-forms.tsx`) → `upsertLeaveBalance` (`src/app/actions/personnel.ts`), şema `leaveSchema`:
    - "Personel" (zorunlu, aranabilir; aktif atamalı personel) — "Personel seçin".
    - "Hak edilen" (0–60, "gün"), "Devreden" (0–999), "Kullanılan" (0–999); isteğe bağlı, boş → 0. Hata metinleri `decimal` kalıbında (ör. "Hak edilen en fazla 60 olabilir").
    - Gizli `year` = ekrandaki yıl (2000–2100 tam sayı; "Yıl tam sayı olmalı").
    - Düğme **"Kaydet"**. `upsert` (çakışma `personnel_id,year`), `metadata = {manual:true}` (otomatik bakiye eşitlemesi bu satıra artık dokunmaz). Başarı **"İzin bakiyesi kaydedildi."**; tablo yenilenir. `remaining_days` DB tarafında hesaplanır (BELIRSIZ: üretilmiş sütun/tetikleyici).
- **İndirme/çıktı:** yok.
- **Gezinme:** yok.
- **Özel davranışlar:** Yıl değişince form ve seçici yeniden kurulur (`key={year}`). Ayrılmış personelin bakiyeleri listelenmez. `loading.tsx` → `PageSkeleton stats={false} header={false}`.
- **Test senaryoları:**
  - PRJ-66: `leaves.read` yetkili kullanıcı → "{bu yıl} yıllık izin durumu" tablosu; giriş kartı yalnız `leaves.manage` ile.
  - PRJ-67: `leaves.read` yetkisiz → 404.
  - PRJ-68: Yıl seçip "Göster" → `?yil=YYYY`, başlık ve veriler o yıla göre.
  - PRJ-69: Bakiye satırı olmayan yıl → "Bu yıl için izin bilgisi girilmemiş".
  - PRJ-70: Kalan < 0 olan satırda "Kalan" kırmızı.
  - PRJ-71: Ayrılmış personelin bakiyesi listede görünmez.
  - PRJ-72: Merkez personel seçmeden "Kaydet" → "Personel seçin"; "Hak edilen" 61 → "Hak edilen en fazla 60 olabilir".
  - PRJ-73: Geçerli giriş → "İzin bakiyesi kaydedildi.", satır eklenir/güncellenir, aynı personel+yıl için tek satır kalır.

---

## /projeler/[id]/belgeler  (`src/app/(app)/projeler/[id]/belgeler/page.tsx`, `upload-form.tsx`)
- **Erişim:** Düzen kuralları. Kategoriler `document_categories` (`is_active=true`, `sort_order`) içinden: `documents.manage` ise hepsi, değilse yalnız `can(ctx, c.permission_code)` olanlar. Hiç kategori kalmazsa **404**. Yönetim (yükleme, görünürlük, silme) `documents.manage`; işlemler `assertStaff("documents.manage")` (yükleme için `leaves.manage` yedeği, bkz. aşağı). Müşteri RLS ile yalnız `customer_visible` belgeleri görür.
- **URL parametreleri:**
  - `kategori`: kategori kodu; yalnız izinli kategorilerdense geçerli, aksi halde "Tümü".
  - `belge`: belge adı araması (`title ilike %…%`; `% _ * , ( ) \ "` karakterleri silinir, kırpılır).
  - `personel`: personel adı araması (yalnız gösterilen kategorilerden biri `scope="personnel"` ise dikkate alınır; `personnel!inner` ile yalnız personele bağlı belgeler).
  - `ay` (1–12 tam sayı) ve `yil` (2000–2100 tam sayı): yalnız gösterilen kategorilerden biri `requires_period` ise dikkate alınır.
  - `gorunum`: `yayinda` | `gizli` — yalnız yöneticide (`customer_visible` true/false).
  - `sayfa`: yalnız tek kategori seçiliyken sayfalama.
  - "Filtreli" sayılır: belge, personel, ay, yıl veya görünüm dolu.
- **Gösterilen veri:**
  - (Yönetici) Kart **"Belge yükle"**, açıklama **"Yüklenen belge, 'Müşteri görebilsin' işaretlenmedikçe yalnızca merkezde görünür."** + `UploadForm`.
  - Liste bölgesi `id="liste"` (bağlantılar `#liste` çapasına iner).
  - Tür çipleri (`role="group" aria-label="Belge türü"`): **"Tümü ({toplam})"** + her görünür kategori için "`{Kategori adı} ({sayı})`". Çip görünür koşulu: seçili kategori **veya** sayısı > 0 **veya** (yönetici ve filtresiz). Sayılar filtrelere göre hesaplanır.
  - FilterBar (`action=/projeler/{id}/belgeler#liste`, seçili kategori gizli alanla korunur):
    - "Belge adı" (metin, "Birkaç harf yazın…") — her zaman,
    - "Personel" (metin, "Ad soyad…") — gösterilen türlerden biri personel kapsamlıysa,
    - "Ay" (Tümü/Ocak…Aralık) ve "Yıl" (Tümü/`yearOptions()` = bu yıl+1 … bu yıl−2) — dönemli türlerde,
    - "Görünürlük" (Tümü/Yayında/Gizli) — yöneticide.
  - Genel boş durum (gösterilecek bölüm yoksa): filtreliyse **"Filtrelere uyan belge yok"** / **"Farklı harfler deneyin veya filtreleri temizleyin."**, değilse **"Henüz belge yok"** / **"Merkez belge paylaştığında burada görünür."**
  - Kategori bölümleri (kart `id={kategori kodu}`): başlık kategori adı, açıklama "`{n} belge`". Görünür bölümler: seçili kategori; ya da "Tümü"de sayısı > 0 olanlar (yönetici filtresizse boşlar da).
    - Bölüm boşsa: filtreliyse "Filtrelere uyan belge yok", değilse "Bu belge türünde belge yok"; yönetici ve filtresizse açıklama "Yukarıdaki formdan yükleyebilirsiniz."
    - Tablo sütunları: "Belge" (başlık kalın + altında dosya adı gri), "Personel" (ad veya "—"), "Dönem" (`formatPeriod`), "Boyut" (`formatBytes`), "Tarih" (`created_at`, `formatDate`), (yönetici) "Görünürlük", son sütun işlemler.
    - Sıralama: `period_year desc nulls last`, `period_month desc nulls last`, `created_at desc`, `id`.
    - "Tümü" görünümünde her türden en yeni 10 belge; sayı > gösterilen ise bölüm altında **"Tümünü gör ({n})"** → o kategori seçili adres (`#liste`).
    - Tek kategori seçiliyken bölüm altında Pagination (10'ar).
- **Eylemler:**
  - **Görünürlük değiştir** (yönetici, her satır): form → `setDocumentVisibility` (`src/app/actions/documents.ts`); gizli alanlar `id`, `project_id`, `visible` (mevcutun tersi "0"/"1"). Düğme metni mevcut durum: **"Yayında"** (yeşil `Eye`) veya **"Gizli"** (`EyeOff`); `title="Müşteri görünürlüğünü değiştir"`. Onay yok, mesaj yok; sayfa yenilenir.
  - **Sil** (yönetici, her satır): çöp kutusu simgeli düğme, `aria-label="{başlık} belgesini sil"` → `deleteDocument` (`src/app/actions/documents.ts`). **Onay penceresi YOK** (doğrudan silinir). Sunucu: kaydı siler, başarılıysa depodaki dosyayı da siler; sayfa yenilenir. Mesaj yok.
  - **Belge yükle** — `UploadForm` (`upload-form.tsx`), şema `documentSchema`, işlemler `prepareUpload` + `registerDocument`:
    - "Kategori" (zorunlu, yer tutucusuz seçim; seçenekler izinli kategoriler; varsayılan seçili `kategori` parametresi ya da ilk kategori). Değişince koşullu alanlar güncellenir.
    - "Başlık" (zorunlu, ≤140, titleCase, yer tutucu "Örn. Eylül 2026 Bordrosu") — "Başlık zorunlu".
    - "Personel" (yalnız kategori `scope="personnel"`; aranabilir; yıldızlı ama şemada zorunlu değil — bkz. BELIRSIZ). Seçenekler: projeye **geçmiş dahil** atanmış tüm personel (tekilleştirilmiş).
    - Kategori `denetim` ise: "Denetim tarihi" (tarih, zorunlu — "Denetim tarihini girin") ve "Vardiya" ("Gece"/"Gündüz", zorunlu — "Gece veya gündüz seçin"). Dönem bu tarihten türetilir; tarih ve vardiya `metadata`ya yazılır.
    - Kategori `requires_period` ve `denetim` değilse: "Ay" (Ocak…Aralık, varsayılan bu ay) ve "Yıl" (metin, sayısal klavye, varsayılan bu yıl). Ek doğrulama yok.
    - "Dosya" (zorunlu, `*`): tıklanabilir alan, metin "Dosya seçmek için tıklayın (PDF, Excel, Word, görsel — en fazla 50 MB)". Dosya seçilince:
      1. > 50 MB → alan hatası "Dosya 50 MB'tan büyük olamaz".
      2. `prepareUpload({projectId, category, fileName})` → imzalı yükleme adresi (sunucu: `documents.manage` ya da `leaves.manage` merkez yetkisi; UUID/kategori kodu geçersizse "Geçersiz istek."; hata "Yükleme hazırlanamadı.").
      3. Tarayıcı dosyayı doğrudan Supabase Storage'a `PUT` eder (`x-upsert: false`); başarısızsa "Dosya yüklenemedi".
      4. Başarıda gizli alanlar (`storage_path`, `file_name`, `mime_type`, `size_bytes`) dolar; metin "`{dosya adı} yüklendi`" ve yeşil onay simgesi. Yükleme sırasında "Yükleniyor…" ve dönen simge. Hata durumunda kırmızı kenarlık + hata metni, dosya seçici sıfırlanır.
      - Dosya yüklenmeden gönderim → "Önce bir dosya yükleyin".
    - "Müşteri bu belgeyi görebilsin (yetkisi varsa)" (onay kutusu, varsayılan kapalı).
    - Düğme **"Belgeyi kaydet"** (`FileUp`). `registerDocument`: `documents.manage` yoksa ve kategori `yillik_izin` ise `leaves.manage` ile izin verir; `storage_path` proje klasörüyle başlamıyorsa "Geçersiz dosya yolu."; DB hatasında dosya (başka kayda ait değilse) depodan silinir ve `pgMessage`. Başarı **"Belge yüklendi."**, form sıfırlanır ve dosya alanı yeniden kurulur; liste yenilenir.
- **İndirme/çıktı:**
  - "İndir" (her satır, `Download` simgesi) → `GET /api/documents/{id}` (RLS ile okunabiliyorsa 60 sn geçerli imzalı indirme adresine yönlendirir; dosya adı `file_name`; oturumsuz 401, yoksa 404 "Not found"/"Dosya bulunamadı").
  - "Görüntüle" (`ViewButton`) → görüntüleyicide `GET /api/documents/{id}/view` (satır içi akış; `?ham` parametresi desteklenir), görüntüleyicideki "PDF indir" → `/api/documents/{id}`.
- **Gezinme:** tür çipleri ve "Tümünü gör" (filtreler korunur, sayfa 1'e döner, `#liste`; kategori dönemsizse `ay`/`yil`, personel kapsamlı değilse `personel` düşürülür).
- **Özel davranışlar:**
  - Tek kategori seçiliyken sayfa aralık dışındaysa son geçerli sayfaya (kayıt yoksa 1'e) yönlendirir.
  - Yükleme formu sıfırlandığında RHF değeri ilk kategoriye döner fakat koşullu alanları yöneten bileşen durumu (son seçilen kategori) sıfırlanmaz (bkz. BELIRSIZ).
  - `loading.tsx` → `PageSkeleton stats={false} header={false}`.
- **Test senaryoları:**
  - PRJ-74: Yalnız `payroll.read` yetkili müşteri → yalnız bordro kategorisi (izinli) listelenir; yönetim kartı/sütunları yok; yalnız `customer_visible` belgeler görünür.
  - PRJ-75: Hiçbir kategori yetkisi olmayan kullanıcı `/projeler/{id}/belgeler` → 404.
  - PRJ-76: "Tümü" görünümünde 12 belgeli kategori 10 satır + "Tümünü gör (12)" gösterir; tıklanınca `?kategori={kod}#liste`, 10 satır + sayfalama "1–10 / 12 kayıt".
  - PRJ-77: Çipler "Tümü (N)" toplamı ve kategori sayıları doğru; müşteride sayısı 0 olan kategori çipi görünmez; merkez filtresizken 0 sayılı çipler de görünür.
  - PRJ-78: "Belge adı" araması → yalnız başlığı eşleşenler; sayılar güncellenir; eşleşme yoksa "Filtrelere uyan belge yok / Farklı harfler deneyin veya filtreleri temizleyin.".
  - PRJ-79: Personel kapsamlı bir kategori seçiliyken "Personel" alanı görünür; proje kapsamlı kategoride görünmez ve `personel` parametresi yok sayılır.
  - PRJ-80: Dönemli kategoride "Ay"/"Yıl" görünür; `?ay=9&yil=2026` → yalnız o dönem; `?ay=13` yok sayılır.
  - PRJ-81: Dönemli kategoriden dönemsiz kategori çipine geçilince adresten `ay`/`yil` düşer.
  - PRJ-82: Merkezde "Görünürlük=Gizli" → yalnız `customer_visible=false` belgeler; müşteride bu alan yok ve `?gorunum=gizli` yok sayılır.
  - PRJ-83: Hiç belgesi olmayan projede müşteri → "Henüz belge yok / Merkez belge paylaştığında burada görünür.".
  - PRJ-84: Merkez boş kategori bölümünde "Bu belge türünde belge yok / Yukarıdaki formdan yükleyebilirsiniz." görür.
  - PRJ-85: `?kategori=bordro&sayfa=99` → son geçerli sayfaya yönlendirilir.
  - PRJ-86: "İndir" → `/api/documents/{id}` dosyayı indirir; "Görüntüle" sayfa altında görüntüleyiciyi açar, "Kapat" ile kapanır, başka sayfaya geçince kendiliğinden kapanır.
  - PRJ-87: Müşteri, gizli bir belgenin id'si ile `/api/documents/{id}` çağırır → 404.
  - PRJ-88: Merkez "Gizli" düğmesine tıklar → belge "Yayında" olur ve müşteri tarafında görünür; tekrar tıklanınca "Gizli".
  - PRJ-89: Merkez çöp kutusuna tıklar → onay sorulmadan belge ve dosyası silinir, listeden kalkar.
  - PRJ-90: Yükleme: dosya seçmeden "Belgeyi kaydet" → "Önce bir dosya yükleyin"; başlık boş → "Başlık zorunlu".
  - PRJ-91: 51 MB dosya seçilir → "Dosya 50 MB'tan büyük olamaz", yükleme yapılmaz.
  - PRJ-92: Geçerli dosya seçilir → "Yükleniyor…" sonra "{ad} yüklendi"; kaydet → "Belge yüklendi.", form sıfırlanır, belge ilgili bölümde görünür (müşteri kutusu işaretli değilse "Gizli").
  - PRJ-93: Kategori "denetim" seçilince "Denetim tarihi" ve "Vardiya" görünür, Ay/Yıl gizlenir; boş bırakılırsa "Denetim tarihini girin" / "Gece veya gündüz seçin"; kayıtta dönem tarihten türetilir.
  - PRJ-94: Dönemli kategoride Ay/Yıl bu ay/bu yıl varsayılanlarıyla gelir; personel kapsamlı kategoride "Personel" aranabilir seçimi geçmiş dahil proje personelini içerir.
  - PRJ-95: `?kategori=sozlesme` ile açılınca yükleme formunda Kategori varsayılanı "sozlesme" olur.
  - PRJ-96: "Müşteri bu belgeyi görebilsin" işaretli yüklenen belge, yetkili müşteriye anında görünür.

---

## /projeler/[id]/finans  (`src/app/(app)/projeler/[id]/finans/page.tsx`)
- **Erişim:** Düzen kuralları + `ledger.read` **veya** `finance.manage` yoksa 404. Yönetim (`manage`) = `finance.manage` (pratikte merkez; silme `assertStaff("finance.manage")`).
- **URL parametreleri:** yok.
- **Gösterilen veri:**
  - Kaynaklar: `ledger_statements.select("id, file_name, row_count, closing_balance, as_of_date, is_current, created_at")` `project_id`, `created_at desc`, **limit 10**; `rpc account_statement(p_project_id)` (yalnız `ledger.read` varsa, aksi halde boş).
  - Güncel ekstre = `is_current=true` olan. Bakiye = güncel ekstrenin `closing_balance` ?? ekstre son satır `balance` ?? 0. Toplam borç = `debit` toplamı, toplam alacak = `credit` toplamı.
  - Kart **"Güncel cari bakiye"**: açıklama güncel ekstre varsa "`Ekstrenin son satırı · {as_of_date GG.AA.YYYY} · yükleme: {created_at tarih-saat}`", yoksa **"Henüz cari hesap ekstresi yüklenmemiş."**. Sağda (yönetici) **"Ekstre yükle (Excel)"** düğmesi (`Upload`).
    - "Güncel bakiye": büyük tutar; > 0 kırmızı, ≤ 0 yeşil; altında "Ödenecek tutar" / "Alacak" / "Bakiye yok".
    - "Toplam borç (fatura)", "Toplam alacak (ödeme)".
    - Alt not: "Bu bakiye proje için yüklenen Excel ekstresine aittir. Firmanın güncel cari bakiyesi (faturalar − tahsilatlar) **Cari Hesap** ekranındadır." ("Cari Hesap" → `/cari-hesap`).
  - Kart **"Cari hesap ekstresi"**: açıklama güncel ekstre varsa "`{file_name} · {row_count} satır`". Sağda (yönetici ve güncel ekstre varken) silme düğmesi.
    - Tablo: "Tarih", "Tür" (rozet: `kind="fatura"` → "Borç" (brand), diğer → "Alacak" (success)), "Belge no" (yoksa "—"), "Açıklama" (gri), "Borç", "Alacak" (0 ise boş), "Bakiye" (kalın). Son satır vurgulu (açık mavi, kalın).
    - Boş durum: **"Ekstre bulunmuyor"**; açıklama yöneticide **"Muhasebenin hazırladığı Excel cari ekstresini yükleyin; son satırdaki bakiye güncel bakiye olur."**, diğerlerinde **"Merkez cari ekstresini yüklediğinde burada görünür."**
  - Kart **"Önceki ekstreler"** (yönetici ve ekstre sayısı > 1), açıklama **"Yeni ekstre yüklendiğinde öncekiler arşivlenir."**: güncel olmayan her ekstre satırı: `FileSpreadsheet` + dosya adı; sağda "`{yükleme tarih-saat} · bakiye {tutar}`" + silme düğmesi.
- **Eylemler:**
  - **Ekstre yükle (Excel)** → bağlantı `/projeler/{id}/aktar?tur=ledger`.
  - **Sil (güncel ekstre)** — `DeleteDocButton` (`src/components/delete-doc-button.tsx`) → `deleteLedgerStatement` (`src/app/actions/ledger.ts`). Düğme "Sil" (`Trash2`, `aria-label="{dosya adı} — sil"`). Onay penceresi (danger): başlık **"Güncel ekstre silinsin mi?"**, açıklama **"Ekstre ve satırları kalıcı olarak silinir. Önceki ekstre varsa o güncel olur ve bakiye ona döner. Bu işlem geri alınamaz."**, madde "`{dosya adı} · bakiye {tutar}`", düğmeler "Vazgeç" / "Sil". Sonrası: kayıt silinir, en yeni kalan ekstre `is_current=true` yapılır; `/projeler/{id}/finans` ve `/cari-hesap` yenilenir. Mesaj yok.
  - **Sil (önceki ekstre)** — aynı bileşen; başlık **"Önceki ekstre silinsin mi?"**, açıklama **"Arşivdeki bu ekstre kalıcı olarak silinir. Güncel bakiye değişmez."**, madde "`{dosya adı} · bakiye {tutar}`".
- **İndirme/çıktı:** yok.
- **Gezinme:** `/projeler/{id}/aktar?tur=ledger`, `/cari-hesap`.
- **Özel davranışlar:** Silme düğmesi gönderim sırasında pasif + dönen ikon. `loading.tsx` → `PageSkeleton stats={false} header={false}`.
- **Test senaryoları:**
  - PRJ-97: `ledger.read` yetkili müşteri → "Güncel cari bakiye" ve ekstre tablosu; "Ekstre yükle" ve silme düğmeleri yok.
  - PRJ-98: `ledger.read` ve `finance.manage` yetkisiz kullanıcı → 404.
  - PRJ-99: Ekstresi olmayan projede müşteri → açıklama "Henüz cari hesap ekstresi yüklenmemiş.", bakiye "₺0,00" yeşil, "Bakiye yok", tablo boş durumu "Merkez cari ekstresini yüklediğinde burada görünür.".
  - PRJ-100: Bakiye pozitif → kırmızı tutar + "Ödenecek tutar"; negatif → yeşil + "Alacak".
  - PRJ-101: Toplam borç/alacak ekstre satırlarının toplamına eşit; son satır vurgulu; fatura satırları "Borç", diğerleri "Alacak" rozetli.
  - PRJ-102: "Cari Hesap" bağlantısı `/cari-hesap` adresine gider.
  - PRJ-103: Merkez (`finance.manage`) "Ekstre yükle (Excel)" → `/projeler/{id}/aktar?tur=ledger` (Excel aktar sekmesinde "Cari hesap ekstresi" seçili gelir).
  - PRJ-104: Merkez güncel ekstreyi siler → onay penceresi metinleri doğru; "Vazgeç" ile hiçbir şey olmaz; "Sil" ile ekstre kalkar, varsa önceki ekstre güncel olur ve bakiye ona döner.
  - PRJ-105: 2+ ekstresi olan projede "Önceki ekstreler" kartı görünür; önceki ekstre silinince güncel bakiye değişmez.
  - PRJ-106: Tek ekstreli projede "Önceki ekstreler" kartı görünmez.

---

## /projeler/[id]/aktar  (`src/app/(app)/projeler/[id]/aktar/page.tsx`, `import-wizard.tsx`)
- **Erişim:** Düzen kuralları + `can(ctx,"imports.manage")` yoksa 404 (müşteriye verilemez → yalnız merkez). Sunulan türler `IMPORT_DEFS` (`src/lib/import/defs.ts`) içinden `can(ctx, d.permission)` olanlar: Puantaj (`timesheets.manage`), Yıllık izin bakiyesi (`leaves.manage`), Personel listesi (`personnel.manage`), Cari hesap ekstresi (`finance.manage`). Hiçbiri yoksa 404. API ayrıca merkez + global `imports.manage` + türün yetkisini ister (`hasPermission`).
- **URL parametreleri:** `tur` (`timesheet` | `leave` | `personnel` | `ledger`): sunulan türlerdense varsayılan seçili tür; aksi halde ilk tür.
- **Gösterilen veri:**
  - Kart **"Excel ile toplu aktarım"**, açıklama **"Dosyayı yükleyin, önizlemede hataları görün, onaylayınca projeye işlensin. Hatalı satırlar atlanır; diğerleri aktarılır."** + sihirbaz.
  - Sihirbaz:
    - **"1 · Ne aktarılacak?"**: tür kartları (radyo; `FileSpreadsheet` + başlık + açıklama). Başlık/açıklamalar:
      - "Puantaj" — "Aylık puantajı personel bazında içe aktarır. Aynı personel + dönem varsa güncellenir."
      - "Yıllık izin bakiyesi" — "Personelin yıllık izin hak / kullanım bakiyesini içe aktarır. Aynı personel + yıl varsa güncellenir."
      - "Personel listesi" — "Personel kayıtlarını ekler / günceller ve bu projeye atar. Sicil no ile eşleşen kayıt güncellenir."
      - "Cari hesap ekstresi" — "Muhasebenin hazırladığı cari ekstre. Yüklenen dosya mevcut ekstrenin yerine geçer; SON satırdaki bakiye güncel bakiye olarak gösterilir."
    - **"2 · Şablon (isteğe bağlı)"**: düğme "`{Tür} şablonunu indir (.xlsx)`"; açılır **"Tanınan sütunlar"** listesi (zorunlular kırmızı `*`, not gri); bilgi "Kendi Excel dosyanızı da yükleyebilirsiniz; başlıklar benzerse (Türkçe karakter/büyük-küçük harf fark etmez) otomatik eşleştirilir." Sütunlar `defs.ts`'deki gibidir (ör. Puantaj: Sicil No, Ad Soyad, Yıl, Ay, Çalışılan Gün, İzin, Devamsızlık, Fazla Mesai (sa), Not).
    - **"Dönem (dosyada ay/yıl sütunu yoksa kullanılır)"**: yalnız `usesPeriod` olan türlerde; Puantaj: "Ay" + "Yıl"; İzin: yalnız "Yıl". Yıl seçenekleri bu yıl+1 … −2; varsayılan bu ay/bu yıl.
    - **"3 · Excel dosyası"**: sürükle-bırak / tıkla alanı, metin "Dosyayı sürükleyin veya seçmek için tıklayın (.xlsx, en fazla 10 MB)" (seçilince dosya adı); `accept=".xlsx,…spreadsheetml.sheet"`. Düğme **"Önizle ve doğrula"** (dosya yoksa ya da işlem sürerken pasif).
    - Hata kutusu (`role="alert"`, kırmızı).
    - Başarı kutusu (`role="status"`): "**{applied}** satır içe aktarıldı{, {failed} satır hatalı olduğu için atlandı}. Dosya işlem kaydına eklendi."
    - Önizleme: kutular "Toplam satır" (mavi), "Aktarılmaya hazır" (yeşil), "Hatalı (atlanacak)" (hata varsa kırmızı, yoksa teal). Bilgi satırı: "`Sayfa: {sayfa adı} · başlık satırı: {n} · eşleşen sütunlar: {…}`" + varsa sarı "yok sayılan: {…}" + kesildiyse sarı "yalnızca ilk 2000 satır işlendi". Hata varsa onay kutusu **"Yalnızca hatalı satırları göster"**. Tablo (en fazla 28rem yükseklik, kaydırmalı, yapışkan başlık): "Satır", "Durum" (hatalı kırmızı `AlertCircle` "Hatalı", uyarılı sarı `AlertTriangle` "Uyarı", hazır yeşil `CheckCircle2` "Hazır"), "Kayıt", "Ayrıntı" (hatalar kırmızı, uyarılar sarı, hatasızsa gri özet). Hatalı satır arka planı açık kırmızı.
    - Düğme "**{ok} satırı içe aktar**" (`ok=0` ise ya da işlem sürerken pasif) + hata varsa "Hatalı {failed} satır aktarılmaz. Dosyayı düzeltip yeniden yükleyebilirsiniz."
  - Kart **"Son aktarımlar"**: `imports.select("id, kind, file_name, status, total_rows, success_rows, error_rows, created_at")` `project_id`, `created_at desc`, **limit 15**. Tablo: "Dosya", "Tür" (tür başlığı ya da ham kod), "Satır", "Aktarılan", "Hatalı" (yoksa "—"), "Durum" (rozet: `completed` → "Tamamlandı" success, `failed` → "Başarısız" danger, diğer → "İşleniyor" warning), "Tarih" (`formatDateTime`). Boş: **"Henüz aktarım yapılmadı"**.
- **Eylemler:**
  - **Önizle ve doğrula** → `POST /api/imports` (multipart: `project_id`, `type`, `mode=preview`, `year`, `month`, `file`). Dosya yoksa istemci hatası "Önce bir Excel dosyası seçin.".
  - **{ok} satırı içe aktar** → `POST /api/imports` `mode=commit`. Başarıda başarı kutusu, önizleme temizlenir, dosya seçici sıfırlanır, `router.refresh()` ile "Son aktarımlar" yenilenir.
  - API hata metinleri (`src/app/api/imports/route.ts`): 403 "Bu işlem için yetkiniz yok." / "`{Tür} içe aktarmak için yetkiniz yok.`"; 400 "Geçersiz proje.", "İçe aktarma türünü seçin.", "Bir Excel dosyası seçin.", "Dosya 10 MB'tan büyük olamaz.", "Yalnızca .xlsx dosyaları desteklenir. Eski .xls veya .csv dosyasını Excel'de 'Farklı kaydet → Excel Çalışma Kitabı (.xlsx)' ile dönüştürün."; 404 "Proje bulunamadı."; motor (`src/lib/import/engine.ts`) hataları: "Başlık satırı tanınamadı. Şablondaki sütun başlıklarını kullanın (örn. …).", "`Zorunlu sütun(lar) eksik: …`", "Başlık satırının altında veri satırı bulunamadı.", ekstre için commit'te "`Ekstrede {n} hatalı satır var. Bakiyenin doğru olması için tüm satırlar geçerli olmalı; dosyayı düzeltip yeniden yükleyin.`"; diğer istisna "Dosya işlenemedi.".
  - Satır bazlı doğrulamalar (motor): personel eşleşmesi (projede aktif görevli personelle Sicil No veya Ad Soyad; "`Sicil no "{x}" bu projede aktif görevli personelle eşleşmedi`", "`"{ad}" adıyla birden fazla personel var; Sicil No ekleyin`", "`"{ad}" bu projede aktif görevli personelle eşleşmedi`", "Sicil No veya Ad Soyad girilmeli"); sayı aralıkları ("`{Etiket} sayı olmalı ("…")`", "`{Etiket} {min}-{max} arasında olmalı ({n})`"); yıl/ay ("Yıl geçersiz (dosyada yıl yoksa ekrandan dönemi seçin)", "Ay geçersiz (…)"); uyarılar ("Hiçbir gün/saat değeri yok; sıfır kaydedilir", "Dosyada aynı personel ve dönem tekrar ediyor; sonraki satır önceki kaydı günceller", "`Kullanılan ({u}) hak + devreden toplamını ({t}) aşıyor`"); personel listesi ("Ad zorunlu", "Soyad zorunlu", e-posta/telefon/işe giriş/TC/IBAN geçersiz, "TC / IBAN girmek için yetkiniz yok" (`personnel.sensitive.read` yoksa), "Dosyada aynı sicil no tekrar ediyor", "`Bu personel "{proje}" projesinde görevli; önce oradan çıkarın`"); ekstre ("Tarih zorunlu", "`Tarih geçersiz (…)`", "`{Etiket} negatif olamaz (…)`", "Borç, Alacak veya Bakiye değerlerinden en az biri gerekli", "`Bakiye sayı olmalı (…)`"); kayıt hatası "`Kaydedilemedi: {hata}`". En fazla 2000 satır işlenir.
  - Commit'te: dosya `documents` deposuna `{projectId}/imports/{uuid}-{slug}.xlsx` olarak kaydedilir; `imports` kaydı `processing` → `completed` (toplam/başarılı/hatalı satır, ilk 200 hata) ya da istisnada `failed`.
- **İndirme/çıktı:** `GET /api/imports/template?type={tür}` → `opsuyon-{tür}-sablon.xlsx` (iki sayfa: başlık satırı + "Açıklama"). Yetkisiz 403 "Yetkisiz"; geçersiz tür 400 "Geçersiz tür".
- **Gezinme:** yok.
- **Özel davranışlar:** Tür, dönem veya dosya değişince önizleme/sonuç/hata temizlenir. Sürükle-bırak desteklenir (ilk dosya alınır). Yükleme süresi sınırı 60 sn (`maxDuration`). `loading.tsx` → `PageSkeleton stats={false} header={false}`.
- **Test senaryoları:**
  - PRJ-107: Müşteri (imports.manage yok) `/projeler/{id}/aktar` → 404; sekme görünmez.
  - PRJ-108: Merkez (imports.manage + tüm yönetim yetkileri) → 4 tür kartı; yalnız `timesheets.manage` varsa yalnız "Puantaj" kartı.
  - PRJ-109: `?tur=ledger` → "Cari hesap ekstresi" seçili; Dönem alanı görünmez.
  - PRJ-110: "Puantaj" seçiliyken Dönem bölümünde Ay ve Yıl; "Yıllık izin bakiyesi"nde yalnız Yıl; "Personel listesi"nde Dönem yok.
  - PRJ-111: "{Tür} şablonunu indir (.xlsx)" → `/api/imports/template?type=…` `opsuyon-{tür}-sablon.xlsx` iner.
  - PRJ-112: "Tanınan sütunlar" açılınca türün sütunları; zorunlular `*` ile.
  - PRJ-113: Dosya seçilmemişken "Önizle ve doğrula" pasif.
  - PRJ-114: `.xls` / `.csv` dosyası → "Yalnızca .xlsx dosyaları desteklenir…" hatası.
  - PRJ-115: 10 MB üstü dosya → "Dosya 10 MB'tan büyük olamaz.".
  - PRJ-116: Başlıkları tanınmayan dosya → "Başlık satırı tanınamadı…".
  - PRJ-117: Geçerli puantaj dosyası önizlemesi → 3 kutu doğru sayılar, sayfa/başlık satırı/eşleşen sütun bilgisi, satır tablosu; hatalı satırlar kırmızı.
  - PRJ-118: Hatalı satır varken "Yalnızca hatalı satırları göster" işaretlenince yalnız hatalı satırlar listelenir.
  - PRJ-119: Önizleme sonrası tür veya dönem değiştirilince önizleme kaybolur.
  - PRJ-120: "{ok} satırı içe aktar" → başarı mesajı "… satır içe aktarıldı, … satır hatalı olduğu için atlandı. Dosya işlem kaydına eklendi."; "Son aktarımlar"da "Tamamlandı" rozetli yeni satır; puantaj sekmesinde kayıtlar görünür.
  - PRJ-121: Tüm satırları hatalı dosyada içe aktar düğmesi "0 satırı içe aktar" ve pasif.
  - PRJ-122: Ekstre dosyasında tek hatalı satır varken commit → "Ekstrede 1 hatalı satır var…" hatası, hiçbir satır kaydedilmez.
  - PRJ-123: Hiç aktarım yapılmamış projede "Henüz aktarım yapılmadı".
  - PRJ-124: Dosyayı alana sürükleyip bırakınca dosya adı görünür.

---

## /projeler/[id]/mesajlar  (`src/app/(app)/projeler/[id]/mesajlar/page.tsx`)
- **Erişim:** Sayfa koşulsuz yönlendirir; düzen (modül `projeler` + proje RLS) aynı istekte çalışır. Hedef sayfanın (`/mesajlar`) kendi erişim kuralları geçerlidir (kapsam dışı).
- **URL parametreleri:** `[id]`.
- **Gösterilen veri:** yok — `redirect("/mesajlar?proje={id}")`.
- **Eylemler:** yok. **İndirme/çıktı:** yok.
- **Gezinme:** `/mesajlar?proje={id}`.
- **Özel davranışlar:** "Yazışma" sekmesi bu adrese gider; kullanıcı Mesajlar ekranına geçer (proje sekmeleri kaybolur). `loading.tsx` mevcut (`PageSkeleton stats={false} header={false}`).
- **Test senaryoları:**
  - PRJ-125: `messages.use` yetkili müşteri "Yazışma" sekmesine tıklar → `/mesajlar?proje={id}` açılır.
  - PRJ-126: `/projeler/{gecersiz}/mesajlar` → 404 veya yönlendirme (bkz. BELIRSIZ; beklenen: kullanıcının görmediği projeye ait içerik gösterilmez).

---

## Düzen: /personel (sekmeli grup) (`src/app/(app)/personel/(sekme)/layout.tsx`)
Bu düzen yalnız `/personel`, `/personel/ozluk`, `/personel/izinler`, `/personel/kiyafet` sayfalarını sarar (kişi detayları `/personel/[id]` ve `/personel/ozluk/[id]` sekmesizdir).
- **Erişim:** Ek kontrol yok (sayfalar yapar).
- **Gösterilen veri:**
  - Başlık **"Personel"**; açıklama etkin yola göre (en uzun eşleşen):
    - `/personel`: "Projelerinizde görevli tüm personel. Kişiye tıklayınca özlük evrakları, eğitimleri, izinleri, kıyafet ve savunmaları tek sayfada açılır."
    - `/personel/ozluk`: "Personel adına tıklayın; evrakları sırayla açılır. Evrak sütunu yüklenen / beklenen evrak türü sayısıdır."
    - `/personel/izinler`: "İşe giriş, hak edilen, kullanılan ve kalan izin. Personel adına tıklayınca izin formları açılır."
    - `/personel/kiyafet`: "Personel adına tıklayınca kıyafet ve ekipman teslim tutanakları açılır."
  - Sekmeler (`sectionPages("personel")`, yalnız müşteri; merkezde boş): "Tüm Personel" (`/personel`, exact; `personnel.read`), "Özlük Evrakları" (`/personel/ozluk`; modül `personel_ozluk` + `personnel.files.read` veya `contracts.read`), "Yıllık İzinler" (`/personel/izinler`; modül `personel_izin` + `leaves.read`), "Kıyafet ve Ekipman" (`/personel/kiyafet`; modül `personel_kiyafet` + `uniform.read`). Sekme çubuğu yalnız **2+** sekme varsa çizilir.
- **Özel davranışlar:** Sekme değişiminde başlık sabit kalır; `(sekme)/loading.tsx` ve alt sekme `loading.tsx` dosyaları `PageSkeleton stats={false} header={false}`.
- **Test senaryoları:** PRS-1…PRS-4 (aşağıda "/personel" bölümünde).

---

## /personel  (`src/app/(app)/personel/(sekme)/page.tsx`)
- **Erişim:** `requireUser()` (oturumsuz → `/`). Merkez → **`/merkez/personel`**. Müşteri `canAnywhere(user,"personnel.read")` değilse: açık modüller sırasıyla `personel_ozluk` → `/personel/ozluk`, `personel_izin` → `/personel/izinler`, `personel_kiyafet` → `/personel/kiyafet` adresinden ilkine yönlendirir (`hat` varsa `?hat=` korunur); hiçbiri açık değilse 404. (Yönlendirmede hedefin yetkisi kontrol edilmez; hedef sayfa gerekirse 404 verir.) Modül kontrolü yoktur.
- **URL parametreleri:**
  - `hat`: hizmet kodu (`personnel_assignments.projects.service_line` eşitliği).
  - `proje`: proje UUID (geçerli UUID değilse yok sayılır).
  - `ad`: ad soyad; `fold` ile küçük harf + Türkçe→ASCII, boşluklara bölünür, en fazla 5 kelime; her kelime `full_name ~* nameRegex(kelime)` (c/g/i/o/s/u harfleri Türkçe karşılıklarıyla eşleşir: "ozturk" → "Öztürk").
  - `sayfa`: 10'ar; veri boş ve sayfa > 1 ise filtreler korunarak sayfa 1'e yönlendirir.
- **Gösterilen veri:**
  - Kaynak: `personnel.select("id, full_name, title, hire_date, personnel_assignments!inner(position, end_date, project_id, projects!inner(name, service_line))", {count:"exact"})` `.is("personnel_assignments.end_date", null)`, `order(full_name).order(id)`; RLS yalnız müşterinin projelerindekileri döndürür. Yalnız aktif ataması olanlar.
  - FilterBar (`action=/personel`): "Hizmet" (Tümü + `getHatOptions()` — müşteri yalnız erişebildiği projelerde bulunan **aktif** hatları görür), "Proje" (yalnız erişilebilir proje sayısı > 1 ise; "Tüm projeler" + ada göre projeler, en fazla 500), "Ad soyad" (metin, "Birkaç harf yazın…").
  - Kart başlığı "`{toplam} personel`", açıklama **"Ayrıntılar için personele tıklayın."**
  - Tablo: "Ad soyad" (bağlantı), "Görev" (atama `position` ?? `title` ?? "—"), "Hizmet" (hat adı; adı yoksa kod; atama yoksa "—"), "Proje" (ad veya "—"), "İşe giriş" (`formatDate` + altında gri kıdem etiketi `tenureLabel`: "`{y} yıl {m} ay`", "1 aydan az", gelecekteyse "henüz başlamadı"), son sütun **"Detay"** bağlantısı (`ChevronRight`).
  - Boş durum: başlık **"Personel bulunamadı"**; açıklama `ad` doluysa **"Aramanıza uyan personel yok."**, `hat` veya `proje` doluysa **"Seçiminize uyan aktif personel yok."**, aksi halde **"Projelerinizde aktif personel yok."**
  - Pagination (`/personel`).
- **Eylemler:** yok.
- **İndirme/çıktı:** yok.
- **Gezinme:** satır/Detay → `/personel/{id}{q}` — `q` = mevcut `hat`, `proje`, `ad`, `sayfa` parametreleri (`personnelListQuery`, `src/app/(app)/personel/list-query.ts`).
- **Özel davranışlar:** Sekmeler düzenden. `loading.tsx` (grup) → `PageSkeleton stats={false} header={false}`.
- **Test senaryoları:**
  - PRS-1: Tüm yetkileri ve modülleri olan müşteri → "Personel" başlığı, 4 sekme ("Tüm Personel" seçili), `/personel` açıklaması.
  - PRS-2: Yalnız `personnel.read` olan müşteride (diğer modüller kapalı) sekme çubuğu görünmez (tek sekme).
  - PRS-3: Sekme "Özlük Evrakları"na geçince başlık sabit kalır, açıklama Özlük açıklamasına döner.
  - PRS-4: Merkez kullanıcısı `/personel/ozluk` açarsa sekme çubuğu görünmez (merkezde sekme listesi boş).
  - PRS-5: Müşteri `/personel` → "{N} personel" kartı, yalnız aktif atamalı personel, ada göre sıralı.
  - PRS-6: Merkez `/personel` → `/merkez/personel` adresine yönlendirilir.
  - PRS-7: `personnel.read` yetkisi olmayan, `personel_ozluk` modülü açık müşteri `/personel?hat=guvenlik` → `/personel/ozluk?hat=guvenlik`.
  - PRS-8: `personnel.read` yok, ozluk kapalı, izin açık → `/personel/izinler`; üçü de kapalı → 404.
  - PRS-9: Oturumsuz → `/`.
  - PRS-10: "Hizmet" seçimi yalnız müşterinin projelerinde bulunan hatları içerir; seçilince yalnız o hattaki personel.
  - PRS-11: Tek projesi olan müşteride "Proje" filtresi görünmez; 2+ projede görünür ve "Tüm projeler" varsayılan.
  - PRS-12: `?proje={uuid}` → yalnız o projedeki personel; `?proje=abc` yok sayılır.
  - PRS-13: "ozturk" araması "Öztürk" adlı kişiyi bulur; "ayse yil" iki kelimenin ikisini de içerenleri bulur.
  - PRS-14: Eşleşmeyen arama → "Personel bulunamadı / Aramanıza uyan personel yok."; yalnız hizmet filtresinde sonuç yoksa "Seçiminize uyan aktif personel yok."; hiç aktif personel yoksa "Projelerinizde aktif personel yok.".
  - PRS-15: İşe giriş 1 yıl 3 ay önce olan personelde "İşe giriş" altında "1 yıl 3 ay"; işe giriş tarihi yoksa "—" ve kıdem satırı yok.
  - PRS-16: 11+ personelde sayfalama; `?sayfa=99` → filtreler korunarak `sayfa` parametresiz adrese yönlendirilir.
  - PRS-17: `?hat=guvenlik&ad=ali&sayfa=2` listesinde bir kişiye tıklanınca `/personel/{id}?hat=guvenlik&ad=ali&sayfa=2` açılır.
  - PRS-18: Ayrılmış (aktif ataması olmayan) personel listede görünmez.

---

## /personel/[id]  (`src/app/(app)/personel/[id]/page.tsx`)
- **Erişim:** `requireUser()`. Merkez → `/merkez/personel/{id}` (id UUID değilse `/merkez/personel`). Müşteride id UUID değilse veya `canAnywhere(user,"personnel.read")` yoksa 404. Personel RLS ile okunamıyorsa 404. Kişisel bilgiler (doğum tarihi, adres, telefon) gösterilmez.
- **URL parametreleri:** `[id]`; `hat`, `proje`, `ad`, `sayfa` yalnızca geri bağlantıya taşınır.
- **Gösterilen veri:**
  - Kaynak: `personnel.select("id, full_name, title, hire_date, personnel_assignments(position, start_date, end_date, projects(name, service_line))")`. Aktif atama = `end_date` boş ve projesi görünen; yoksa `start_date` en yeni atama.
  - Başlık: eyebrow "‹ **Personel**" → `/personel{q}`; başlık ad soyad; açıklama "`{görev} · {hizmet} · {proje}`" (boşlar atlanır).
  - Bilgi kartı (6 alan): "Görev" (atama `position` ?? `title` ?? "—"), "Hizmet" (hat adı/kod/"—"), "Proje", "Durum" (aktif atama varsa **"Aktif"** yeşil, yoksa **"Ayrıldı"** gri), "İşe giriş" (`formatDate`), "Çalışma süresi" (`tenureLabel` ?? "—").
  - **Personel hesabı** kartı (`PersonnelAccountCard`, `src/components/personnel-account.tsx`): yalnız `canManage` **veya** hesap varsa. Veri `loadPersonnelAccount` (`src/lib/personnel-account.ts`): `rpc personnel_accounts(p_ids)`; müşteride `canManage` = personelin **aktif** görevli olduğu projede `personnel.accounts` yetkisi.
    - Başlık "Personel hesabı", açıklama "Personel kendi telefonundan giriş yapar: kendisine atanan görevleri görür, kabul eder ya da sorun bildirir; onaylanan bordrolarını görür."; rozet: kapalı → "Kapalı" (neutral), `must_change_password` → "İlk giriş bekleniyor" (warning), diğer → "Aktif" (success).
    - Hesap varsa: "Kullanıcı adı" (mono), "Son giriş" (tarih-saat, `Europe/Istanbul`; yoksa "Henüz giriş yapmadı"), "Giriş adresi" (`PERSONNEL_LOGIN_URL` = `{SITE_URL}/giris`, `https://` olmadan).
    - Hesap yoksa: ayrılmışsa "Ayrılmış personele hesap açılmaz.", değilse "Bu personelin henüz hesabı yok."; yönetemiyorsa ve ayrılmamışsa ek not "Hesabı merkez ya da yetkili site müdürü açar."
  - Bölümler (her biri modül açık **ve** yetki varsa):
    - **Özlük Evrakları** (`personel_ozluk` + `personnel.files.read` veya `contracts.read`), tam genişlik: açıklama "`{yüklü} / {toplam} evrak türü yüklü`" (izinli tür yoksa "Hesabınızın özlük evraklarını görme yetkisi yok."); sağda "Evrakları aç ›" → `/personel/ozluk/{id}` (yalnız izinli tür varsa). Liste: `FILE_SECTIONS` içindeki zorunlu (isteğe bağlı "Diğer Özlük Evrakları" hariç) ve kullanıcının kategori yetkisi olan türler (Personel İş Sözleşmesi, İSG Evrakları, Nüfus Cüzdanı / Güvenlik Kimliği, İkametgah, Adli Sicil Kaydı, Sağlık Raporu, Fazla Çalışma / Gece Çalışma / Yıllık İzin / Transfer Muvaffakatnamesi); yüklüyse yeşil daire + `Check`, değilse gri + `Minus` ve gri metin; ekran okuyucu "yüklü"/"yüklenmemiş".
    - **Yıllık İzin {yıl}** (`personel_izin` + `leaves.read`): kaynak `leave_balances` (bu yıl) ve `leave_records` (başlangıcı bu yıl, azalan). Kullanılan = `used_days` + bu yılın bakiyeden düşen kayıtları (yalnız `yillik`), Kalan = `remaining_days` − aynı toplam, Hak edilen = `entitled_days + carried_days`. Açıklama bakiye varsa "Yalnızca yıllık izin bakiyeden düşer; babalık, evlilik gibi yasal izinler düşmez.", yoksa "Bu yıl için izin bakiyesi henüz girilmemiş.". İstatistikler "Hak edilen", "Kullanılan", "Kalan" ("`{n} gün`"; kalan kalın, < 0 kırmızı). Kayıt tablosu "İzin türü" (etiket; düşmeyenlerde gri "Yıllık izinden düşmez"), "Tarih" (`başlangıç – bitiş`, aynı günse tek tarih), "Gün". İzin formları (kategori `yillik_izin`) listesi; başlık "İzin formları" (belge varsa); boş: kayıt veya bakiye varsa "İmzalı izin formu yüklenmemiş.", ikisi de yoksa "İzin kaydı ve izin formu yok."
    - **Eğitimler** (`personel_egitim` + `trainings.read`): açıklama "`{n} belge`"; belge varsa sağda "Eğitim sayfası ›" → `/egitimler/{id}`; boş "Bu personel için yüklenmiş eğitim belgesi yok."
    - **Kıyafet ve Ekipman** (`personel_kiyafet` + `uniform.read`): kategori `kiyafet_ekipman`; boş "Kıyafet ve ekipman teslim tutanağı yüklenmemiş."
    - **Savunmalar ve İhtarlar** (`personel_savunma` + `defenses.read`): kategoriler `savunma`, `ihtar`; boş "Savunma tutanağı veya ihtar yok."
    - Belge listeleri: başlık + yükleme tarihi + `DownloadLink` ("PDF indir" + "Görüntüle"). Belgeler tek sorguda (`documents … personnel_id=id, category_code in (…)`, `created_at desc`, limit 500), RLS süzülür.
- **Eylemler:** (yalnız Personel hesabı kartında, `canManage` iken; işlemler `src/app/actions/personnel-accounts.ts`)
  - **"Hesap aç"** (hesap yok ve ayrılmamış) → `createPersonnelAccount(personnelId)`; onay yok. Başarı: yeşil kutu "Hesap açıldı. Bilgileri personele iletin; ilk girişte kendi parolasını belirleyecek." + "Kullanıcı adı" (addan üretilir, ör. `mehmet.kaya`, çakışmada sayı eklenir) ve "Geçici parola" (4 harf + 4 rakam) + "Parola yalnızca şimdi gösterilir. Kaybolursa “Parolayı sıfırla” ile yenisini oluşturun." + **"WhatsApp’ta gönder"** (`https://wa.me/?text=…`, yeni sekme) + **"Mesajı kopyala"** (panoya; sonra "Kopyalandı"). Mesaj metni: "Merhaba {Ad}, OPSUYON personel hesabınız açıldı.\nKullanıcı adı: …\nGeçici parola: …\nGiriş: {loginUrl}\nİlk girişte kendi parolanızı belirleyeceksiniz. Görevlerinizi ve bordrolarınızı buradan görebilirsiniz." Hatalar: "Geçersiz istek.", "Personel bulunamadı.", "Bu personel için hesap açma yetkiniz yok.", "Ayrılmış personele hesap açılamaz.", "Bu personelin zaten bir hesabı var.", "Hesap oluşturulamadı.".
  - **"Parolayı sıfırla"** (hesap varsa; hesap kapalıysa pasif) → onay (warning) başlık "`{Ad} için yeni geçici parola oluşturulsun mu?`", açıklama "Eski parola hemen geçersiz olur. Personel yeni geçici parolayla girip kendi parolasını belirler.", onay "Parolayı sıfırla" → `resetPersonnelPassword`. Başarı "Yeni geçici parola oluşturuldu. Personel girişte kendi parolasını belirleyecek." + kimlik kutusu (yukarıdaki gibi). Hatalar: "Bu personelin parolasını sıfırlama yetkiniz yok.", "Bu personelin hesabı yok.", "Parola sıfırlanamadı.".
  - **"Hesabı kapat"** (hesap aktifken) → onay (warning) başlık "`{Ad} hesabı kapatılsın mı?`", açıklama "Personel artık giriş yapamaz; görev ve bordro kayıtları silinmez. Hesabı istediğiniz zaman yeniden açabilirsiniz.", onay "Hesabı kapat" → `setPersonnelAccountActive(id,false)`; başarı "Hesap kapatıldı; personel artık giriş yapamaz." (Auth tarafında da yasaklanır).
  - **"Hesabı yeniden aç"** (hesap kapalı ve personel ayrılmamış) → onaysız `setPersonnelAccountActive(id,true)`; başarı "Hesap yeniden açıldı."; hata "Ayrılmış personelin hesabı açılamaz.", "Bu personelin hesabını değiştirme yetkiniz yok.", "İşlem yapılamadı.".
  - İşlem sürerken tüm düğmeler pasif ve dönen ikon. İşlemler `/personel/{id}`, `/merkez/personel/{id}`, `/is-planlama` yollarını yeniler.
- **İndirme/çıktı:** `GET /api/documents/{docId}` ("PDF indir"), `GET /api/documents/{docId}/view` ("Görüntüle").
- **Gezinme:** "‹ Personel" → `/personel{q}`; "Evrakları aç" → `/personel/ozluk/{id}` (liste parametreleri taşınmaz); "Eğitim sayfası" → `/egitimler/{id}`; WhatsApp dış bağlantısı.
- **Özel davranışlar:** Bu sayfa yıllık izin bakiyelerini otomatik eşitlemez (`/personel/izinler` eşitler) — bkz. BELIRSIZ. `loading.tsx` → `PageSkeleton stats={false}` (başlık iskeletli).
- **Test senaryoları:**
  - PRS-19: Müşteri listeden bir personeli açar → başlıkta ad, açıklamada "görev · hizmet · proje", bilgi kartında 6 alan; "Durum" yeşil "Aktif".
  - PRS-20: Merkez `/personel/{id}` → `/merkez/personel/{id}`; `/personel/abc` (merkez) → `/merkez/personel`.
  - PRS-21: Müşteri `/personel/abc` → 404; `personnel.read` yetkisiz müşteri → 404; başka firmanın personeli (RLS) → 404.
  - PRS-22: Ayrılmış personelde "Durum" gri "Ayrıldı", bilgiler son atamadan gelir.
  - PRS-23: "‹ Personel" bağlantısı liste filtreleri ve sayfasıyla `/personel?…` adresine döner.
  - PRS-24: `personel_egitim` modülü kapalıysa "Eğitimler" kartı yok; açık ama `trainings.read` yoksa yine yok (her bölüm için aynı kural: Özlük, Yıllık İzin, Kıyafet, Savunmalar).
  - PRS-25: Özlük kartı "5 / 10 evrak türü yüklü" gibi sayı; yüklü türler yeşil onay, eksikler gri eksi; "Evrakları aç" → `/personel/ozluk/{id}`.
  - PRS-26: Özlük kategorilerinden hiçbirine yetkisi olmayan kullanıcıda açıklama "Hesabınızın özlük evraklarını görme yetkisi yok." ve bağlantı yok.
  - PRS-27: Yıllık izin bakiyesi olmayan personelde "Bu yıl için izin bakiyesi henüz girilmemiş." ve (kayıt/form yoksa) "İzin kaydı ve izin formu yok.".
  - PRS-28: Bakiye 14 hak, 0 devir, 2 kullanılan + bu yıl 3 günlük `yillik` kaydı → Hak edilen "14 gün", Kullanılan "5 gün", Kalan = remaining_days − 3; kalan < 0 ise kırmızı.
  - PRS-29: `babalik` kaydı tabloda "Babalık İzni" + "Yıllık izinden düşmez" ile görünür ve bakiyeden düşülmez.
  - PRS-30: Tek günlük izinde "Tarih" tek tarih; çok günlükte "GG.AA.YYYY – GG.AA.YYYY".
  - PRS-31: Eğitim belgesi olan personelde "Eğitimler" açıklaması "2 belge" ve "Eğitim sayfası" → `/egitimler/{id}`; belgesi yoksa bağlantı yok ve boş metin.
  - PRS-32: Belge satırında "PDF indir" dosyayı indirir, "Görüntüle" alttaki görüntüleyicide açar.
  - PRS-33: Hesabı olmayan, `personnel.accounts` yetkisi olmayan müşteri → "Personel hesabı" kartı görünmez.
  - PRS-34: Aktif projesinde `personnel.accounts` yetkili müşteri → kart görünür, "Bu personelin henüz hesabı yok." + "Hesap aç".
  - PRS-35: "Hesap aç" → kullanıcı adı ve geçici parola kutusu, rozet "İlk giriş bekleniyor", "WhatsApp’ta gönder" doğru metinle wa.me açar, "Mesajı kopyala" → "Kopyalandı".
  - PRS-36: "Parolayı sıfırla" → onay penceresi; "Vazgeç" değişiklik yapmaz; onay → yeni geçici parola gösterilir.
  - PRS-37: "Hesabı kapat" onayı → "Hesap kapatıldı; personel artık giriş yapamaz.", rozet "Kapalı", "Parolayı sıfırla" pasif, "Hesabı yeniden aç" görünür; ona tıklanınca "Hesap yeniden açıldı.".
  - PRS-38: Ayrılmış personelde hesap yoksa "Ayrılmış personele hesap açılmaz." ve "Hesap aç" düğmesi yok; hesap kapalıysa "Hesabı yeniden aç" yok.
  - PRS-39: Hesabı olan fakat yöneticisi olmayan kullanıcı kartı yalnız bilgi olarak görür (düğme yok).

---

## /personel/ozluk  (`src/app/(app)/personel/(sekme)/ozluk/page.tsx`)
- **Erişim:** `requireModule("personel_ozluk")` (oturumsuz → `/`; müşteride modül kapalı → 404; merkez geçer). Kullanıcı yoksa veya `canAnywhere` `personnel.files.read` / `contracts.read` ikisi de yoksa 404. Merkez de erişebilir (yetkisi varsa; sekmesiz).
- **URL parametreleri:**
  - `personel` (eski adres): geçerli UUID ise `/personel/ozluk/{uuid}` (+ varsa `?hat=`) adresine yönlendirir.
  - `hat`, `ad` (`/personel` ile aynı `nameRegex` araması, en fazla 5 kelime), `sayfa` (boş sayfa > 1 ise 1'e yönlendirme). `proje` filtresi yoktur.
- **Gösterilen veri:** (`PersonnelFileList`, `src/components/personnel-file.tsx`, `headless`, ekran `OZLUK_SCREEN`)
  - Kaynak: aktif atamalı personel (`personnel … personnel_assignments!inner(end_date, projects!inner(name, service_line))`, `end_date IS NULL`), ada göre.
  - FilterBar (`/personel/ozluk`): "Hizmet" (Tümü + `getHatOptions`), "Ad soyad" ("Birkaç harf yazın…").
  - Kart "`{toplam} personel`", açıklama **"Evrakları görmek için personele tıklayın."**
  - Tablo: "Ad soyad" (bağlantı), "Görev" (personel `title` ?? "—"), "Hizmet", "Proje", "Evrak" (sayısal: "`{yüklü tür sayısı} / {beklenen}`"; beklenen = kullanıcının yetkili olduğu zorunlu tür sayısı; tamamsa kalın yeşil, 0 ise gri; beklenen 0 ise "—"), "Detay ›".
  - Sayım: bu sayfadaki personelin belgeleri (`documents … personnel_id in, category_code in izinli`, limit 1000), tür başına tekil.
  - Boş durum **"Personel bulunamadı"**; açıklama `ad` → "Aramanıza uyan personel yok.", `hat` → "Seçtiğiniz hizmette aktif personel yok.", aksi → "Aktif personel yok."
  - Pagination (`/personel/ozluk`).
- **Eylemler:** yok. **İndirme/çıktı:** yok.
- **Gezinme:** satır/Detay → `/personel/ozluk/{id}{q}` (`q` = `hat`, `ad`, `sayfa`).
- **Özel davranışlar:** `loading.tsx` → `PageSkeleton stats={false} header={false}`.
- **Test senaryoları:**
  - PRS-40: `personnel.files.read` yetkili müşteri → liste, "Evrak" sütununda "x / y".
  - PRS-41: `personel_ozluk` modülü kapalı müşteri → 404; modül açık ama iki yetki de yok → 404.
  - PRS-42: Yalnız `contracts.read` yetkili kullanıcı da sayfayı açabilir; "Evrak" beklenen sayısı yalnız yetkili türleri sayar (ör. "1 / 1").
  - PRS-43: Tüm zorunlu türleri yüklü personelde "Evrak" kalın yeşil; hiç evrakı olmayan gri "0 / y".
  - PRS-44: `?personel={uuid}&hat=temizlik` → `/personel/ozluk/{uuid}?hat=temizlik`.
  - PRS-45: Hizmet filtresi ve ad araması `/personel` ile aynı şekilde çalışır; boş durum metinleri yukarıdaki gibi.
  - PRS-46: Detay bağlantısı liste parametrelerini (`hat`, `ad`, `sayfa`) taşır.

---

## /personel/ozluk/[id]  (`src/app/(app)/personel/ozluk/[id]/page.tsx`)
- **Erişim:** `/personel/ozluk` ile aynı (`requireModule("personel_ozluk")` + `personnel.files.read` veya `contracts.read`, yoksa 404). id UUID değilse 404; personel RLS ile görünmüyorsa 404. Merkez yönlendirilmez. Sekmeli grubun dışında (sekme yok, "Personel" bölüm başlığı yok).
- **URL parametreleri:** `[id]`; `hat`, `ad`, `sayfa` yalnız geri bağlantıya taşınır.
- **Gösterilen veri:** (`PersonnelFileDetail`, checklist modu)
  - Başlık: eyebrow "‹ **Özlük Evrakları**" → `/personel/ozluk{q}`; başlık ad soyad; açıklama "`{ünvan} · {hizmet} · {aktif proje}`" (hizmet aktif projeden, yoksa personelin `service_line` alanından).
  - Kart **"Özlük Evrakları"**, açıklama "`{yüklü} / {zorunlu} evrak türü yüklü · yeşil satır yüklenmiş, kırmızı satır eksik evraktır · PDF indirebilir veya Görüntüle ile altta açabilirsiniz.`"
  - Tablo: "Sıra", "Evrak türü", "Personel adı", "Evrakın adı", (işlem). Sıra `FILE_SECTIONS`:
    1 Personel İş Sözleşmesi (`sozlesme`), 2 İSG Evrakları (`isg_evraklari`), 3 Nüfus Cüzdanı / Güvenlik Kimliği (`nufus_kimlik`), 4 İkametgah (`ikametgah`), 5 Adli Sicil Kaydı (`adli_sicil`), 6 Sağlık Raporu (`saglik_raporu`), 7 Onam Formları (grup başlığı satırı, gri) → 7-1 Fazla Çalışma Muvaffakatnamesi, 7-2 Gece Çalışma Muvaffakatnamesi, 7-3 Yıllık İzin Muvaffakatnamesi, 7-4 Transfer Muvaffakatnamesi; 8 Diğer Özlük Evrakları (`ozluk`, isteğe bağlı — yalnız belge varsa).
    - Yetkisiz türler hiç gösterilmez; grubun tüm çocukları yetkisizse grup başlığı da gösterilmez.
    - Eksik tür: kırmızı arka plan + sol kırmızı çizgi, "Evrakın adı" sütununda kırmızı **"Yüklenmemiş"**.
    - Yüklü tür: her belge için bir satır, yeşil arka plan + sol yeşil çizgi; sıra no ve tür adı yalnız ilk satırda; "Evrakın adı": başlık + "`{dosya adı} · {yükleme tarihi}`"; işlem `DownloadLink` ("PDF indir" + "Görüntüle"). Belgeler `created_at desc`, limit 500.
  - Boş durum (izinli tür yok): **"Görüntülenecek evrak türü yok"** / **"Hesabınızın özlük evraklarını görme yetkisi yok."**
- **Eylemler:** yok.
- **İndirme/çıktı:** `/api/documents/{docId}`, `/api/documents/{docId}/view`.
- **Gezinme:** "‹ Özlük Evrakları" → `/personel/ozluk{q}`.
- **Özel davranışlar:** `loading.tsx` → `PageSkeleton stats={false}`.
- **Test senaryoları:**
  - PRS-47: Yetkili müşteri detayı açar → sıralı evrak tablosu; yüklü satırlar yeşil, eksikler kırmızı "Yüklenmemiş".
  - PRS-48: Bir türde 2 belge → iki yeşil satır, sıra ve tür adı yalnız ilkinde.
  - PRS-49: "Diğer Özlük Evrakları" belgesi yoksa satır görünmez; varsa görünür ve "x / y" sayımına girmez.
  - PRS-50: Yalnız `contracts.read` yetkili kullanıcı yalnız "1 Personel İş Sözleşmesi" satırını görür; "7 Onam Formları" grubu görünmez.
  - PRS-51: `/personel/ozluk/abc` → 404; RLS'le görünmeyen personel → 404; modül kapalı → 404.
  - PRS-52: Geri bağlantı listeden gelen `hat`/`ad`/`sayfa` ile `/personel/ozluk?…` adresine döner.
  - PRS-53: "PDF indir" ve "Görüntüle" çalışır (görüntüleyici sayfa altında).

---

## /personel/izinler  (`src/app/(app)/personel/(sekme)/izinler/page.tsx`)
- **Erişim:** `requireAccess("personel_izin", "leaves.read")` — oturumsuz `/`; müşteride modül kapalı 404; `leaves.read` hiçbir yerde yoksa 404 (merkez dahil; merkez modül kontrolünden muaf).
- **URL parametreleri:** `hat` (atamanın proje hattı), `ad` (bellek içi arama: `matches` — Türkçe harf duyarsız, her kelime adın içinde geçmeli), `sayfa` (bellek içi; aralık dışıysa son sayfaya **kırpılır**, yönlendirme yok).
- **Gösterilen veri:** (`PersonnelDocs`, `src/components/personnel-docs.tsx`, `categories=["yillik_izin"]`, `mode="expand"`, `leave`, `nameFilter`, `headless`)
  - Kaynak: `personnel_assignments.select("personnel(id, full_name, title, hire_date), projects!inner(name, service_line)").is("end_date", null).limit(2000)` (+ `projects.service_line = hat`); kişi başına tekilleştirilir (hatlar/projeler birleştirilir); ada göre Türkçe sıralı.
  - **Yan etki:** her açılışta `syncLeaveBalances()` (`src/lib/leave-balance.ts`) yönetici anahtarıyla çalışır: ayrılmamış ve işe giriş tarihi olan tüm personelin bu yılki otomatik bakiyesini yasal hakka göre oluşturur/günceller (elle girilmiş `metadata.manual=true` satırlara dokunmaz).
  - Bu sayfadaki kişiler için: `leave_balances` (bu yıl), `leave_records` (`leave_type="yillik"`, başlangıcı bu yıl) ve `documents` (`yillik_izin`, `created_at desc`), 100'lük parçalarla.
  - FilterBar (`/personel/izinler`): "Hizmet" (Tümü + `getHatOptions`), "Personel adı" ("Birkaç harf yazın…").
  - Kart "`{n} personel`", açıklama **"Belgeleri görmek için personel adına tıklayın."**
  - Satırlar `<details>` (açılır/kapanır): özet satırı ad (kalın) + "`{ünvan} · {hatlar}`"; geniş ekranda "İşe giriş", "Hak edilen", "Kullanılan", "Kalan" (kalın; < 0 kırmızı); değerler "`{n} gün`" ya da bakiye yoksa "—"; sağda açılınca dönen `ChevronDown`. Hesap: Hak edilen = `entitled+carried`, Kullanılan = `used_days` + bu yıl `yillik` kayıt günleri, Kalan = `remaining_days` − aynı toplam.
  - Açılan bölüm: dar ekranda 4 alanlık tanım listesi; belgeler (başlık + "`{dosya adı} · {tarih}`" + `DownloadLink`), yoksa "Bu personel için yüklenmiş belge yok."
  - Boş durum **"Personel bulunamadı"**; açıklama `ad` → "Aramanıza uyan personel yok.", aksi → "Seçtiğiniz hizmet için aktif personel yok."
  - Pagination (toplam = süzülmüş kişi sayısı).
- **Eylemler:** yok (görüntüleme). **İndirme/çıktı:** `/api/documents/{id}` ve `/view`.
- **Gezinme:** yok (kişi detayına bağlantı yok).
- **Özel davranışlar:** Satır açma tamamen istemci tarafı (`details`). `loading.tsx` → `PageSkeleton stats={false} header={false}`.
- **Test senaryoları:**
  - PRS-54: `leaves.read` yetkili müşteri (modül açık) → "{n} personel" listesi, her satırda işe giriş ve bakiye sayıları.
  - PRS-55: Modül `personel_izin` kapalı → 404; `leaves.read` yok → 404.
  - PRS-56: Satıra tıklanınca izin formları açılır; ikinci tıklamada kapanır; formu olmayan kişide "Bu personel için yüklenmiş belge yok.".
  - PRS-57: Bakiye satırı olmayan kişide sayılar "—".
  - PRS-58: Kalan < 0 kırmızı.
  - PRS-59: "Personel adı" "ozt" → "Öztürk" bulunur; eşleşmeyen → "Aramanıza uyan personel yok.".
  - PRS-60: Hizmet filtresi sonuçsuz → "Seçtiğiniz hizmet için aktif personel yok.".
  - PRS-61: `?sayfa=99` → yönlendirme olmadan son sayfa içeriği gösterilir.
  - PRS-62: İşe giriş tarihi 1 yılı doldurmuş, bakiye satırı olmayan personel için sayfa açılınca otomatik bakiye oluşur ve "Hak edilen" yasal günü (ör. "14 gün") gösterir.
  - PRS-63: Elle girilmiş (Projeler › Yıllık izin formu) bakiye sayfa açılınca değişmez.

---

## /personel/kiyafet  (`src/app/(app)/personel/(sekme)/kiyafet/page.tsx`)
- **Erişim:** `requireAccess("personel_kiyafet", "uniform.read")` (oturumsuz `/`, modül kapalı 404, yetki yok 404).
- **URL parametreleri:** `hat`, `ad`, `sayfa` (/personel/izinler ile aynı kurallar).
- **Gösterilen veri:** `PersonnelDocs` (`categories=["kiyafet_ekipman"]`, `mode="expand"`, `nameFilter`, `headless`, `leave=false`; bakiye eşitlemesi yok):
  - FilterBar "Hizmet", "Personel adı".
  - Kart "`{n} personel`", "Belgeleri görmek için personel adına tıklayın."
  - Özet satırı: ad + "`{ünvan} · {hatlar}`", geniş ekranda "`{n} belge`", `ChevronDown`. Açılınca teslim tutanakları (`DownloadLink`) ya da "Bu personel için yüklenmiş belge yok."
  - Boş durumlar /personel/izinler ile aynı.
- **Eylemler:** yok. **İndirme/çıktı:** `/api/documents/{id}`, `/view`.
- **Gezinme:** yok.
- **Özel davranışlar:** `loading.tsx` → `PageSkeleton stats={false} header={false}`.
- **Test senaryoları:**
  - PRS-64: `uniform.read` yetkili müşteri → liste, her satırda "{n} belge".
  - PRS-65: Modül kapalı veya yetki yok → 404.
  - PRS-66: Satır açılınca kıyafet/ekipman tutanakları "PDF indir" + "Görüntüle" ile listelenir.
  - PRS-67: Hizmet + ad filtreleri ve boş durum metinleri çalışır.

---

## /personel/sozlesmeler  (`src/app/(app)/personel/sozlesmeler/page.tsx`)
- **Erişim:** Sayfanın kendi kontrolü yok (uygulama kabuğu: oturumsuz → `/`, personel hesabı → `/gorevlerim`). Hedef sayfanın kuralları geçerli.
- **URL parametreleri:** `hat` (dolu dize ise korunur).
- **Gösterilen veri:** yok — `redirect("/personel/ozluk")` veya `redirect("/personel/ozluk?hat={hat}")` (sözleşmeler artık Özlük Evrakları altında, 1. sırada).
- **Eylemler / İndirme:** yok.
- **Gezinme:** `/personel/ozluk[?hat=…]`.
- **Özel davranışlar:** `loading.tsx` → `PageSkeleton stats={false}`.
- **Test senaryoları:**
  - PRS-68: `/personel/sozlesmeler` → `/personel/ozluk`.
  - PRS-69: `/personel/sozlesmeler?hat=guvenlik` → `/personel/ozluk?hat=guvenlik`.

---

## /personel/bordrolar  (`src/app/(app)/personel/bordrolar/page.tsx`)
- **Erişim:** Kendi kontrolü yok (kabuk kuralları).
- **URL parametreleri:** yok (parametreler taşınmaz).
- **Gösterilen veri:** yok — `redirect("/bordrolar")`.
- **Gezinme:** `/bordrolar`.
- **Özel davranışlar:** `loading.tsx` → `PageSkeleton stats={false}`.
- **Test senaryoları:**
  - PRS-70: `/personel/bordrolar` → `/bordrolar`.
  - PRS-71: `/personel/bordrolar?hat=x` → `/bordrolar` (parametre düşer).

---

## /personel/savunmalar  (`src/app/(app)/personel/savunmalar/page.tsx`)
- **Erişim:** Kendi kontrolü yok (kabuk kuralları).
- **URL parametreleri:** yok (taşınmaz).
- **Gösterilen veri:** yok — `redirect("/savunmalar")`.
- **Gezinme:** `/savunmalar`.
- **Özel davranışlar:** `loading.tsx` → `PageSkeleton stats={false}`.
- **Test senaryoları:**
  - PRS-72: `/personel/savunmalar` → `/savunmalar`.
  - PRS-73: Oturumsuz kullanıcı `/personel/savunmalar` → sonuçta `/` (giriş) adresinde kalır.

---

## Özet

- **Sayfa sayısı:** 18 `page.tsx` (Projeler: 9 — `/projeler`, `/projeler/[id]`, `/personel`, `/puantaj`, `/izinler`, `/belgeler`, `/finans`, `/aktar`, `/mesajlar`; Personel: 9 — `/personel`, `/personel/[id]`, `/personel/ozluk`, `/personel/ozluk/[id]`, `/personel/izinler`, `/personel/kiyafet`, `/personel/sozlesmeler`, `/personel/bordrolar`, `/personel/savunmalar`). Ek: 2 `layout.tsx` (`projeler/[id]`, `personel/(sekme)`), 18 `loading.tsx`, 0 `error.tsx`.
- **Toplam test senaryosu:** 199 (PRJ-1 … PRJ-126 = 126; PRS-1 … PRS-73 = 73).
- **Kullanılan sunucu işlemleri (server actions):**
  - `src/app/actions/projects.ts`: `updateProject`
  - `src/app/actions/personnel.ts`: `assignPersonnel`, `endAssignment`, `upsertTimesheet`, `upsertLeaveBalance`
  - `src/app/actions/documents.ts`: `prepareUpload`, `registerDocument`, `setDocumentVisibility`, `deleteDocument`
  - `src/app/actions/ledger.ts`: `deleteLedgerStatement`
  - `src/app/actions/personnel-accounts.ts`: `createPersonnelAccount`, `resetPersonnelPassword`, `setPersonnelAccountActive`
- **Kullanılan API rotaları:**
  - `POST /api/imports` (multipart: `project_id`, `type`, `mode=preview|commit`, `year`, `month`, `file`)
  - `GET /api/imports/template?type={timesheet|leave|personnel|ledger}`
  - `GET /api/documents/{id}` (imzalı indirme yönlendirmesi)
  - `GET /api/documents/{id}/view` (satır içi önizleme; isteğe bağlı `?ham`)
  - Doğrudan Supabase Storage imzalı yükleme adresine `PUT` (belge yükleme, `prepareUpload` sonrası)
- **Kullanılan Supabase RPC / tablolar (özet):** `rpc my_global_permissions`, `rpc my_permission_union`, `rpc my_project_permissions`, `rpc account_statement`, `rpc personnel_accounts`; tablolar `projects`, `organizations`, `service_lines`, `app_modules`, `personnel`, `personnel_assignments`, `timesheets`, `leave_balances`, `leave_records`, `documents`, `document_categories`, `ledger_statements`, `imports`, `profiles`, `personnel_personal` (eşitlemede).

### BELIRSIZ
1. BELIRSIZ — `/projeler/[id]/puantaj` (`ay`, `yil`) ve `/projeler/[id]/izinler` (`yil`) parametreleri doğrulanmıyor: `?ay=13` başlıkta "undefined 2026 puantajı", `?yil=abc` NaN sorgusu üretir. Expo'da bu hatalı davranış korunmalı mı yoksa geçerli aralığa mı kısıtlanmalı karar verilmeli.
2. BELIRSIZ — Belge yükleme formunda "Personel" alanı yıldızlı (zorunlu görünür) ama `documentSchema.personnel_id` zorunlu değil; boş gönderimin DB kısıtıyla reddedilip reddedilmediği kodda görülmüyor.
3. BELIRSIZ — Belge yükleme formu başarıyla sıfırlandığında RHF `category_code` ilk kategoriye döner, fakat koşullu alanları yöneten `category` durumu son seçimde kalır; ekranda görünen alanlar ile seçili kategori uyuşmayabilir (mevcut hata mı, korunacak davranış mı).
4. BELIRSIZ — `/projeler/[id]/belgeler` satır silme (çöp kutusu) onay penceresi olmadan siler; diğer ekranlardaki `DeleteDocButton` onay ister. Bilinçli mi değil mi belirsiz.
5. BELIRSIZ — `formatDateTime` saat dilimi belirtmiyor; sunucu (Vercel, muhtemelen UTC) çiziminde "Son aktarımlar" ve "Cari hesap" yükleme saatleri Türkiye saatinden farklı görünebilir. Expo'da hangi saat diliminin esas alınacağı netleştirilmeli.
6. BELIRSIZ — Aynı personele ikinci aktif atama denendiğinde DB'nin döndüğü hata kodu/mesajı (tekil kısıt 23505 → "Bu kayıt zaten mevcut." varsayıldı); aday listesi bunu engellediği için arayüzden normalde tetiklenmez.
7. BELIRSIZ — `leave_balances.remaining_days` değerinin DB'de nasıl hesaplandığı (üretilmiş sütun/tetikleyici) kod tarafında görülmüyor.
8. BELIRSIZ — `/personel/[id]` yıllık izin kartı `syncLeaveBalances` çağırmaz; `/personel/izinler` çağırır. Önce detay açılırsa bakiye eski/eksik görünebilir. Expo'nun bu sırayı birebir mi taklit edeceği belirsiz.
9. BELIRSIZ — `/projeler/[id]/mesajlar` için düzendeki `getProjectContext` 404'ü ile sayfanın `redirect` çağrısından hangisinin önce sonuçlandığı (görülemeyen/geçersiz proje id'sinde 404 mü yönlendirme mi) Next.js çizim sırasına bağlı.
10. BELIRSIZ — RLS kuralları ilk migration'lardan okundu (`projects_read`, `can_read_document`, `has_project_permission`); sonraki migration'larda değiştirilmiş olabilirler. Kapalı proje/askıya alınmış firma için müşteri erişiminin son hali canlı DB'de doğrulanmalı.
11. BELIRSIZ — `/projeler` sayfası `projects.read` kontrolü yapmaz (yalnız modül); yetkisi olmayan müşteri doğrudan adresle açarsa RLS nedeniyle boş durum görür (404 değil). Bunun istenen davranış olduğu varsayıldı.
12. BELIRSIZ — `/projeler/[id]/aktar` sayfası proje bazlı `can(ctx,…)` ile, API ise global `hasPermission` ile denetler; proje bazlı yetkisi olup global yetkisi olmayan bir merkez rolünde sayfa açılır ama API 403 döner (pratikte merkez yetkileri global olduğundan oluşmaz).
13. BELIRSIZ — `import engine` içindeki satır özet (`summary`) ve `title` metinlerinin tam biçimleri (tür başına) bu envantere birebir alınmadı; `src/lib/import/engine.ts` referans alınmalı.
