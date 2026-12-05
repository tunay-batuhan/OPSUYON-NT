# Merkez paneli (/merkez/*) — özellik eşliği envanteri

Kaynak: `src/app/(app)/merkez/**` (31 `page.tsx`, 8 `layout.tsx`, 31 `loading.tsx`, `error.tsx` yok) ve içe aktarılan
`src/components`, `src/lib`, `src/app/actions`, `src/app/api` dosyaları. Kod durumu: `main` @ 01e6771.
Bu dosya Expo (web + iOS + Android) yeniden yazımının kabul listesidir; arayüz metinleri birebir (Türkçe) alıntılanmıştır.

---

## 0. Ortak kurallar (tüm merkez sayfaları için geçerli)

### 0.1 Kimlik ve yetki zinciri
- **Proxy (`src/proxy.ts`)**: `/merkez…` korumalı yol. Oturum (Supabase claims) yoksa `/`'a yönlendirir (query temizlenir). Supabase erişilemezse “fail open”.
- **`(app)/layout.tsx`**: `requireUser()` → oturum yoksa ya da profil yok / `is_active=false` ise `redirect("/")`. `kind === "personnel"` ise `redirect("/gorevlerim")`. Sol menü `menuFor(user, enabled)`; staff için “home” = `/merkez`. Tüm giriş arkası sayfalar `robots: noindex,nofollow`.
- **`requireStaff(perm?)`** (`src/lib/auth.ts`): `kind !== "staff"` → `homePathFor(user)` (müşteri → `/panel`, personel → `/gorevlerim`). İzin verilmiş ama yetki yoksa → **`/merkez?yetki=yok`** (ana sayfada uyarı çıkar).
- **`hasPermission(user, p)`**: yalnızca staff; `roleCode === "super_admin"` her izne sahiptir; diğerleri `my_global_permissions` RPC sonucu (rol + kişiye özel istisnalar).
- **`requireSuperAdmin()`**: staff değilse ana sayfasına; staff ama süper yönetici değilse `/merkez?yetki=yok`.
- **Sunucu eylemleri**: `assertStaff(perm)` / `assertSuperAdmin()` başarısızsa `Error("Bu işlem için yetkiniz yok.")` fırlatır. `guard()` sarmalı olan eylemlerde bu hata `{ error }` olarak forma döner; `FormData` alan (form `action=`) eylemlerde hata Next hata sınırına düşer (merkez ağacında `error.tsx` yok → kök hata sayfası). **BELIRSIZ**: kök hata sayfasının görünümü bu envanterin kapsamı dışında.
- **UUID doğrulaması**: Dinamik `[id]` segmentleri `/^[0-9a-f-]{36}$/i` ile denetlenir; uymazsa `notFound()` → kök `src/app/not-found.tsx`.

### 0.2 Yükleme durumları (`loading.tsx`)
Hepsi `PageSkeleton` (`src/components/skeletons.tsx`): `role="status" aria-busy aria-label="Yükleniyor"`, üstte ilerleme çubuğu (`RouteProgress`), tablo iskeleti (5 satır).
- `stats={false} header={false}` (yalnızca tablo iskeleti): firmalar(sekme), firmalar/ekle, firmalar/[id] (+projeler, hesaplar), kullanicilar(sekme) (+merkez-ekle, musteri-ekle), kullanicilar/[id] (+erisim, erisim-ver, yetkiler), personel(sekme) (+ekle, evrak-ekle), personel/[id] (+evraklar, gorevler), projeler, projeler/ekle, yetkiler (tümü).
- `stats={false}` (başlık iskeleti + tablo): iletisim-talepleri, islem-gecmisi, moduller.
- Varsayılan (başlık + 4 istatistik kutusu + tablo): `/merkez` ana sayfa (`(ana)/loading.tsx`).
- `iletisim-talepleri/[id]` için ayrı loading yok (üst klasörünki geçerli).

### 0.3 Sekmeli bölümler
- `SectionHeader` (istemci): başlık + açıklama; `descriptions` verilmişse en uzun eşleşen yola göre açıklama değişir. **Sekme sayısı 1 ise sekme çubuğu gösterilmez** (`tabs.length > 1`).
- `SectionHeader` kullanan layout'lar: firmalar(sekme), kullanicilar(sekme), personel(sekme), yetkiler. `Tabs`'ı doğrudan kullananlar (tek sekmede de çubuk görünür): projeler, firmalar/[id], kullanicilar/[id], personel/[id].
- `Tabs`: aktif sekme `exact` ise tam eşleşme, değilse önek eşleşmesi. Etiket `"X (12)"` biçimindeyse sayı rozet olarak ayrı çizilir. Bağlantı yüklenirken sekmede dönen simge (`useLinkStatus`).

### 0.4 Filtre çubuğu (`FilterBar`, `src/components/filter-bar.tsx`)
- GET formu (`next/form`): değerler URL'de durur; “Filtrele” düğmesi gönderir. Form `sayfa` parametresini taşımadığı için **filtreleme her zaman 1. sayfaya döner**.
- `kind:"text"` → `type="search"`, `maxLength=60`, `autoComplete="off"`, genişlik 12rem.
- Açılır liste: `all` verilmişse ilk seçenek `value=""` ve o etiket (ör. “Tümü”); `all` yoksa seçim zorunlu (boş seçenek yok).
- URL değişince form yeniden kurulur (`key`), geri tuşu doğru değerleri gösterir.
- `str1()`: boş string → `undefined` (filtre yok sayılır).

### 0.5 Sayfalama (`Pagination`, `src/lib/paging.ts`)
- Sayfa boyutu **10**. Parametre `?sayfa=N` (geçersiz/≤0 → 1). Sunucu `.range(from,to)` + `count: "exact"`.
- Toplam ≤ 10 ise sayfalama gizli. Görünürse: sol metin `"{ilk}–{son} / {toplam} kayıt"`, önceki/sonraki ok (uçlarda pasif), sayfa numaraları `1 … c-1 c c+1 … N`; aktif sayfa dolu mavi (`aria-current="page"`).
- Bağlantılar mevcut filtreleri korur (boş değerler ve `sayfa` atılır).

### 0.6 Form altyapısı (`src/components/forms/form.tsx`)
- `react-hook-form` + `zodResolver`, `mode: "onTouched"` (alan terk edilince doğrulanır), `noValidate`. Aynı zod şeması sunucuda `validate()` ile yeniden çalışır; sunucu doğrulama hatasında genel mesaj **“Lütfen işaretli alanları düzeltin.”** + alan hataları.
- Başarı: yeşil kutu (`role="status"`, metin seçilebilir, satır sonları korunur). Hata: kırmızı kutu (`role="alert"`). `resetOnSuccess` varsayılan `true` (form varsayılan değerlere döner, mesaj kalır).
- Gönderilirken `SubmitButton` pasif + dönen simge. Sunucu `redirect()` ederse hata gösterilmez.
- `TextField titleCase`: alan terk edilince `toTitleCase` (Türkçe; ≤4 harfli tamamen büyük kelimeler kısaltma olarak korunur) + `autoCapitalize="words"`.
- `SelectField searchable`: yazarak arama (Türkçe harf duyarsız, `fold`), ilk 50 sonuç, “{n} kişi daha; yazarak daraltın.”, eşleşme yoksa `"{q}" ile eşleşen yok` / `Seçenek yok`; ↑↓ Enter Esc; temizle (X) düğmesi.
- `PasswordField`: göster/gizle düğmesi (“Parolayı göster” / “Parolayı gizle”).
- Zorunlu alan etiketinde kırmızı `*`.

### 0.7 Onay penceresi (`ConfirmDialog` / `ConfirmSubmit`, `src/components/confirm-dialog.tsx`)
- Radix AlertDialog; Esc ile kapanır; düğmeler “Vazgeç” + onay (varsayılan “Sil”). `tone="danger"`: kırmızı, çöp kutusu simgesi; `tone="warning"`: uyarı simgesi, mavi onay düğmesi. `items` verilirse gri kutuda madde listesi.
- `ConfirmSubmit`: onaylanınca içinde bulunduğu sunucu formunu `requestSubmit()` ile gönderir; gönderim sürerken düğme pasif + dönen simge.

### 0.8 Rozet renkleri (Badge tone)
`neutral` gri, `brand` mavi, `success` yeşil, `warning` turuncu/sarı, `danger` kırmızı.

### 0.9 Tarih biçimleri
`formatDate` → `GG.AA.YYYY` (tr-TR), boşsa “—”. `formatDateTime` → tr-TR kısa tarih + saat, boşsa “—”.

### 0.10 Sayfa başlığı (tarayıcı sekmesi)
Kök şablon `"%s · OPSUYON"`; `metadata.title` olmayan sayfalarda varsayılan `"OPSUYON — Operasyonel Süreç Yönetimi"`.

### 0.11 Belge görüntüleyici
`DocViewerProvider/DocViewerHost` `app-shell.tsx` içinde: “Görüntüle” düğmesi belgeyi sayfanın altındaki gömülü görüntüleyicide (iframe, `/api/documents/{id}/view`) açar, oraya kaydırır; başlıkta “PDF indir” ve “Kapat”. Sayfa (pathname) değişince kapanır.

---

## /merkez  (`src/app/(app)/merkez/(ana)/page.tsx`)
- **Erişim:** `requireStaff()` (izin yok, yalnızca staff). Müşteri → `/panel`, personel → `/gorevlerim`, oturumsuz → `/`. Bölümlerin görünürlüğü ayrıca izinlere bağlı (aşağıda).
- **URL parametreleri:** `?yetki=yok` → sayfa başında turuncu uyarı: **“Bu bölüme erişim yetkiniz bulunmuyor.”** (tüm `requireStaff(perm)` reddi buraya gelir). Başka parametre yok.
- **Gösterilen veri:**
  - Başlık “Ana Sayfa”, açıklama “Operasyonun anlık özeti.”; sekme başlığı “Ana Sayfa · OPSUYON”.
  - **Dashboard** (`src/components/dashboard.tsx`, staff modu):
    - **Hizmet alanı kartları**: `getServiceLines()` (yalnızca `service_lines.is_active=true`, `sort_order` sırası; DB erişilemezse sabit yedek liste: Güvenlik, Temizlik, Danışma, Tesis Yönetimi, Teknik Personel). Staff **tüm aktif hatları** görür (projesi 0 olsa da). Kart: hat simgesi, başlık `lineTitle(name)` (“Güvenlik Yönetimi”; ad zaten “Yönetimi” ile bitiyorsa tekrar eklenmez), alt metin `"{n} aktif proje · {m} personel"`; arka plan hat rengi gradyanı (`--line-{code}`). Tıklayınca `/merkez/projeler?hat={code}`.
      - `n` = `projects.status='active'` ve hattı aktif olan projeler; `m` = bu projelerde `personnel_assignments.end_date IS NULL` olan benzersiz personel.
      - Kart yoksa: “Henüz size atanmış bir hizmet alanı yok” / “Merkez projenizi tanımladığında burada görünür.”
    - **İstatistik kutuları**: “Toplam Müşteri” (yalnızca `organizations.read` varsa; `organizations.status='active'` sayısı, mavi), “Aktif Proje” (aktif hatlardaki aktif proje sayısı, zümrüt), “Personel Sayısı” (aktif hatlardaki projelere aktif atanmış benzersiz personel, mor), “Yaklaşan Sözleşme” (ipucu “60 gün içinde biten projeler”; aktif projelerden `end_date` bugün..bugün+60 (UTC gün) arasında olanlar, amber). “Okunmamış Mesaj” staff'ta yok.
    - **“Proje Bazlı Personel Dağılımı”** (açıklama “Hizmet alanına göre aktif personel”): halka grafik (`Donut`, merkez etiketi “personel”), dilim = hat adı + personel sayısı + hat rengi; 0 olan hatlar dilim değil. Toplam 0 ise “Henüz atanmış personel yok”.
    - **“Son Mesajlar”** (sağ üstte “Tümü” → `/mesajlar`): yalnızca `messages.use` veya `messages.manage` varsa sorgulanır; `messages` en yeni 4 (thread konusu + proje adı). Satır: baş harf avatarı (staff gönderen lacivert, diğer marka rengi), ad (gönderen staff ise “Merkez”, değilse proje adı ya da gönderen adı), tarih-saat, `"{konu}: {mesaj}"` tek satır kırpık. Tıklayınca `/mesajlar/{thread_id}`. Boşsa/izin yoksa “Henüz mesaj yok”.
    - Pasif hizmet alanındaki (ör. Kurumsal Tedarik) projeler hiçbir sayıya girmez.
  - **“Başlangıç adımları”** kartı (açıklama “Bir müşterinin sisteme girebilmesi için sırasıyla: firma → proje → hesap. Hesabı yalnızca merkez açar.”). Adımlar (her biri yalnızca ilgili izin varsa listelenir):
    1. “Firma ekle” – “Hizmet verdiğiniz müşteri firmayı tanımlayın.” → `/merkez/firmalar/ekle` – tamam: `organizations` sayısı > 0 – izin `organizations.manage`
    2. “Proje oluştur” – “Firmaya bağlı proje açın, hizmet alanını seçin.” → `/merkez/projeler/ekle` – `projects` > 0 – `projects.manage`
    3. “Müşteri hesabı aç” – “Kullanıcı adı ve parola üretip müşteriye iletin.” → `/merkez/kullanicilar/musteri-ekle` – `profiles.kind='customer'` > 0 – `users.manage`
    4. “Personel ekle” – “Personeli havuza ekleyip projelere atayın.” → `/merkez/personel/ekle` – `personnel` > 0 – `personnel.manage`
    - Tamamlanan adım: yeşil çerçeve, numara yerine ✓, bağlantı metni “Yönet”; tamamlanmamış: numara, “Başla”.
    - Kart **gizlenir**: görünür adım yoksa ya da görünür adımların hepsi tamamsa.
  - **“Müşteriler nasıl giriş yapar?”** kartı: yalnızca `canAnywhere(user,"users.manage")`. Metin: “Müşteriler kendileri kayıt olamaz. Siz hesabı açar, kullanıcı adı ve parolayı iletirsiniz; müşteri opsuyon.com ana sayfasındaki tek Giriş Yap düğmesiyle girer; yetkisi olan ekranlar kendiliğinden açılır.” + birincil düğme “Hesap aç”.
- **Eylemler:** Veri değiştiren eylem yok.
- **İndirme/çıktı:** Yok.
- **Gezinme:** `/merkez/projeler?hat={code}`, `/mesajlar`, `/mesajlar/{thread_id}`, `/merkez/firmalar/ekle`, `/merkez/projeler/ekle`, `/merkez/kullanicilar/musteri-ekle`, `/merkez/personel/ekle`.
- **Özel davranışlar:** Kartlarda hover'da yukarı kayma ve ok animasyonu (yalnızca görsel). Sayılar sunucu tarafında RLS ile hesaplanır.
- **Test senaryoları:**
  - MRK-1: Süper yönetici `/merkez` açar → başlık “Ana Sayfa”, açıklama “Operasyonun anlık özeti.” görünür; uyarı kutusu yok.
  - MRK-2: `/merkez?yetki=yok` açılınca “Bu bölüme erişim yetkiniz bulunmuyor.” uyarısı görünür.
  - MRK-3: Müşteri hesabı `/merkez` açınca `/panel`'e yönlenir; personel hesabı `/gorevlerim`'e; oturumsuz kullanıcı `/`'a.
  - MRK-4: Her aktif hizmet alanı için bir kart vardır; projesi olmayan hat da “0 aktif proje · 0 personel” ile görünür; karta tıklayınca `/merkez/projeler?hat=<code>` açılır ve Hizmet alanı filtresi seçili gelir.
  - MRK-5: Pasif bir hatta (`service_lines.is_active=false`) aktif projesi ve personeli olan veri varken bu proje/personel “Aktif Proje”, “Personel Sayısı” ve kart sayılarına eklenmez.
  - MRK-6: `organizations.read` olmayan staff rolüyle “Toplam Müşteri” kutusu görünmez; olan rolde yalnızca `status='active'` firmalar sayılır (askıdaki sayılmaz).
  - MRK-7: Bitişi bugünden 30 gün sonra olan aktif proje “Yaklaşan Sözleşme”yi 1 artırır; 61 gün sonra olan artırmaz; dünü olan artırmaz.
  - MRK-8: Hiç aktif ataması olmayan veritabanında “Proje Bazlı Personel Dağılımı” kartında “Henüz atanmış personel yok” görünür.
  - MRK-9: `messages.use`/`messages.manage` olmayan staff için “Son Mesajlar” kartı “Henüz mesaj yok” gösterir; olan kullanıcıda en fazla 4 mesaj, merkez gönderenler “Merkez” adıyla listelenir; satır tıklanınca `/mesajlar/<thread_id>` açılır.
  - MRK-10: Boş veritabanında `organizations.manage` + `projects.manage` + `users.manage` + `personnel.manage` sahibi kullanıcı 4 adımı “Başla” ile görür; bir firma eklendikten sonra 1. adım ✓ ve “Yönet” olur.
  - MRK-11: Yalnızca `personnel.manage` izinli rol başlangıç kartında yalnızca “Personel ekle” adımını görür; personel varsa kart tamamen gizlenir.
  - MRK-12: `users.manage` olmayan kullanıcıda “Müşteriler nasıl giriş yapar?” kartı yoktur; olan kullanıcıda “Hesap aç” `/merkez/kullanicilar/musteri-ekle` açar.

---

## /merkez/firmalar  (`src/app/(app)/merkez/firmalar/(sekme)/page.tsx`)
- **Erişim:** Layout (`firmalar/(sekme)/layout.tsx`) ve sayfa `requireStaff("organizations.read")`. Yetkisiz staff → `/merkez?yetki=yok`. İşlemler sütunu ve “Yeni firma ekle” sekmesi `organizations.manage` ile.
- **URL parametreleri:**
  - `ad` (metin): `name`, `legal_name`, `contact_name`, `email`, `phone` alanlarında `ilike %…%` (OR). `% _ * , ( ) \ "` karakterleri silinir, baş/son boşluk kırpılır.
  - `durum`: `tumu` | `aktif` (varsayılan; geçersiz değer de `aktif`) | `askida` | `arsiv` → `status` = `active` / `suspended` / `archived`; `tumu` filtre uygulamaz.
  - `sayfa`: sayfalama. Sayfa > 1 ve sonuç boşsa son sayfaya yönlendirir (`pageCount(total)`, toplam 0 ise 1).
  - Sıralama: `name` artan, sonra `id`.
- **Gösterilen veri:**
  - Bölüm başlığı “Firmalar”, açıklama “Askıya alınan firmanın kullanıcıları sisteme erişemez.” Sekmeler: “Firma listesi” (exact) + (manage) “Yeni firma ekle”.
  - Filtre çubuğu: “Firma adı” (metin, yer tutucu “Ad, ünvan, yetkili, e-posta, telefon…”), “Durum” (Tümü/Aktif/Askıda/Arşiv; boş seçenek yok).
  - Kart başlığı `"{total} firma"`; `durum=aktif` iken açıklama “Askıdaki ve arşivlenen firmalar için Durum filtresini değiştirin.”
  - Tablo `organizations` (`select *`): sütunlar **Firma** (ad → `/merkez/firmalar/{id}`, altında gri `legal_name`), **Projeler** (bu firmanın `projects` sayısı), **Hesaplar** (`profiles.kind='customer'` ve `organization_id` = firma sayısı), **İletişim** (yetkili adı kalın; e-posta; yetkili de e-posta da yoksa “—”; telefon gri küçük), **Durum** rozeti (Aktif=success, Askıda=warning, Arşiv=neutral), **İşlemler** (yalnızca manage).
  - Boş durum: filtreli (`ad` dolu veya `durum≠aktif`) → “Filtrelere uyan firma yok”; değilse “Henüz firma yok”.
- **Eylemler (yalnızca `organizations.manage`):**
  - Bağlantılar: “Düzenle” → `/merkez/firmalar/{id}`; “+ Proje” → `/merkez/projeler/ekle?firma={id}`; “+ Hesap aç” → `/merkez/kullanicilar/musteri-ekle?firma={id}`.
  - Durum düğmeleri (form → `setOrganizationStatus` @ `src/app/actions/projects.ts`, alanlar `id`, `status`): “Aktifleştir” (`status≠active` iken, `active`), “Askıya al” (`status=active` iken, `suspended`, turuncu), “Arşivle” (`status≠archived` iken, `archived`, gri). **Onay penceresi yok, başarı/hata mesajı yok**; geçersiz değerler sessizce yok sayılır; sonrasında `/merkez/firmalar` layout'u yeniden doğrulanır (liste yenilenir; varsayılan “Aktif” filtrede askıya alınan firma listeden çıkar).
- **İndirme/çıktı:** Yok.
- **Gezinme:** `/merkez/firmalar/{id}`, `/merkez/firmalar/ekle`, `/merkez/projeler/ekle?firma=`, `/merkez/kullanicilar/musteri-ekle?firma=`.
- **Özel davranışlar:** Sayaçlar yalnızca o sayfadaki firmalar için ayrı sorgularla hesaplanır. Durum değişikliği tam sayfa sunucu form gönderimiyle olur.
- **Test senaryoları:**
  - MRK-13: `organizations.read` olmayan staff `/merkez/firmalar` açınca `/merkez?yetki=yok`'a yönlenir.
  - MRK-14: Varsayılan açılışta yalnızca `status='active'` firmalar listelenir, “Durum” kutusunda “Aktif” seçilidir ve kart açıklamasında “Askıdaki ve arşivlenen firmalar için Durum filtresini değiştirin.” yazar.
  - MRK-15: `durum=askida` seçilince yalnızca askıdaki firmalar; `durum=arsiv` → yalnızca arşivdekiler; `durum=tumu` → hepsi listelenir; `durum=xyz` → Aktif gibi davranır.
  - MRK-16: “Firma adı” kutusuna bir firmanın telefonunun bir kısmı yazılıp Filtrele'ye basılınca o firma bulunur (ad dışındaki alanlarda da arama yapılır); `%` gibi özel karakterler yok sayılır.
  - MRK-17: Filtreye uyan kayıt yoksa “Filtrelere uyan firma yok”; hiç firma yoksa (filtresiz) “Henüz firma yok” görünür.
  - MRK-18: 11 aktif firma varken 2 sayfa oluşur; “1–10 / 11 kayıt” yazar; `?sayfa=5` açılınca `?sayfa=2`'ye yönlenir.
  - MRK-19: “Projeler” sütunu firmanın tüm projelerini (durumdan bağımsız), “Hesaplar” yalnızca müşteri hesaplarını sayar.
  - MRK-20: `organizations.manage` olmayan kullanıcıda “İşlemler” sütunu ve “Yeni firma ekle” sekmesi görünmez (tek sekme kaldığı için sekme çubuğu da görünmez).
  - MRK-21: Aktif firmada “Askıya al” tıklanınca onay sorulmadan durum `suspended` olur, varsayılan listeden kaybolur; `durum=askida` listesinde “Askıda” (turuncu) rozetle görünür ve “Aktifleştir” + “Arşivle” düğmeleri vardır, “Askıya al” yoktur.
  - MRK-22: Arşivdeki firmada yalnızca “Aktifleştir” görünür.
  - MRK-23: “+ Proje” bağlantısı Proje ekle formunu firma seçili açar; “+ Hesap aç” müşteri hesabı formunu firma ve firmanın projeleri seçili açar.

---

## /merkez/firmalar/ekle  (`src/app/(app)/merkez/firmalar/(sekme)/ekle/page.tsx`)
- **Erişim:** Layout `requireStaff("organizations.read")` + sayfa `requireStaff("organizations.manage")`; yetkisiz → `/merkez?yetki=yok`.
- **URL parametreleri:** Yok.
- **Gösterilen veri:** Bölüm başlığı/sekmeler (layout). Kart “Yeni firma”, açıklama “Firmayı ekledikten sonra proje tanımlayın ve müşteri için hesap açın.” Sekme başlığı “Yeni firma ekle · OPSUYON”.
- **Eylemler:** `OrganizationForm` (`src/components/forms/admin-forms.tsx`) → `createOrganization` (`src/app/actions/projects.ts`), şema `organizationSchema` (`src/lib/schemas.ts`).
  - Alanlar (etiket – kural):
    - “Firma adı” * (`name`) – zorunlu, ≤120 (“Firma adı zorunlu”, “Firma adı en fazla 120 karakter olabilir”); yer tutucu “Örn. Atlas Plaza”. Sunucuda title-case **uygulanmaz**.
    - “Ticari unvan” (`legal_name`) – isteğe bağlı, ≤200; yer tutucu “Örn. Atlas Plaza Yönetimi A.Ş.”.
    - “Yetkili adı soyadı” * (`contact_name`) – zorunlu, ≤120; titleCase (istemci + sunucu `toTitleCase`); yer tutucu “Örn. Ahmet Yılmaz”.
    - “Vergi dairesi” * (`tax_office`) – zorunlu, ≤80.
    - “Vergi no / TC” * (`tax_no`) – zorunlu (“Vergi no zorunlu”); 10 hane ya da geçerli TCKN algoritması (“Vergi no 10 haneli (veya geçerli TC kimlik no) olmalı”); `maxLength=11`, sayısal klavye; ipucu “10 haneli vergi no veya 11 haneli TC kimlik no”.
    - “E-posta” (`email`) – isteğe bağlı; `^[^\s@]+@[^\s@]+\.[^\s@]{2,}$` (“Geçerli bir e-posta adresi girin”), ≤120 (“E-posta çok uzun”); yer tutucu “ornek@firma.com”.
    - “Telefon” * (`phone`) – zorunlu (“Telefon zorunlu”), `^\+?[0-9\s()-]{7,20}$` (“Geçerli bir telefon numarası girin (örn. 0532 123 45 67)”); yer tutucu “0532 000 00 00”.
    - “Adres” * (`address`) – zorunlu, ≤300.
    - “Firma logosu” (`logo`) – bkz. Özel davranışlar.
  - Düğme: “Firmayı kaydet”.
  - Başarı: “Firma oluşturuldu.” (form temizlenir).
  - Hatalar: aynı vergi no (DB 23505) → “Bu vergi numarasıyla kayıtlı bir firma var.” + alan “Bu vergi numarası zaten kayıtlı”; diğer DB hataları `pgMessage` (ör. “Bu işlem için yetkiniz yok.”). Firma eklenip logo kaydedilemezse **hata kutusu**: “Firma oluşturuldu, ancak {logo hatası (ilk harf küçük)} Firma sayfasından yeniden deneyin.” (form temizlenmez; aynı formu tekrar göndermek vergi no çakışması verir).
  - Logo sunucu hataları (`applyOrgLogo`, `src/lib/org-logo.ts`): “Logo kaydedilemedi (veritabanı güncellemesi bekleniyor).”, “Logo PNG veya JPG olmalı.”, “Logo dosyası okunamadı; PNG veya JPG yükleyin.” (sihirli bayt denetimi), “Logo en fazla 500 KB olabilir.”, “Logo yüklenemedi.”, “Logo kaydedilemedi.”
- **İndirme/çıktı:** Yok.
- **Gezinme:** Sekme “Firma listesi” → `/merkez/firmalar`.
- **Özel davranışlar:** Logo alanı (`LogoField`): 20×44 önizleme kutusu (yoksa “Logo yok”), “Logo seç” (önizleme varsa “Logoyu değiştir”) dosya seçici (`accept="image/png,image/jpeg"`), önizleme varsa “Logoyu kaldır”. İstemci denetimi: tür PNG/JPEG değilse “Logo PNG veya JPG olmalı”, boyut > 500×1024 bayt ise “Logo en fazla 500 KB olabilir”; geçerli dosya data URL olarak `logo` alanına yazılır (şema: `""` | `"remove"` | `data:image/(png|jpeg);base64,…`, uzunluk ≤700 000). Alt metin (hata yoksa): “PNG veya JPG, en fazla 500 KB. Personele basılan formların sol üstünde çıkar; şeffaf arka planlı yatay logo en iyi sonucu verir.” Logo Storage `documents` kovasında `organizations/logo/{orgId}-{uuid}.{png|jpg}` yoluna yüklenir.
- **Test senaryoları:**
  - MRK-24: `organizations.read` olup `organizations.manage` olmayan kullanıcı `/merkez/firmalar/ekle` açınca `/merkez?yetki=yok`'a yönlenir.
  - MRK-25: Tüm zorunlu alanlar boşken “Firmayı kaydet” → Firma adı, Yetkili adı soyadı, Vergi dairesi, Vergi no, Telefon, Adres alanlarında “… zorunlu” hataları; istek gönderilmez.
  - MRK-26: Vergi no “12345” → “Vergi no 10 haneli (veya geçerli TC kimlik no) olmalı”; “1234567890” kabul; geçersiz 11 haneli TCKN reddedilir.
  - MRK-27: Telefon “abc” → “Geçerli bir telefon numarası girin (örn. 0532 123 45 67)”; e-posta “a@b” → “Geçerli bir e-posta adresi girin”.
  - MRK-28: “ahmet YILMAZ” yetkili adı alandan çıkınca “Ahmet Yılmaz” olur ve kayıtta böyle saklanır.
  - MRK-29: Geçerli form → “Firma oluşturuldu.” mesajı, form boşalır; Firma listesinde yeni firma “Aktif” görünür.
  - MRK-30: Var olan bir firmanın vergi numarasıyla kayıt → “Bu vergi numarasıyla kayıtlı bir firma var.” ve Vergi no alanında “Bu vergi numarası zaten kayıtlı”.
  - MRK-31: 600 KB PNG seçilince “Logo en fazla 500 KB olabilir” hatası, önizleme değişmez; GIF seçilince “Logo PNG veya JPG olmalı”.
  - MRK-32: Geçerli 100 KB PNG seçilince önizleme görünür, “Logoyu değiştir” ve “Logoyu kaldır” çıkar; “Logoyu kaldır” önizlemeyi “Logo yok”a döndürür; logolu kayıttan sonra firma sayfasında logo önizlemesi `/api/firma-logo/{id}` ile görünür.

---

## /merkez/firmalar/[id]  (`src/app/(app)/merkez/firmalar/[id]/page.tsx` + `layout.tsx`)
- **Erişim:** Layout ve sayfa `requireStaff("organizations.read")`; düzenleme `organizations.manage`. Geçersiz UUID ya da firma bulunamazsa `notFound()`.
- **URL parametreleri:** `[id]` = firma UUID.
- **Gösterilen veri:**
  - **Layout başlığı (tüm firma sekmelerinde ortak):** üstte “‹ Firmalar” geri bağlantısı (`/merkez/firmalar`), başlık firma adı, açıklama `legal_name` (yoksa yok). Sağda durum rozeti (Aktif/Askıda/Arşiv, renkler listedekiyle aynı) + (manage) “+ Proje” (ikincil) → `/merkez/projeler/ekle?firma={id}` ve “+ Hesap aç” (birincil) → `/merkez/kullanicilar/musteri-ekle?firma={id}`.
  - **Sekmeler:** “Firma bilgileri” (exact), `"Projeler ({n})"` (`projects.organization_id = id` sayısı), `"Hesaplar ({n})"` (`profiles.organization_id = id` sayısı; tür ayrımı yok).
  - **Manage değilse:** kart “Firma bilgileri”, salt okunur liste: Yetkili, Vergi dairesi, Vergi no, Telefon, E-posta, Adres (boşsa “—”).
  - **Manage ise:** kart “Firma bilgileri”, açıklama “Yetkili, vergi dairesi, vergi no, adres ve telefon zorunludur.”; sağ üstte durum düğmeleri; altında düzenleme formu.
  - Sekme başlığı: metadata yok → varsayılan “OPSUYON — Operasyonel Süreç Yönetimi”.
- **Eylemler (manage):**
  - Durum düğmeleri → `setOrganizationStatus` (aynı kurallar: “Aktifleştir” `status≠active`, “Askıya al” `status=active`, “Arşivle” `status≠archived`; onay yok, mesaj yok). Revalidate `/merkez/firmalar` layout'u (rozet güncellenir).
  - `OrganizationEditForm` → `updateOrganization` (`src/app/actions/projects.ts`), şema `organizationUpdateSchema` (= `organizationSchema` + `id` uuid). Alanlar ve kurallar /merkez/firmalar/ekle ile aynı (yer tutucular yok; Vergi no ipucu yok). Varsayılan değerler mevcut kayıttan (`null` → ""). `resetOnSuccess=false`. Düğme “Değişiklikleri kaydet”.
  - Başarı: “Firma bilgileri güncellendi.”; vergi no çakışması → “Bu vergi numarasıyla kayıtlı başka bir firma var.” + alan “Bu vergi numarası zaten kayıtlı”; logo hatası → hata kutusu “Firma bilgileri kaydedildi, ancak {logo hatası (ilk harf küçük)}”.
  - Logo: mevcut logo varsa önizleme `/api/firma-logo/{id}?v={logo_path son 12 karakter}`; “Logoyu kaldır” → `logo="remove"` (kayıtta `logo_path=null` ve eski dosya silinir). Yeni logo yüklenince eski dosya silinir.
- **İndirme/çıktı:** `GET /api/firma-logo/{id}` (görsel; staff+`organizations.read` ya da o firmanın müşterisi; aksi 401/403; logo yoksa 404; `Cache-Control: private, max-age=300`).
- **Gezinme:** `/merkez/firmalar`, `/merkez/firmalar/{id}/projeler`, `/merkez/firmalar/{id}/hesaplar`, `/merkez/projeler/ekle?firma=`, `/merkez/kullanicilar/musteri-ekle?firma=`.
- **Özel davranışlar:** Eski kayıtlarda boş olan zorunlu alanlar (vergi dairesi vb.) düzenlemede doldurulmadan kaydedilemez. Logo alanı kayıt sonrası `logo_path` değişince yeniden kurulur (aynı dosya ikinci kez gönderilmez).
- **Test senaryoları:**
  - MRK-33: `/merkez/firmalar/abc` → 404; var olmayan geçerli UUID → 404.
  - MRK-34: `organizations.read` olan ama `organizations.manage` olmayan kullanıcı salt okunur “Firma bilgileri” listesini görür; düzenleme formu, durum düğmeleri, “+ Proje” ve “+ Hesap aç” görünmez.
  - MRK-35: Sekme etiketleri firmanın gerçek proje ve hesap sayılarını gösterir (ör. “Projeler (3)”, “Hesaplar (2)”).
  - MRK-36: Yönetici telefonu değiştirip “Değişiklikleri kaydet” → “Firma bilgileri güncellendi.”, form değerleri korunur.
  - MRK-37: Vergi dairesi boşaltılıp kaydedilince “Vergi dairesi zorunlu” hatası.
  - MRK-38: Başka firmanın vergi numarası girilince “Bu vergi numarasıyla kayıtlı başka bir firma var.”
  - MRK-39: Aktif firmada “Askıya al” → başlık rozeti “Askıda” (turuncu) olur; düğmeler “Aktifleştir” ve “Arşivle” olarak değişir.
  - MRK-40: Logolu firmada “Logoyu kaldır” + kaydet → önizleme “Logo yok”; `/api/firma-logo/{id}` 404 döner.

---

## /merkez/firmalar/[id]/projeler  (`src/app/(app)/merkez/firmalar/[id]/projeler/page.tsx`)
- **Erişim:** `requireStaff("organizations.read")` (layout + sayfa). Geçersiz UUID → 404 (firma yoksa layout 404).
- **URL parametreleri:** `[id]`. Sayfalama/filtre yok.
- **Gösterilen veri:** Kart “Projeler”, açıklama `"{n} proje"`. `projects` (`organization_id=id`, `name` sırası, tümü). Sütunlar: **Proje** (ad → `/projeler/{id}`), **Hizmet alanı** (`getAllServiceLines()`: pasifler dahil ad; bulunamazsa kod), **Bitiş** (`formatDate`), **Durum** rozeti: `active` → “Aktif” (success), `paused` → “Duraklatıldı” (warning), diğer (`closed`) → “Pasif” (neutral). Boş: “Bu firmanın projesi yok”. Sekme başlığı “Firma projeleri · OPSUYON”.
- **Eylemler:** Yok.
- **İndirme/çıktı:** Yok.
- **Gezinme:** `/projeler/{projectId}` (merkez dışı proje detay ekranı).
- **Özel davranışlar:** Yok.
- **Test senaryoları:**
  - MRK-41: Projesi olmayan firmada “Bu firmanın projesi yok” ve açıklama “0 proje”.
  - MRK-42: Duraklatılmış proje “Duraklatıldı” (turuncu), kapalı proje “Pasif” (gri) rozetle; pasif hizmet alanındaki proje hat adıyla listelenir.
  - MRK-43: Proje adına tıklayınca `/projeler/<id>` açılır.

---

## /merkez/firmalar/[id]/hesaplar  (`src/app/(app)/merkez/firmalar/[id]/hesaplar/page.tsx`)
- **Erişim:** `requireStaff("organizations.read")`. Geçersiz UUID → 404.
- **URL parametreleri:** `[id]`. Sayfalama yok.
- **Gösterilen veri:** Kart “Hesaplar”, açıklama `"{n} kullanıcı"`. `profiles` (`organization_id=id`, `full_name` sırası; tür ayrımı yok). Sütunlar: **Kullanıcı** (ad → `/merkez/kullanicilar/{id}`, altında `@kullanıcıadı`), **Son giriş** (`formatDateTime(last_login_at)`, yoksa “—”), **Durum** (`is_active` → “Aktif” success, değilse “Kısıtlı” danger). Boş: “Bu firmaya ait hesap yok”. Sekme başlığı “Firma hesapları · OPSUYON”.
- **Eylemler:** Yok (yönetim kullanıcı detayından).
- **İndirme/çıktı:** Yok.
- **Gezinme:** `/merkez/kullanicilar/{userId}`.
- **Özel davranışlar:** Yok.
- **Test senaryoları:**
  - MRK-44: Hesabı olmayan firmada “Bu firmaya ait hesap yok”.
  - MRK-45: Kısıtlanmış müşteri hesabı “Kısıtlı” (kırmızı) rozetle; hiç giriş yapmamış hesabın Son giriş sütunu “—”.
  - MRK-46: Kullanıcı adına tıklayınca `/merkez/kullanicilar/<id>` açılır.

---

## /merkez/iletisim-talepleri  (`src/app/(app)/merkez/iletisim-talepleri/page.tsx`)
- **Erişim:** `requireSuperAdmin()` — yalnızca `roleCode === "super_admin"`. Diğer staff → `/merkez?yetki=yok`; müşteri → `/panel`. Menüde “Yönetim › İletişim talepleri” yalnızca süper yöneticiye görünür.
- **URL parametreleri:**
  - `durum`: `yeni` | `okundu` | `yanitlandi` (geçersiz → filtre yok). Boş = “Tümü”.
  - `konu`: `teklif` | `demo` | `destek` | `diger` (geçersiz → yok).
  - `ara` (metin, en fazla 60 karakter): `full_name`, `email`, `company` üzerinde `ilike` (OR); `% _ * , ( ) \ "` silinir.
  - `sayfa`: sayfa > 1 ve boşsa son sayfaya yönlendirme.
  - Sıralama: `created_at` azalan, sonra `id` azalan.
- **Gösterilen veri:**
  - Başlık “İletişim talepleri”, açıklama “Web sitesindeki iletişim formundan gelen mesajlar — en yeniden eskiye. Mesajlar 12 ay sonra otomatik silinir. Bu ekranı yalnızca Süper Yönetici görür.”
  - Filtre: “Durum” (Tümü / Yeni / Okundu / Yanıtlandı), “Konu” (Tümü / Teklif / Demo talebi / Destek / Diğer), “Gönderen” (metin, yer tutucu “Ad, e-posta veya firma…”).
  - Kart başlığı `"{total} mesaj"`; açıklama: `status='yeni'` toplamı > 0 ise `"{n} yeni mesaj var"`, değilse “Yeni mesaj yok” (filtreden bağımsız).
  - Veri: `contact_messages` **servis anahtarıyla** (RLS dışı; süper yönetici denetiminden sonra).
  - Tablo: **Tarih** (`formatDateTime(created_at)`), **Gönderen** (ad → detay; altında `"{firma} · "` + e-posta), **Konu** (etiket), **Mesaj** (en fazla 2 satır, detay bağlantısı), **Durum** rozeti: Yeni=brand (mavi), Okundu=neutral, Yanıtlandı=success.
  - `yeni` satırları açık mavi arka plan ve kalın gönderen adı.
  - Boş: filtreli → “Filtrelere uyan mesaj yok”; filtresiz → “Henüz mesaj yok” + “İletişim sayfasındaki formdan gönderilen mesajlar burada listelenir.”
- **Eylemler:** Listede değiştiren eylem yok.
- **İndirme/çıktı:** Yok.
- **Gezinme:** `/merkez/iletisim-talepleri/{id}`.
- **Özel davranışlar:** Yanıt gönderildikten sonra (`after()`) `purge_old_contact_messages` RPC çağrılır (12 aydan eski mesajları siler; pg_cron yedeği).
- **Test senaryoları:**
  - MRK-47: Süper yönetici olmayan ama tüm diğer izinlere sahip staff `/merkez/iletisim-talepleri` açınca `/merkez?yetki=yok`'a yönlenir ve menüde bu öğeyi görmez.
  - MRK-48: Süper yönetici listeyi açar; mesajlar en yeniden eskiye sıralıdır; “Yeni” mesajlar mavi zeminli ve kalın adlıdır.
  - MRK-49: `durum=okundu` seçilince yalnızca okundu durumundakiler; `konu=demo` seçilince yalnızca “Demo talebi” konulular listelenir; kart açıklamasındaki “{n} yeni mesaj var” filtreden etkilenmez.
  - MRK-50: “Gönderen” kutusuna bir e-postanın parçası yazılınca eşleşen mesaj bulunur; firma adına göre de bulunur.
  - MRK-51: Hiç mesaj yokken “Henüz mesaj yok” + açıklama; filtreye uyan yokken “Filtrelere uyan mesaj yok” (açıklamasız).
  - MRK-52: Hiç yeni mesaj yokken kart açıklaması “Yeni mesaj yok”.

---

## /merkez/iletisim-talepleri/[id]  (`src/app/(app)/merkez/iletisim-talepleri/[id]/page.tsx`)
- **Erişim:** `requireSuperAdmin()`; ardından `[id]` tam UUID regex'i (`8-4-4-4-12`) değilse 404; kayıt yoksa 404.
- **URL parametreleri:** `[id]`.
- **Gösterilen veri:**
  - Üstte “← İletişim talepleri” bağlantısı. Başlık gönderen adı; açıklama `"{konu etiketi} · {tarih-saat}"`; sağda durum rozeti.
  - Sol kart “Mesaj”: mesaj metni (satır sonları korunur).
  - Kart “Gönderen”: Ad soyad; Firma (varsa); E-posta (`mailto:` bağlantısı); Telefon (varsa, `tel:` bağlantısı, rakam ve + dışındaki karakterler atılır); Konu; “Son durum değişikliği” (yalnızca `handled_at` varsa: tarih-saat + `" · {işlemi yapanın adı}"`).
  - Kart “İşlemler”: aşağıdaki düğmeler + not “Yanıtladıktan sonra durumu “Yanıtlandı” yapmayı unutmayın.”
  - **Detay açılınca durum otomatik değişmez** (okundu yapmak elle).
- **Eylemler:**
  - “E-posta ile yanıtla” (birincil, `mailto:`): konu `"OPSUYON — {konu} talebiniz"`, gövde `"Merhaba {ad},\n\n\n\n---\n{tarih-saat} tarihli mesajınız:\n> {mesajın her satırı alıntılı}"`.
  - “Ara” (yalnızca telefon varsa, `tel:`).
  - Durum düğmeleri (her biri form → `setContactMessageStatus` @ `src/app/actions/contact.ts`, alanlar `id`, `status`):
    - “Okundu” — `status≠okundu` iken (ikincil).
    - “Yanıtlandı” — `status≠yanitlandi` iken; mevcut durum `okundu` ise birincil, değilse ikincil.
    - “Yeni yap” — `status≠yeni` iken (ikincil).
    - Sunucu: `yeni` yapılınca `handled_by=null, handled_at=null`; diğerlerinde `handled_by = işlemi yapan`, `handled_at = şimdi`. Onay yok, mesaj yok; sayfa yenilenir.
  - “Mesajı sil” (danger, tam genişlik) → `ConfirmSubmit`: başlık `"{ad} adlı kişinin mesajı silinsin mi?"`, açıklama “Mesaj kalıcı olarak silinir ve geri alınamaz.”, maddeler `"{konu} · {tarih-saat}"` ve e-posta; onay “Sil”. Form → `deleteContactMessage` (`id`, `from=detail`) → kayıt silinir, **`/merkez/iletisim-talepleri`'ye yönlendirir**.
- **İndirme/çıktı:** Yok.
- **Gezinme:** `/merkez/iletisim-talepleri`; harici `mailto:` / `tel:`.
- **Özel davranışlar:** Tüm okuma/yazma servis anahtarıyla, süper yönetici denetiminden sonra. Süper yönetici olmayan biri eylemi doğrudan çağırırsa “Bu işlem için yetkiniz yok.” fırlatılır.
- **Test senaryoları:**
  - MRK-53: `/merkez/iletisim-talepleri/123` → 404; geçerli ama olmayan UUID → 404.
  - MRK-54: Yeni mesajın detayı açılınca durum “Yeni” kalır; “Okundu” ve “Yanıtlandı” düğmeleri görünür, “Yeni yap” görünmez.
  - MRK-55: “Okundu” tıklanınca rozet “Okundu” olur, “Son durum değişikliği: {şimdi} · {benim adım}” görünür; “Yanıtlandı” düğmesi birincil (dolu) olur.
  - MRK-56: “Yeni yap” tıklanınca rozet “Yeni”, “Son durum değişikliği” satırı kaybolur.
  - MRK-57: “E-posta ile yanıtla” bağlantısının `mailto` adresi gönderen e-postası, konusu “OPSUYON — Teklif talebiniz” (konu=teklif) ve gövdesi alıntılı orijinal mesajı içerir.
  - MRK-58: Telefonu olmayan mesajda “Ara” düğmesi ve Telefon satırı yoktur.
  - MRK-59: “Mesajı sil” → onay penceresinde “Vazgeç” seçilince kayıt kalır; “Sil” seçilince kayıt silinir ve liste sayfasına dönülür, mesaj listede yoktur.

---

## /merkez/islem-gecmisi  (`src/app/(app)/merkez/islem-gecmisi/page.tsx`)
- **Erişim:** `requireStaff("audit.read")`; yetkisiz → `/merkez?yetki=yok`.
- **URL parametreleri:**
  - `tablo`: aşağıdaki kayıt türü anahtarlarından biri (geçersiz → yok sayılır): `organizations` Firma, `projects` Proje, `profiles` Kullanıcı, `project_members` Proje erişimi, `member_permission_overrides` İzin istisnası (müşteri), `staff_permission_overrides` İzin istisnası (merkez), `personnel` Personel, `personnel_assignments` Personel ataması, `documents` Belge, `leave_records` İzin kaydı, `ledger_statements` Cari hesap ekstresi, `firm_ledger_entries` Cari hareket (fatura / tahsilat), `invoices` Fatura, `payments` Ödeme, `app_modules` Müşteri modülü, `patrol_points` Devriye noktası, `form_templates` Form şablonu, `work_tasks` Görev (İş Planlama), `visitor_logs` Ziyaretçi / kargo kaydı, `pay_rates` Ücret tanımı, `pay_advances` Avans, `payroll_runs` Maaş dönemi (bordro), `offers` Teklif. Açılır listede etiketler Türkçe alfabetik sırada.
  - `islem`: `INSERT` (Eklendi) | `UPDATE` (Güncellendi) | `DELETE` (Silindi).
  - `kisi` (metin): `profiles.full_name`/`username` ya da firma adı (`organizations.name ilike`, ilk 50 firma → o firmaların hesapları) eşleşen hesapların (en fazla 500) işlemleri; ayrıca `actor_note ilike` (hesapsız işlemler, ör. devriye okutması) ve yazılan metin “sistem” kelimesinin başlangıcıysa (Türkçe harf katlamalı: “sis”, “Sistem”) `actor_id IS NULL` kayıtları.
  - `ay` (1–12) ve `yil` (2000–2100). Yalnızca ay seçilirse yıl = içinde bulunulan yıl (Yıl kutusunda da görünür). Aralık Türkiye saatiyle (`+03:00`): ay seçiliyse o ay, değilse tüm yıl. Yıl seçenekleri: gelecek yıl, bu yıl, önceki 2 yıl.
  - `sayfa`: boş sayfada son sayfaya yönlendirme.
  - Sıralama: `at` azalan, `id` azalan.
- **Gösterilen veri:**
  - Başlık “İşlem geçmişi”, açıklama “Kim, neyi, ne zaman değiştirdi — en yeniden eskiye. Kayıtlar elle silinemez ve değiştirilemez; 1 aydan eskiler otomatik temizlenir.”
  - Filtre: “Kayıt türü” (Tümü+…), “İşlem” (Tümü/Eklendi/Güncellendi/Silindi), “Kişi” (yer tutucu “Ad, kullanıcı adı veya firma…”), “Ay” (Tümü/Ocak…Aralık), “Yıl” (Tümü/…).
  - Kart başlığı `"{total} kayıt"`.
  - Kaynak: `audit_logs` (`id, at, actor_id, action, table_name, record_id, old_data, new_data, actor_note`); `actor_note` sütunu yoksa sorgu onsuz tekrarlanır. İşlemi yapanlar `profiles` (+`organizations(name)`).
  - Sütunlar:
    - **Zaman**: `formatDateTime(at)`.
    - **Kullanıcı**: `actor_id` varsa `@{username}` (profil bulunamazsa “@silinmiş hesap”), altında `"{ad} · {Müşteri ise firma adı (yoksa “Müşteri”) / “Personel” / “Merkez”}"`; `actor_id` yok ama `actor_note` varsa not metni + “Hesapsız işlem”; ikisi de yoksa “Sistem” + “Otomatik / veritabanı”.
    - **İşlem** rozeti: Eklendi=success, Güncellendi=brand, Silindi=danger.
    - **Kayıt türü**: Türkçe ad (bilinmiyorsa tablo adı).
    - **Kayıt**: kaydın okunur adı (yeni veri yoksa eski veriden `name`, `title`, `full_name`, `invoice_no`, `file_name`, `username`, `code` ilk dolu olan; tek satır kırpık) + `record_id` ilk 8 karakter (mono); ikisi de yoksa “—”.
    - **Ne değişti**: Güncellemede yalnızca değişen alanlar `"{Alan}: {eski (üstü çizili)} → {yeni (kalın)}"`; ekleme/silmede dolu alanlar `"{Alan}: {değer}"`. Gizli alanlar: `id, created_at, updated_at, uploaded_by, created_by, storage_path, storage_bucket, size_bytes, mime_type, search, password_hash`. Alan adları sözlükle Türkçeleşir (ör. `full_name` → “Ad soyad”, `is_active` → “Aktif”, `staff_role_id` → “Merkez rolü”; sözlükte yoksa alt çizgiler boşluk olur). Değer biçimleri: boş → “—”; boolean → “Evet/Hayır”; `status` → Aktif/Pasif/Duraklatıldı/Pasif(closed)/Ayrıldı/Askıda/Arşiv/Kısıtlı; `YYYY-AA-GG` → `formatDate`; ISO zaman → `formatDateTime`; UUID → ilk 8 karakter; nesne → JSON ilk 80 karakter; 80 karakterden uzun metin 79 + “…”.
    - En fazla 3 değişiklik doğrudan görünür; fazlası `<details>`: “+{n} alan daha” / açıkken “Daha az göster”. Değişiklik yoksa güncellemede “Görünür bir alan değişmedi”, diğerlerinde “—”.
  - Boş: filtreli (`tablo|islem|kisi|yıl`) → “Filtrelere uyan kayıt yok”, değilse “Kayıt yok”.
- **Eylemler:** Yok (salt okunur).
- **İndirme/çıktı:** Yok.
- **Gezinme:** Yok (kayıtlar bağlantı değildir).
- **Özel davranışlar:** Yanıttan sonra `purge_old_audit_logs` RPC (servis anahtarı) — 1 aydan eski kayıtları temizler.
- **Test senaryoları:**
  - MRK-60: `audit.read` olmayan staff `/merkez/islem-gecmisi` açınca `/merkez?yetki=yok`'a yönlenir.
  - MRK-61: Bir firmanın telefonu değiştirildikten sonra listenin en üstünde “Güncellendi” (mavi) rozetli, Kayıt türü “Firma”, Ne değişti “Telefon: {eski} → {yeni}” satırı görünür; Kullanıcı sütununda `@{benim kullanıcı adım}` ve “{adım} · Merkez”.
  - MRK-62: `tablo=personnel` seçilince yalnızca “Personel” kayıtları; `islem=DELETE` seçilince yalnızca “Silindi” kayıtları listelenir.
  - MRK-63: `kisi` kutusuna bir müşteri firmasının adı yazılınca o firmanın müşteri hesaplarının yaptığı işlemler listelenir.
  - MRK-64: `kisi=sis` yazılınca otomatik (“Sistem” / “Otomatik / veritabanı”) kayıtlar da sonuçlara dahil olur.
  - MRK-65: Yalnızca `ay=3` seçilip filtrelenince Yıl kutusu içinde bulunulan yılı gösterir ve sonuçlar o yılın Mart ayı (TR saati) ile sınırlıdır.
  - MRK-66: 5 alanı değişmiş bir güncellemede 3 alan görünür, “+2 alan daha” tıklanınca kalanlar açılır ve metin “Daha az göster” olur.
  - MRK-67: Filtreye uyan kayıt yoksa “Filtrelere uyan kayıt yok”.
  - MRK-68: TC kimlik/IBAN değişikliği listede `storage_path`/`updated_at` gibi gizli alanlar olmadan görünür; UUID değerler 8 karaktere kısaltılır.

---

## /merkez/kullanicilar  (`src/app/(app)/merkez/kullanicilar/(sekme)/page.tsx`)
- **Erişim:** Layout + sayfa `requireStaff("users.read")`; yetkisiz → `/merkez?yetki=yok`.
- **URL parametreleri:**
  - `ad` (metin): `full_name` veya `username` `ilike` (OR), özel karakterler silinir.
  - `tur`: `merkez` (staff) | `musteri` (customer) | `personel` (personnel). Boş/geçersiz → “Merkez ve müşteri” (`kind in (staff, customer)`; personel hesapları varsayılan listede **görünmez**).
  - `firma` (UUID değilse yok sayılır) → `organization_id`.
  - `rol` (UUID) → `staff_role_id`.
  - `durum`: `aktif` (varsayılan; geçersiz de) → `is_active=true`; `kisitli` → `false`; `tumu` → filtre yok.
  - `sayfa` (boş sayfada son sayfaya yönlendirme). Sıralama `created_at` azalan, `id`.
- **Gösterilen veri:**
  - Bölüm başlığı “Kullanıcılar & hesaplar”, açıklama “Firmaları ve hesapları yalnızca merkez tanımlar. Müşteri, kendisine tanımlanan kullanıcı adı ve parola ile aynı giriş ekranından girer; yetkisi olan ekranlar otomatik açılır.” Sekmeler: “Hesaplar” (exact); `users.manage` varsa “Müşteri hesabı aç”; ayrıca süper yöneticiyse “Merkez personeli ekle”.
  - Filtre: “Ad / kullanıcı adı” (yer tutucu “Birkaç harf yazın…”), “Tür” (Merkez ve müşteri / Merkez / Müşteri / Personel hesapları), “Firma” (Tümü + tüm firmalar, durumdan bağımsız, ada göre), “Merkez rolü” (Tümü + `scope='staff'` roller), “Durum” (Tümü/Aktif/Kısıtlı; boş seçenek yok).
  - Kart “Mevcut hesaplar”, açıklama `"{total} kullanıcı"`.
  - Tablo (`profiles` + `organizations(name)` + `roles:staff_role_id(name)`): **Kullanıcı** (ad → personel hesabıysa `/merkez/personel/{personnel_id}`, değilse `/merkez/kullanicilar/{id}`; altında `@kullanıcıadı`), **Tür** rozeti (Merkez=brand, Personel=success, Müşteri=neutral), **Firma / rol** (staff → rol adı; personel → “Personel kartından yönetilir”; müşteri → firma adı), **Son giriş**, **Durum** (Aktif=success / Kısıtlı=danger).
  - Boş: filtreli (`ad|tur|firma|rol` dolu veya `durum≠aktif`) → “Filtrelere uyan kullanıcı yok”; değilse “Kullanıcı yok”.
- **Eylemler:** Yok (yönetim detay ve ekle sekmelerinde).
- **İndirme/çıktı:** Yok.
- **Gezinme:** `/merkez/kullanicilar/{id}`, `/merkez/personel/{personnel_id}`, sekmeler `/merkez/kullanicilar/musteri-ekle`, `/merkez/kullanicilar/merkez-ekle`.
- **Özel davranışlar:** Satır üzerine gelince arka plan vurgusu.
- **Test senaryoları:**
  - MRK-69: `users.read` olmayan staff `/merkez/kullanicilar` açınca `/merkez?yetki=yok`'a yönlenir.
  - MRK-70: Varsayılan liste yalnızca aktif merkez ve müşteri hesaplarını içerir; personel hesapları görünmez.
  - MRK-71: `tur=personel` seçilince yalnızca personel hesapları, Firma / rol sütununda “Personel kartından yönetilir”, ada tıklanınca `/merkez/personel/<personnel_id>` açılır.
  - MRK-72: `durum=kisitli` seçilince yalnızca `is_active=false` olanlar “Kısıtlı” rozetiyle; `durum=tumu` → ikisi birden.
  - MRK-73: `firma=<id>` seçilince yalnızca o firmanın hesapları; `rol=<merkez rol id>` seçilince yalnızca o rolde merkez hesapları listelenir.
  - MRK-74: “Ad / kullanıcı adı” kutusuna kullanıcı adının bir parçası yazılınca eşleşen hesap bulunur.
  - MRK-75: `users.manage` olmayan kullanıcı yalnızca “Hesaplar” içeriğini görür, sekme çubuğu görünmez; `users.manage` olan ama süper yönetici olmayan kullanıcı “Hesaplar” ve “Müşteri hesabı aç” sekmelerini görür, “Merkez personeli ekle”yi görmez.
  - MRK-76: Filtreye uyan hesap yoksa “Filtrelere uyan kullanıcı yok”.

---

## /merkez/kullanicilar/musteri-ekle  (`src/app/(app)/merkez/kullanicilar/(sekme)/musteri-ekle/page.tsx`)
- **Erişim:** Layout `requireStaff("users.read")` + sayfa `requireStaff("users.manage")`; yetkisiz → `/merkez?yetki=yok`.
- **URL parametreleri:** `firma` (UUID ise) → Firma alanı önceden seçili ve o firmanın (kapalı olmayan) **tüm projeleri işaretli** gelir.
- **Gösterilen veri:**
  - Kart “Müşteri hesabı aç”, açıklama “1) Firmayı seçin  2) Erişeceği projeleri işaretleyin  3) Oluşan kullanıcı adı ve parolayı müşteriye iletin.”
  - Veri: `organizations` (`status ≠ archived`, ada göre), `roles` (`scope='customer'`), `projects` (`status ≠ closed`, ada göre).
  - Arşivlenmemiş firma yoksa form yerine turuncu kutu: “Müşteri hesabı açmadan önce bir firma eklemelisiniz.” + bağlantı “Firma ekle” → `/merkez/firmalar/ekle`.
- **Eylemler:** `CustomerUserForm` (`src/components/forms/user-forms.tsx`) → `createCustomerUser` (`src/app/actions/users.ts`), şema `customerUserSchema` (`src/lib/schemas.ts`).
  - Alanlar:
    - “Ad soyad” * (`full_name`) – zorunlu, ≤100; titleCase; yer tutucu “Örn. Mehmet Yılmaz”.
    - “Kullanıcı adı” (`username`) – isteğe bağlı; küçük harfe çevrilir; doluysa `^[a-z0-9][a-z0-9._-]{2,31}$` (“3-32 karakter; küçük harf, rakam, nokta, tire veya alt çizgi kullanın”); ipucu “Boş bırakırsanız addan üretilir (örn. mehmet-yilmaz).”
    - “Firma” * (`organization_id`) – zorunlu (“Firma seçin”); seçim değişince “Erişebileceği projeler” o firmanın tüm projeleriyle **otomatik işaretlenir**.
    - “Yetki düzeyi” (`role_id`) – boş seçenek yok; varsayılan `code='customer_manager'` rolü; ipucu “Sonradan kişiye özel izin ver / engelle ile ince ayar yapılabilir.”; proje seçili ama rol boşsa “Yetki düzeyi seçin”.
    - “Erişebileceği projeler” (`project_ids`, onay kutuları) – yalnızca seçili firmanın projeleri; firma seçilmemişse “Önce firmayı seçin.”, firmanın projesi yoksa “Bu firmaya ait proje yok. Önce Projeler sayfasından proje ekleyin; hesabı projesiz de açabilirsiniz.”
    - “Parola” (`password`) – isteğe bağlı; doluysa ≥8 (“Parola en az 8 karakter olmalı”), ≤72 (“Parola en fazla 72 karakter olabilir”); ipucu “Boş bırakırsanız güvenli bir parola üretilir ve yalnızca bir kez gösterilir. En az 8 karakter.”
    - “Telefon” (`phone`) – isteğe bağlı, telefon regex'i.
  - Düğme “Müşteri hesabını oluştur”.
  - Sunucu: kullanıcı adı = `slugify(username || full_name)` ilk 32 karakter; regex'e uymazsa “Kullanıcı adı oluşturulamadı.” + alan “3-32 karakter; harf, rakam, . _ - kullanın”. Parola boşsa 12 karakterlik rastgele (karışıklık yaratan harfler hariç). Supabase Auth kullanıcısı `{username}@{AUTH_EMAIL_DOMAIN}` ile açılır; zaten varsa “Bu kullanıcı adı zaten kullanımda.” (alan hatası da). Profil eklenemezse Auth kullanıcısı silinir ve `pgMessage` hatası. Projeler seçiliyse `project_members` satırları eklenir.
  - Başarı mesajı (çok satırlı, seçilebilir):
    ```
    Hesap oluşturuldu. Bilgileri iletin (parola bir daha gösterilmez):
    Kullanıcı adı: {username}
    Parola: {password}
    Giriş: opsuyon.com → Giriş Yap · {n} projeye erişim verildi   (proje yoksa: · henüz projeye erişimi yok)
    ```
    Proje erişimi eklenemezse yine başarı: “Hesap oluşturuldu ancak proje erişimi verilemedi ({hata}). Kullanıcı sayfasından ekleyin.\nKullanıcı adı: …\nParola: …”. Başarıdan sonra form temizlenir (mesaj kalır).
- **İndirme/çıktı:** Yok.
- **Gezinme:** `/merkez/firmalar/ekle` (firma yoksa).
- **Özel davranışlar:** Firma değişince proje listesi istemci tarafında süzülür ve tümü işaretlenir.
- **Test senaryoları:**
  - MRK-77: `users.read` olan ama `users.manage` olmayan kullanıcı sayfayı açınca `/merkez?yetki=yok`'a yönlenir.
  - MRK-78: Arşivlenmemiş firma yokken “Müşteri hesabı açmadan önce bir firma eklemelisiniz.” uyarısı ve “Firma ekle” bağlantısı görünür, form görünmez.
  - MRK-79: Firma seçilmeden “Müşteri hesabını oluştur” → “Ad soyad zorunlu” ve “Firma seçin” hataları.
  - MRK-80: Firma seçilince yalnızca o firmanın kapalı olmayan projeleri listelenir ve hepsi işaretli gelir; projesi olmayan firmada “Bu firmaya ait proje yok…” metni görünür.
  - MRK-81: `?firma=<id>` ile açılınca Firma seçili ve projeler işaretli gelir; Yetki düzeyi varsayılan “Firma Yöneticisi” (customer_manager) rolüdür.
  - MRK-82: Kullanıcı adı “AB” → “3-32 karakter; küçük harf, rakam, nokta, tire veya alt çizgi kullanın”; parola “1234567” → “Parola en az 8 karakter olmalı”.
  - MRK-83: Kullanıcı adı ve parola boş bırakılıp “Mehmet Yılmaz” ile hesap açılınca başarı mesajında “Kullanıcı adı: mehmet-yilmaz” ve 12 karakterlik bir parola, “· 2 projeye erişim verildi” (2 proje seçiliyse) görünür; bu bilgilerle giriş yapılabilir ve kullanıcı `/panel`'e düşer.
  - MRK-84: Var olan bir kullanıcı adıyla açmaya çalışınca “Bu kullanıcı adı zaten kullanımda.” (genel ve alan hatası).
  - MRK-85: Proje işaretlenmeden açılan hesapta mesaj “… · henüz projeye erişimi yok” ile biter.

---

## /merkez/kullanicilar/merkez-ekle  (`src/app/(app)/merkez/kullanicilar/(sekme)/merkez-ekle/page.tsx`)
- **Erişim:** Layout `users.read` + sayfa `requireStaff("users.manage")`; ayrıca `roleCode !== "super_admin"` ise **`notFound()` (404)**. (Süper yönetici her izne sahip olduğundan fiilen yalnızca süper yönetici açabilir.)
- **URL parametreleri:** Yok.
- **Gösterilen veri:** Kart “Merkez personeli ekle”, açıklama “Her merkez kullanıcısına ayrı yetki verebilirsiniz: hesabı açtıktan sonra kullanıcı sayfasından tek tek izin verin veya engelleyin.” Rol listesi `roles.scope='staff'` (ada göre; süper yönetici rolü dahil).
- **Eylemler:** `StaffUserForm` → `createStaffUser` (`src/app/actions/users.ts`), şema `staffUserSchema`.
  - “Ad soyad” * (zorunlu ≤100, titleCase); “Kullanıcı adı” (ipucu “Boşsa addan üretilir.”; kurallar müşteri formuyla aynı); “Başlangıç rolü (şablon)” * (`staff_role_id`, “Merkez rolü seçin”; ipucu “Kişiye özel yetkileri oluşturduktan sonra kullanıcı sayfasından ayarlarsınız.”); “Parola” (ipucu “Boşsa güvenli parola üretilir. En az 8 karakter.”); “Telefon”.
  - Düğme “Merkez kullanıcısını oluştur”.
  - Sunucu ek denetimleri: süper yönetici değilse “Merkez hesabını yalnızca Süper Yönetici açabilir.”; rol yok/staff kapsamlı değilse “Geçersiz rol.” + alan “Geçersiz rol”.
  - Başarı mesajı: “Hesap oluşturuldu. Bilgileri iletin (parola bir daha gösterilmez):\nKullanıcı adı: …\nParola: …\nGiriş: opsuyon.com → Giriş Yap”.
- **İndirme/çıktı:** Yok.
- **Gezinme:** Sekmeler.
- **Özel davranışlar:** Yok.
- **Test senaryoları:**
  - MRK-86: `users.manage` olan süper yönetici olmayan staff `/merkez/kullanicilar/merkez-ekle` açınca 404 alır.
  - MRK-87: Süper yönetici rol seçmeden gönderince “Merkez rolü seçin” hatası.
  - MRK-88: Süper yönetici geçerli formla merkez hesabı açar → başarı mesajında kullanıcı adı/parola ve “Giriş: opsuyon.com → Giriş Yap”; yeni hesap Hesaplar listesinde “Merkez” rozeti ve seçilen rol adıyla görünür.

---

## /merkez/kullanicilar/[id]  (`src/app/(app)/merkez/kullanicilar/[id]/page.tsx` + `layout.tsx` + `data.ts`)
- **Erişim:** `loadUserDetail(id)` (`data.ts`, istek başına önbellekli): UUID değilse 404; `requireStaff("users.read")`; profil yoksa 404; **hedef personel hesabıysa `/merkez/personel/{personnel_id}`'ye yönlendirir**. `manage = users.manage && (hedef staff değil || ben süper yönetici)` — merkez hesaplarını yalnızca süper yönetici yönetir.
- **URL parametreleri:** `[id]` = profil UUID.
- **Gösterilen veri:**
  - **Layout:** “‹ Kullanıcılar” geri bağlantısı (`/merkez/kullanicilar`); başlık ad soyad; açıklama `"@{username} · {staff ise rol adı (yoksa “Merkez”), müşteri ise firma adı (yoksa “Müşteri”)}"`; sağda rozet Aktif (success) / Kısıtlı (danger).
  - **Sekmeler:** “Hesap” (exact); staff hedefte `"Kişiye özel yetkiler"` (+ `" ({n})"` istisna sayısı > 0 ise); müşteri hedefte `"Proje erişimleri ({n})"` ve (manage ise) “Projeye erişim ver”.
  - **Hesap sekmesi:** kart “Hesap”, açıklama `"Son giriş: {tarih-saat | —}"`. `manage` değilse yalnızca “Kullanıcıları yönetme yetkiniz yok.”
- **Eylemler (manage):**
  - **Parola sıfırlama** (`ResetPasswordForm` → `resetPassword`, şema `resetPasswordSchema`): “Yeni parola” (isteğe bağlı; doluysa 8–72; ipucu “Boş bırakırsanız güvenli parola üretilir.”), düğme “Parolayı sıfırla” (ikincil). Başarı: `"Yeni parola: {parola} (bir daha gösterilmez)."` (alan temizlenir). Hedef staff ve ben süper yönetici değilsem: “Merkez hesaplarını yalnızca Süper Yönetici yönetebilir.”; hedef yoksa “Kullanıcı bulunamadı.”
  - **Erişim** bölümü: başlık “Erişim”; metin aktifse “Kısıtlandığında kullanıcı anında sisteme giremez.”, kısıtlıysa “Hesap kısıtlı; yeniden aktifleştirebilirsiniz.” Düğme “Hesabı kısıtla” (kırmızı) / “Hesabı aktifleştir” (yeşil) → form `setUserActive` (`id`, `active` = “0”/“1”). Kendi hesabımda düğme pasif + “Kendi hesabınızı kısıtlayamazsınız.” Sunucu: kendi hesabı ya da (süper yönetici değilken) merkez hedefi sessizce yok sayılır; DB hatası (ör. son süper yönetici) sessizce yok sayılır; başarıda Auth tarafında da ban (`876000h`) / kaldırma. Onay yok, mesaj yok.
  - **Merkez rolü** (yalnızca hedef staff ise; `StaffRoleForm` → `updateStaffRole`, şema `staffRoleSchema`): “Merkez rolü (şablon)” (boş seçenek yok; liste staff rolleri, süper yönetici rolü yalnızca ben süper yöneticiysem), düğme “Rolü güncelle”. Başarı “Rol güncellendi.”; hatalar: “Merkez rolünü yalnızca Süper Yönetici değiştirebilir.”, “Geçersiz rol.”, “Bu rolü yalnızca süper yönetici atayabilir.”, “Kendi süper yönetici rolünüzü kaldıramazsınız.”
- **İndirme/çıktı:** Yok.
- **Gezinme:** `/merkez/kullanicilar`, sekmeler (`/yetkiler`, `/erisim`, `/erisim-ver`).
- **Özel davranışlar:** Sekme başlığı metadata yok → varsayılan başlık.
- **Test senaryoları:**
  - MRK-89: Personel hesabının profil id'si ile `/merkez/kullanicilar/<id>` açılınca `/merkez/personel/<personnel_id>`'ye yönlenir.
  - MRK-90: `users.read` olup `users.manage` olmayan kullanıcı Hesap sekmesinde yalnızca “Kullanıcıları yönetme yetkiniz yok.” görür.
  - MRK-91: `users.manage` olan süper yönetici olmayan kullanıcı bir merkez hesabını açınca da “Kullanıcıları yönetme yetkiniz yok.” görür; müşteri hesabında formlar görünür.
  - MRK-92: Müşteri hesabında “Parolayı sıfırla” (boş) → “Yeni parola: XXXXXXXXXXXX (bir daha gösterilmez).”; eski parolayla giriş başarısız, yenisiyle başarılı.
  - MRK-93: Parola alanına “kisa” yazılınca “Parola en az 8 karakter olmalı”.
  - MRK-94: “Hesabı kısıtla” → başlık rozeti “Kısıtlı”, düğme “Hesabı aktifleştir” olur; kullanıcı giriş yapamaz (açık oturumu da yenilenemez).
  - MRK-95: Kendi hesabımın sayfasında kısıtla düğmesi pasif ve “Kendi hesabınızı kısıtlayamazsınız.” yazar.
  - MRK-96: Süper yönetici bir merkez hesabının rolünü değiştirir → “Rol güncellendi.”; başlık açıklamasında yeni rol adı görünür.
  - MRK-97: Süper yönetici kendi rolünü süper yönetici olmayan bir role çevirmeye çalışınca “Kendi süper yönetici rolünüzü kaldıramazsınız.”
  - MRK-98: Merkez hedefte sekmeler “Hesap” + “Kişiye özel yetkiler”; müşteri hedefte “Hesap” + “Proje erişimleri (n)” + (manage) “Projeye erişim ver”.

---

## /merkez/kullanicilar/[id]/erisim  (`src/app/(app)/merkez/kullanicilar/[id]/erisim/page.tsx`)
- **Erişim:** `loadUserDetail` (users.read); hedef müşteri değilse **404**. Değiştirme kontrolleri yalnızca `manage`.
- **URL parametreleri:** `[id]`.
- **Gösterilen veri:**
  - Kart “Proje erişimleri”, açıklama “Kullanıcı yalnızca burada tanımlı projelere ve verilen izinlere ulaşır.”
  - Kaynak: `project_members` (`user_id=id`, `projects(id,name,service_line)`), `member_permission_overrides`, `role_permissions`, `permissions` (yalnızca `customer_grantable=true` olanlar, `sort_order` sırası).
  - Boş: “Henüz hiçbir projeye erişimi yok” / “Projeye erişim ver sekmesinden bir proje ekleyin.”
  - Her üyelik: proje adı (→ `/projeler/{projectId}`); `<details>` “İzinleri ince ayarla ({n} istisna)” (varsayılan kapalı). İçinde her yetki satırı: açıklama + etkin durum “• erişebilir” (yeşil) / “• erişemez” (gri). Etkin = istisna “allow” ya da (istisna yok ve rol bu yetkiyi içeriyor).
- **Eylemler (manage):**
  - Rol değiştir: açılır liste (müşteri rolleri, mevcut seçili, `aria-label="Rol"`) + “Rolü değiştir” → `changeMembershipRole` (`id`, `user_id`, `role_id`). Onay/mesaj yok.
  - “Erişimi kaldır” (kırmızı metin) → `removeMembership` (`id`, `user_id`). **Onay penceresi yok**, mesaj yok.
  - İzin istisnası: üçlü düğme grubu `"Rol (var|yok)"` / “İzin ver” / “Engelle” → `setOverride` (`member_id`, `user_id`, `permission_code`, `mode` = `default|allow|deny`). Seçili düğme `aria-pressed=true` ve renkli (Rol=mavi, İzin ver=yeşil, Engelle=kırmızı). `default` istisnayı siler, diğerleri upsert eder.
- **İndirme/çıktı:** Yok.
- **Gezinme:** `/projeler/{projectId}`.
- **Özel davranışlar:** Tüm eylemler sunucu formu; sonrasında `/merkez/kullanicilar/{id}` layout'u yeniden doğrulanır (sekme sayacı güncellenir). `<details>` açık/kapalı durumu gönderimden sonra korunmaz (**BELIRSIZ**: tarayıcı/React yeniden çizimine bağlı).
- **Test senaryoları:**
  - MRK-99: Merkez kullanıcısının `/erisim` sekmesi URL ile açılınca 404.
  - MRK-100: Projesi olmayan müşteri hesabında “Henüz hiçbir projeye erişimi yok” görünür.
  - MRK-101: Rol listesinden başka rol seçip “Rolü değiştir” → sayfa yenilenince yeni rol seçili; ince ayar listesindeki “erişebilir/erişemez” durumları yeni rolün yetkilerine göre değişir.
  - MRK-102: Rolde olmayan bir yetkide “İzin ver” → satır “• erişebilir” olur, özet “(1 istisna)”; “Rol (yok)” tıklanınca istisna silinir ve “• erişemez”e döner.
  - MRK-103: Rolde olan yetkide “Engelle” → “• erişemez” (kırmızı düğme seçili); müşteri o projede ilgili ekrana erişemez.
  - MRK-104: “Erişimi kaldır” onaysız uygulanır; proje listeden kalkar, sekme etiketi “Proje erişimleri (n-1)” olur.
  - MRK-105: `users.manage` olmayan kullanıcı listeyi ve etkin durumları görür ama rol seçici, “Erişimi kaldır” ve istisna düğmeleri görünmez.

---

## /merkez/kullanicilar/[id]/erisim-ver  (`src/app/(app)/merkez/kullanicilar/[id]/erisim-ver/page.tsx`)
- **Erişim:** `loadUserDetail` (users.read); hedef müşteri değilse veya `manage` değilse **404**.
- **URL parametreleri:** `[id]`.
- **Gösterilen veri:** Kart “Projeye erişim ver”, açıklama “Yalnızca kullanıcının firmasına ait projeler listelenir.” Seçenekler: kullanıcının firmasının **tüm** projeleri (durumdan bağımsız) eksi zaten üyesi olunanlar. Hiç kalmadıysa: “Eklenecek proje yok” / “Kullanıcı, firmasının tüm projelerine zaten erişebiliyor.”
- **Eylemler:** `MembershipForm` → `addMembership` (`src/app/actions/users.ts`), şema `membershipSchema` (`user_id`, `project_id`, `role_id` hepsi UUID). Alanlar “Proje” * (“Proje seçin” / “Proje geçersiz”), “Rol” * (boş seçenek yok; varsayılan `code='customer_viewer'` rolü). Düğme “Erişim ver”. Başarı “Proje erişimi verildi.” (form temizlenir; `revalidatePath` ile sayfa ve sekme sayacı yenilenir, eklenen proje seçeneklerden kalkar); DB hatası `pgMessage` (ör. aynı üyelik → “Bu kayıt zaten mevcut.”).
- **İndirme/çıktı:** Yok.
- **Gezinme:** Sekmeler.
- **Özel davranışlar:** `customer_viewer` rolü yoksa Rol varsayılanı boş kalır (**BELIRSIZ**: tarayıcı ilk seçeneği gösterirken form değeri boş olabilir → “Rol seçin” hatası).
- **Test senaryoları:**
  - MRK-106: `users.manage` olmayan kullanıcı `/erisim-ver` açınca 404; merkez hedefte de 404.
  - MRK-107: Firmanın tüm projelerine erişimi olan hesapta “Eklenecek proje yok”.
  - MRK-108: Proje seçmeden “Erişim ver” → “Proje seçin”.
  - MRK-109: Proje + varsayılan rol (`code=customer_viewer` olan müşteri rolü) ile “Erişim ver” → “Proje erişimi verildi.”; “Proje erişimleri” sekmesinde proje görünür ve proje bu sekmenin listesinden çıkar.

---

## /merkez/kullanicilar/[id]/yetkiler  (`src/app/(app)/merkez/kullanicilar/[id]/yetkiler/page.tsx`)
- **Erişim:** `loadUserDetail` (users.read); hedef staff değilse **404**. Düzenleme `canEditStaffPerms = ben süper yönetici && hedef staff && hedef süper yönetici değil` (hedefin süper yönetici olduğu rol adının “Süper Yönetici” olmasıyla anlaşılır).
- **URL parametreleri:** `[id]`.
- **Gösterilen veri:**
  - Kart “Kişiye özel yetkiler”; açıklama hedef süper yöneticiyse “Süper yönetici tüm yetkilere sahiptir; kısıtlanamaz.” (liste gösterilmez), değilse “Rol bir şablondur. Aşağıdan bu kişi için tek tek izin verebilir veya engelleyebilirsiniz.”; sağda `"{n} kişiye özel ayar"`.
  - Yetkiler `permissions` tablosundan (tümü), modüle göre gruplu `<details>`: başlık modül etiketi (`PERMISSION_GROUPS`: Projeler, Personel ve izin, İş Planlama, Belgeler, Finans ve cari hesap, Devriye, Ziyaretçi Takip, Mesajlar, Teklifler, Yönetim; bilinmeyen modülde kod), sağda o gruptaki istisna sayısı (0 ise boş). İstisnası olan grup varsayılan açık.
  - Satır: açıklama + “• yapabilir” (yeşil) / “• yapamaz” (gri). Etkin = allow ya da (istisna yok ve hedefin rolünde var).
  - Düzenleyemeyen (ve hedef süper yönetici değil) için alt not: “Kişiye özel yetkiyi yalnızca süper yönetici değiştirebilir.”
- **Eylemler (canEditStaffPerms):** Üçlü düğme `"Rol (var|yok)"` / “İzin ver” / “Engelle” → `setStaffOverride` (`user_id`, `permission_code`, `mode`). Sunucu süper yönetici değilse sessizce döner. Onay/mesaj yok; sekme etiketindeki sayı güncellenir.
- **İndirme/çıktı:** Yok.
- **Gezinme:** Sekmeler.
- **Özel davranışlar:** İstisna değişikliği hedef kullanıcının bir sonraki isteğinde menü ve erişimine yansır (`my_global_permissions`).
- **Test senaryoları:**
  - MRK-110: Müşteri hedefte `/yetkiler` 404.
  - MRK-111: Hedef süper yönetici ise yalnızca “Süper yönetici tüm yetkilere sahiptir; kısıtlanamaz.” açıklaması görünür, liste yoktur.
  - MRK-112: Süper yönetici olmayan izleyici listeyi görür, düğme grupları görünmez ve alt notta “Kişiye özel yetkiyi yalnızca süper yönetici değiştirebilir.” yazar.
  - MRK-113: Süper yönetici, rolünde `audit.read` olmayan bir merkez kullanıcısına “İzin ver” uygular → satır “• yapabilir”, sekme “Kişiye özel yetkiler (1)”; o kullanıcı `/merkez/islem-gecmisi` sayfasını açabilir.
  - MRK-114: Rolünde olan bir yetkiye “Engelle” → “• yapamaz”; kullanıcı ilgili sayfada `/merkez?yetki=yok`'a yönlenir. “Rol (var)” ile istisna kaldırılınca erişim geri gelir.

---

## /merkez/moduller  (`src/app/(app)/merkez/moduller/page.tsx`)
- **Erişim:** Sayfanın kendi denetimi yok; `(app)` layout `requireUser` (personel → `/gorevlerim`). Hedef sayfa kendi denetimini yapar (`requireStaff("access.manage")`).
- **URL parametreleri:** Yok.
- **Gösterilen veri:** Yok — eski adres. Koşulsuz `redirect("/merkez/yetkiler/musteri-ekranlari")`. Yükleme iskeleti `stats={false}`.
- **Eylemler:** Yok.
- **İndirme/çıktı:** Yok.
- **Gezinme:** → `/merkez/yetkiler/musteri-ekranlari`. Menüde “Roller ve yetkiler” öğesi `/merkez/moduller` yolunda da aktif görünür (`match`).
- **Özel davranışlar:** Kalıcı yönlendirme değil (Next `redirect`, 307).
- **Test senaryoları:**
  - MRK-115: `access.manage` sahibi staff `/merkez/moduller` açınca `/merkez/yetkiler/musteri-ekranlari`'ya yönlenir.
  - MRK-116: Müşteri hesabı `/merkez/moduller` açınca önce müşteri ekranlarına, oradan `/panel`'e yönlenir; `access.manage` olmayan staff `/merkez?yetki=yok`'a düşer.

---

## /merkez/personel  (`src/app/(app)/merkez/personel/(sekme)/page.tsx`)
- **Erişim:** Layout + sayfa `requireStaff("personnel.read")`; yetkisiz → `/merkez?yetki=yok`. Sekmeler: “Personel listesi” (exact), `personnel.manage` → “Personel ekle”, `documents.manage` → “Evrak ekle”.
- **URL parametreleri:**
  - `ad` → `full_name ilike %…%` (`% _ \` silinir). `unvan` → `title ilike`.
  - `firma` (UUID) → `organization_id`.
  - `hat` → `service_line` (serbest değer).
  - `yil` (4 hane) → `hire_date` o yıl içinde.
  - `durum`: `tumu` | `aktif` (varsayılan; geçersiz de) | `pasif` | `ayrildi` → `active`/`passive`/`terminated`.
  - `sayfa`: sayfa > 1 ve boşsa **1. sayfaya** yönlendirir (diğer listelerden farklı: son sayfaya değil).
  - Sıralama `full_name`, `id`.
- **Gösterilen veri:**
  - Bölüm başlığı “Personel”; açıklama sekmeye göre: liste “Müşteri firmaların kadrosundaki personel. Projelere atamalar proje sayfasından yapılır.”; ekle “Yeni personel kartı. Projeye atama, proje sayfasının Personel sekmesinden yapılır.”; evrak-ekle “Personele ait evrak (özlük, sağlık raporu, eğitim belgesi…) yükleyin. Evrak, personelin çalıştığı projeye bağlanır.”
  - Filtre (tablo sütun sırasıyla): “Ad soyad” (yer tutucu “Birkaç harf yazın…”), “Çalıştığı firma” (Tümü + tüm firmalar), “Ünvan” (yer tutucu “Örn. güvenlik”), “Hizmet alanı” (Tümü + aktif hatlar), “İşe giriş yılı” (Tümü + bu yıldan en eski `hire_date` yılına kadar azalan; en erken 1970), “Durum” (Tümü/Aktif/Pasif/Ayrıldı; boş seçenek yok).
  - Kart başlığı `"{total} personel"`; açıklama `durum≠tumu` ise `"Durum: {Aktif|Pasif|Ayrıldı}"`.
  - Tablo (`personnel`: `id, full_name, title, service_line, organization_id, hire_date, status`): **Ad soyad** (→ `/merkez/personel/{id}`), **Çalıştığı firma** (yoksa “—”), **Ünvan** (“—”), **Hizmet alanı** (aktif hat adı; pasif hattaki ya da boş → “—”), **İşe giriş** (`formatDate`), **Durum** rozeti: Aktif=success, Pasif=warning, Ayrıldı=neutral.
  - Boş: başlık “Personel bulunamadı”; açıklama `durum=aktif` ise “Pasif veya ayrılan personeli görmek için Durum filtresini değiştirin.”, değilse “Filtreleri değiştirip tekrar deneyin.”; `personnel.manage` varsa “Personel ekle” düğmesi (→ `/merkez/personel/ekle`).
- **Eylemler:** Yok.
- **İndirme/çıktı:** Yok.
- **Gezinme:** `/merkez/personel/{id}`, `/merkez/personel/ekle`, `/merkez/personel/evrak-ekle`.
- **Özel davranışlar:** Kişisel alanlar (telefon vb.) listede yok (sütun düzeyinde okuma kısıtı).
- **Test senaryoları:**
  - MRK-117: `personnel.read` olmayan staff `/merkez/personel` açınca `/merkez?yetki=yok`'a yönlenir.
  - MRK-118: Varsayılan liste yalnızca `status='active'` personeli gösterir, kart açıklaması “Durum: Aktif”.
  - MRK-119: `durum=pasif` → yalnızca Pasif (turuncu rozet); `durum=ayrildi` → yalnızca Ayrıldı (gri); `durum=tumu` → hepsi ve kart açıklaması yok.
  - MRK-120: `ad=fat` ile adında “fat” geçenler; `unvan=güvenlik` ile ünvanında geçenler listelenir.
  - MRK-121: `firma=<id>` yalnızca o firmanın kadrosundakileri; `hat=temizlik` yalnızca temizlik hattındakileri; `yil=2024` yalnızca 2024'te işe girenleri listeler.
  - MRK-122: Sonuç yokken `durum=aktif` ise boş durum açıklaması “Pasif veya ayrılan personeli görmek için Durum filtresini değiştirin.”; `personnel.manage` sahibinde “Personel ekle” düğmesi görünür.
  - MRK-123: `?sayfa=99` (boş) açılınca 1. sayfaya yönlenir.
  - MRK-124: `documents.manage` olmayan ama `personnel.manage` olan kullanıcı “Personel listesi” ve “Personel ekle” sekmelerini görür, “Evrak ekle”yi görmez.

---

## /merkez/personel/ekle  (`src/app/(app)/merkez/personel/(sekme)/ekle/page.tsx`)
- **Erişim:** Layout `personnel.read` + sayfa `requireStaff("personnel.manage")`; yetkisiz → `/merkez?yetki=yok`.
- **URL parametreleri:** Yok.
- **Gösterilen veri:** Kart “Yeni personel”; açıklama yalnızca `leaves.manage` varsa: “İşe giriş tarihi girilirse bu yılın yasal yıllık izin hakkı (İş Kanunu md. 53) izin bakiyesine otomatik yazılır.” Seçenekler: aktif hizmet alanları, tüm firmalar.
- **Eylemler:** `PersonnelForm` (`src/components/forms/admin-forms.tsx`) → `createPersonnel` (`src/app/actions/personnel.ts`), şema `personnelCreateSchema` (`src/lib/schemas-personnel.ts`). Düğme “Personeli kaydet”.
  - **“İş bilgileri”**: “Ad” * (≤60, titleCase), “Soyad” * (≤60, titleCase), “Ünvan” (≤80, titleCase, yer tutucu “Örn. Güvenlik Görevlisi”), “Hizmet alanı” (seçim, isteğe bağlı), “Çalıştığı firma” (seçim, isteğe bağlı; ipucu “Personelin kadrosunda olduğu müşteri. Boşsa ilk atandığı projenin firması yazılır.”), “İşe giriş” (tarih; “İşe giriş geçerli bir tarih olmalı”; doğum tarihinden sonra olmalı: “İşe giriş tarihi doğum tarihinden sonra olmalı”).
  - **“Kişisel bilgiler”**: “Doğum tarihi” (bugünden sonra olamaz: “Doğum tarihi bugünden sonra olamaz”), “Doğum yeri” (≤80, titleCase), “Memleketi” (≤80, titleCase), “Medeni hali” (Seçin…/Bekar/Evli), “Telefon” (telefon regex'i), “E-posta” (e-posta regex'i), “Yedek telefon” (telefon regex'i), “Yedek telefon kime ait” (≤80, titleCase, yer tutucu “Örn. Eşi Ayşe Yılmaz”), “Adres” (çok satırlı, ≤300). Yalnızca `personnel.sensitive.read` varsa: “TC kimlik no” (11 hane, algoritma: “Geçerli bir 11 haneli TC kimlik no girin”; ipucu “Algoritma ile doğrulanır; yalnızca yetkili merkez kullanıcıları görür”), “IBAN” (mod-97, TR ise 26 karakter: “Geçerli bir IBAN girin (TR ile başlayan 26 karakter)”; yer tutucu “TR00 0000 0000 0000 0000 0000 00”).
  - **Canlı özet kutusu** (`PersonnelSummary`): “Yaş” (`ageOf`), “Çalışma süresi” (`tenureLabel`: “3 yıl 4 ay”, “1 aydan az”, “henüz başlamadı”), “Yasal yıllık izin hakkı” (`"{gün} gün / yıl"` + gerekçe metni, ör. “1–5 yıl kıdem: 14 gün”, “1 yıl dolmadan yıllık izin hak edilmez (İş K. md. 53)”, “50 yaş ve üstü: en az 20 gün”; ≥1 yıl ise “İşe girişten bu yana: {toplam} gün ({detay})”). Tarih yoksa “—”.
  - **“Kartlar ve süreli belgeler”**: “Yemek kartı no” (≤40; altında “Kart kaydedilince teslim formu basılabilir.”), “Sağlık raporu geçerlilik bitişi” (tarih; ipucu “Bitişe 6 ay kala her gün uyarı verilir”), “Güvenlik kimlik kartı geçerlilik bitişi” (aynı ipucu).
  - **“Beden ölçüleri”**: “Boy” (cm, tam sayı 100–250), “Kilo” (kg, tam sayı 30–250), “Pantolon ölçüsü”, “Gömlek ölçüsü”, “Mont ölçüsü”, “Ayakkabı no” (her biri ≤10). Hatalar: “Boy en az 100 olmalı”, “Boy tam sayı olmalı” vb.
  - Sunucu: TC/IBAN girilmiş ama yetki yoksa “TC kimlik / IBAN girmek için yetkiniz yok.” (+ alan). İşe giriş tarihi varsa `leave_balances` bu yıl için otomatik açılır (yetki/hata sessizce yok sayılır). TC/IBAN `personnel_private`'a yazılır (IBAN boşluksuz büyük harf).
  - Başarı: “Personel eklendi.” (form temizlenir).
- **İndirme/çıktı:** Yok (yemek kartı formu yalnızca kayıtlı personelde).
- **Gezinme:** Sekmeler.
- **Özel davranışlar:** Özet kutusu tarihler değiştikçe anında güncellenir.
- **Test senaryoları:**
  - MRK-125: `personnel.manage` olmayan kullanıcı `/merkez/personel/ekle` açınca `/merkez?yetki=yok`'a yönlenir.
  - MRK-126: Ad/Soyad boşken kaydet → “Ad zorunlu”, “Soyad zorunlu”.
  - MRK-127: Doğum tarihi yarın → “Doğum tarihi bugünden sonra olamaz”; işe giriş doğum tarihinden önce → “İşe giriş tarihi doğum tarihinden sonra olmalı”.
  - MRK-128: Geçersiz TCKN “12345678901” → “Geçerli bir 11 haneli TC kimlik no girin”; geçersiz IBAN → “Geçerli bir IBAN girin (TR ile başlayan 26 karakter)”.
  - MRK-129: `personnel.sensitive.read` olmayan kullanıcıda TC kimlik no ve IBAN alanları görünmez.
  - MRK-130: Boy “99” → “Boy en az 100 olmalı”; “170.5” → “Boy tam sayı olmalı”.
  - MRK-131: İşe giriş 3 yıl 2 ay önce, doğum 30 yıl önce girilince özet “Çalışma süresi: 3 yıl 2 ay”, “14 gün / yıl”, “1–5 yıl kıdem: 14 gün”, “İşe girişten bu yana: 42 gün (3 yıl × 14 gün)” gösterir.
  - MRK-132: Geçerli kayıt → “Personel eklendi.”; personel listesinde “Aktif” olarak görünür; `leaves.manage` sahibinde bu yılın izin bakiyesi satırı oluşur.
  - MRK-133: “mehmet” adı alandan çıkınca “Mehmet” olur.

---

## /merkez/personel/evrak-ekle  (`src/app/(app)/merkez/personel/(sekme)/evrak-ekle/page.tsx` + `personnel-doc-form.tsx`)
- **Erişim:** Layout `personnel.read` + sayfa `requireStaff("documents.manage")`; yetkisiz → `/merkez?yetki=yok`.
- **URL parametreleri:**
  - `personel` (UUID): personel önceden seçili gelir. Aktif ataması yoksa kırmızı uyarı: “**{ad}** için aktif proje ataması yok; evrak bir projeye bağlanarak saklandığı için önce personeli bir projeye atayın.” + “Personel kartına dön” (→ `/merkez/personel/{id}`); bu durumda ön seçim yapılmaz.
  - `kategori`: aktif personel kategorilerinden biriyse önceden seçili. `kategori=egitim` ise kart başlığı “Eğitim ekle”, açıklama “Her eğitim ayrı belge olarak yüklenir; Eğitimler ekranında ve personel kartındaki Evraklar bölümünde görünür.” ve sağda “← Eğitimlere dön” (→ `/egitimler/{personelId}` ya da `/egitimler`).
- **Gösterilen veri:**
  - Varsayılan kart “Evrak ekle”, açıklama “Yüklenen evrak personel kartındaki Evraklar bölümünde ve ilgili evrak sayfalarında görünür.”
  - Sabit turuncu bilgi: “Listede yalnızca **aktif proje ataması olan** personel çıkar. Projeye atanmamış personele evrak eklemek için önce proje sayfasından atama yapın.”
  - Personel seçenekleri: `personnel_assignments` (`end_date IS NULL`, en fazla 5000) → `"{ad} — {proje adı}"`, Türkçe sıralı. Kategoriler: `document_categories` (`scope='personnel'`, `is_active`, `sort_order`).
  - Personel yoksa: “Aktif proje ataması olan personel yok.”; kategori yoksa: “Tanımlı personel evrakı kategorisi yok.” (form gösterilmez).
- **Eylemler:** `PersonnelDocForm` → `registerPersonnelDocument` (`src/app/actions/personnel-docs.ts`) → `registerDocument` (`src/app/actions/documents.ts`); şema `personnelDocumentSchema`. Düğme “Evrakı kaydet” (yükleme simgeli).
  - Alanlar: “Personel” * (aranabilir seçim; seçilince gizli `project_id` = aktif atamanın projesi), “Kategori” *, “Evrak durumu” paneli, “Başlık” * (≤140, titleCase, yer tutucu “Örn. Sağlık Raporu 2026”), kategori `requires_period` ise “Ay” (Ocak…Aralık, varsayılan bu ay) + “Yıl” (varsayılan bu yıl), “Dosya” * (bkz. özel), onay kutusu “Müşteri bu belgeyi görebilsin” (varsayılan işaretli; ipucu “Müşteri, personelin çalıştığı projede bu evrak türünü görme yetkisi varsa görür.”).
  - Doğrulama: “Personel seçin”, “Kategori zorunlu”, “Başlık zorunlu”, dosya yoksa “Önce bir dosya yükleyin”.
  - Sunucu hataları: aktif atama yok → “Bu personelin aktif proje ataması yok; evrak eklemek için önce bir projeye atayın.” (+ alan “Aktif proje ataması yok”); proje değişmiş → “Personelin projesi değişmiş. Sayfayı yenileyip dosyayı yeniden seçin.”; geçersiz kategori → “Lütfen işaretli alanları düzeltin.” + alan “Geçerli bir personel evrakı kategorisi seçin”; dosya yolu projeyle uyuşmuyor → “Geçersiz dosya yolu.”; DB hatası → `pgMessage` (yüklenen dosya başka kayda ait değilse Storage'dan silinir).
  - Dönem yalnızca `requires_period` kategorilerde yazılır. Başarı: “Belge yüklendi.” — form ve alanlar sıfırlanır (alt bileşen yeniden kurulur).
- **İndirme/çıktı:** Yok (yükleme). Dosya Storage `documents` kovasına `{projectId}/{kategori}/{uuid}-{slug}.{ext}` yoluna imzalı URL ile doğrudan PUT edilir.
- **Gezinme:** `/merkez/personel/{id}`, `/egitimler`, `/egitimler/{id}`.
- **Özel davranışlar:**
  - **Dosya alanı:** tıklanabilir kesikli kutu; metin “Dosya seçmek için tıklayın (PDF, Excel, Word, görsel — en fazla 50 MB)” → yüklenirken “Yükleniyor…” (dönen simge) → başarıda “{dosya adı} yüklendi” (yeşil ✓). Personel veya kategori seçilmeden dosya seçilirse “Önce personeli ve kategoriyi seçin”; > 50 MB → “Dosya 50 MB'tan büyük olamaz”; `prepareUpload` hatası ya da PUT başarısızsa “Dosya yüklenemedi” (veya sunucu mesajı). Tür kısıtı yok (`accept` yok).
  - **Personel değişirse** ve yüklenmiş dosya başka projenin klasöründeyse dosya alanları temizlenir ve “Personel değişti; dosyayı yeniden seçin” hatası.
  - **“Evrak durumu” paneli:** personel seçilince `personnelDocStatus` (sunucu eylemi) ile yüklü kategori kodları getirilir; yalnızca özlük dosyasında beklenen türler (`requiredCodes(FILE_SECTIONS)`: sozlesme, isg_evraklari, nufus_kimlik, ikametgah, adli_sicil, saglik_raporu, fazla_calisma_muvaffakat, gece_calisma_muvaffakat, yillik_izin_muvaffakat, transfer_muvaffakat) ve aktif kategorilerde olanlar listelenir. Başlık “Evrak durumu” + `"{yüklü} / {toplam} yüklü · eksik olana tıklayınca kategori seçilir"` (yüklenirken dönen simge). Yüklü: yeşil sol kenarlı “Yüklendi”; eksik: kırmızı “Yüklenmemiş”. Bir satıra tıklayınca Kategori o tür olur.
- **Test senaryoları:**
  - MRK-134: `documents.manage` olmayan kullanıcı `/merkez/personel/evrak-ekle` açınca `/merkez?yetki=yok`'a yönlenir.
  - MRK-135: Personel listesinde yalnızca aktif ataması olanlar “Ad — Proje” biçiminde görünür.
  - MRK-136: `?personel=<atamasız id>` ile açılınca kırmızı uyarı ve “Personel kartına dön” bağlantısı çıkar, Personel alanı boş gelir.
  - MRK-137: `?kategori=egitim&personel=<id>` ile açılınca başlık “Eğitim ekle”, Kategori “Eğitim” seçili, “← Eğitimlere dön” `/egitimler/<id>`'ye gider.
  - MRK-138: Personel seçmeden dosya seçilince “Önce personeli ve kategoriyi seçin” hatası.
  - MRK-139: 60 MB dosya → “Dosya 50 MB'tan büyük olamaz”.
  - MRK-140: Personel seçilince “Evrak durumu” paneli yüklü/eksik türleri gösterir; eksik bir türe tıklanınca Kategori o türe geçer.
  - MRK-141: Aylık (dönemli) bir kategori seçilince Ay ve Yıl alanları görünür; dönemsiz kategoride görünmez.
  - MRK-142: Dosya yüklenmeden “Evrakı kaydet” → “Önce bir dosya yükleyin”.
  - MRK-143: Geçerli yükleme → “Belge yüklendi.”, form sıfırlanır; personel kartının “Evraklar (n)” sayacı 1 artar ve belge ilgili kategoride listelenir.
  - MRK-144: Dosya yüklendikten sonra farklı projede çalışan başka bir personel seçilince dosya temizlenir ve “Personel değişti; dosyayı yeniden seçin” hatası görünür.
  - MRK-145: “Müşteri bu belgeyi görebilsin” işareti kaldırılarak kaydedilen belge evraklar listesinde “Müşteriye gizli” etiketiyle görünür.

---

## /merkez/personel/[id]  (`src/app/(app)/merkez/personel/[id]/page.tsx` + `layout.tsx`)
- **Erişim:** Layout + sayfa `requireStaff("personnel.read")`. UUID değilse / personel yoksa 404. Düzenleme `personnel.manage`; hassas veriler `personnel.sensitive.read`; hesap yönetimi `personnel.accounts` veya `users.manage`.
- **URL parametreleri:** `[id]` = personel UUID.
- **Gösterilen veri:**
  - **Layout başlığı (tüm personel sekmelerinde):** “‹ Personel” (→ `/merkez/personel`); başlık ad soyad; açıklama `" · "` ile birleşen: ünvan, firma adı, `"{yaş} yaş"` (doğum tarihi `personnel_personal`'dan; yetki yoksa yok), `"Çalışma süresi: {süre}"`, `"Yasal yıllık izin: {gün} gün/yıl"` (+ kıdem > 1 yıl ise `" (işe girişten bu yana {toplam} gün)"`). Sağda (`documents.manage`) “Evrak ekle” (→ `/merkez/personel/evrak-ekle?personel={id}`) ve durum rozeti: Aktif=success, **Pasif ve Ayrıldı=neutral** (listedeki turuncu Pasif'ten farklı).
  - **Sekmeler:** “Personel kartı” (exact), `"Proje görevlendirmeleri ({tüm atama sayısı})"`, `"Evraklar ({personnel_id'li belge sayısı})"`.
  - **“Personel hesabı” kartı** (`PersonnelAccountCard`): açıklama “Personel kendi telefonundan giriş yapar: kendisine atanan görevleri görür, kabul eder ya da sorun bildirir; onaylanan bordrolarını görür.” Hesap varsa rozet: kapalı → “Kapalı” (neutral), `must_change_password` → “İlk giriş bekleniyor” (warning), aksi “Aktif” (success); alanlar “Kullanıcı adı” (mono), “Son giriş” (TR saat dilimi; yoksa “Henüz giriş yapmadı”), “Giriş adresi” (`{SITE_URL}/giris`, şemasız). Hesap yoksa: ayrılmışsa “Ayrılmış personele hesap açılmaz.”, değilse “Bu personelin henüz hesabı yok.”; yönetemeyen ve ayrılmamışsa ek not “Hesabı merkez ya da yetkili site müdürü açar.” Kaynak: `personnel_accounts` RPC.
  - **`personnel.manage` YOKSA:** önce kart “Bilgiler” (salt okunur): Telefon, E-posta, İşe giriş, Doğum tarihi, Doğum yeri, Memleketi, Medeni hali (Bekar/Evli), Yedek telefon (`"{tel} — {kime ait}"`), Adres, Boy / kilo (`"{n} cm · {n} kg"`), Beden ölçüleri (`"Pantolon X · Gömlek Y · Mont Z · Ayakkabı W"`), Yemek kartı no (mono), Sağlık raporu bitişi, Güvenlik kimlik kartı bitişi, (hassas yetki) TC kimlik no, IBAN (mono). Boşlar “—”. Sonra hesap kartı.
  - **`personnel.manage` VARSA:** önce hesap kartı, sonra kart “Personel kartı” (açıklama “Bilgileri düzenleyebilirsiniz. Ayrılan personel için durumu 'Ayrıldı' yapın.”) + düzenleme formu, sonra kart “Kartı sil” (açıklama “Puantaj, izin kaydı, vardiya, belge, maaş veya görev kaydı olmayan personel silinebilir; proje atamaları ve izin bakiyesi kartla birlikte silinir.”).
- **Eylemler:**
  - **Düzenleme** (`PersonnelEditForm` → `updatePersonnel`, şema `personnelEditSchema`; `resetOnSuccess=false`; düğme “Kartı kaydet”): alanlar /merkez/personel/ekle ile aynı + “Durum” (Aktif/Pasif/Ayrıldı; boş seçenek yok). “Çalıştığı firma” alanının durumu (`orgChange`):
    - `free` (hiç ataması yok): düzenlenebilir; ipucu “Henüz projeye atanmadı; firmayı değiştirebilirsiniz.”
    - `active` (aktif görev var): **pasif**; ipucu “Aktif görevi var. Başka firmaya geçirmek için önce görevden alın.”
    - `super` (geçmiş görev var + ben süper yönetici): düzenlenebilir; ipucu “Başka firmaya geçirebilirsiniz (Süper Yönetici). Eski firmadaki geçmiş görev ve evrak kayıtları yerinde kalır.”
    - `locked` (geçmiş görev var, süper yönetici değil): **pasif**; ipucu “Daha önce projede çalıştığı için firmasını yalnızca Süper Yönetici değiştirebilir.”
    - Sunucu aynı kuralı uygular: “Personelin aktif bir görevi var. Firmayı değiştirmek için önce görevden alın.” (+ alan “Önce aktif görevden alın”); “Daha önce projede çalışmış personelin firmasını yalnızca Süper Yönetici değiştirebilir.” (+ alan “Yalnızca Süper Yönetici değiştirebilir”).
    - Durum ilk kez “Ayrıldı” yapılınca `termination_date` = bugün (TR); sonra korunur; başka duruma geçince `null`.
    - Hassas yetki varsa `personnel_private` upsert edilir (boş bırakmak TC/IBAN'ı siler).
    - İşe giriş tarihi değiştiyse bu yılın **otomatik** izin bakiyesi yeniden hesaplanır (elle girilmiş bakiyeye dokunulmaz).
    - Başarı: “Personel kartı güncellendi.”
    - **Yemek kartı teslim formu**: “Yemek kartı no” altında bağlantı “Yemek kartı teslim formu bas” (yazıcı simgesi) → yeni sekmede `/api/personel/{id}/form/yemek-karti?no={formdaki no}`; numara boşsa gri, `aria-disabled`, tıklama engellenir. Kaydedilmemiş numarayla da basılır.
  - **Kartı sil** (`DeletePersonnelButton` → `deletePersonnel`): düğme “Personel kartını sil” (kırmızı) → onay: başlık `"{ad} personel kartı silinsin mi?"`, açıklama “Kart, proje atamaları ve izin bakiyesiyle birlikte kalıcı olarak silinir; geri alınamaz. Puantaj, izin kaydı, vardiya, belge veya maaş kaydı olan personel silinmez; onun durumunu “Ayrıldı” yapın.”, onay “Kartı sil”. Kayıt varsa hata: `"Bu personelin işlem kayıtları var ({n} puantaj, {n} izin kaydı, {n} vardiya, {n} belge, {n} maaş satırı, {n} avans, {n} görev, {n} personel hesabı — yalnız >0 olanlar}); silinemez. Kartı düzenleyip durumunu "Ayrıldı" yapabilirsiniz."` Başarıda `/merkez/personel`'e yönlenir.
  - **Personel hesabı** (yalnızca `canManage`; `src/app/actions/personnel-accounts.ts`):
    - “Hesap aç” (hesap yok ve ayrılmamış) → `createPersonnelAccount(personnelId)`: kullanıcı adı addan (`ad.soyad`, nokta ayraçlı, ≤28; çakışmada sonuna 2,3… eklenir), geçici parola 4 harf (sessiz-sesli) + 4 rakam (ör. “kalu4827”), `must_change_password=true`. Başarı mesajı “Hesap açıldı. Bilgileri personele iletin; ilk girişte kendi parolasını belirleyecek.” Hatalar: “Geçersiz istek.”, “Personel bulunamadı.”, “Bu personel için hesap açma yetkiniz yok.”, “Ayrılmış personele hesap açılamaz.”, “Bu personelin zaten bir hesabı var.”
    - “Parolayı sıfırla” (hesap var; hesap kapalıysa pasif) → onay (uyarı tonu): `"{ad} için yeni geçici parola oluşturulsun mu?"`, “Eski parola hemen geçersiz olur. Personel yeni geçici parolayla girip kendi parolasını belirler.”, onay “Parolayı sıfırla” → `resetPersonnelPassword`. Başarı “Yeni geçici parola oluşturuldu. Personel girişte kendi parolasını belirleyecek.”; hata “Bu personelin parolasını sıfırlama yetkiniz yok.”, “Bu personelin hesabı yok.”
    - “Hesabı kapat” (hesap aktif) → onay: `"{ad} hesabı kapatılsın mı?"`, “Personel artık giriş yapamaz; görev ve bordro kayıtları silinmez. Hesabı istediğiniz zaman yeniden açabilirsiniz.”, onay “Hesabı kapat” → `setPersonnelAccountActive(id,false)` → “Hesap kapatıldı; personel artık giriş yapamaz.” (Auth ban).
    - “Hesabı yeniden aç” (hesap kapalı ve personel ayrılmamış; onay yok) → `setPersonnelAccountActive(id,true)` → “Hesap yeniden açıldı.”; ayrılmışsa “Ayrılmış personelin hesabı açılamaz.”
    - Kimlik bilgisi kutusu (hesap açma / sıfırlama sonrası, yalnızca bir kez): yeşil kutu, mesaj, “Kullanıcı adı” ve “Geçici parola” (seçilebilir, mono), not “Parola yalnızca şimdi gösterilir. Kaybolursa “Parolayı sıfırla” ile yenisini oluşturun.”, düğmeler “WhatsApp’ta gönder” (→ `https://wa.me/?text=` + mesaj, yeni sekme) ve “Mesajı kopyala” (panoya; başarıda “Kopyalandı” ✓). Mesaj metni: “Merhaba {ad}, OPSUYON personel hesabınız açıldı.\nKullanıcı adı: {u}\nGeçici parola: {p}\nGiriş: {SITE_URL}/giris\nİlk girişte kendi parolanızı belirleyeceksiniz. Görevlerinizi ve bordrolarınızı buradan görebilirsiniz.”
    - İşlem sürerken düğmeler pasif ve dönen simge.
- **İndirme/çıktı:** `GET /api/personel/{id}/form/yemek-karti[?no=…]` (PDF, `inline`, yalnızca staff + `personnel.read`; numara yoksa 400 “Yemek kartı numarası girilmemiş.”; başlıkta personelin kadro firmasının logosu ve bilgileri; teslim alan = oturumdaki kullanıcı adı; dosya adı `yemek-karti-teslim-{slug}.pdf`). Aynı route `saglik-raporu` / `guvenlik-kimlik` bildirim PDF'lerini de üretir (bu sayfadan bağlantı yok; Bildirimler ekranından).
- **Gezinme:** `/merkez/personel`, `/merkez/personel/evrak-ekle?personel={id}`, sekmeler, `https://wa.me/…`.
- **Özel davranışlar:**
  - Kişisel alanlar `personnel_personal` görünümünden (`personnel.personal.read` gerektirir), yemek kartı/süreli belge alanları ayrı sorguyla okunur; yetki/migration yoksa boş gelir ve sayfa yine açılır.
  - **BELIRSIZ / risk:** `personnel.manage` olup `personnel.personal.read` olmayan bir kullanıcıda kişisel alanlar formda boş gelir; “Kartı kaydet” `cardColumns` ile bu alanları `null` yazar (kişisel veriler silinebilir). DB tarafında koruma olup olmadığı belirlenemedi.
  - Sekme başlığı: metadata yok → varsayılan.
- **Test senaryoları:**
  - MRK-146: `/merkez/personel/xyz` → 404.
  - MRK-147: Başlık açıklaması doğum tarihi ve işe giriş tarihi olan personelde “{ünvan} · {firma} · {yaş} yaş · Çalışma süresi: … · Yasal yıllık izin: 14 gün/yıl …” içerir.
  - MRK-148: `personnel.manage` olmayan kullanıcı “Bilgiler” salt okunur kartını görür; `personnel.sensitive.read` yoksa TC/IBAN satırları görünmez.
  - MRK-149: Aktif atamalı personelde “Çalıştığı firma” pasif ve ipucu “Aktif görevi var. Başka firmaya geçirmek için önce görevden alın.”
  - MRK-150: Geçmiş ataması olan personelde süper yönetici olmayan kullanıcı için firma alanı pasif (“…yalnızca Süper Yönetici değiştirebilir.”); süper yönetici için düzenlenebilir ve firma değiştirip kaydetmek başarılı olur.
  - MRK-151: Durum “Ayrıldı” yapılıp kaydedilince “Personel kartı güncellendi.”, başlık rozeti “Ayrıldı” (gri) olur; hesap kartında “Hesap aç” düğmesi kaybolur ve “Ayrılmış personele hesap açılmaz.” görünür (hesap yoksa).
  - MRK-152: Yemek kartı no boşken “Yemek kartı teslim formu bas” tıklanamaz; numara yazılınca (kaydetmeden) tıklanınca yeni sekmede PDF açılır ve PDF'te yazılan numara yer alır.
  - MRK-153: Puantaj kaydı olan personelde “Personel kartını sil” → onay → “Bu personelin işlem kayıtları var (… puantaj …); silinemez. Kartı düzenleyip durumunu "Ayrıldı" yapabilirsiniz.”
  - MRK-154: Hiç işlem kaydı olmayan personelde silme onaylanınca `/merkez/personel`'e yönlenir ve kişi listede yoktur; onay penceresinde “Vazgeç” seçilirse hiçbir şey olmaz.
  - MRK-155: `personnel.accounts` sahibi “Hesap aç” → kullanıcı adı (ör. `ahmet.yilmaz`) ve 8 karakterlik geçici parola bir kez görünür; rozet “İlk giriş bekleniyor”; “WhatsApp’ta gönder” `wa.me` bağlantısı mesajı içerir; “Mesajı kopyala” sonrası “Kopyalandı”.
  - MRK-156: Aynı adda ikinci personel için hesap açılınca kullanıcı adı `ahmet.yilmaz2` olur.
  - MRK-157: “Hesabı kapat” onaylanınca rozet “Kapalı”, “Parolayı sıfırla” pasif, “Hesabı yeniden aç” görünür; personel giriş yapamaz.
  - MRK-158: “Parolayı sıfırla” onaylanınca yeni geçici parola gösterilir; eski parola çalışmaz.
  - MRK-159: `personnel.accounts` ve `users.manage` olmayan staff hesap kartında yönetim düğmelerini görmez; hesap yoksa “Hesabı merkez ya da yetkili site müdürü açar.” notu görünür.
  - MRK-160: `documents.manage` olan kullanıcı başlıktaki “Evrak ekle” ile `/merkez/personel/evrak-ekle?personel=<id>` açar ve personel seçili gelir (aktif ataması varsa).

---

## /merkez/personel/[id]/gorevler  (`src/app/(app)/merkez/personel/[id]/gorevler/page.tsx`)
- **Erişim:** `requireStaff("personnel.read")`; “Görevden al” `personnel.manage`. UUID değilse 404.
- **URL parametreleri:** `[id]`.
- **Gösterilen veri:**
  - Kart “Proje görevlendirmeleri”; açıklama manage ise “Bir personel aynı anda yalnızca 1 projede görevli olabilir. Başka projeye atamak için önce aktif görevden alın; atama proje sayfasının Personel sekmesinden yapılır (yalnızca personelin kendi firmasının projelerine). Başka firmaya geçiş: görevden aldıktan sonra Süper Yönetici, Personel kartı sekmesinden firmayı değiştirir.”, değilse “Bir personel aynı anda yalnızca 1 projede görevli olabilir. Atama ve görevden alma proje sayfasının Personel sekmesinden yapılır.”
  - `personnel_assignments` (`personnel_id=id`, `start_date` azalan) + proje + firma. Sütunlar: **Proje** (→ `/projeler/{projectId}/personel`), **Firma**, **Görev** (“—”), **Başlangıç**, **Bitiş** (bitmemişse yeşil “Devam ediyor” rozeti), (manage) boş başlıklı işlem sütunu.
  - Boş: “Henüz bir projeye atanmamış”.
- **Eylemler:** `EndAssignmentButton` (yalnızca bitmemiş atamalarda) → `endAssignment` (`src/app/actions/personnel.ts`):
  - Düğme “Görevden al” (kırmızı metin). Onay (uyarı tonu): başlık `"{ad} adlı personel “{proje}” projesinden çıkarılsın mı?"`; başlangıç bugünden (TR) ileriyse açıklama `"Görev henüz başlamadı (başlangıç {GG.AA.YYYY}); atama kaydı iptal edilir (silinir). Personel kendi firmasının başka bir projesine atanabilir."` ve onay “Atamayı iptal et”; değilse “Görev bugünün tarihiyle sonlandırılır, kayıt geçmişte “Ayrıldı” olarak kalır. Personel kendi firmasının başka bir projesine atanabilir.” ve onay “Görevden al”.
  - Sonuç satır altında: başarı (yeşil) `"{ad} {bugün} itibarıyla görevden alındı. Kendi firmasının başka bir projesine atanabilir."` ya da `"{ad} için {başlangıç} tarihinde başlayacak görev iptal edildi. Kendi firmasının başka bir projesine atanabilir."`; hatalar (kırmızı): “Geçersiz atama.”, “Atama bulunamadı ya da bu atamayı görme yetkiniz yok. Sayfayı yenileyip tekrar deneyin.”, `"{ad} bu projeden zaten {tarih} tarihinde görevden alınmış. Liste yenilendi."`, `"Görevden alınamadı: {hata}"`, “Görevden alınamadı: kayıt değiştirilemedi (…)”, ağ hatasında “Görevden alınamadı. Bağlantınızı kontrol edip tekrar deneyin.”
  - Sonlanan atamada düğme kaybolur, sonuç mesajı (sayfa yenilense de) satırda kalır.
- **İndirme/çıktı:** Yok.
- **Gezinme:** `/projeler/{projectId}/personel`.
- **Özel davranışlar:** Başarıdan sonra birçok yol yeniden doğrulanır (`/projeler/[id]`, `/merkez/personel`, `/personel`, `/izinler`, `/vardiya`, `/merkez`, `/panel`); sekme sayacı güncellenir. Başlangıç geleceği kontrolü TR gününe göre.
- **Test senaryoları:**
  - MRK-161: Ataması olmayan personelde “Henüz bir projeye atanmamış”.
  - MRK-162: Aktif atamada Bitiş sütunu “Devam ediyor” (yeşil) ve “Görevden al” düğmesi görünür; `personnel.manage` olmayan kullanıcıda işlem sütunu yoktur.
  - MRK-163: Başlamış aktif atamada “Görevden al” → onay → bitiş bugün olur, “… itibarıyla görevden alındı …” mesajı görünür, düğme kaybolur.
  - MRK-164: Başlangıcı ileri tarihte olan atamada onay düğmesi “Atamayı iptal et”; onaylanınca kayıt silinir ve “… başlayacak görev iptal edildi …” mesajı; sekme sayacı 1 azalır.
  - MRK-165: Başka sekmede zaten sonlandırılmış atamada tekrar “Görevden al” → “… zaten {tarih} tarihinde görevden alınmış. Liste yenilendi.”
  - MRK-166: Proje adı `/projeler/<id>/personel`'e gider.

---

## /merkez/personel/[id]/evraklar  (`src/app/(app)/merkez/personel/[id]/evraklar/page.tsx` → `src/components/personnel-documents.tsx`)
- **Erişim:** `requireStaff("personnel.read")`; UUID değilse 404. Kategori görünürlüğü: `documents.manage` varsa tümü, yoksa kullanıcının ilgili `document_categories.permission_code` iznine sahip olduğu kategoriler.
- **URL parametreleri:** `kategori` (görünür kategorilerden biri değilse yok sayılır) → yalnızca o grup; `ara` → başlıkta Türkçe harf duyarsız, tüm sözcükler içeren eşleşme (istemci tarafı değil, sunucuda `matches`); arama doluyken yalnızca eşleşen belgesi olan gruplar.
- **Gösterilen veri:**
  - Kart “Evraklar” (çapa `#evraklar`), açıklama `"{görünür kategorilerdeki belge sayısı} belge"`; sağda (`documents.manage`) “Evrak ekle” → `/merkez/personel/evrak-ekle?personel={id}`.
  - Filtre: “Kategori” (Tümü + `"{ad} ({sayı})"`), “Başlık” (yer tutucu “Belge başlığı ara…”).
  - Kaynak: `documents` (`personnel_id=id`, en fazla 1000, `created_at` azalan, `projects(name)`), `document_categories` (`sort_order`). Gösterilen kategoriler: aktif personel kategorileri + (pasif/proje kapsamlı olsa da) belgesi olan kategoriler.
  - Her kategori açılır grup: belge varsa varsayılan açık, yeşil sol kenar, sağda `"{n} belge"`; belge yoksa kapalı, kırmızı sol kenar, “Yüklenmemiş”; içi “Bu türde yüklenmiş belge yok.”
  - Belge satırı: başlık (kalın), alt satır `" · "` ile: dosya adı, proje adı, dönem (`formatPeriod`: “Mart 2026”), yükleme tarihi, müşteriye gizliyse “Müşteriye gizli”. Sağda “PDF indir” ve “Görüntüle”.
  - Boş: “Belge bulunamadı”; açıklama aramada “Aramanıza uyan belge yok.”, değilse “Bu personel için görüntüleyebileceğiniz evrak türü yok.”
- **Eylemler:** Yok (silme/görünürlük bu ekranda yok).
- **İndirme/çıktı:** `GET /api/documents/{docId}` (RLS ile okunur, 60 sn'lik imzalı Storage URL'ine yönlendirir, indirme adı = dosya adı); “Görüntüle” → `GET /api/documents/{docId}/view` (gömülü görüntüleyici; iframe).
- **Gezinme:** `/merkez/personel/evrak-ekle?personel={id}`.
- **Özel davranışlar:** Gruplar `<details>`; ok simgesi açılınca döner. Görüntüleyici sayfanın altında açılır (bkz. 0.11).
- **Test senaryoları:**
  - MRK-167: Hiç belgesi olmayan personelde tüm aktif personel kategorileri kırmızı “Yüklenmemiş” grupları olarak listelenir; açıklama “0 belge”.
  - MRK-168: Belgesi olan kategori yeşil ve açık gelir; satırda dosya adı, proje adı ve tarih görünür; gizli belgede “Müşteriye gizli” yazar.
  - MRK-169: `kategori=saglik_raporu` seçilince yalnızca o grup görünür; seçeneklerde sayı “Sağlık Raporu (2)” biçimindedir.
  - MRK-170: `ara=rapor` yazılınca yalnızca başlığında “rapor” geçen belgeler ve onları içeren gruplar görünür; eşleşme yoksa “Aramanıza uyan belge yok.”
  - MRK-171: “PDF indir” dosyayı indirir; “Görüntüle” belgeyi sayfanın altındaki görüntüleyicide açar, “Kapat” ile kapanır.
  - MRK-172: `documents.manage` olmayan ve yalnızca bazı kategori izinleri olan kullanıcı yalnızca o kategorileri görür ve “Evrak ekle” düğmesini görmez.

---

## /merkez/projeler  (`src/app/(app)/merkez/projeler/page.tsx` + `layout.tsx`)
- **Erişim:** Layout `requireStaff("projects.read")`; sayfa: **önce** `?firma=` varsa `/merkez/projeler/ekle?firma=…`'ya yönlendirir (yetki denetiminden önce), sonra `requireStaff("projects.read")`. Yetkisiz → `/merkez?yetki=yok`.
- **URL parametreleri:**
  - `firma` → ekleme sekmesine yönlendirme.
  - `musteri` (UUID) → `organization_id`.
  - `hat` → `service_line` (ana sayfa kartları bununla gelir).
  - `durum`: `tumu` | `aktif` (varsayılan; geçersiz de) | `duraklatildi` | `pasif` → `active`/`paused`/`closed`.
  - `bitis`: `yaklasan` (bugün ≤ end_date ≤ bugün+60, UTC gün) | `gecti` (end_date < bugün) | `yok` (end_date null).
  - `ad` (≤60): `name ilike`, `% _ * \` silinir.
  - `sayfa`. **Boş sayfada yönlendirme yok** (diğer listelerden farklı).
  - Sıralama: `status` artan (alfabetik: active, closed, paused), sonra `created_at` azalan.
- **Gösterilen veri:**
  - Başlık “Projeler”, açıklama “Her proje bir firmaya ve bir hizmet alanına bağlıdır.”; sekmeler “Proje listesi” (exact) + (`projects.manage`) “Proje ekle”.
  - Filtre: “Firma” (Tümü + yalnızca projesi olan firmalar), “Hizmet alanı” (Tümü + aktif hatlar + projesi olan pasif hatlar `"{ad} (pasif)"`), “Durum” (Tümü/Aktif/Duraklatıldı/Pasif; boş yok), “Bitiş” (Tümü / “60 gün içinde bitecek” / “Süresi dolmuş” / “Bitiş tarihi yok”), “Proje adı” (yer tutucu “Proje adı ara…”).
  - Kart başlığı yok. Tablo: **Proje** (→ `/projeler/{id}`, altında kod), **Firma** (“—”), **Hizmet alanı** (renk noktası + ad; pasif hatta ek “(pasif)”), **Bitiş**, **Durum** rozeti (Aktif=success, Duraklatıldı=warning, Pasif=neutral).
  - Boş: filtreli (`musteri|hat|bitis|ad` veya `durum≠aktif`) → “Bu filtrelere uyan proje yok” / “Filtreleri değiştirerek tekrar deneyin.”; değilse “Aktif proje yok” / “Pasif ve duraklatılmış projeler için Durum filtresinde “Tümü”nü seçin.”
- **Eylemler:** Yok.
- **İndirme/çıktı:** Yok.
- **Gezinme:** `/projeler/{id}` (proje detayı merkez ağacı dışında), `/merkez/projeler/ekle`.
- **Özel davranışlar:** Filtre seçenekleri için `projects` (en fazla 5000) ayrıca okunur.
- **Test senaryoları:**
  - MRK-173: `projects.read` olmayan staff `/merkez/projeler` açınca `/merkez?yetki=yok`'a yönlenir.
  - MRK-174: `/merkez/projeler?firma=<id>` açılınca `/merkez/projeler/ekle?firma=<id>`'ye yönlenir.
  - MRK-175: Varsayılan liste yalnızca aktif projeleri gösterir; hiç aktif proje yoksa “Aktif proje yok” ve açıklaması görünür.
  - MRK-176: `durum=tumu` → tüm durumlar; `durum=duraklatildi` → yalnızca “Duraklatıldı” (turuncu); `durum=pasif` → yalnızca “Pasif”.
  - MRK-177: `bitis=yaklasan` → bitişi 60 gün içindeki; `bitis=gecti` → bitişi geçmiş; `bitis=yok` → bitiş tarihi olmayan projeler.
  - MRK-178: `hat=guvenlik` (ana sayfa kartından) → yalnızca güvenlik projeleri ve filtrede Hizmet alanı seçili.
  - MRK-179: “Firma” açılır listesinde projesi olmayan firmalar yoktur; pasif hattaki projesi olan hat “(pasif)” ekiyle listelenir.
  - MRK-180: `ad=plaza` adında “plaza” geçen projeleri getirir; eşleşme yoksa “Bu filtrelere uyan proje yok”.
  - MRK-181: `projects.manage` olmayan kullanıcıda “Proje ekle” sekmesi görünmez; bu layout `Tabs`'ı doğrudan kullandığı için (SectionHeader değil) tek kalan “Proje listesi” sekmesi yine sekme çubuğunda görünür.

---

## /merkez/projeler/ekle  (`src/app/(app)/merkez/projeler/ekle/page.tsx`)
- **Erişim:** Layout `projects.read` + sayfa `requireStaff("projects.manage")`; yetkisiz → `/merkez?yetki=yok`.
- **URL parametreleri:** `firma` → “Firma” alanının varsayılan değeri (UUID doğrulaması yok; listede yoksa **BELIRSIZ**: seçim kutusu “Seçin…” gösterirken form değeri o id olabilir).
- **Gösterilen veri:** Kart “Yeni proje”, açıklama `"Proje bir firmaya ve bir hizmet alanına ({aktif hat adları ' / ' ile}) bağlanır."` Seçenekler: yalnızca `status='active'` firmalar, yalnızca aktif hatlar.
- **Eylemler:** `ProjectCreateForm` → `createProject` (`src/app/actions/projects.ts`), şema `projectCreateSchema`. Düğme “Projeyi oluştur”.
  - “Firma” * (uuid; “Firma seçin” / “Firma geçersiz”), “Hizmet alanı” * (“Hizmet alanı zorunlu”), “Proje adı” * (≤120, titleCase; yer tutucu “Örn. Atlas Plaza Güvenlik”), “Proje kodu” (≤40; ipucu “İsteğe bağlı; benzersiz olmalı”), “Adres” (≤300, titleCase), “Başlangıç” (tarih), “Bitiş” (tarih; başlangıçtan önce olamaz: “Bitiş tarihi başlangıçtan önce olamaz”).
  - Bitiş tarihi bugünden önceyse uyarı: “Bitiş tarihi geçmişte. Bu proje kaydedilince (ve her gece) otomatik **Pasif** olur; müşteri hesapları projeyi göremez. Yeni bir dönem için bitiş tarihini ileri bir tarih yapın.”
  - Alt not: “Firmanın mevcut “Firma Yöneticisi” hesaplarına bu projeye erişim otomatik verilir; diğer hesaplara Kullanıcılar sayfasından erişim verin.”
  - Sunucu: hat kapalıysa “Bu hizmet alanı kapalı; yeni proje açılamaz.” (+ alan “Kapalı hizmet alanı”); kod çakışması “Bu proje kodu zaten kullanılıyor.” (+ alan). Ad ve adres title-case kaydedilir. Başarıda firmanın diğer projelerinde `customer_manager` rolündeki aktif müşteri hesaplarına yeni projede aynı rol verilir; ardından **`/projeler/{yeniId}`'ye yönlendirir** (erişim verilen hesap sayısı > 0 ise `?erisim={n}`).
- **İndirme/çıktı:** Yok.
- **Gezinme:** Başarıda `/projeler/{id}[?erisim=n]`.
- **Özel davranışlar:** Geçmiş bitiş uyarısı alan değiştikçe anlık (tarayıcı gününe göre).
- **Test senaryoları:**
  - MRK-182: `projects.manage` olmayan kullanıcı `/merkez/projeler/ekle` açınca `/merkez?yetki=yok`'a yönlenir.
  - MRK-183: Firma listesinde askıdaki/arşivdeki firmalar, hizmet alanı listesinde pasif hatlar yoktur.
  - MRK-184: Boş gönderim → “Firma seçin”, “Hizmet alanı zorunlu”, “Proje adı zorunlu”.
  - MRK-185: Bitiş < Başlangıç → “Bitiş tarihi başlangıçtan önce olamaz”.
  - MRK-186: Bitiş dün seçilince “Bitiş tarihi geçmişte…” uyarısı görünür; bugün/ileri tarihte kaybolur.
  - MRK-187: Var olan proje koduyla kayıt → “Bu proje kodu zaten kullanılıyor.” ve alan hatası.
  - MRK-188: Geçerli kayıt → `/projeler/<yeni id>` açılır; firmanın başka projesinde “Firma Yöneticisi” olan aktif hesap varsa URL'de `?erisim=1` bulunur ve o hesap yeni projeyi görür.
  - MRK-189: `?firma=<aktif firma id>` ile açılınca Firma seçili gelir.

---

## /merkez/yetkiler  (`src/app/(app)/merkez/yetkiler/page.tsx` + `layout.tsx`)
- **Erişim:** Layout'ta denetim yok. Sayfa `requireRolesAccess()` (`role-pages.tsx`): `requireStaff()` + (süper yönetici ya da `access.manage`) değilse `/merkez?yetki=yok`.
- **URL parametreleri:** Yok.
- **Gösterilen veri:**
  - Bölüm başlığı “Roller ve yetkiler”; sekmeler (her zaman 4): “Genel bakış” (exact), “Merkez rolleri”, “Müşteri rolleri”, “Müşteri ekranları”. Açıklamalar sekmeye göre:
    - Genel bakış: “Kim neyi görür, neyi değiştirebilir? Roller birer yetki paketidir; buradan tanımlanır ve hesaplara verilir.”
    - Merkez rolleri: “Merkez çalışanlarının rolleri. Yeni rol açabilir, rollerin yetkilerini seçebilirsiniz.”
    - Müşteri rolleri: “Müşteri hesaplarının rolleri. Hesaba proje bazında verilir; görme yetkileri ve site müdürü işlemleri (görev atama, personel hesabı, avans, maaş hesaplama) içerir.”
    - Müşteri ekranları: “Müşteri panelinde hangi ekranların bulunduğu: tüm müşteriler için tek açma/kapama. Merkez tarafı etkilenmez.”
  - Kart “Yetki nasıl belirlenir?” (açıklama “Bir kişinin ne göreceği üç şeye bakılarak bulunur; müşterilerde bir de ekranın açık olması gerekir.”): 3 numaralı adım kutusu — “Hesap türü”, “Rol = yetki paketi”, “Kişiye özel istisna” (metinler `STEPS` sabitinde, birebir korunmalı). Altında “Müşteri ekranları (eski adıyla “Müşteri modülleri”) ne işe yarar?” açıklaması ve “Ekran açık” **ve** “o projedeki rolünde yetkisi var” rozetleri + “(ayrıca hesap, firma ve proje aktif olmalı)”.
  - Kart “Müşteri rolleri hangi ekranları görür?” (açıklama “Kayıtlı yetkilere ve şu an açık olan müşteri ekranlarına göre. Değiştirmek için Müşteri rolleri sekmesinden rolü açın.”; sağda “Müşteri rolleri” bağlantısı) ve kart “Merkez rolleri hangi ekranları görür?” (açıklama “Süper Yönetici her şeyi görür ve kısıtlanamaz. Diğer roller Merkez rolleri sekmesinden düzenlenir.”; sağda “Merkez rolleri” bağlantısı): matris tablo — satır “Ekran” (menü etiketi; grup varsa `"Yönetim › Firmalar"`), sütun rol adı; hücre ✓ (yeşil, sr “görür”) / – (sr “görmez”). Satırlar `menuFor()`'un her rol için sahte kullanıcıyla ürettiği menüden (Ana Sayfa hariç), görüldükleri sırayla birleşik. Roller: `is_system` önce, ada göre; adı “kullanılmıyor” içeren roller gizli.
  - Kart “Yetkileri kim değiştirebilir?”: 4 madde (Süper Yönetici; “Kullanıcı yönetme” yetkisi olan merkez çalışanı; “Müşteri ekranlarını aç / kapat” yetkisi olan merkez çalışanı; Müşteriler) — metinler birebir.
- **Eylemler:** Yok.
- **İndirme/çıktı:** Yok.
- **Gezinme:** `/merkez/yetkiler/merkez-rolleri`, `/merkez/yetkiler/musteri-rolleri`, `/merkez/yetkiler/musteri-ekranlari`.
- **Özel davranışlar:** Müşteri matrisi o anda açık müşteri ekranlarına (`app_modules.enabled && implemented`) bağlıdır; bir ekran kapatılınca satır matristen düşer. Merkez matrisinde süper yönetici sütunu tüm ekranlara ✓ (roleCode super_admin).
- **Test senaryoları:**
  - MRK-190: `access.manage` olmayan ve süper yönetici olmayan staff `/merkez/yetkiler` açınca `/merkez?yetki=yok`'a yönlenir.
  - MRK-191: `access.manage` sahibi sayfayı açar; 4 sekme ve “Genel bakış” açıklaması görünür.
  - MRK-192: Müşteri matrisinde, rolüne `messages.use` verilmiş müşteri rolü sütununda “Mesajlar” satırı ✓; “Mesajlar” müşteri ekranı kapatılınca bu satır matristen kalkar.
  - MRK-193: Merkez matrisinde Süper Yönetici sütunu tüm satırlarda ✓; `audit.read` olmayan rolde “Yönetim › İşlem geçmişi” satırı “–”.
  - MRK-194: Adı “(kullanılmıyor)” içeren bir rol matrislerde sütun olarak görünmez.

---

## /merkez/yetkiler/merkez-rolleri  (`src/app/(app)/merkez/yetkiler/merkez-rolleri/page.tsx` → `RoleListPage scope="staff"`)
- **Erişim:** `requireRolesAccess()` (süper yönetici veya `access.manage`).
- **URL parametreleri:** Yok.
- **Gösterilen veri:** Kart “Merkez rolleri”, açıklama “Merkez çalışanlarının (kendi ekibiniz) rolleri. Her merkez hesabının tek rolü vardır ve yetkisi TÜM firmalar ve projeler için geçerlidir.”; sağda (yalnızca süper yönetici) “+ Yeni rol” → `/merkez/yetkiler/merkez-rolleri/yeni`. Tablo (`roles.scope='staff'`, `is_system` önce, ada göre): **Rol** (ad → detay + rozet “Hazır rol” (neutral, is_system) / “Özel rol” (brand)), **Açıklama** (“—”), **Yetki** (sağa yaslı; süper yönetici rolünde “Tümü”, diğerlerinde `role_permissions` sayısı), **Hesap** (bu rolde `profiles.kind='staff'` sayısı), son sütun bağlantı “Düzenle ›” (süper yönetici ve rol süper yönetici değilse) / “Görüntüle ›”. Boş: “Merkez rolü yok.”
- **Eylemler:** Yok (detayda).
- **İndirme/çıktı:** Yok.
- **Gezinme:** `/merkez/yetkiler/merkez-rolleri/{id}`, `/merkez/yetkiler/merkez-rolleri/yeni`.
- **Özel davranışlar:** Yok.
- **Test senaryoları:**
  - MRK-195: Süper yönetici “+ Yeni rol” düğmesini ve özel rollerde “Düzenle” bağlantısını görür; Süper Yönetici rolü satırında Yetki “Tümü” ve bağlantı “Görüntüle”.
  - MRK-196: `access.manage` sahibi süper yönetici olmayan kullanıcı “+ Yeni rol”u görmez, tüm satırlarda “Görüntüle” yazar.
  - MRK-197: “Hesap” sütunu o roldeki merkez hesabı sayısını gösterir (yeni merkez hesabı açılınca 1 artar).

---

## /merkez/yetkiler/merkez-rolleri/[id]  (`src/app/(app)/merkez/yetkiler/merkez-rolleri/[id]/page.tsx` → `RoleEditPage scope="staff"`)
- **Erişim:** `requireRolesAccess()`. `id="yeni"` ve süper yönetici değilse → `/merkez/yetkiler/merkez-rolleri`'ye yönlendirme. `id` ne “yeni” ne UUID ise 404; rol bu kapsamda yoksa 404. Düzenleme yalnızca süper yönetici (`readOnly = !isSuper`); Süper Yönetici rolü kilitli (`locked`).
- **URL parametreleri:** `[id]` = rol UUID veya `yeni`.
- **Gösterilen veri:**
  - “‹ Merkez rolleri” geri bağlantısı.
  - Kart başlığı: yeni → “Yeni merkez rolü” (açıklama “Merkez çalışanları için bir rol. Yetkiler tüm firmalar ve projeler için geçerli olur.”); var olan → rol adı, açıklama `"{Hazır rol (silinemez) | Özel rol} · {n} hesapta kullanılıyor · değişiklik bu roldeki herkese hemen yansır"`.
  - `RoleForm` (`src/components/role-form.tsx`): “Rol adı” * (≤60 karakter giriş sınırı, yer tutucu “Örn. Saha Sorumlusu”), “Açıklama” (≤200, yer tutucu “Bu rol kimler için?”); yeni rolde “Yetkileri şu rolden kopyala (isteğe bağlı)” (“Boş başla…” + süper yönetici hariç bu kapsamdaki roller; seçilince o rolün yetkileri işaretlenir; ipucu “Seçtiğiniz rolün yetkileri işaretlenir; sonra istediğinizi ekleyip çıkarabilirsiniz.”).
  - Yetki grupları (`PERMISSION_GROUPS` sırası; boş gruplar gizli): grup adı + `"{seçili} / {toplam}"` + ipucu; “Görme” (göz simgesi; `.manage` ile bitmeyenler) ve “Değiştirme” (kalem; `.manage` ile bitenler) sütunları; onay kutusu + açıklama. Düzenlenebilirse grup başına “Tümünü seç” / “Temizle”. Merkez kapsamında **tüm** yetkiler listelenir.
  - Kilitli (Süper Yönetici) rolde kutular yerine: “Süper Yönetici tüm yetkilere sahiptir; yetkileri seçilmez ve kısıtlanamaz.”
  - Kart “Bu rolle görünen menüler” (yalnızca var olan rol): açıklama “Kayıtlı yetkilere göre merkez menüsünde görünen ekranlar.”; menü etiketleri hap biçiminde (`"Yönetim › Firmalar"`); boşsa turuncu “Bu rol hiçbir menüyü görmüyor; en az bir görme yetkisi seçip kaydedin.”
- **Eylemler:**
  - **Kaydet** (süper yönetici, kilitli değil): düğme “Rolü oluştur” (yeni) / “Rolü kaydet”, yanında `"{n} yetki seçili"` → `saveRole` (`src/app/actions/roles.ts`), şema `roleSchema` (`src/lib/schemas-roles.ts`): `name` zorunlu ≤60 ve ≥3 (“Rol adı zorunlu”, “Rol adı en az 3 karakter olmalı”), `description` ≤200, `permissions` her biri `^[a-z_.]{3,60}$`, en fazla 200. Hata metni satır içinde (kırmızı): alan hatası `name` öncelikli, yoksa genel hata. Sunucu hataları: “Rolleri yalnızca Süper Yönetici düzenleyebilir.”, `"Bilinmeyen yetki: {kod}"`, “Geçersiz rol.”, “Rol bulunamadı.”, “Süper Yönetici rolü değiştirilemez; tüm yetkilere sahiptir.”, “Rolün kapsamı değiştirilemez.”, `pgMessage`. Başarı: yeni → “Rol oluşturuldu.” ve `/merkez/yetkiler/merkez-rolleri/{yeniId}`'ye geçiş (kod `ozel_merkez_{8 hex}`); var olan → “Rol kaydedildi. Bu roldeki kullanıcıların yetkileri hemen güncellendi.” + sayfa yenileme. Yetki farkı varsa `roles.updated_at` güncellenir (işlem geçmişinde görünür). Tüm uygulama yeniden doğrulanır (menüler).
  - **Bağımlı işaretleme:** bir `.manage` yetkisi işaretlenince karşılık gelen `.read` (varsa) ve ek görme yetkileri de işaretlenir: `finance.manage` → `ledger.read`, `invoices.read`, `payments.read`; `messages.manage` → `messages.use`. (İşaret kaldırmada bağımlılar kalkmaz.) “Tümünü seç” de aynı kuralı uygular.
  - **Rolü sil** (özel rol, süper yönetici; sağda kırmızı “Rolü sil”): onay başlığı `"“{ad}” rolü silinsin mi?"`; açıklama kullanılıyorsa `"Bu rol {n} hesapta kullanılıyor; silinemez. Önce o hesaplara başka rol verin."`, değilse “Rol kalıcı olarak silinir. Bu işlem geri alınamaz.”; onay “Rolü sil” → `deleteRole`. Sunucu: “Sistem rolleri silinemez.”, `"Bu rol {n} hesapta kullanılıyor. Önce o hesaplara başka rol verin."`, “Rol silinemedi.” Başarıda rol listesine (`/merkez/yetkiler/merkez-rolleri`) geçiş.
  - Salt okunur kullanıcıda düğme yerine: “Rolleri yalnızca Süper Yönetici düzenleyebilir.”; tüm kutular ve metin alanları pasif.
- **İndirme/çıktı:** Yok.
- **Gezinme:** `/merkez/yetkiler/merkez-rolleri`, yeni rol sonrası `/merkez/yetkiler/merkez-rolleri/{id}`.
- **Özel davranışlar:** Form tamamen istemci durumlu (react-hook-form değil); `useTransition` ile gönderim. Rol değişince form `key` ile yeniden kurulur.
- **Test senaryoları:**
  - MRK-198: Süper yönetici olmayan `access.manage` sahibi `/merkez/yetkiler/merkez-rolleri/yeni` açınca rol listesine yönlenir.
  - MRK-199: `/merkez/yetkiler/merkez-rolleri/abc` → 404; müşteri rolünün id'si merkez yolunda açılınca 404.
  - MRK-200: Süper yönetici yeni rol formunda “Rol adı” “ab” ile gönderir → “Rol adı en az 3 karakter olmalı”.
  - MRK-201: Yeni rolde “Yetkileri şu rolden kopyala” ile bir rol seçilince o rolün yetkileri işaretlenir ve sayaç güncellenir.
  - MRK-202: “Firmalar” değiştirme yetkisi (`organizations.manage`) işaretlenince `organizations.read` de otomatik işaretlenir; `finance.manage` işaretlenince `ledger.read`, `invoices.read`, `payments.read` de işaretlenir.
  - MRK-203: “Rolü oluştur” → “Rol oluşturuldu.” ve yeni rolün sayfasına geçilir; “Bu rolle görünen menüler” kartı seçilen yetkilere göre dolar; hiç görme yetkisi yoksa turuncu uyarı.
  - MRK-204: Var olan özel rolde bir yetki kaldırılıp “Rolü kaydet” → “Rol kaydedildi. Bu roldeki kullanıcıların yetkileri hemen güncellendi.”; o roldeki kullanıcı ilgili sayfaya artık erişemez.
  - MRK-205: Süper Yönetici rolü sayfasında yetki kutuları yerine “Süper Yönetici tüm yetkilere sahiptir; …” görünür, kaydet ve sil düğmeleri yoktur.
  - MRK-206: Hazır (is_system) rolde “Rolü sil” görünmez.
  - MRK-207: Kullanımda olan özel rolde “Rolü sil” → onay açıklaması “Bu rol {n} hesapta kullanılıyor; silinemez…”; onaylanırsa hata “Bu rol {n} hesapta kullanılıyor. Önce o hesaplara başka rol verin.” satır içinde görünür.
  - MRK-208: Kullanılmayan özel rol silinince rol listesine dönülür ve rol listede yoktur.
  - MRK-209: Süper yönetici olmayan izleyici var olan rolü açınca tüm kutular pasiftir ve “Rolleri yalnızca Süper Yönetici düzenleyebilir.” yazar.

---

## /merkez/yetkiler/musteri-rolleri  (`src/app/(app)/merkez/yetkiler/musteri-rolleri/page.tsx` → `RoleListPage scope="customer"`)
- **Erişim:** `requireRolesAccess()`.
- **URL parametreleri:** Yok.
- **Gösterilen veri:** /merkez/yetkiler/merkez-rolleri ile aynı yapı; farklar: başlık “Müşteri rolleri”, açıklama “Müşteri hesaplarının rolleri. Rol, hesaba PROJE BAZINDA verilir: aynı kişi bir projede yönetici, diğerinde yalnızca izleyici olabilir. Müşteri yalnızca görebilir; değiştirme yetkisi verilemez.”; kullanım sütunu başlığı “Proje erişimi” (= `project_members.role_id` sayısı); “+ Yeni rol” → `/merkez/yetkiler/musteri-rolleri/yeni`; boş “Müşteri rolü yok.”
- **Eylemler:** Yok.
- **İndirme/çıktı:** Yok.
- **Gezinme:** `/merkez/yetkiler/musteri-rolleri/{id}`, `/merkez/yetkiler/musteri-rolleri/yeni`.
- **Özel davranışlar:** Yok.
- **Test senaryoları:**
  - MRK-210: Liste yalnızca `scope='customer'` rollerini gösterir; “Proje erişimi” sütunu o rolle verilmiş üyelik sayısıdır (bir müşteriye ikinci projede aynı rol verilince 1 artar).
  - MRK-211: Süper yönetici olmayan izleyici “+ Yeni rol” görmez; satırlarda “Görüntüle”.

---

## /merkez/yetkiler/musteri-rolleri/[id]  (`src/app/(app)/merkez/yetkiler/musteri-rolleri/[id]/page.tsx` → `RoleEditPage scope="customer"`)
- **Erişim:** Merkez rol detayıyla aynı (`yeni` + süper yönetici değil → `/merkez/yetkiler/musteri-rolleri`).
- **URL parametreleri:** `[id]` = rol UUID veya `yeni`.
- **Gösterilen veri:** Merkez rol detayıyla aynı; farklar: yeni rol başlığı “Yeni müşteri rolü”, açıklama “Müşteri hesapları için bir rol. Hesaba proje bazında verilir; görme yetkileri ve site müdürüne açılan işlemler (görev atama, personel hesabı, avans, maaş hesaplama) seçilebilir.”; var olan rolde `"… · {n} proje erişiminde kullanılıyor · …"`; **yalnızca `customer_grantable=true` yetkiler** listelenir; menü önizleme açıklaması “Kayıtlı yetkilere göre müşteri panelinde görünen ekranlar. Müşteri ekranları sekmesinde kapalı olan ekranlar, yetki olsa da görünmez.” (önizleme açık müşteri ekranlarına göre hesaplanır).
- **Eylemler:** `saveRole` / `deleteRole` (aynı). Ek sunucu kuralı: müşteriye verilemeyen yetki → “Bu yetki müşteri rollerine verilemez (yalnızca müşteriye verilebilen yetkiler seçilebilir).” Yeni rol kodu `ozel_musteri_{8 hex}`.
- **İndirme/çıktı:** Yok.
- **Gezinme:** `/merkez/yetkiler/musteri-rolleri`, yeni rol sonrası detay.
- **Özel davranışlar:** Bağımlı görme yetkisi yalnızca listede (müşteriye verilebilir) varsa işaretlenir.
- **Test senaryoları:**
  - MRK-212: Müşteri rolü formunda yalnızca müşteriye verilebilir yetkiler listelenir (ör. `organizations.manage` yoktur).
  - MRK-213: Süper yönetici yeni müşteri rolü oluşturur → “Rol oluşturuldu.”, rol “Özel rol” rozetiyle listede görünür ve “Projeye erişim ver” formundaki Rol listesine eklenir.
  - MRK-214: Bir müşteri rolünden “Mesajlar” görme yetkisi kaldırılınca menü önizlemesinden “Mesajlar” düşer; o roldeki müşteri menüsünde Mesajlar görünmez.

---

## /merkez/yetkiler/musteri-ekranlari  (`src/app/(app)/merkez/yetkiler/musteri-ekranlari/page.tsx`)
- **Erişim:** `requireStaff("access.manage")` (süper yönetici dahil); yetkisiz → `/merkez?yetki=yok`.
- **URL parametreleri:** Yok.
- **Gösterilen veri:**
  - Mavi bilgi kutusu: “Buradaki düğmeler **tüm müşteriler** için geçerlidir: kapalı ekranı rolü ne olursa olsun hiçbir müşteri görmez. Açık bir ekranı kimin göreceğini ise kişinin projedeki rolü belirler (Müşteri rolleri sekmesi). Merkez tarafı her zaman tüm ekranlara erişir.”
  - Kaynak `getModules()` (`app_modules`, `sort_order`; `cari_faturalar` kodu gizlenir). Dört kart (boş olsa da kart çizilir):
    1. “Müşterinin istediği ekranlar” – “Müşteri panelinde açık olanlar” – `implemented && sort_order < 200`
    2. “Kapalı ekranlar” – “Kod hazır, müşteri paneline kapalı. İstenirse açın.” – `implemented && 200 ≤ sort_order < 400`
    3. “Test aşaması araçları” – “Müşterinin istemediği, yalnızca geliştirme sürecinde yardımcı olan özellikler. Canlıya çıkarken kapatın.” – `implemented && sort_order ≥ 400`
    4. “Planlandı” – “Henüz kodlanmadı (yol haritası Faz 3)” – `!implemented`
    (Gruplama `enabled`'a değil `sort_order`'a göredir.)
  - Satır: ad (kalın), açıklama (varsa); sağda `implemented` ise rozet “Açık” (success) / “Kapalı” (neutral) + anahtar (switch); değilse rozet “Planlandı” (warning), anahtar yok.
- **Eylemler:** Anahtar (`role="switch"`, `aria-checked`, `aria-label="{ad} {kapat|aç}"`) → form `setModuleEnabled` (`src/app/actions/modules.ts`; alanlar `code`, `enabled` = mevcudun tersi). Sunucu `assertStaff("access.manage")`, yalnızca `implemented=true` satırı günceller, tüm uygulamayı yeniden doğrular. Onay/mesaj yok.
- **İndirme/çıktı:** Yok.
- **Gezinme:** Sekmeler.
- **Özel davranışlar:** Değişiklik anında tüm müşterilerin menüsüne ve `requireAccess/requireModule` kapılarına yansır (kapalı ekran müşteriye 404).
- **Test senaryoları:**
  - MRK-215: `access.manage` olmayan staff `/merkez/yetkiler/musteri-ekranlari` açınca `/merkez?yetki=yok`'a yönlenir.
  - MRK-216: Açık bir ekranın anahtarına basılınca rozet “Kapalı” olur; o ekrana yetkili müşteri hesabının menüsünden ekran kalkar ve doğrudan URL'si 404 verir; merkez kullanıcısı etkilenmez.
  - MRK-217: Kapalı ekran yeniden açılınca rozet “Açık”, müşteri menüsünde geri görünür.
  - MRK-218: `implemented=false` modül “Planlandı” kartında turuncu “Planlandı” rozetiyle ve anahtarsız görünür.
  - MRK-219: `cari_faturalar` kodlu modül hiçbir kartta görünmez.

---

## Özet

### Sayılar
- **Sayfa sayısı:** 31 (`page.tsx`) — ayrıca 8 `layout.tsx`, 31 `loading.tsx`, 0 `error.tsx`.
- **Test senaryosu sayısı:** 219 (MRK-1 … MRK-219).

### Sayfa listesi
`/merkez`, `/merkez/firmalar`, `/merkez/firmalar/ekle`, `/merkez/firmalar/[id]`, `/merkez/firmalar/[id]/projeler`, `/merkez/firmalar/[id]/hesaplar`, `/merkez/iletisim-talepleri`, `/merkez/iletisim-talepleri/[id]`, `/merkez/islem-gecmisi`, `/merkez/kullanicilar`, `/merkez/kullanicilar/musteri-ekle`, `/merkez/kullanicilar/merkez-ekle`, `/merkez/kullanicilar/[id]`, `/merkez/kullanicilar/[id]/erisim`, `/merkez/kullanicilar/[id]/erisim-ver`, `/merkez/kullanicilar/[id]/yetkiler`, `/merkez/moduller`, `/merkez/personel`, `/merkez/personel/ekle`, `/merkez/personel/evrak-ekle`, `/merkez/personel/[id]`, `/merkez/personel/[id]/gorevler`, `/merkez/personel/[id]/evraklar`, `/merkez/projeler`, `/merkez/projeler/ekle`, `/merkez/yetkiler`, `/merkez/yetkiler/merkez-rolleri`, `/merkez/yetkiler/merkez-rolleri/[id]` (+`yeni`), `/merkez/yetkiler/musteri-rolleri`, `/merkez/yetkiler/musteri-rolleri/[id]` (+`yeni`), `/merkez/yetkiler/musteri-ekranlari`.

### Kullanılan izin kodları
`organizations.read`, `organizations.manage`, `projects.read`, `projects.manage`, `users.read`, `users.manage`, `personnel.read`, `personnel.manage`, `personnel.sensitive.read`, `personnel.personal.read` (DB görünümü), `personnel.accounts`, `documents.manage`, `leaves.manage`, `audit.read`, `access.manage`, `messages.use`, `messages.manage`, kategori başına `document_categories.permission_code`; rol kodları `super_admin`, `customer_manager`, `customer_viewer`.

### Sunucu eylemleri (30)
- `src/app/actions/projects.ts`: `createOrganization`, `updateOrganization`, `setOrganizationStatus`, `createProject`
- `src/app/actions/contact.ts`: `setContactMessageStatus`, `deleteContactMessage`
- `src/app/actions/users.ts`: `createCustomerUser`, `createStaffUser`, `resetPassword`, `setUserActive`, `updateStaffRole`, `addMembership`, `removeMembership`, `changeMembershipRole`, `setOverride`, `setStaffOverride`
- `src/app/actions/personnel.ts`: `createPersonnel`, `updatePersonnel`, `deletePersonnel`, `endAssignment`
- `src/app/actions/personnel-accounts.ts`: `createPersonnelAccount`, `resetPersonnelPassword`, `setPersonnelAccountActive`
- `src/app/actions/personnel-docs.ts`: `registerPersonnelDocument`, `personnelDocStatus`
- `src/app/actions/documents.ts`: `prepareUpload` (istemciden), `registerDocument` (`registerPersonnelDocument` içinden)
- `src/app/actions/roles.ts`: `saveRole`, `deleteRole`
- `src/app/actions/modules.ts`: `setModuleEnabled`

### API rotaları
- `GET /api/firma-logo/{orgId}[?v=…]` — firma logosu (görsel).
- `GET /api/personel/{personnelId}/form/yemek-karti[?no=…]` — yemek kartı teslim formu PDF (aynı rota: `/form/saglik-raporu`, `/form/guvenlik-kimlik`; merkez ağacından bağlantı yok).
- `GET /api/documents/{docId}` — belge indirme (imzalı Storage URL'ine 302).
- `GET /api/documents/{docId}/view` — sayfa içi önizleme (iframe).
- Ayrıca doğrudan Supabase Storage: `prepareUpload`'un verdiği imzalı URL'e `PUT` (multipart, `x-upsert: false`).

### Kullanılan RPC / arka plan işleri
`my_global_permissions`, `my_permission_union` (her istekte), `personnel_accounts`, `my_project_permissions`, `purge_old_contact_messages` (iletisim-talepleri yanıtından sonra), `purge_old_audit_logs` (islem-gecmisi yanıtından sonra). Servis anahtarı (RLS dışı) kullanan yerler: iletişim talepleri okuma/yazma, logo yükleme, Auth kullanıcı işlemleri, personel hesabı işlemleri, `grantProjectToFirmManagers`.

### Parite için korunması gereken “tuhaf” ama belirlenmiş davranışlar
- Boş sayfa yönlendirmesi: firmalar / kullanıcılar / iletişim / işlem geçmişi → son sayfa; personel → 1. sayfa; projeler → yönlendirme yok.
- `/merkez/projeler?firma=` yetki denetiminden önce ekleme sekmesine yönlendirir.
- Firma listesindeki “Hesaplar” yalnızca müşteri hesaplarını sayar; firma detayındaki “Hesaplar (n)” sekmesi ve listesi türden bağımsız tüm `organization_id`'li profilleri sayar.
- Personel listesinde “Pasif” turuncu, personel detay başlığında gri rozet.
- “Yaklaşan Sözleşme” ve projeler `bitis` filtresi UTC gününe göre hesaplanır (TR saatiyle 00:00–03:00 arası bir gün geriden); görev bitiş/başlangıç kontrolleri ise TR gününe göre.
- Onaysız ve geri bildirimsiz eylemler: firma durum değişikliği, kullanıcı kısıtla/aktifleştir, proje erişimi kaldır, proje rolü değiştir, izin istisnaları, müşteri ekranı aç/kapat, iletişim talebi durumu.
- İletişim talebi detayı açılınca durum otomatik “Okundu” olmaz.
- Firma oluşturulup logo kaydedilemezse sonuç hata kutusu olarak gösterilir ve form temizlenmez.
- `setUserActive` kendi hesabına, (süper yönetici değilken) merkez hesabına ve DB reddine (son süper yönetici) sessizce hiçbir şey yapmaz.
- Kullanıcı detayında hedefin süper yönetici olduğu rol **adına** (“Süper Yönetici”) bakılarak anlaşılır (`isTargetSuper`), rol koduna değil.
- Projeler listesi `status`'a alfabetik sıralanır (active, closed, paused), sonra en yeni.

### BELIRSIZ (kesin belirlenemeyenler)
1. **BELIRSIZ** — `error.tsx` olmadığından, `FormData` alan sunucu eylemleri (`setOrganizationStatus`, `setUserActive`, `setOverride`, `setStaffOverride`, `changeMembershipRole`, `removeMembership`, `setModuleEnabled`, `setContactMessageStatus`, `deleteContactMessage`) yetki hatası fırlattığında kullanıcının gördüğü ekran (kök hata sınırı / Next varsayılanı) bu incelemede doğrulanmadı.
2. **BELIRSIZ / risk** — `personnel.manage` olup `personnel.personal.read` olmayan kullanıcı personel kartını kaydederse kişisel alanlar (telefon, adres, doğum tarihi, beden vb.) boş geldiği için `null` yazılabilir; DB'de bunu engelleyen tetikleyici olup olmadığı belirlenemedi.
3. **BELIRSIZ** — `/merkez/projeler/ekle?firma=<aktif olmayan/var olmayan id>`: seçim kutusu “Seçin…” görünürken form değerinin o id olarak kalıp kalmadığı (react-hook-form + yerel `<select>` davranışı).
4. **BELIRSIZ** — `/merkez/kullanicilar/[id]/erisim-ver`'de `customer_viewer` rolü yoksa “Rol” alanının görünen ilk seçeneğe rağmen boş değerle “Rol seçin” hatası verip vermediği.
5. **BELIRSIZ** — `/merkez/kullanicilar/[id]/erisim`'de bir istisna düğmesine basıldıktan sonra açık olan “İzinleri ince ayarla” `<details>` panelinin açık kalıp kalmadığı.
6. **BELIRSIZ** — İşlem geçmişinde `actor_note` sütunu yokken (eski şema) ve “Kişi” araması hiçbir hesapla eşleşmeyip “sistem” öneki de değilken oluşan boş `.or("")` sorgusunun sonucu (muhtemelen hata → boş liste / “Filtrelere uyan kayıt yok”).
7. **BELIRSIZ** — Görünen veri büyük ölçüde Supabase RLS politikalarına bağlıdır (ör. `messages`, `documents`, `profiles`, `audit_logs` okumaları); politikaların tamamı bu envanterde tek tek çıkarılmadı. Belirli bir izin kombinasyonunda hangi satırların döndüğü RLS testleriyle ayrıca doğrulanmalı.
8. **BELIRSIZ** — Rol adları (“Firma Yöneticisi” = `customer_manager`) koddaki yorumlardan alındı; `customer_viewer` rolünün görünen adı ve `app_modules` / `permissions` / `document_categories` tablolarının gerçek satırları (etiketler, `sort_order`, `customer_grantable`) üretim verisine bağlıdır ve okunmadı.
