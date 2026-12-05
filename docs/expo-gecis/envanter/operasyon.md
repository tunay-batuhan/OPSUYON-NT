# Operasyon ekranları — özellik eşdeğerliği envanteri (Expo geçişi)

> **Amaç:** Bu dosya, Next.js 16 + Supabase panelindeki operasyon ekranlarının Expo (web + iOS + Android) sürümünde **birebir** aynı davranması için kabul listesidir ve uçtan uca testlerin kaynağıdır.
> **Kapsam:** `src/app/(app)/` altındaki `devriye`, `izinler`, `risk-analizi`, `mesajlar`, `is-planlama`, `formlar`, `egitimler`, `denetimler`, `ziyaretciler`, `vardiya`, `savunmalar`, `profil`, `panel`, `bildirimler`, `ara` klasörlerindeki 28 `page.tsx` + bu ağaçlardaki `layout.tsx` / `loading.tsx` dosyaları.
> **Kaynak:** Kod okunarak çıkarıldı (çalıştırılmadı). Yerel `.env` CANLI veritabanını gösterdiği için testler **yalnızca test/staging veritabanında** koşturulmalıdır.
> **Kısaltmalar:** "merkez" = `profiles.kind = 'staff'`; "müşteri" = `kind = 'customer'`; "personel hesabı" = `kind = 'personnel'`. "RLS" = Supabase satır güvenliği (verinin kimde görüneceğine veritabanı karar verir). UI metinleri tırnak içinde **birebir** verilmiştir.

---

## 0. Ortak davranışlar (tüm sayfalarda geçerli)

### 0.1 Uygulama kabuğu ve giriş kontrolü — `src/app/(app)/layout.tsx`
- `requireUser()` (`src/lib/auth.ts`): oturum yoksa ya da profil `is_active = false` ise **`/`** adresine yönlendirir.
- `src/proxy.ts` (iyimser kapı): `/panel, /mesajlar, /vardiya, /izinler, /bildirimler, /profil, /ara, /is-planlama, /ziyaretciler …` oturumsuz açılırsa `/`'e yönlendirir. (`/devriye, /risk-analizi, /formlar, /egitimler, /denetimler, /savunmalar` listede yok; bunlar da layout'taki `requireUser` ile `/`'e düşer.)
- **Personel hesabı** (`kind = 'personnel'`) bu ağaçtaki hiçbir sayfayı açamaz: layout `redirect("/gorevlerim")`.
- Kabuk (`AppShell`): sol menü `menuFor()` (`src/lib/menu.ts`), ana sayfa bağlantısı merkezde `/merkez`, müşteride `/panel`; zil rozeti `getNotificationCounts().total`; mesaj rozeti `unread_threads`; İş Planlama menü rozeti `openTaskAlerts` (sorun bildirilen + personel bitirdi; merkezde ayrıca kendisine atanmış `pending` görevler; 99'dan büyükse "99+").
- **Yoklama (polling):** `useLiveNotifications` (`src/components/notification-bell.tsx`) her **25 sn**'de `GET /api/notifications/count` çağırır; sekme gizliyken durur; sayı artınca zil "çalar" ve ekran okuyucuya duyurulur. (Expo: arka plan/ön plan durumuna göre aynı yoklama; push bildirimi yok.)
- Belge görüntüleyici: `DocViewerProvider/DocViewerHost` sayfanın en altına iframe'li görüntüleyici ekler; "Görüntüle" düğmeleri belgeyi orada açar (sayfaya kaydırır), başlıkta "PDF indir" ve "Kapat" düğmeleri vardır; sayfa değişince kapanır.
- Arama robotları: tüm sayfalar `noindex, nofollow`.

### 0.2 Yetki kapıları (`src/lib/auth.ts`, `src/lib/modules.ts`, `src/lib/tasks.ts`)
| Fonksiyon | Davranış |
|---|---|
| `requireUser()` | Oturum yok → `/` |
| `requireStaff(perm?)` | Müşteri → `/panel`; personel → `/gorevlerim`; merkez ama izin yok → **`/merkez?yetki=yok`** |
| `requireCustomer()` | Merkez → `/merkez` |
| `requireModule(code)` | Merkez her zaman geçer; müşteri ve modül kapalı → **404** ("Sayfa bulunamadı") |
| `requireAccess(code, perm)` | Müşteri + modül kapalı → 404; `canAnywhere(user, perm)` yanlış → 404 |
| `requireTaskAccess()` | Merkez her zaman geçer; müşteri → `requireAccess("is_planlama","tasks.read")` |
| `hasPermission(user, p)` | Yalnızca merkez; `roleCode === "super_admin"` her izne sahip; müşteri için daima `false` |
| `canAnywhere(user, p)` | Merkezde genel izin **veya** herhangi bir projede izin (`my_permission_union`) |
- Modül açık mı: `app_modules` tablosu (`enabled && implemented`).
- 404 sayfası (`src/app/not-found.tsx`): "Sayfa bulunamadı" · "Aradığınız sayfa yok ya da bu hesapta kullanıma açık değil." · düğme "Ana sayfaya dön" (`/`).
- Sunucu eylemlerinde `assertStaff(perm)`: izin yoksa `Error("Bu işlem için yetkiniz yok.")` fırlatır (form içinde kırmızı kutuda görünür; `FormData` eylemlerinde sessizce başarısız olur / hata sınırı).

### 0.3 Süzgeç çubuğu — `FilterBar` (`src/components/filter-bar.tsx`)
- GET formu (`next/form`): değerler adres çubuğunda durur; "Filtrele" düğmesi (huni simgesi) gönderir. Açılır listelerde `all` verilmişse ilk seçenek "Tümü"/"Tüm projeler" (değer boş).
- `kind: "text"`: `type=search`, `maxLength=60`, `autocomplete=off`.
- `kind: "daterange"` (`DateRangeField`): takvim açılır; başlangıç sonra bitiş gününe tıklanınca **form kendiliğinden gönderilir**. Hazır aralıklar: "Bugün", "Dün", "Son 7 gün", "Bu ay", ve `min` varsa "Son 1 ay" yoksa "Son 30 gün". **Bugünden sonraki günler her zaman seçilemez** (`max` verilmezse bugün). Geniş ekranda 2 ay, dar ekranda 1 ay gösterilir. Değer boşsa düğme etiketi boş kalır. Dışarı tıklama / Esc yarım seçimi bırakır. Yardım metni: "Başlangıç gününe, sonra bitiş gününe tıklayın." / seçim sürerken "Başlangıç GG.AA.YYYY — şimdi bitiş gününü seçin."
- `yearOptions()` = [gelecek yıl, bu yıl, geçen yıl, 2 yıl önce].

### 0.4 Sayfalama — `Pagination` (`src/components/pagination.tsx`, `src/lib/paging.ts`)
- 10 kayıt/sayfa (aksi belirtilmedikçe); `?sayfa=N`; toplam ≤ sayfa boyutu ise hiç çizilmez.
- Metin: "`ilk`–`son` / `toplam` kayıt"; düğmeler: önceki (‹), 1 … c-1 c c+1 … N, sonraki (›); aktif sayfa dolu mavi; uçlarda ok pasif. Bağlantılar diğer süzgeçleri korur.

### 0.5 Formlar — `Form` (`src/components/forms/form.tsx`)
- react-hook-form + zod; **aynı şema** sunucuda tekrar çalışır (`validate`). Doğrulama modu `onTouched` (alandan çıkınca). Zorunlu alan etiketinde kırmızı `*`.
- Sunucu doğrulama hatasında üstte "Lütfen işaretli alanları düzeltin." + alan altı mesajlar.
- Hata: form altında kırmızı kutu (`role=alert`); başarı: yeşil kutu (`role=status`, metin seçilebilir). Başarıda form varsayılan değerlere döner (aksi belirtilmedikçe).
- Gönder düğmesi (`SubmitButton`) gönderim sürerken pasif + dönen simge.
- Postgres hata eşlemesi (`pgMessage`): 23505 "Bu kayıt zaten mevcut.", 23503 "İlişkili kayıt bulunamadı ya da kayıt başka verilerle ilişkili.", 23514 "Girilen değerler geçerli değil.", 42501 "Bu işlem için yetkiniz yok.", diğer "Beklenmeyen bir hata oluştu."
- Aranabilir seçim (`SelectField searchable`): yazdıkça süzülür; yer tutucu "Yazarak arayın veya seçin…".

### 0.6 Onay penceresi — `ConfirmSubmit` / `ConfirmDialog` (`src/components/confirm-dialog.tsx`)
- Radix AlertDialog: başlık + açıklama + isteğe bağlı madde kutusu; düğmeler "Vazgeç" ve onay (`confirmLabel`, varsayılan "Sil"). `tone=danger` kırmızı + çöp kutusu; `tone=warning` mavi + uyarı simgesi. Esc kapatır. Onayda form gönderilir; gönderim sürerken tetikleyici pasif + dönen simge.

### 0.7 Belge indirme/görüntüleme rotaları
- `GET /api/documents/{id}` → RLS ile satır okunur, 60 sn'lik imzalı adrese 302 (indirme, `download=file_name`). Oturum yok 401, görünmüyor 404.
- `GET /api/documents/{id}/view` → sayfa içi önizleme (PDF/görsel akış; görselde önce sığdırılmış sayfa, `?ham=1` görselin kendisi; önizlenemeyen dosyada indirme bağlantılı bilgi sayfası).
- `GET /api/forms/{id}` ve `/api/forms/{id}/view` → form şablonları için aynısı.

### 0.8 Yükleniyor iskeletleri (`loading.tsx` → `PageSkeleton`)
- `header={false}`: sekmeli bölümler (başlık layout'ta sabit): devriye/rapor, devriye/noktalar, devriye/noktalar/[id], izinler, izinler/ekle, risk-analizi, risk-analizi/ekle, formlar, formlar/ekle, denetimler, denetimler/ekle.
- `stats={false}` (başlık + tablo): vardiya, savunmalar, profil, bildirimler, ara, mesajlar, mesajlar/[id], is-planlama/[id], egitimler, egitimler/[id].
- Tam iskelet (başlık + 4 istatistik + tablo): panel, is-planlama, devriye/pinler, devriye/noktalar/yazdir.
- **`ziyaretciler` için loading.tsx yok.** Kapsamdaki ağaçlarda **`error.tsx` yok** (hata olursa Next varsayılan hata ekranı).
- İskelet ekrandayken üstte ince ilerleme çubuğu sürer (`RouteProgress`).

### 0.9 Sayfa yüklenirken veritabanına YAZAN yan etkiler (Expo'da da sunucu tarafında aynen yapılmalı)
- `/devriye/rapor`: her açılışta `purge_old_patrol_data` RPC (servis anahtarıyla): zaman aşımına uğrayan açık turları kapatır, 31 günden eski devriye verisini siler.
- `/izinler`, `/izinler/ekle`: `syncLeaveBalances()` (servis anahtarıyla): elle düzeltilmemiş bu yıl bakiyelerini kıdem/yaşa göre yeniden yazar, hakkı doğmuş ama satırı olmayan personele satır açar.
- `/mesajlar/[id]`: `markThreadRead(id)` → `thread_reads` upsert (konu okundu).

---
## 1. DEVRİYE SİSTEMİ

### Bölüm başlığı — `src/app/(app)/devriye/(sekme)/layout.tsx`
- Başlık: "Devriye Sistemi". Sekmeler `sectionPages("devriye", user, modules)`:
  - "Devriye Kayıtları" → `/devriye/rapor` — `canAnywhere(patrol.read)`.
  - "Noktalar ve PIN" → `/devriye/noktalar` — **müşteri değil** ve `canAnywhere(patrol.manage)`.
  - Müşteride `devriye` modülü kapalıysa sekme yok. Sekme çubuğu yalnızca **2+ sekme** varsa çizilir (müşteri hiç görmez).
- Açıklama (seçili sekmeye göre, en uzun eşleşen adres):
  - `/devriye/rapor`: "Görevli devriyeyi “Devriye başlat / bitir” QR'ını okutup proje PIN'ini girerek ve adını seçerek başlatır; ardından noktaları PIN sorulmadan okutur ve aynı QR'la devriyeyi bitirir. Kayıtlar burada saniyesiyle listelenir; tarih aralığı seçebilirsiniz, kayıtlar 1 ay saklanır, raporu PDF olarak indirebilirsiniz."
  - `/devriye/noktalar` (ve alt sayfaları): "Bir projeyi açın: noktalarını adlarıyla ekleyin, sıralayın, başlat / bitir etiketiyle birlikte QR etiketlerini (A7) yazdırıp yapıştırın ve projeye 4 haneli PIN verin; PIN yalnızca devriye başlatılırken sorulur."
- Menü: müşteri menüsünde "Devriye Sistemi" ilk sekmeye gider; merkezde `patrol.read` veya `patrol.manage` varsa görünür, ilk izinli sekmeye gider.
- Not: yazdırma sayfası (`/devriye/noktalar/yazdir`) bu grubun **dışındadır** (bölüm başlığı/sekme yok).

---

## /devriye/rapor  (`src/app/(app)/devriye/(sekme)/rapor/page.tsx`)
- **Erişim:** `requireAccess("devriye", "patrol.read")`. Müşteri + modül kapalı → 404; izin yok → 404. Merkez ve müşteri aynı sayfayı görür; farklar: müşterinin **devriye noktası olan tek projesi** varsa proje otomatik seçilir ve "Proje" süzgeci gizlenir. Sayfa açılınca `purge_old_patrol_data` RPC çalışır (bkz. 0.9).
- **URL parametreleri:**
  - `proje` (uuid): seçili proje. Geçersizse "tüm projeler" kipi. Tek projeli müşteride yok sayılır.
  - `bas`, `bit` (`YYYY-AA-GG`): tarih aralığı. Varsayılan **bugün** (İstanbul saatiyle). Saklama penceresine sıkıştırılır: en erken `bugün − 30 gün`, en geç bugün. Yalnız `bas` verilirse `bit = bas`. Ters girilirse yer değiştirir. Geçersiz biçim → varsayılan.
  - `durum`: `tamam | eksik | zaman_asimi | devam | yeni_tur` (başka değer → yok sayılır).
  - `personel`: metin (≤60 karakter, kırpılır), `person_name ILIKE %…%` (%, _, \ kaçışlı).
  - `sayfa`: 10 tur/sayfa. `sayfa>1` ve o sayfada tur yoksa son sayfaya yönlendirir.
- **Gösterilen veri:**
  - Veri kaynakları: `getAccessibleProjects()` (`projects`, RLS, ada göre, ≤500); `patrol_points (id, project_id, name, is_active, kind)` sıralı `sort_order, name`; `patrol_tours` (`toursQuery`, `src/lib/patrol-report.ts`; başlangıcı aralıkta, en yeni üstte); `patrol_scans` (tura bağlı okutmalar `scansOfTours`; tura bağlı olmayan eski okutmalar `tour_id IS NULL`, en fazla 300); okutan adları `scannerNames` (servis anahtarıyla `personnel`/`profiles`).
  - "Kontrol noktası" = `kind != 'tur'`; "Devriye başlat / bitir" etiketi (`kind='tur'`) nokta sayılmaz. Listelenen projeler = erişilebilir ve **aktif kontrol noktası olan** projeler (proje seçiliyse yalnız o).
  - **Hiç uygun proje yoksa:** süzgeç çubuğu + boş durum "Devriye noktası tanımlı proje yok" / "Noktalar ve PIN sekmesinden projeye nokta ekleyin." (başka bir şey çizilmez).
  - **Süzgeç çubuğu:** "Proje" (tek projeli müşteride yok; "Tüm projeler"; seçenekler = nokta olan projeler), "Tarih aralığı" (daterange, min = bugün−30, max = bugün), "Durum" ("Tümü" + Tamamlandı, Eksik, Zaman aşımı, Devam ediyor, Yeni turla kapandı), "Personel" (metin, yer tutucu "Ad ile ara").
  - **4 istatistik kutusu** (durum süzgecinden **bağımsız**; tarih+proje+personel uygulanır):
    1. "Tur sayısı" = tur adedi; ipucu = aralık etiketi, açık tur varsa "`<aralık>` · `N` tur devam ediyor". (mavi, rota simgesi)
    2. "Tamamlanan" = `tamam` adedi; ipucu (tur>0 ise) "Turların %X'i eksiksiz bitirildi". (yeşil)
    3. "Eksik + zaman aşımı" = eksik+zaman aşımı; ipucu "`a` eksik · `b` zaman aşımı". (amber)
    4. "Toplam atlanan nokta" = kapanmış turlardaki `missed` uzunlukları toplamı; ipucu "Kapanan turlarda okutulmayan noktalar". (gül)
  - Aralık etiketi: tek gün ve bugünse "Bugün · <uzun tarih>" (ör. "Bugün · 3 Aralık 2026 Perşembe"), tek gün başka "<uzun tarih>", aralıksa "GG.AA.YYYY – GG.AA.YYYY".
  - **"Nokta durumu" kartı** (yalnızca proje seçiliyken ve projede aktif nokta varsa): açıklama: kapanmış tur yoksa "Bu aralıkta kapanmış tur yok; noktaların atlanıp atlanmadığı tur bitince görünür."; atlanan varsa "`N` noktadan `k` tanesi en az bir turda atlandı · en çok atlanan üstte."; yoksa "`N` noktanın hiçbiri atlanmadı.". Sütunlar: "Nokta", "Okutulan tur" (sağa dayalı), "Atlanan tur" (>0 ise kalın kırmızı), "Atlanma oranı" (ilerleme çubuğu: %0 yeşil, <%50 amber, ≥%50 kırmızı; `%X` metni; hiç tur yoksa "—"). Sıra: atlanma sayısı azalan, eşitse orijinal sıra. Oran ≥%50 ve >0 satır açık kırmızı zemin. Atlanma = kapanmış turda okutulmamış **ve** turun donmuş `missed` listesinde adı geçen.
  - **"Proje bazında" kartı** (proje seçili değilken): açıklama "Seçili aralıkta her projenin turları; PDF raporu projeye göre alınır." Sütunlar: "Proje" (tur yoksa kırmızı rozet "Devriye yok"), "Tur" (+ açık varsa "(N açık)" mavi), "Tamamlanan" (>0 yeşil), "Eksik" (>0 amber), "Zaman aşımı" (>0 kırmızı), "Atlanan nokta" (>0 kırmızı), son sütun: tur>0 ise "Görüntüle" (yeni sekme) + "PDF" düğmesi.
  - **"Turlar · <aralık etiketi>" kartı:** açıklama "`total` tur[ (Durum etiketi)] · en yeni üstte · ayrıntı için tura tıklayın · kayıtlar 31 gün saklanır". Sağda: proje seçiliyse "Görüntüle" + "Gün raporu PDF" (tek gün) / "Aralık raporu PDF"; değilse "PDF için bir proje seçin." Geniş ekranda başlık satırı: Personel · Başlangıç · Bitiş · Süre · Nokta · Nokta adı · Durum (mobilde her hücre üstünde küçük etiket).
    - Her tur açılır/kapanır satır (`<details>`): Personel adı (proje seçili değilse altında proje adı); Başlangıç "GG.AA.YYYY SS:DD"; Bitiş: zaman aşımında kırmızı "son okutma SS:DD", açık turda gri "sürüyor", aksi halde bitiş saati (farklı günse tarih+saat); Süre (`fmtDuration`: "1 dk'dan az", "42 dk", "1 sa 05 dk"; açık turda şimdiye kadar, zaman aşımı/yeni turda son okutmaya kadar); Nokta "okutulan / toplam" (kapanmış turda eksik varsa amber); Nokta adı = okutma sırasıyla tekil nokta adları, yoksa "—"; Durum rozeti: Tamamlandı (yeşil), Eksik (amber), Zaman aşımı (kırmızı), Yeni turla kapandı (gri), Devam ediyor (mavi).
    - Eksik noktalar satırı: açık turda gri "Henüz okutulmayan: a, b"; `eksik` turda amber, diğer kapanışlarda kırmızı "Atlanan: a, b".
    - Açılınca: okutma tablosu "Saat" (farklı günse önce tarih) · "Nokta" (başlat/bitir etiketinde rozet "Başlangıç" mavi / "Bitiş" gri — ilk okutma başlangıç, sonrakiler bitiş) · "Konum"; okutma yoksa "Bu turda okutma kaydı yok."; zaman aşımında not "Görevli turu bitirmedi; son okutmadan 1 saat sonra kendiliğinden kapandı."; yeni turda "Aynı görevli (ya da aynı telefon) yeni tur başlattığı için bu tur kapandı."
    - Açık turda sayılar ve eksikler **canlı** (projenin şu anki aktif noktalarına göre); kapanmış turda veritabanında donmuş değerler.
    - Boş durum: durum veya personel süzgeci varsa "Filtreye uyan tur yok", yoksa "Bu aralıkta devriye turu yok"; açıklama "Devriye, “Devriye başlat / bitir” QR'ı okutulunca başlar; turlar burada listelenir."
  - **Konum hücresi** (`locationLabel`): konum yoksa gri "—" (ipucu "Telefon konum vermedi"); nokta konumu bilinmiyorsa "Konum var"; aksi halde "`d` m" ya da (`d − isabet > 150 m` ise) kırmızı uyarı simgeli "`d` m uzakta"; yanında "±`isabet`"; bağlantı `https://maps.google.com/?q=lat,lng` yeni sekmede.
  - **"Tur dışı okutmalar (eski sistem)" kartı** (yalnız bu tür okutma varsa, kapalı açılır): açıklama "`N` okutma · tur sistemi öncesinde tek tek yapılan okutmalar · durum ve personel filtresi uygulanmaz[ · en yeni 300 tanesi gösteriliyor]". Tablo: "Saat" (tek gün) / "Tarih ve saat", "Nokta", "Personel" (PIN'li okutmada personel, eski girişli okutmada kullanıcı adı, yoksa "—"), "Proje" (proje seçili değilse), "Konum".
- **Eylemler:** Veri değiştiren eylem yok (yalnız süzgeç ve indirme).
- **İndirme/çıktı:** `GET /api/patrol/report` (`src/app/api/patrol/report/route.ts`)
  - Parametreler: `proje` (zorunlu uuid); tek gün `tarih=YYYY-AA-GG` **veya** aralık `bas`+`bit`; isteğe bağlı `durum`, `personel` (sayfadaki süzgeçler aynen taşınır); `goster=1` → tarayıcıda aç (inline), yoksa indir.
  - Dosya adı: `devriye-raporu-<tarih>.pdf` ya da `devriye-raporu-<bas>_<bit>.pdf`. Geçersiz → 400 "Geçersiz istek"; aralık > 32 gün → 400 "Aralık çok uzun"; oturum yok 401; projede `patrol.read` yok → 404. PDF: `buildPatrolTourPdf` (turlar kronolojik, aktif noktalar, eski okutmalar).
  - "Görüntüle" bağlantıları `target=_blank`.
- **Gezinme:** Sekme "Noktalar ve PIN" (yetkiliyse). Konum bağlantıları Google Maps.
- **Özel davranışlar:** `<details>` ile satır aç/kapa (istemci JS yok). Tarih aralığı seçici seçim bitince formu kendisi gönderir. Saatler `Europe/Istanbul`. **Cihaz:** harita uygulaması/tarayıcı açma (dış bağlantı), dosya indirme/PDF görüntüleme. Okutmalardaki GPS verisi `/d/<kod>` herkese açık sayfasında (kapsam dışı) telefondan alınır.
- **Test senaryoları:**
  - DEV-1: Merkez (patrol.read) `/devriye/rapor` açar → varsayılan bugün; 4 istatistik kutusu, "Proje bazında" kartı ve "Turlar · Bugün · …" başlığı görünür.
  - DEV-2: `patrol.read` izni olmayan merkez kullanıcısı adresi açar → 404 "Sayfa bulunamadı".
  - DEV-3: `devriye` modülü kapalı müşteri → 404; modül açık ama projede patrol.read yok → 404.
  - DEV-4: Oturumsuz açılış → `/` giriş sayfası.
  - DEV-5: Devriye noktası olan tek projesi bulunan müşteri → "Proje" süzgeci yok, "Nokta durumu" kartı ve "Gün raporu PDF" düğmesi doğrudan görünür.
  - DEV-6: Hiçbir projede aktif nokta yokken → yalnız süzgeç + "Devriye noktası tanımlı proje yok".
  - DEV-7: `?bas=<40 gün önce>` → başlangıç `bugün−30`'a sıkışır (etiket ve sorgu); `?bas=<yarın>` → bugün.
  - DEV-8: `?bas=2026-12-03&bit=2026-11-28` (ters) → aralık 28.11–03.12 olarak gösterilir.
  - DEV-9: Yalnız `?bas=2026-12-01` → tek gün, etiket "1 Aralık 2026 Salı", PDF düğmesi "Gün raporu PDF" ve `tarih=` parametresi.
  - DEV-10: Durum süzgeci her değer için (tamam/eksik/zaman_asimi/devam/yeni_tur) yalnız o durumdaki turları listeler; istatistik kutuları değişmez; açıklamada "(Etiket)" görünür.
  - DEV-11: Personel süzgeci "ali" → yalnız adı "ali" içeren turlar (büyük/küçük harf duyarsız); eşleşme yoksa "Filtreye uyan tur yok".
  - DEV-12: Proje seçince "Proje bazında" kartı kaybolur, "Nokta durumu" kartı gelir; oranı ≥%50 olan satır kırmızı zeminli.
  - DEV-13: Tur satırına tıklanınca okutmalar açılır; ilk başlat/bitir okutması "Başlangıç", sonraki "Bitiş" rozetli.
  - DEV-14: Zaman aşımıyla kapanmış tur: Bitiş hücresi kırmızı "son okutma SS:DD", açılınca "Görevli turu bitirmedi; …" notu.
  - DEV-15: Açık tur: "Devam ediyor" rozeti, Bitiş "sürüyor", eksikler gri "Henüz okutulmayan: …".
  - DEV-16: Konumu noktadan 400 m (isabet 20 m) uzak okutma → kırmızı "400 m uzakta" + "±20"; tıklayınca Google Maps yeni sekme.
  - DEV-17: 11+ tur olan aralıkta sayfalama "1–10 / N kayıt"; `?sayfa=99` → son sayfaya yönlenir.
  - DEV-18: "Aralık raporu PDF" → `/api/patrol/report?proje=…&bas=…&bit=…[&durum][&personel]` indirilir, dosya adı `devriye-raporu-<bas>_<bit>.pdf`; "Görüntüle" `goster=1` ile yeni sekmede inline açar.
  - DEV-19: API: `proje` geçersiz → 400 "Geçersiz istek"; 40 günlük aralık → 400 "Aralık çok uzun"; başka firmanın projesi → 404; oturumsuz → 401.
  - DEV-20: Eski sistem okutması olan aralıkta "Tur dışı okutmalar (eski sistem)" kartı kapalı gelir, açılınca tablo görünür; durum/personel süzgeci bu tabloyu etkilemez.
  - DEV-21: Proje bazında satırında tur yoksa kırmızı "Devriye yok" rozeti ve PDF bağlantısı yok.
  - DEV-22: Sayfa açılışı 31 günden eski devriye kaydını siler / süresi geçen açık turu "Zaman aşımı"na çevirir (test DB'de 32 gün önceki kayıtla doğrula).

---

## /devriye/pinler  (`src/app/(app)/devriye/(sekme)/pinler/page.tsx`)
- **Erişim:** Kendi kontrolü yok; layout `requireUser`. Koşulsuz `redirect("/devriye/noktalar")` (oradaki kapılar uygulanır: müşteri → `/panel`, izinsiz merkez → `/merkez?yetki=yok`).
- **URL parametreleri:** Yok (yok sayılır).
- **Gösterilen veri:** Yok (eski adres; PIN yönetimi proje ekranına taşındı).
- **Eylemler / İndirme / Gezinme:** Yok.
- **Özel davranışlar:** Yükleme iskeleti tam iskelettir (görünmeden yönlenir).
- **Test senaryoları:**
  - DEV-23: Merkez (patrol.manage) `/devriye/pinler` → `/devriye/noktalar`.
  - DEV-24: Müşteri `/devriye/pinler` → `/devriye/noktalar` → `/panel`.

---

## /devriye/noktalar  (`src/app/(app)/devriye/(sekme)/noktalar/page.tsx`)
- **Erişim:** `requireStaff("patrol.manage")` sonra `requireModule("devriye")`. Müşteri → `/panel`; izinsiz merkez → `/merkez?yetki=yok`. Yalnız merkez.
- **URL parametreleri:**
  - `proje` (uuid, eski bağlantı) → `redirect("/devriye/noktalar/<proje>")`.
  - `ara`: proje veya firma adında arama (Türkçe küçük harfe çevrilip `includes`, istemci değil sunucu tarafı bellek içi).
- **Gösterilen veri:**
  - Projeler: `getAccessibleProjects()` içinden hizmet alanı `guvenlik | danisma_tesis | tesis_yonetimi` (`PATROL_LINES`) ve `status != 'closed'`.
  - Sayılar: `patrol_points (project_id, is_active)` `kind='nokta'`; `patrol_pins (project_id, pin)`; son okutma `patrol_scans` son 31 gün, en yeni (≤5000 satır).
  - Sıra: noktası olan projeler üstte, sonra ada göre (tr).
  - Süzgeç çubuğu **yalnız 8'den fazla proje varsa**: "Proje" metin, yer tutucu "Proje veya firma adı…".
  - Kart başlığı "`N` proje"; açıklama "Bir projeyi açın: noktalarını ekleyip adlandırın, başlat / bitir etiketiyle birlikte etiketlerini yazdırın ve projeye PIN verin (PIN yalnızca devriye başlatılırken sorulur)."
  - Tablo: "Proje" (bağlantı; `paused` ise amber rozet "Duraklatıldı"), "Firma" (yoksa "—"), "Noktalar" ("Nokta yok" gri | "`a` aktif · `p` pasif"), "PIN" (varsa 4 hane geniş aralıklı mono; yoksa amber rozet "PIN yok"), "Son okutma" ("GG.AA.YYYY SS:DD" ya da "—"), son sütun "Noktaları yönet ›".
  - Boş durum: arama varsa "Aramaya uyan proje yok"; yoksa "Devriye için uygun proje yok" / "Devriye; aktif Güvenlik, Danışma ve Tesis Yönetimi projelerinde kullanılır. Pasif projeler burada görünmez."
- **Eylemler:** Yok (yalnız gezinme).
- **İndirme/çıktı:** Yok.
- **Gezinme:** Proje adı ve "Noktaları yönet" → `/devriye/noktalar/<id>`. Sekme "Devriye Kayıtları" (patrol.read varsa).
- **Özel davranışlar:** Yok.
- **Test senaryoları:**
  - DEV-25: Merkez (patrol.manage) açar → yalnız güvenlik/danışma/tesis yönetimi ve kapalı olmayan projeler; temizlik projesi listede yok.
  - DEV-26: Müşteri açar → `/panel`; patrol.manage olmayan merkez → `/merkez?yetki=yok`.
  - DEV-27: `?proje=<uuid>` → `/devriye/noktalar/<uuid>`.
  - DEV-28: ≤8 projede süzgeç çubuğu yok; 9+ projede var; "ara=xyz" → "Aramaya uyan proje yok".
  - DEV-29: PIN'siz projede amber "PIN yok" rozeti; duraklatılmış projede "Duraklatıldı".
  - DEV-30: Noktası olan projeler noktası olmayanların üstünde sıralanır.

---

## /devriye/noktalar/ekle  (`src/app/(app)/devriye/(sekme)/noktalar/ekle/page.tsx`)
- **Erişim:** Kendi kapısı yok; yönlendirmeden sonra hedef sayfanın kapıları geçerli.
- **URL parametreleri:** `proje` geçerli uuid ise `redirect("/devriye/noktalar/<proje>")`, değilse `redirect("/devriye/noktalar")`.
- **Gösterilen veri / Eylemler / İndirme:** Yok (eski adres; ekleme proje ekranında).
- **Gezinme:** Yalnız yönlendirme.
- **Özel davranışlar:** Yok.
- **Test senaryoları:**
  - DEV-31: `/devriye/noktalar/ekle?proje=<uuid>` → `/devriye/noktalar/<uuid>`.
  - DEV-32: `/devriye/noktalar/ekle` (parametresiz/geçersiz) → `/devriye/noktalar`.

---

## /devriye/noktalar/[id]  (`src/app/(app)/devriye/(sekme)/noktalar/[id]/page.tsx`)
- **Erişim:** `requireStaff("patrol.manage")` + `requireModule("devriye")`. Proje erişilebilir projeler içinde değilse **veya** hizmet alanı `PATROL_LINES` dışında ise → 404. (Not: liste sayfasının aksine **kapalı projeler burada 404 değildir**.)
- **URL parametreleri:** `[id]` proje uuid'i.
- **Gösterilen veri:**
  - `patrol_points (id, name, code, kind, is_active, lat, lng)` sıralı `sort_order, name, id`; `patrol_pins.pin`; son okutmalar `patrol_scans (point_id, scanned_at)` son 31 gün.
  - Üst bölüm: "‹ Tüm projeler" bağlantısı, proje adı (h2), firma adı. Sağda "Okutma kayıtları" (`/devriye/rapor?proje=<id>`) ve aktif etiket sayısı >0 ise "Tüm etiketleri yazdır (`N`)" (N = aktif nokta + aktif başlat/bitir etiketi; ipucu "Önce başlat / bitir etiketi, sonra aktif noktalar sırayla (A7, A4 yatay sayfada 8 etiket)").
  - **"Devriye başlat / bitir etiketi" kartı:** açıklama "Görevli devriyeye bu QR'ı okutup proje PIN'ini girerek ve adını seçerek başlar; bitirirken aynı QR'ı yeniden okutur. Etiketi devriyenin başladığı yere (ör. güvenlik kulübesi) asın." Etiket aktifse sağda "Etiketi yazdır". Etiket varsa: "QR içeriği" (bayrak simgesi + kod, ör. `DVR-XXXXXXXX`), "Son okutma" (tarih-saat ya da "Henüz okutulmadı"), "Konum" (bkz. nokta konumu); pasifse amber rozet "Pasif: bu etiketle devriye başlatılamaz". Etiket yoksa "Projeye ilk noktayı eklediğinizde bu etiket kendiliğinden oluşur."
  - **"Proje PIN'i" kartı:** açıklama "Yalnızca devriyeyi başlatırken (başlat / bitir QR'ında) sorulur; noktalarda PIN sorulmaz. Değiştirince eskisi hemen geçersiz olur." PIN varsa büyük mono 4 hane; yoksa amber kutu "PIN yok: bu projede devriye başlatılamaz. Bir PIN oluşturup görevlilerle paylaşın."
  - **"Nokta ekle" kartı** (form) ve **"Nasıl çalışır"** kartı (3 adım: "Başlat: …", "Noktalar: …", "Bitir: … Bitirilmezse son okutmadan 1 saat sonra kendiliğinden kapanır; raporda “Zaman aşımı” görünür.").
  - **Nokta listesi kartı:** başlık "`N` nokta" (yalnız `kind='nokta'`); açıklama "Adın yanındaki kalemle adı değiştirebilir, oklarla sırasını (etiket numarası ve rapor sırası) değiştirebilirsiniz. Ad değişince QR aynı kalır. Sahada okutma sırası serbesttir." Boşsa "Bu projede henüz nokta yok" / "Yukarıdaki kutuya nokta adlarını yazıp ekleyin, ardından etiketlerini yazdırın."
  - Tablo: "Sıra" (sıra no + ↑ ↓; ilk satırda ↑, son satırda ↓ görünmez), "Nokta" (ad + kalem; altında mono QR kodu), "Son okutma" ("Henüz okutulmadı"), "Konum", "Durum" (rozet "Aktif" yeşil / "Pasif" gri; pasif satır soluk), işlemler.
  - Konum hücresi: konum yoksa gri "İlk okutmada öğrenilecek" (ipucu "Noktadaki ilk isabetli okutmadan öğrenilir"); varsa "Haritada gör" (Google Maps, yeni sekme) + "Sıfırla".
- **Eylemler:** (hepsi `src/app/actions/patrol.ts`, hepsi `assertStaff("patrol.manage")`, sonrasında `revalidatePath("/devriye","layout")`)
  - **"PIN oluştur"** (PIN yokken, onaysız) → `generateProjectPin(fd: project_id)`: rastgele 4 hane (1111, 1234, 9876 gibi zayıflar üretilmez) `patrol_pins` upsert.
  - **"PIN'i değiştir"** (PIN varken) → onay (warning): "PIN değiştirilsin mi?" / "Eski PIN hemen geçersiz olur; yeni PIN'i görevlilere bildirmeniz gerekir." / "PIN'i değiştir" → `generateProjectPin`.
  - **"Kaldır"** (PIN varken) → onay (danger): "PIN kaldırılsın mı?" / "PIN yokken bu projede devriye başlatılamaz." / "Kaldır" → `removeProjectPin`.
  - **"Noktaları ekle"** formu (`PatrolPointsAddForm`, `src/components/forms/patrol-forms.tsx`) → `addPatrolPoints(values)`; şema `patrolPointsBulkSchema` (`src/lib/schemas.ts`):
    - Alan "Nokta adları" (textarea 4 satır; yer tutucu "A Blok Girişi\nOtopark -1\nYangın Merdiveni"; ipucu "Her satıra bir nokta adı yazın; birden çok satır yazarak hepsini birlikte ekleyebilirsiniz. “Devriye başlat / bitir” etiketi kendiliğinden oluşur, onu eklemeyin.").
    - Kurallar: en az bir dolu satır ("En az bir nokta adı yazın"); her dolu satır 2–80 karakter ("Her nokta adı 2–80 karakter olmalı"); ≤50 satır ("Bir seferde en fazla 50 nokta eklenebilir").
    - Sunucu: adlar baş harfleri büyük (`toTitleCase`, "a blok girişi" → "A Blok Girişi"); projede aynı adda (tr küçük harf karşılaştırma) olanlar ve yinelenenler atlanır; QR kodu `DVR-` + 8 karakter (0/O/1/I yok) otomatik; `sort_order` sona +10'ar. Kod çakışmasında 4 kez dener.
    - Başarı: tek ad "“Ad” eklendi. Etiketlerini yazdırabilirsiniz." / çok "`N` nokta eklendi. Etiketlerini yazdırabilirsiniz."; atlanan varsa "… Zaten olduğu için atlananlar: a, b". Hepsi varsa hata "Yazdığınız adların hepsi bu projede zaten var." + alan hatası "Bu adlarda nokta zaten var". Kod üretilemezse "Barkod üretilemedi, lütfen tekrar deneyin."
    - Not: başlat/bitir etiketinin ilk noktada "kendiliğinden" oluşması veritabanı tarafında (tetikleyici) — **BELIRSIZ** (kodda görünmüyor).
  - **Ad değiştirme** (kalem simgesi, satır içi `PatrolPointName`) → `renamePatrolPoint(id, name)`: giriş kutusu (max 80, otomatik odak); Enter / ✓ kaydeder, Esc / ✗ vazgeçer; ad değişmemişse istek atmadan kapanır. Hatalar satır altında: "Bu işlem için yetkiniz yok.", "Nokta bulunamadı.", "Nokta adı 2–80 karakter olmalı.", "“Devriye başlat / bitir” etiketinin adı değiştirilemez.", "Bu projede aynı adda başka bir nokta var.". Başarıda düzenleme kapanır (mesaj yok).
  - **↑ / ↓** (onaysız) → `movePatrolPoint(fd: id, dir=up|down)`: yalnız kontrol noktaları; komşuyla yer değiştirir, sıra 10,20,30… yeniden yazılır. Başlat/bitir etiketine dokunmaz.
  - **"Pasife al" / "Aktifleştir"** (onaysız) → `setPatrolPointActive(fd: id, active=0|1)`. Başlat/bitir etiketi pasife alınamaz.
  - **"Sil"** → onay (danger): "“Ad” silinsin mi?" / "Okutma kaydı olan nokta silinmez, pasife alınır (raporlar bozulmasın diye)." → `removePatrolPoint(fd: id)`: okutması varsa `is_active=false`, yoksa siler. Başlat/bitir etiketi silinemez.
  - **Konum "Sıfırla"** → onay (warning): "“Ad” noktasının konumu sıfırlansın mı?" / "Konum silinir; noktada yapılacak ilk isabetli okutmadan yeniden öğrenilir." / "Sıfırla" → `resetPatrolPointLocation(fd: id)` (`lat,lng = null`). Başlat/bitir etiketinde de var.
  - Not: `FormData` eylemleri hata/başarı mesajı göstermez; sayfa yenilenir.
- **İndirme/çıktı:** "Tüm etiketleri yazdır" → `/devriye/noktalar/yazdir?proje=<id>`; "Etiketi yazdır" → `/devriye/noktalar/yazdir?proje=<id>&nokta=<pointId>` (yalnız aktif noktada görünür).
- **Gezinme:** "‹ Tüm projeler" → `/devriye/noktalar`; "Okutma kayıtları" → `/devriye/rapor?proje=<id>`; "Haritada gör" → Google Maps.
- **Özel davranışlar:** Satır içi ad düzenleme (istemci durumu). Onay pencereleri. **Cihaz:** harita bağlantısı.
- **Test senaryoları:**
  - DEV-33: Erişilebilir güvenlik projesi açılır → başlık, PIN kartı, ekleme formu, "Nasıl çalışır" 3 adım görünür.
  - DEV-34: Temizlik (PATROL_LINES dışı) projesinin id'si → 404; var olmayan uuid → 404.
  - DEV-35: PIN yokken "PIN oluştur" → 4 haneli PIN görünür; "1111/1234/9876" gibi bir değer gelmez (çok tekrarla gözlemle).
  - DEV-36: "PIN'i değiştir" → onay penceresi; "Vazgeç" PIN'i değiştirmez; onay farklı PIN üretir.
  - DEV-37: "Kaldır" onaylanınca amber "PIN yok: …" kutusu, listede "PIN yok" rozeti.
  - DEV-38: Nokta adları "a blok girişi\notopark -1" → "2 nokta eklendi. Etiketlerini yazdırabilirsiniz.", adlar "A Blok Girişi", "Otopark -1"; form temizlenir; kodlar `DVR-` ile başlar.
  - DEV-39: Mevcut ada ek olarak yeni ad girilince "… Zaten olduğu için atlananlar: …"; yalnız mevcut adlar → kırmızı "Yazdığınız adların hepsi bu projede zaten var." ve alan hatası.
  - DEV-40: Boş textarea → "En az bir nokta adı yazın"; "A" satırı → "Her nokta adı 2–80 karakter olmalı"; 51 satır → "Bir seferde en fazla 50 nokta eklenebilir".
  - DEV-41: İlk nokta eklenince "Devriye başlat / bitir etiketi" kartı QR içeriğiyle dolar (önce "Projeye ilk noktayı eklediğinizde …").
  - DEV-42: Kalem → ad "Otopark Giriş" → Enter → yeni ad görünür, QR kodu aynı; başka noktanın adı girilince "Bu projede aynı adda başka bir nokta var."; tek harf → "Nokta adı 2–80 karakter olmalı."; Esc eski adı geri getirir.
  - DEV-43: 2. satırda ↑ → sıra 1'e çıkar; ilk satırda ↑ görünmez, son satırda ↓ görünmez.
  - DEV-44: "Pasife al" → rozet "Pasif", satır soluk, "Etiketi yazdır" kaybolur, "Tüm etiketleri yazdır (N)" sayısı 1 azalır; "Aktifleştir" geri alır.
  - DEV-45: Okutması olmayan noktada "Sil" onayı → satır kaybolur; okutması olan noktada → silinmez, "Pasif" olur.
  - DEV-46: Konumu olan noktada "Sıfırla" onayı → "İlk okutmada öğrenilecek".
  - DEV-47: "Okutma kayıtları" → `/devriye/rapor?proje=<id>` proje seçili açılır.
  - DEV-48: patrol.manage olmayan kullanıcı eylem formunu doğrudan gönderirse (`assertStaff`) değişiklik olmaz.

---

## /devriye/noktalar/yazdir  (`src/app/(app)/devriye/noktalar/yazdir/page.tsx`)
- **Erişim:** `requireStaff("patrol.manage")` + `requireModule("devriye")`. Bölüm başlığı/sekmeler yok.
- **URL parametreleri:**
  - `proje` (zorunlu uuid; değilse 404).
  - `nokta` (isteğe bağlı uuid): yalnız o etiket (aktif olmalı; değilse 404).
  - Yazdırılacak etiket yoksa (aktif nokta/etiket yok) → 404.
- **Gösterilen veri:**
  - `patrol_points (id, name, code, kind, is_active, projects(name))` sıralı `sort_order, name, id` (RLS).
  - Sıra: önce aktif "tur" (başlat/bitir) etiketi, sonra aktif noktalar. Etiketteki "Nokta `n`" numarası yönetim ekranındaki sıra ile aynıdır (pasif noktalar da sayılır).
  - Üst çubuk (yazdırmada gizli): "‹ Projenin noktaları" (`/devriye/noktalar/<proje>`), özet: tek etikette "1 etiket · A7 (74 × 105 mm) · sayfanın sol üstüne basılır", çok etikette "`N` etiket · A7 (74 × 105 mm) · A4 yatay sayfada 8 etiket · `S` sayfa"; "Yazdırırken ölçek %100 ve kenar boşluğu “Yok” seçin; kesik çizgilerden kesin."; "Yazdır" düğmesi.
  - Yerel adres uyarısı (`localhost`, `127.`, `0.0.0.0`, `192.168.`, `10.` ile başlayan köken): amber "Bu etiketler yerel adresi (`<origin>`) içeriyor; sahadaki telefonlar açamaz. Sahaya asılacak etiketleri yayındaki siteden yazdırın."
  - Her A4 yatay sayfada 4×2 etiket; etiket A7 dikey; kesik kesim çizgileri. Etiket içeriği: lacivert bant (OPSUYON logosu + tür: "DEVRİYE TURU" / "DEVRİYE NOKTASI"), proje adı, büyük başlık (başlat/bitir etiketinde mavi "BAŞLAT / BİTİR", noktada nokta adı; uzunluğa göre 4 yazı boyutu, en fazla 2 satır), QR (SVG, hata düzeltme Q, kenar 3 modül), alt satır ("Devriyeye başlarken ve bitirirken okutun" / "Nokta `n`"). QR altında kod yazılmaz.
  - QR içeriği: `<SITE_URL ya da istek kökeni>/d/<kod>` (herkese açık okutma sayfası).
- **Eylemler:** "Yazdır" → `window.print()` (veri değiştirmez).
- **İndirme/çıktı:** Tarayıcı yazdırma (A4 yatay, kenar boşluğu 0; `@page` CSS). Expo'da eşdeğeri: PDF üret/yazdır (expo-print) — ölçüler mm cinsinden birebir korunmalı.
- **Gezinme:** "‹ Projenin noktaları".
- **Özel davranışlar:** Yazdırma CSS'i yan menü/üst çubuğu gizler. **Cihaz:** yazıcı/yazdırma diyaloğu; QR üretimi.
- **Test senaryoları:**
  - DEV-49: `?proje=<id>` (3 aktif nokta + etiket) → 4 etiket, özet "4 etiket · … · 1 sayfa", ilk etiket "BAŞLAT / BİTİR".
  - DEV-50: 9 aktif etiket → 2 sayfa; özet "9 etiket · … · 2 sayfa".
  - DEV-51: `?proje=<id>&nokta=<pasif nokta>` → 404; `?nokta=<aktif>` → tek etiket, "1 etiket · … sayfanın sol üstüne basılır".
  - DEV-52: `proje` eksik/geçersiz → 404; aktif noktası olmayan proje → 404.
  - DEV-53: QR okutulunca `<site>/d/DVR-…` açılır.
  - DEV-54: Yerel ortamda sarı uyarı görünür; `SITE_URL` tanımlıyken görünmez.
  - DEV-55: "Yazdır" yazdırma diyaloğunu açar; önizlemede yalnız etiket sayfaları vardır.
  - DEV-56: Pasif bir noktanın sonrasındaki aktif noktanın etiketinde numara yönetim ekranındaki sırayla aynıdır (ör. "Nokta 3").

---
## 2. İZİN YÖNETİMİ

### Bölüm başlığı — `src/app/(app)/izinler/layout.tsx`
- Başlık "İzin Yönetimi"; açıklama "Personelin izin kayıtları, kalan yıllık izin süresi ve izin evrakları."
- Sekmeler yalnızca **merkez + `leaves.manage`**: "İzin kayıtları" (`/izinler`, tam eşleşme) ve "İzin evrakı ekle" (`/izinler/ekle`). Diğerlerinde sekme yok.
- Menü: müşteride `izin_yonetimi` modülü + `leaves.read`; merkezde `leaves.read`.

---

## /izinler  (`src/app/(app)/izinler/page.tsx`)
- **Erişim:** `requireUser()`. Müşteride `izin_yonetimi` modülü kapalıysa → **`redirect("/personel/izinler")`**. Bunun dışında izin kontrolü **yok** (veriyi RLS süzer) — **BELIRSIZ:** `leaves.read` olmayan kullanıcı adresle açınca boş liste mi görmeli, 404 mü? Bugünkü davranış: sayfa açılır, RLS'nin verdiği kadar veri. Yönetim (`manage`) = merkez + `hasPermission(leaves.manage)`; müşteri hiçbir zaman düzenleyemez.
- Açılışta `syncLeaveBalances()` çalışır (0.9).
- **URL parametreleri:**
  - `proje` (uuid): kayıtlar `project_id` ile; bakiyeler aktif/geçmiş ataması o projede olan personel.
  - `ad`: personel adı (`% _ * , ( )` temizlenir) — kayıtlar ve bakiyeler `ILIKE`.
  - `yil`: varsayılan bu yıl; kayıtlar `start_date` o yıl içinde, bakiyeler `year`.
  - `tur`: izin türü kodu (`LEAVE_TYPE_INFO`), geçersiz → yok sayılır.
  - `evrak`: `var` (document_id dolu) | `yok`.
  - `sayfa`: kayıt listesi (10'ar).
  - `bkisi`: bakiye listesi araması (personel adı, ayrı form).
  - `bsayfa`: bakiye listesi sayfası (**20'şer**), bağlantılar `#bakiyeler` çapasına iner.
- **Gösterilen veri:**
  - Süzgeç çubuğu: "Proje" (Tüm projeler), "Ad Soyad" (metin, "Personel adı…"), "Yıl" (yearOptions, "Tümü" yok), "İzin türü" ("Tümü" + 11 tür: Yıllık İzin, Ücretsiz İzin, Raporlu (İstirahat), Mazeret İzni, Evlilik İzni, Babalık İzni, Doğum (Analık) İzni, Ölüm İzni, Evlat Edinme İzni, Engelli Çocuk Tedavi İzni, Diğer), "Evrak" ("Tümü", "Evrakı var", "Evrakı yok").
  - **Kart "`yıl` izin kayıtları"**, açıklama "`N` kayıt · kayıtlar tek satırda gösterilir". Kaynak `leave_records` (+ `personnel(full_name)`, `projects(name)`), sıra `start_date desc, created_at desc`.
    - Sütunlar: "Personel" (ad + altında proje), "Kategori" (rozet: bakiyeden düşen tür (yalnız Yıllık) mavi, diğerleri gri + altında "bakiyeden düşmez"), "Başlangıç", "Son tarih", "İşe dönüş" (GG.AA.YYYY; boşsa "—"), "Süre" ("`n` gün" + yönetimde kalem), "Kalan izin" (kişinin bu yılki bakiyesi `remaining_days` − bu yıl tüm bakiyeden düşen kayıt günleri; süzgeçten bağımsız; bakiye yoksa "—"; eksi ise kırmızı), "Evrak" (bkz. eylemler), yönetimde sil sütunu.
    - Boş: süzgeç varsa "Filtrelere uyan izin kaydı yok", yoksa "Bu yıl için izin kaydı yok"; yönetimde açıklama "“İzin evrakı ekle” sekmesinden izin ve imzalı evrakı birlikte kaydedebilirsiniz."
  - **Kart "`yıl` yıllık izin bakiyeleri"** (`id="bakiyeler"`): açıklama "`N` personel · kalan = hak edilen + devreden − kullanılan. Yıllık izin kaydedilince bakiye yoksa yasal hakla açılır[; her satırdaki “Düzelt” ile kalan izni elle değiştirebilirsiniz]." Yönetimde ve proje seçiliyken sağda "Bakiye gir" → `/projeler/<proje>/izinler`.
    - Arama formu: "Personel adıyla ara…" + "Ara" (diğer parametreleri gizli alanlarla korur, `bsayfa` sıfırlanır); arama varken "Aramayı temizle".
    - Kaynak `leave_balances` (+ `personnel!inner(…, personnel_assignments(project_id, end_date, projects(name)))`), `year = yıl`, ada göre artan.
    - Sütunlar: "Personel", "Proje" (aktif atamaların proje adları virgüllü, yoksa "—"), "Hak edilen", "Devreden", "Kullanılan" (= used_days + bu yıl kayıtlı bakiyeden düşen günler), "Kalan (kayıtlar dahil)" (eksi ise kırmızı), yönetimde "Düzelt".
    - Boş: arama/ad/proje varsa "Aramaya uyan personel bakiyesi yok", yoksa "Bu yıl için izin bakiyesi yok".
  - Sayı biçimi `tr-TR`, en çok 2 ondalık (ör. "4,5").
- **Eylemler:** (yalnız merkez + `leaves.manage`; `src/app/actions/leaves.ts`)
  - **Kayıt silme** (çöp kutusu simgesi, aria "İzin kaydını sil") → `deleteLeaveRecord(fd: id)`. **Onay penceresi YOK**, mesaj yok; sayfa yenilenir. (Expo'da da onaysız olmalı — davranış eşdeğerliği; ürün kararı **BELIRSIZ**.)
  - **Gün düzelt** (kalem, `LeaveDaysEdit`, `src/components/leave-edit.tsx`): `<dialog>` "İzin gününü düzelt"; açıklama "`Ad` için bu izinde bakiyeden düşecek gün. Yarım gün için 0,5 yazabilirsiniz; tarihler değişmez."; alan "Gün (izin süresi)" (ondalık klavye, "gün" eki) → `updateLeaveDays({id, days})`: 0,5–365 değilse "Gün sayısı 0,5 ile 365 arasında olmalı."; kayıt yoksa "İzin kaydı bulunamadı veya değiştirme yetkiniz yok."; başarıda pencere kapanır (mesaj "Gün sayısı güncellendi." gösterilmez). Düğmeler "Vazgeç", "Kaydet", ✕ "Kapat".
  - **Bakiye "Düzelt"** (`LeaveBalanceEdit`): pencere "`yıl` izin bakiyesini düzelt"; açıklama "`Ad`. Kalan = hak edilen + devreden − elle düşülen − kayıtlı yıllık izinler (`r` gün)." Alanlar: "Kalan izin hakkı" (yazılırsa Hak edilen = kalan + elle düşülen + kayıtlı − devreden olarak ayarlanır; ipucu "Buraya yazarsanız “Hak edilen” buna göre ayarlanır"), "Hak edilen", "Devreden", "Elle düşülen", canlı özet "Kaydedince kalan: `x` gün" (eksi ise kırmızı; hak edilen eksi ise " — hak edilen eksi olamaz; elle düşüleni azaltın"), "Not (isteğe bağlı)" (≤200, yer tutucu "Örn. sözleşmeyle +2 gün, 2025'ten devir") → `updateLeaveBalance({id, entitled, carried, used, note})`: her alan 0–999 değilse "Gün alanları 0 ile 999 arasında sayı olmalı (yarım gün için 0,5)."; "Bakiye bulunamadı."; "Bakiye değiştirilemedi (yetki)."; metadata'ya `manual=true, manual_by, manual_at, manual_note` yazılır (bundan sonra otomatik senkron dokunmaz).
  - **Evrak hücresi** (`LeaveDocCell`, `src/components/forms/leave-forms.tsx`): evrak varsa "Evrak görüntüle" (görüntüleyicide `/api/documents/<id>/view`) + "İndir" (`/api/documents/<id>`). Yönetimde ve kaydın projesi varsa dosya seçici "Evrak yükle" / "Değiştir": >50 MB → "Dosya 50 MB'tan büyük olamaz."; `prepareUpload({projectId, category:"yillik_izin", fileName})` (`src/app/actions/documents.ts`) → imzalı adrese PUT → `attachLeaveDocument({recordId, path, fileName, mimeType, size})` (belge `customer_visible=true`, başlık "İzin evrakı (<start_date>)"). Başarıda yeşil "Evrak yüklendi · sayfayı yenileyin" (liste kendiliğinden yenilenmez). Hatalar: "Dosya yüklenemedi", "İzin kaydı bulunamadı.", "Geçersiz dosya yolu.", "Geçersiz istek.". Yönetim yok ve evrak yoksa "—". Dosya türü kısıtı **yok** (accept verilmemiş).
- **İndirme/çıktı:** `/api/documents/<id>` (indir), `/api/documents/<id>/view` (görüntüle).
- **Gezinme:** Sekme "İzin evrakı ekle"; "Bakiye gir" → `/projeler/<proje>/izinler`.
- **Özel davranışlar:** Yerel `<dialog>` pencereleri (Esc kapatır). Dosya yükleme doğrudan Storage'a (imzalı URL). İki bağımsız sayfalama (`sayfa`, `bsayfa`). **Cihaz:** dosya seçici.
- **Test senaryoları:**
  - IZN-1: Merkez (leaves.read+manage) → sekmeler, iki kart, sil/kalem/Düzelt/Evrak yükle görünür.
  - IZN-2: Merkez (yalnız leaves.read) → sekme yok, sil/kalem/Düzelt/yükleme yok; evrak yoksa "—".
  - IZN-3: Müşteri, `izin_yonetimi` kapalı → `/personel/izinler`'e yönlenir; açık → yalnız görüntüleme.
  - IZN-4: `?yil=2025` → başlıklar "2025 izin kayıtları" / "2025 yıllık izin bakiyeleri".
  - IZN-5: Her süzgeç ayrı ayrı (proje, ad, tür=raporlu, evrak=var, evrak=yok) doğru alt küme; boşta "Filtrelere uyan izin kaydı yok".
  - IZN-6: Raporlu kayıt satırında gri rozet + "bakiyeden düşmez"; yıllıkta mavi rozet.
  - IZN-7: "Kalan izin" = bakiye kalan − yıl içi yıllık kayıt günleri; süzgeç değişse de aynı; eksi değer kırmızı.
  - IZN-8: 11+ kayıtta `sayfa` sayfalaması; 21+ bakiyede `bsayfa` sayfalaması `#bakiyeler`'e iner ve `sayfa` korunur.
  - IZN-9: Bakiye araması "ay" → yalnız eşleşen personel; "Aramayı temizle" diğer süzgeçleri koruyarak aramayı kaldırır.
  - IZN-10: Çöp kutusu → onaysız silinir, satır kaybolur, kalan izin yeniden hesaplanır.
  - IZN-11: Kalem → "0,5" → Kaydet → Süre "0,5 gün"; "0" veya "400" → "Gün sayısı 0,5 ile 365 arasında olmalı."
  - IZN-12: Düzelt → "Kalan izin hakkı" 10 yazınca "Hak edilen" otomatik ayarlanır, özet "Kaydedince kalan: 10 gün"; Kaydet → tablo güncellenir; "-1" → "Gün alanları 0 ile 999 arasında …".
  - IZN-13: Elle düzeltilmiş bakiye, sayfa yeniden açılınca (sync) değişmez.
  - IZN-14: "Evrak yükle" ile PDF → "Evrak yüklendi · sayfayı yenileyin"; yenileyince "Evrak görüntüle" + "İndir"; 60 MB dosya → "Dosya 50 MB'tan büyük olamaz."
  - IZN-15: "Evrak görüntüle" belgeyi sayfa altındaki görüntüleyicide açar; "Kapat" kapatır.
  - IZN-16: Proje seçiliyken "Bakiye gir" bağlantısı `/projeler/<id>/izinler`'e gider; proje seçili değilken görünmez.

---

## /izinler/ekle  (`src/app/(app)/izinler/ekle/page.tsx`)
- **Erişim:** `requireStaff("leaves.manage")`: müşteri → `/panel`; izinsiz merkez → `/merkez?yetki=yok`. Açılışta `syncLeaveBalances()`.
- **URL parametreleri:** Yok.
- **Gösterilen veri:**
  - Kart "İzin evrakı ekle"; açıklama "Personeli ve izin türünü seçin, günü ve başlangıcı girin; son gün ve işe dönüş hesaplanır. Yıllık izinde hafta tatili sayılmaz (öneridir, günü elle değiştirebilirsiniz). Yıllık izin, kalan bakiyeden düşer."
  - Personel seçenekleri: `personnel_assignments` (aktif, `end_date IS NULL`, ≤2000) → değer `personelId|projeId`, etiket "Ad Soyad — Proje" (tr sıralı).
  - Bakiye bilgisi (personel başına): bakiye satırı varsa `{toplam = hak + devreden, kullanılan = used + bu yıl kayıt, kalan = remaining − bu yıl kayıt}`; yoksa yasal hak tahmini (`legalAnnualLeaveDays`, `accruedAnnualLeave`, işe giriş + doğum tarihi).
  - Resmi tatil listesi **gönderilmiyor** (boş; tatil ekranı kaldırıldı) → gün önerisi yalnız hafta tatilini düşer.
- **Eylemler:** Form `LeaveRecordForm` → `createLeaveRecord(values)` (`src/app/actions/leaves.ts`); şema `leaveRecordDocSchema` (`src/lib/schemas-ops.ts`).
  - Alanlar:
    - "Personel adı" * (aranabilir; değişince yüklenmiş dosya temizlenir) — "Personel seçin".
    - "İzin türü" * (varsayılan "Yıllık İzin"; ipucu türün yasal notu, ör. "Yasal hak: 3 gün ücretli; yıllık izinden düşmez", yıllıkta "Yıllık izin bakiyesinden düşer").
    - Bakiye kutusu (personel seçilince): bakiye varsa "Kalan yıllık izin (`yıl`): `x` gün" · "Hak edilen `t` gün · Kullanılan `u` gün"; yıllık tür + gün girilmişse "Bu izinle kalan: `y` gün" (eksi ise kırmızı " — kalan izinden fazla", kutu kırmızı); tür düşmüyorsa "Seçilen izin türü yıllık izinden düşmez.". Bakiye yoksa "`yıl` yıllık izin bakiyesi henüz açılmamış" + işe giriş varsa "İşe girişten bu yana hak edilen: … Yıllık izin kaydedilince bakiye bu hakla açılır[; bu izinle kalan …]." yoksa "Personel kartında işe giriş tarihi yok; kalan izin hesaplanamaz. Önce personel kartına işe giriş tarihini girin."
    - "Gün (izin süresi)" * (ondalık, "gün" eki; ipucu yıllıkta "Bakiyeden düşecek gün. Yarım gün için 0,5 yazın", diğerinde "İzin türünün yasal süresi önerilir (takvim günü)") — zorunlu, sayı, 0,5–365 ("İzin süresi zorunlu", "İzin süresi geçerli bir sayı olmalı", "İzin süresi en az 0.5 olmalı", "İzin süresi en fazla 365 olabilir").
    - Otomatik kip: "İzin başlangıç" * (takvim) + "İzin bitişi ve işe dönüş" özet kutusu ("Son gün: <uzun tarih>" / "İşe dönüş: <uzun tarih>" ya da "Gün ve başlangıç girilince otomatik hesaplanır"); "Otomatik hesaplanır. ✎ Tarihleri elle değiştir".
    - Elle kip (bağlantıyla ya da son tarih/işe dönüş hatasında kendiliğinden): "İzin tarihleri" * (aralık seçici; seçilince gün önerilir, tamamen tatile denk gelirse gün boşaltılır) + "İşe dönüş tarihi" * + "Otomatik hesaplamaya dön".
    - Yıllık izinde ek: "Hafta tatili" (Pazar [varsayılan], Cumartesi ve Pazar, Pazartesi…Cumartesi, "Yok — her gün sayılsın (vardiyalı)"; ipucu "Bu gün izinden sayılmaz. Vardiyalı personelde kişinin tatil gününü seçin"; **kaydedilmez**) + döküm kutusu "`c` takvim günü → `d` gün izin" / "Sayılmayan: …" ya da "Bu aralıkta hafta tatili yok."; elle tarih seçildi ve gün farklıysa amber uyarı "Gün alanında `n` gün yazıyor; tarihlere göre önerilen `m` gün. Kaydedilince bakiyeden `n` gün düşer. **Öneriyi kullan**"; sabit not "Bu bir öneridir (hafta tatili yıllık izinden sayılmaz). …".
    - "Not (isteğe bağlı)" (≤300).
    - "İmzalı izin evrakı" (isteğe bağlı; `.pdf,image/*`; ≤50 MB; personel seçilmeden pasif "Önce personeli seçin"; yükleme sırasında "Yükleniyor…", sonra "`dosya` yüklendi").
  - Öneri kuralları (`Suggest`): elle değiştirilmemiş alanlar: Gün ← türün yasal süresi (ör. evlilik 3, babalık 5, doğum 112, ölüm 3, evlat edinme 3, engelli çocuk 10) ya da tarihlerden; Son tarih ← başlangıç + gün (yıllıkta hafta tatili atlanır, diğerlerinde takvim günü); İşe dönüş ← son günden sonraki ilk çalışma günü.
  - Çapraz kurallar: "Son tarih, başlangıçtan önce olamaz"; "İşe dönüş tarihi, izin son tarihinden sonra olmalı"; dosya adı var ama yol yoksa "Evrak yükleniyor; bitince tekrar kaydedin".
  - Sunucu: `assignment` uuid'leri geçersiz → "Personel seçimi geçersiz." (+ "Geçersiz seçim"); dosya yolu proje/yillik_izin altında değilse "Geçersiz dosya yolu."; önce belge (başlık "`Tür` evrakı (GG.AA.YYYY)", `customer_visible=true`), sonra `leave_records`; yıllık izinde o yılın bakiyesi yoksa yasal hakla açılır (işe giriş yoksa açılmaz). Başarı: "İzin ve imzalı evrak kaydedildi." / "İzin kaydedildi."; form ve dosya alanı sıfırlanır.
- **İndirme/çıktı:** Yok.
- **Gezinme:** Sekme "İzin kayıtları".
- **Özel davranışlar:** Takvimli tarih seçiciler (react-day-picker, tr), canlı öneri hesapları, doğrudan Storage yükleme. **Cihaz:** dosya seçici / kamera (image/*).
- **Test senaryoları:**
  - IZN-17: Müşteri → `/panel`; leaves.manage olmayan merkez → `/merkez?yetki=yok`.
  - IZN-18: Boş gönderim → "Personel seçin", "İzin süresi zorunlu", "İzin başlangıç tarihi zorunlu" (+ son tarih/işe dönüş zorunlu hataları elle kipi açar).
  - IZN-19: Yıllık, başlangıç Pazartesi 07.12.2026, gün 7, hafta tatili Pazar → son gün Pazartesi 14.12.2026 (Pazar atlanır), işe dönüş Salı 15.12.2026; döküm "8 takvim günü → 7 gün izin" / "Sayılmayan: 1 hafta tatili (Pazar)". Aynı girişte tür "Raporlu" seçilince son gün 13.12.2026 (takvim günü).
  - IZN-20: Tür "Evlilik İzni" seçilince Gün 3 önerilir, ipucu "Yasal hak: 3 gün ücretli; yıllık izinden düşmez"; bakiye kutusunda "Seçilen izin türü yıllık izinden düşmez."
  - IZN-21: Bakiyesi 5 gün olan personelde yıllık 7 gün → kırmızı "Bu izinle kalan: -2 gün — kalan izinden fazla" (kayıt yine de yapılabilir).
  - IZN-22: Bakiyesi olmayan + işe giriş tarihi olmayan personel → "Personel kartında işe giriş tarihi yok; …".
  - IZN-23: "Tarihleri elle değiştir" → aralık seçilince Gün önerilir; Gün elle farklı yazılınca amber uyarı + "Öneriyi kullan" Gün'ü düzeltir; "Otomatik hesaplamaya dön" tarihleri sıfırlar.
  - IZN-24: İşe dönüş son günle aynı → "İşe dönüş tarihi, izin son tarihinden sonra olmalı".
  - IZN-25: Evraksız kayıt → "İzin kaydedildi."; `/izinler`'de satır görünür, evrak "Evrak yükle".
  - IZN-26: Evraklı kayıt → "İzin ve imzalı evrak kaydedildi."; `/izinler`'de "Evrak görüntüle"; belge müşteriye görünür.
  - IZN-27: Dosya seçtikten sonra personel değiştirilince dosya temizlenir.
  - IZN-28: Dosya yüklenirken Kaydet → "Evrak yükleniyor; bitince tekrar kaydedin".
  - IZN-29: Bakiyesiz personele ilk yıllık izin kaydı sonrası `/izinler` bakiyeler kartında satır açılmış olur (işe giriş varsa).

---

## /izinler/tatiller  (`src/app/(app)/izinler/tatiller/page.tsx`)
- **Erişim:** Kendi kapısı yok (layout `requireUser`).
- **URL parametreleri:** Yok.
- **Gösterilen veri:** Yok — "Resmi tatiller ekranı kaldırıldı (19 Kasım, müşteri isteği)": koşulsuz `redirect("/izinler")`.
- **Eylemler / İndirme / Gezinme / Özel davranışlar:** Yok.
- **Test senaryoları:**
  - IZN-30: `/izinler/tatiller` → `/izinler`.

---

## 3. RİSK ANALİZİ

### Bölüm başlığı — `src/app/(app)/risk-analizi/layout.tsx`
- Başlık "Risk Analizi". Açıklama: müşteride "Merkez tarafından hazırlanıp yüklenen risk analizi raporları. PDF olarak indirebilirsiniz."; diğerlerinde "Tüm projelerin risk analizi raporları. İndirebilir, Görüntüle ile açabilir veya silebilirsiniz."; `/risk-analizi/ekle`'de "Proje, ay ve yıl seçip risk analizi raporunu ekleyin; işaretliyse müşteri Risk Analizi ekranında görür."
- Sekmeler yalnız `hasPermission(documents.manage)` (pratikte merkez): "Risk analizleri" (`/risk-analizi`, tam), "Risk analizi ekle".
- Menü: müşteride `risk_analizi` modülü + `risk.read`; merkezde `risk.read`.

---

## /risk-analizi  (`src/app/(app)/risk-analizi/page.tsx`)
- **Erişim:** `requireAccess("risk_analizi", "risk.read")` (müşteri modül kapalı / izin yok → 404; merkez izin yok → 404). Silme yalnız merkez + `documents.manage`.
- **URL parametreleri:** `hat` (hizmet alanı kodu), `proje` (yalnız merkezde süzgeçte; uuid), `ay` (1–12), `yil`, `sayfa`. (`belge` parametresi bu sayfada etkisiz — önizleme kapalı.)
- **Gösterilen veri:** Ortak bileşen `ServiceDocuments` (`src/components/service-documents.tsx`), `category="risk_analizi"`, başlıksız (layout çiziyor).
  - Süzgeçler: müşteride yalnız "Hizmet" ("Tümü" + müşterinin projelerinde bulunan hizmet alanları); merkezde "Hizmet" (tüm aktif hizmet alanları), "Proje" ("Tüm projeler"), "Ay" ("Tümü" + Ocak…Aralık), "Yıl" ("Tümü" + yearOptions).
  - Kaynak: `documents` (`category_code='risk_analizi'`, `projects!inner(name, service_line)`), sıra `period_year desc, period_month desc, created_at desc`, RLS (müşteri yalnız `customer_visible` belgeleri görür — RLS kuralı).
  - Kart başlığı "`N` belge". Tablo: "Belge" (başlık + altında dosya adı), "Hizmet / proje" (proje adı), "Dönem" ("Kasım 2026" / yıl / "—"), "Boyut" ("1,2 MB" / "—"), "Yükleme" (GG.AA.YYYY), işlemler: "PDF indir" + "Görüntüle" + (merkezde) "Sil".
  - Boş: "Belge bulunamadı" + merkezde "Henüz risk analizi raporu yüklenmemiş. “Risk analizi ekle” sekmesinden ekleyebilirsiniz." / müşteride "Henüz risk analizi raporu yüklenmemiş."
- **Eylemler:**
  - **"Sil"** (`DeleteDocButton`) → onay "“`başlık`” silinsin mi?" / "Kayıt ve yüklenen dosya kalıcı olarak silinir. Bu işlem geri alınamaz." → `deleteDocument(fd: id, back="/risk-analizi")` (`src/app/actions/documents.ts`): `assertStaff(documents.manage)`, satır + Storage dosyası silinir, liste yenilenir.
- **İndirme/çıktı:** "PDF indir" → `/api/documents/<id>`; "Görüntüle" → görüntüleyicide `/api/documents/<id>/view` (başlıkta "PDF indir").
- **Gezinme:** Sekme "Risk analizi ekle".
- **Özel davranışlar:** Sayfa altı belge görüntüleyici. **Cihaz:** dosya indirme / PDF görüntüleme.
- **Test senaryoları:**
  - RSK-1: Merkez (risk.read + documents.manage) → 4 süzgeç, sekmeler, her satırda "PDF indir", "Görüntüle", "Sil".
  - RSK-2: Müşteri (modül açık, risk.read) → yalnız "Hizmet" süzgeci, "Sil" yok, sekme yok, yalnız müşteriye açık belgeler.
  - RSK-3: Müşteri modül kapalı → 404; risk.read yok → 404.
  - RSK-4: Hizmet/Proje/Ay/Yıl süzgeçleri her biri sonucu daraltır; eşleşme yoksa "Belge bulunamadı".
  - RSK-5: "Sil" → onay → satır kaybolur; "Vazgeç" silmez.
  - RSK-6: "Görüntüle" → sayfa altında görüntüleyici açılır, düğme basılı görünür.
  - RSK-7: Belgesiz durumda merkez ve müşteri için farklı boş metinler.
  - RSK-8: 11+ belgede sayfalama, süzgeçler korunur.

---

## /risk-analizi/ekle  (`src/app/(app)/risk-analizi/ekle/page.tsx`)
- **Erişim:** `requireStaff("documents.manage")` (müşteri → `/panel`, izinsiz merkez → `/merkez?yetki=yok`). Modül kontrolü yok (merkez).
- **URL parametreleri:** Yok.
- **Gösterilen veri:** Kart "Risk analizi ekle"; açıklama "Projeyi ve dönemi seçin, raporu yükleyin. Başlık otomatik oluşur; müşteri, işaretliyse Risk Analizi ekranında görür." Proje seçenekleri `getAccessibleProjects()` (tümü, kapalı dahil).
- **Eylemler:** `RiskUploadForm` (`src/components/forms/ops-upload-forms.tsx`) → `addRiskDocument(values)` (`src/app/actions/ops-docs.ts` → `registerDocument`). Şema `timesheetDocSchema` (`src/lib/schemas-ops.ts`).
  - "Proje adı" * (aranabilir; değişince yüklenen dosya temizlenir) — "Proje seçin" / "Proje geçersiz".
  - "Ay" * (Ocak…Aralık; varsayılan bu ay) — 1–12.
  - "Yıl" * (yearOptions; varsayılan bu yıl) — 2000–2100 tam sayı.
  - "Dosya" * (`.pdf,image/*`, ≤50 MB; proje seçilmeden pasif "Önce projeyi seçin"; ipucu "Risk analizi raporunu seçin (PDF veya görsel — en fazla 50 MB)") — "Önce bir dosya seçin"; >50 MB "Dosya 50 MB'tan büyük olamaz"; yükleme hatası "Dosya yüklenemedi".
  - "Müşteri görebilsin" (onay kutusu, varsayılan işaretli; ipucu "İşaretliyse müşteri Risk Analizi ekranında bu raporu görür (yetkisi varsa).").
  - "Başlık (otomatik): Risk Analizi AA/YYYY – `Proje`" ya da "alanlar doldurulunca oluşur".
  - Gönder "Risk analizini ekle". Başarı "Risk Analizi eklendi: Risk Analizi 12/2026 – `Proje`" (başlık 140 karakterde "…" ile kesilir); form sıfırlanır. Hatalar: "Proje bulunamadı." (alan "Proje bulunamadı"), "Geçersiz dosya yolu.", pgMessage.
- **İndirme/çıktı:** Yok.
- **Gezinme:** Sekme "Risk analizleri".
- **Özel davranışlar:** Dosya seçilince hemen imzalı adresle Storage'a yüklenir (`prepareUpload`, kategori `risk_analizi`, yol `<projeId>/risk_analizi/<uuid>-<ad>`). **Cihaz:** dosya seçici / kamera.
- **Test senaryoları:**
  - RSK-9: Müşteri → `/panel`; documents.manage olmayan merkez → `/merkez?yetki=yok`.
  - RSK-10: Proje seçmeden dosya kutusu pasif ve "Önce projeyi seçin".
  - RSK-11: Proje + Ay=Mart + Yıl + PDF → başlık önizlemesi "Risk Analizi 03/2026 – X"; gönderince yeşil "Risk Analizi eklendi: …"; `/risk-analizi` listesinde görünür.
  - RSK-12: Dosyasız gönderim → "Önce bir dosya seçin".
  - RSK-13: 60 MB dosya → "Dosya 50 MB'tan büyük olamaz".
  - RSK-14: "Müşteri görebilsin" işaretsiz eklenen belge müşteride görünmez.
  - RSK-15: Dosya yüklendikten sonra proje değiştirilince dosya alanı sıfırlanır.

---
## 4. MESAJLAR

## /mesajlar  (`src/app/(app)/mesajlar/page.tsx`)
- **Erişim:** Yalnız `requireUser()`. **Modül/izin kapısı yok** (menüde müşteri için `mesajlar` modülü + `messages.use|messages.manage`, merkez için `messages.use|messages.manage` koşulu var; adresle açılınca hangi konuların görüneceğine RLS karar verir) — **BELIRSIZ:** Expo'da modül/izin kapısı eklenmeli mi? Eşdeğerlik için bugünkü davranış: sayfa açılır.
- **URL parametreleri:** `proje` (uuid): konuları projeye göre süzer ve "Yeni konu" formunda projeyi önceden seçer. Sayfada bu süzgeci seçen bir kontrol yok (dışarıdan bağlantıyla gelir).
- **Gösterilen veri:**
  - Başlık: merkezde "Yazışmalar" / "Müşterilerin gönderdiği konular ve yanıtlarınız."; müşteride "Merkez ile yazışma" / "Sorularınızı ve taleplerinizi merkeze iletin."
  - **"Konular" kartı:** proje süzgeci varsa açıklama "Seçili projeye göre filtrelendi." + sağda "Filtreyi kaldır" (`/mesajlar`). Kaynak `threads (*, projects(name, organizations(name)))` sıra `last_message_at desc` (sayfalama yok); okunma `thread_reads (thread_id, last_read_at)` kullanıcıya ait.
    - Satır: konu başlığı (okunmamışsa kalın + mavi nokta, aria "Okunmamış"); altında "`Firma` · `Proje`"; sağda son mesaj zamanı (`dateStyle short, timeStyle short`, tr); kapalıysa gri rozet "Kapalı". Okunmamış = okuma kaydı yok **veya** `last_read_at < last_message_at`.
    - Boş: "Henüz yazışma yok" / "Yan taraftaki formdan yeni bir konu başlatabilirsiniz."
  - **"Yeni konu" kartı:** proje seçenekleri `projects (id, name, organizations(name))` `status != 'closed'`, ada göre; etiket "`Firma` — `Proje`". Proje yoksa "Yazışma başlatabileceğiniz proje yok".
- **Eylemler:**
  - **"Gönder"** (`ThreadForm`, `src/components/forms/ops-forms.tsx`) → `createThread(values)` (`src/app/actions/messages.ts`); şema `threadSchema`: "Proje" * (açılır, "Seçin…") "Proje seçin"/"Proje geçersiz"; "Konu" * (≤140) "Konu zorunlu"/"Konu en fazla 140 karakter olabilir"; "Mesaj" * (textarea 4 satır, ≤5000) "Mesaj zorunlu". Sunucu: oturum yoksa "Oturum süresi doldu. Lütfen yeniden giriş yapın."; `threads` + ilk `messages` eklenir (RLS projede `messages.use` ister; yetkisizse "Bu işlem için yetkiniz yok."); başarıda **`/mesajlar/<yeni id>`'ye yönlendirir**.
- **İndirme/çıktı:** Yok.
- **Gezinme:** Konu satırı → `/mesajlar/<id>`; "Filtreyi kaldır" → `/mesajlar`.
- **Özel davranışlar:** Yeni mesajlar canlı gelmez; sayfa yenilenince/yoklama ile zil rozeti güncellenir (0.1).
- **Test senaryoları:**
  - MSJ-1: Merkez açar → "Yazışmalar" başlığı; müşteri → "Merkez ile yazışma".
  - MSJ-2: Okunmamış konu kalın + mavi nokta; konuya girip geri dönünce normal.
  - MSJ-3: Kapalı konuda "Kapalı" rozeti.
  - MSJ-4: Konu yokken "Henüz yazışma yok".
  - MSJ-5: `?proje=<id>` → yalnız o projenin konuları, "Seçili projeye göre filtrelendi.", formda proje seçili; "Filtreyi kaldır" tümüne döner.
  - MSJ-6: Boş form gönderimi → "Proje seçin", "Konu zorunlu", "Mesaj zorunlu".
  - MSJ-7: 141 karakter konu → "Konu en fazla 140 karakter olabilir".
  - MSJ-8: Geçerli gönderim → yeni konu sayfasına gidilir, ilk mesaj sağda "Siz" etiketiyle.
  - MSJ-9: messages.use olmayan müşteri projesine konu açmaya çalışır → kırmızı "Bu işlem için yetkiniz yok.".
  - MSJ-10: Aktif projesi olmayan kullanıcı → "Yazışma başlatabileceğiniz proje yok".

---

## /mesajlar/[id]  (`src/app/(app)/mesajlar/[id]/page.tsx`)
- **Erişim:** `requireUser()`; `id` uuid değilse veya konu RLS ile görünmüyorsa → 404. "Konuyu kapat/Yeniden aç" yalnız `hasPermission(messages.manage)` (yalnız merkez).
- **URL parametreleri:** `[id]` konu uuid'i.
- **Gösterilen veri:**
  - Başlık alanı: "‹ Tüm konular" (`/mesajlar`), başlık = konu, açıklama "`Firma` · `Proje`"; sağda kapalıysa "Kapalı" rozeti.
  - Mesajlar: `messages (*)` `thread_id`, `created_at` artan. Balon: kendi mesajı sağda mavi, diğerleri solda gri. Üst satır: kendi "Siz"; müşteri merkezden gelen mesajı görürken "Merkez · `Ad`"; diğer durumlarda gönderen adı; " · " + tarih-saat. Gövde satır sonlarını korur.
  - Konu kapalıysa form yerine "Bu konu kapatılmış. Yeni bir konu başlatabilirsiniz."
  - Açılışta `markThreadRead(id)` (okundu kaydı; 0.9).
- **Eylemler:**
  - **"Gönder"** (`MessageForm`) → `sendMessage(values)`; şema `messageSchema`: "Yanıtınız" * (3 satır, ≤5000) "Mesaj zorunlu". Başarıda mesaj yok, form sıfırlanır (`key = mesaj sayısı`), liste yenilenir. Hata "Oturum süresi doldu. …" / pgMessage.
  - **"Konuyu kapat"** (açıkken) / **"Yeniden aç"** (kapalıyken) — onaysız → `setThreadStatus(fd: id, status)`; yetkisizse sessizce hiçbir şey yapmaz.
  - Not: sunucu `sendMessage` konunun kapalı olup olmadığını denetlemez (form gizli) — **BELIRSIZ** (RLS'ye bağlı).
- **İndirme/çıktı:** Yok.
- **Gezinme:** "‹ Tüm konular".
- **Özel davranışlar:** Sohbet görünümü; otomatik yenileme/gerçek zamanlı akış yok. Okundu işareti sayfa açılınca yazılır.
- **Test senaryoları:**
  - MSJ-11: Konu açılınca mesajlar eskiden yeniye; kendi mesajı sağda "Siz · …".
  - MSJ-12: Müşteri, merkez mesajında "Merkez · `Ad`" etiketini görür; merkez kullanıcı müşteri mesajında gönderen adını görür.
  - MSJ-13: Boş yanıt → "Mesaj zorunlu"; geçerli yanıt → listeye eklenir, kutu boşalır.
  - MSJ-14: Merkez (messages.manage) "Konuyu kapat" → "Kapalı" rozeti, form yerine "Bu konu kapatılmış. …"; "Yeniden aç" formu geri getirir.
  - MSJ-15: Müşteri "Konuyu kapat" düğmesini görmez.
  - MSJ-16: Geçersiz id (`/mesajlar/abc`) → 404; başka firmanın konusu → 404.
  - MSJ-17: Konu açıldıktan sonra zil/menü okunmamış sayısı azalır.

---

## 5. İŞ PLANLAMA

## /is-planlama  (`src/app/(app)/is-planlama/page.tsx`)
- **Erişim:** `requireTaskAccess()` (`src/lib/tasks.ts`): merkez **her zaman** girer (görevleri RLS süzer); müşteri `is_planlama` modülü + `tasks.read` (yoksa 404).
  - Görev atama formu: `assignableProjects(user)` (merkezde `tasks.assign` varsa tüm kapalı olmayan projeler; müşteride projede `tasks.assign` olanlar — `my_project_permissions` RPC) veya `assignableStaff(user)` (merkez + `tasks.assign`: etkin tüm merkez kullanıcıları) boş değilse görünür.
  - Sekmeler (yalnız merkez): `tasks.read` varsa "Saha görevleri" / "Merkez görevleri" / "Bana atananlar"; yoksa yalnız "Bana atananlar" (sekme çubuğu 2+ sekmede çizilir). Müşteri yalnız saha görevlerini görür.
- **URL parametreleri** (`taskFiltersFrom`, `src/lib/task-data.ts`):
  - `tur`: `saha | merkez | bana` (yalnız merkez; varsayılan `tasks.read` varsa `saha`, yoksa `bana`).
  - `proje` (uuid), `ad` (metin; `% _ * , ( )` temizlenir; saha: personel adı ILIKE, merkez sekmesi: merkez kullanıcı adı içerir), `gorev` (görevi/iş adı, tam eşleşme), `bas`/`bit` (`YYYY-AA-GG`; `bit` yoksa `bas`; görev tarihi aralıkta **veya** görev tarihi boşsa atama tarihi aralıkta), `durum` (`acik | bekleyen | tarih | planlanan | sorun | bitirdi | tamam | iptal`), `sayfa`, `silindi` (bilgi kutusu).
- **Gösterilen veri:**
  - Başlık "İş Planlama"; açıklama merkezde "Saha personeline ya da merkez kullanıcısına görev atayın; görevi alan kabul eder ya da sorun bildirir. Kabul edilen göreve tarih/saat verin, iş bitince Tamamlandı ile kapatın."; müşteride "Personele görev atayın; personel telefonundan kabul eder ya da sorun bildirir. Kabul edilen göreve tarih/saat verin, iş bitince Tamamlandı ile kapatın."
  - `?silindi=1` → yeşil kutu "Görev silindi."
  - **"Yeni Görev Atama"** kartı (lacivert başlık) — bkz. Eylemler.
  - Sekme çubuğu (merkez): "Bana atananlar" yanında yanıt bekleyen görev sayısı rozeti (kırmızı; aktifken beyaz-saydam), ipucu "Yanıtınızı bekleyen görev". Sekme bağlantısı yalnız `tur`'u taşır (diğer süzgeçler sıfırlanır).
  - **Liste kartı** (lacivert başlık: merkezde sekme adı, müşteride "Görevler"):
    - 4 sayaç (durum hariç diğer süzgeçler uygulanır; tıklanınca o duruma süzer, tekrar tıklama kaldırır; aktif olan renkli çerçeve):
      1. "Onay Bekleyen" (amber) — ipucu `bana` sekmesinde "Yanıtınız bekleniyor", diğer "`Personel|Görevli` kabulü bekleniyor".
      2. "Planlanan" (mavi) — ipucu tarih bekleyen varsa "Tarih/saat belli · `N` görev tarih bekliyor", yoksa "Tarih/saat belirli".
      3. "Sorun Bildirilen" (gül) — "Açıklama bekliyor / müdahale".
      4. "Tamamlanan" (yeşil) — personel bitirdi varsa `bana`'da "Toplam · `N` görev onay bekliyor", diğer "Toplam · `N` görev onayınızı bekliyor"; yoksa "Toplam".
    - Süzgeç çubuğu: "Proje" (birden çok erişilebilir proje varsa ve merkez/bana sekmesi değilse; "Tüm projeler"), "Personel adı soyadı" / merkez sekmesinde "Kullanıcı adı soyadı" (bana sekmesinde yok; yer tutucu "Ad soyad…"), "Görevi" (saha görünümünde; "Tümü" + görevlerde geçen farklı iş adları), "Tarih aralığı" (daterange; **gelecek günler seçilemez**), "Durum" ("Tümü" + Açık görevler, Onay bekleyen, Tarih bekleyen, Planlanan, Sorun bildirilen, Personel bitirdi, Tamamlanan, İptal). Gizli `tur` alanı sekmeyi korur. Yanında kırmızı **"PDF indir"** ve süzgeç varsa "Süzgeci temizle" (`tur` korunur).
    - Tablo (`work_tasks`, `*, projects(name), personnel(full_name)`, en yeni atanan üstte, 10'ar): "#" (sıra no, sayfaya göre), "Personel adı soyadı" / "Görevli" (merkez görevinde kullanıcı adı; kendi görevinde " (ben)" — bana sekmesinde yok), "Görevi" (saha), "Görev başlığı" (bağlantı; altında yer; sorunluysa kırmızı tırnaklı sorun notu, 2 satır), "Proje" (çok projede), "Görev tarihi" (GG.AA.YYYY / "—"), "Saat" (SS:DD / "—"), "Durum" rozeti, işlemler (göz → görev sayfası; kırmızı PDF simgesi).
    - Durum rozetleri (`src/lib/task-status.ts`): Onay bekliyor (amber), Sorun bildirildi (kırmızı), Tarih bekliyor (mavi), Planlandı (mavi), Personel bitirdi / merkez görevinde "Görevli bitirdi" (yeşil), Tamamlandı (yeşil), İptal (gri). Satır zemini: sorun → açık kırmızı, personel bitirdi → açık yeşil.
    - Alt not (satır varsa): "Görev tarihi verilmemiş görevlerde tarih süzgeci atama tarihine bakar."
    - Boş: süzgeç varsa "Süzgece uyan görev yok"; bana "Size atanmış görev yok" / "Size görev atandığında burada ve zilde görünür."; merkez "Henüz merkez görevi yok"; diğer "Henüz görev yok"; atama yapılabiliyorsa açıklama "Yukarıdaki “Yeni Görev Atama” ile ilk görevi atayın."
- **Eylemler:** **Görev atama formu** `TaskForm` (`src/components/tasks/task-form.tsx`) → `saveTask(values)` (`src/app/actions/tasks.ts`); şema `taskSchema` (`src/lib/schemas-tasks.ts`).
  - Hedef seçimi (yalnız yeni görevde, hem proje hem merkez kullanıcısı seçeneği varsa): radyo kartları "Saha personeli" ("Projede görevli personele") / "Merkez kullanıcısı" ("Merkezdeki bir kullanıcıya"). Merkez/bana sekmesindeyken form "Merkez kullanıcısı" seçili açılır. Proje yok + merkez kullanıcısı var → merkez.
  - Saha alanları: "Proje" * (yalnız 2+ proje varsa; tek projede otomatik seçili; değişince personel temizlenir), "Personel seçimi" * (aranabilir; yalnız seçili projenin aktif, ayrılmamış personeli; yer tutucu "Önce projeyi seçin"/"Personel adı yazın veya seçin…"; boşsa ipucu "Bu projede aktif personel yok."; seçilince "Görevi" boşsa pozisyon/unvanla dolar), "Görevi" (≤80, "Örn. Temizlik Personeli").
  - Merkez alanı: "Merkez kullanıcısı" * (aranabilir; "Ad · Rol", kendisi "Ad (ben)"; boşsa ipucu "Etkin merkez kullanıcısı yok.").
  - Ortak: "Görev başlığı" * (≤160, ≥2; "Örn. A Blok giriş kat temizliği"), "Görev yeri" (≤160), "Tarih" (takvim, temizlenebilir; ipucu "İsteğe bağlı; kabulden sonra da verebilirsiniz"), "Saat" (`time`), "Görev açıklaması" (≤4000).
  - Dosyalar: "Eklenecek fotoğraf / belge (isteğe bağlı)" — "Fotoğraf ekle" / "(veya sürükleyin) · JPG, PNG, HEIC, PDF"; çoklu seçim, sürükle-bırak, **en fazla 10**, listeden ✕ ile çıkarılır; kabul `image/*,application/pdf,.pdf`.
  - Sağ kutu ipuçları (saha): "Göreve fotoğraf ekleyerek görev detayını destekleyebilirsiniz." / "Personel görevi telefonunda görür; kabul eder ya da sorun varsa açıklama yazar." / "İş bitince personel fotoğraf ekleyebilir; son onayı (Tamamlandı) siz verirsiniz."; (merkez) "Görev, seçtiğiniz merkez kullanıcısının zilinde ve İş Planlama'da “Bana atananlar” altında görünür." / "Kullanıcı görevi kabul eder ya da sorun varsa açıklama yazar." / "İş bitince “İşi bitirdim” der; son onayı (Tamamlandı) siz verirsiniz. Müşteri hesapları merkez görevlerini görmez."
  - Gönder "Görevi ata".
  - Doğrulama: "Görev başlığı zorunlu", "Görev başlığı en az 2 karakter olmalı", "Proje seçin", "Personel seçin", "Merkez kullanıcısı seçin", "Saat verdiyseniz tarihi de seçin", "Saat SS:DD biçiminde olmalı (ör. 09:00)", "Görevi en fazla 80 karakter olabilir" vb.
  - Sunucu: merkez görevi için merkez + `tasks.assign` yoksa "Merkez görevi atama yetkiniz yok."; saha için projede atama yetkisi yoksa "Bu projede görev atama yetkiniz yok."; saat tarihsizse kaydedilmez. Başarı: saha "Görev atandı. Personel telefonunda görüp kabul edecek." / merkez "Görev atandı. Kullanıcı İş Planlama'da “Bana atananlar” altında görüp kabul edecek." Form sıfırlanır, liste yenilenir.
  - Dosyalar görev kaydedildikten sonra tek tek yüklenir (`uploadTaskFile`, `src/components/tasks/upload.ts` → `prepareTaskUpload` + Storage PUT + `registerTaskFile`, aşama `assign`). İstemci hataları: "`ad`: yalnızca fotoğraf (JPG, PNG, WEBP, HEIC) ya da PDF eklenebilir", "`ad`: dosya boş", "`ad`: dosya 50 MB'tan büyük olamaz", "`ad`: yüklenemedi"; herhangi biri başarısızsa "Görev kaydedildi ama bazı dosyalar eklenemedi: a · b".
- **İndirme/çıktı:**
  - "PDF indir" → `GET /api/is-planlama/rapor?<süzgeçler>` (`proje, ad, gorev, bas, bit, durum, tur`; `goster=1` inline). En çok 1000 satır; başlıkta süzgeç özeti ("Tür"/"Proje", "Personel"/"Kullanıcı", "Görevi", "Tarih aralığı", "Durum") ve sayaçlar. Dosya adı `is-planlama-<YYYY-AA-GG>.pdf`. Erişim: merkez her zaman; diğerleri `tasks.read`; müşteri modül kapalı → 404.
  - Satır PDF simgesi → `GET /api/is-planlama/<id>/pdf` (görev formu + en çok 6 JPG/PNG fotoğraf ≤8 MB; diğer dosyalar adıyla). Dosya adı `gorev-<slug>.pdf`. RLS ile görünmüyorsa 404, oturumsuz 401.
- **Gezinme:** Görev başlığı / göz → `/is-planlama/<id>`; sekmeler `/is-planlama?tur=…`; sayaçlar `?durum=…`.
- **Özel davranışlar:** Sürükle-bırak dosya; aranabilir seçimler; takvim; birden çok dosyayı sırayla yükleme. **Cihaz:** kamera/galeri (image/*, iPhone HEIC), dosya seçici, PDF indirme. Menü rozeti/zil (0.1).
- **Test senaryoları:**
  - ISP-1: Merkez (tasks.read + tasks.assign) → form + 3 sekme + 4 sayaç + liste; varsayılan "Saha görevleri".
  - ISP-2: Merkez (tasks.read yok) → yalnız "Bana atananlar" içeriği, sekme çubuğu yok, ad süzgeci yok.
  - ISP-3: Müşteri, modül kapalı veya tasks.read yok → 404.
  - ISP-4: Müşteri (tasks.read, tasks.assign yok) → form yok, liste var; boşta "Henüz görev yok" açıklamasız.
  - ISP-5: Saha görevi atama (proje, personel, başlık) → yeşil "Görev atandı. Personel telefonunda görüp kabul edecek.", listede "Onay bekliyor".
  - ISP-6: Personel seçince "Görevi" alanı pozisyonla dolar (boşsa); proje değişince personel temizlenir.
  - ISP-7: Başlık boş → "Görev başlığı zorunlu"; "A" → "Görev başlığı en az 2 karakter olmalı"; personelsiz → "Personel seçin".
  - ISP-8: Saat girip tarih boş → "Saat verdiyseniz tarihi de seçin".
  - ISP-9: "Merkez kullanıcısı" hedefi seçilip kullanıcıya atama → merkez mesajı; atanan kullanıcının "Bana atananlar" sekmesinde ve rozetinde görünür.
  - ISP-10: 3 fotoğraf + 1 PDF ile atama → görev sayfasında 4 dosya ("Atamada eklendi"); .docx eklenince "…: yalnızca fotoğraf … ya da PDF eklenebilir" ve "Görev kaydedildi ama bazı dosyalar eklenemedi: …".
  - ISP-11: 11. dosya eklenemez (liste 10'da kalır); ✕ ile dosya çıkarılır.
  - ISP-12: Sayaç "Sorun Bildirilen" tıklanınca `?durum=sorun`, yeniden tıklanınca kaldırılır.
  - ISP-13: Her durum süzgeci değeri doğru alt küme (acik = pending+issue+accepted; planlanan = accepted+tarihli+bitirilmemiş; tarih = accepted+tarihsiz; bitirdi = accepted+bitirildi).
  - ISP-14: Tarih aralığı süzgeci: tarihli görevde görev tarihine, tarihsizde atama tarihine göre; takvimde yarın seçilemez.
  - ISP-15: "Görevi" ve ad süzgeçleri; "Süzgeci temizle" sekmeyi korur.
  - ISP-16: "PDF indir" → `is-planlama-<bugün>.pdf`, içinde süzgeç özeti.
  - ISP-17: Satır PDF simgesi → `gorev-<başlık>.pdf`.
  - ISP-18: Görev silindikten sonra `/is-planlama?silindi=1` → "Görev silindi." kutusu.
  - ISP-19: "Bana atananlar" sekmesinde yanıt bekleyen sayısı kırmızı rozette.
  - ISP-20: Sorun bildirilen satır kırmızı zeminli ve sorun notu tırnak içinde; personel bitirdi satırı yeşil zeminli.

---

## /is-planlama/[id]  (`src/app/(app)/is-planlama/[id]/page.tsx`)
- **Erişim:** `requireTaskAccess()`; `id` uuid değilse veya görev RLS ile görünmüyorsa → 404.
  - `staffTask` = personel_id boş (merkez görevi). `canManage`: merkez görevinde `hasPermission(tasks.assign)`; saha görevinde görevin projesi atanabilir projelerde (`assignableProjects`).
  - `isAssignee` = merkez görevi ve oturumdaki merkez kullanıcısı `assignee_id`.
  - `open` = durum `pending | issue | accepted`.
- **URL parametreleri:** `[id]`; `duzenle=1` → yalnız `canManage && open` iken düzenleme formu açılır (aksi halde yok sayılır).
- **Gösterilen veri:** `loadTaskDetail` (`src/lib/task-detail.ts`): `work_tasks (*, personnel(full_name), projects(name, organizations(name)))`, `work_task_events (id, kind, actor_name, note, created_at)` sıralı, `work_task_files (id, stage, file_name, mime_type, size_bytes, created_at)`; merkez görevinde atanan adı servis anahtarıyla (`withAssigneeNames`).
  - Başlık alanı: "‹ İş Planlama"; başlık = görev başlığı; açıklama saha "`Personel` · `Görevi` · `Proje`", merkez "`Kullanıcı` · Merkez görevi"; sağda durum rozeti, "PDF" düğmesi, (`canManage && open && !düzenleme`) "Düzenle".
  - Sorun kutusu (aşama `issue`): kırmızı "`Personel|Görevli` sorun bildirdi · `tarih`" (atanan kendisiyse "Sorun bildirdiniz"), sorun notu; yöneticiye "Görevi **düzenleyip kaydedin**: `personele|kullanıcıya` yeniden onaya gider. Gerekirse iptal edin."
  - Bitirdi kutusu (aşama `finished`): yeşil "`Personel|Görevli` işi bitirdiğini bildirdi · `tarih`" (kendisiyse "İşi bitirdiğinizi bildirdiniz"), bitiş notu; yöneticiye "Kontrol ettikten sonra “Tamamlandı” ile kapatın."
  - **"Görev bilgileri"**: saha: Personel, Görevi, Proje ("Proje · Firma"); merkez: Görevli, Tür "Merkez görevi"; ortak: Görev yeri, Görev tarihi ("GG.AA.YYYY · SS:DD" / "Henüz verilmedi"), Atayan ("`ad` · `tarih-saat`" — `created` olayının aktörü), Kabul (varsa), Tamamlandı (varsa), Görev açıklaması (yoksa "—").
  - **"Fotoğraf ve belgeler (`N`)"**: görseller 3–4 sütun küçük resim (alt yazı aşama: "Atamada eklendi" / "Sorun bildirirken" / "İş bitince"), PDF'ler satır (kırmızı simge, ad, aşama). Tıklayınca yeni sekmede `/api/is-planlama/dosya/<id>?goster=1` (küçük resim kaynağı `&ham=1`). Boşsa "Dosya eklenmemiş."
  - **"Yanıtınız"** kartı (yalnız `isAssignee && open`), **"Tarih ve saat"** (`canManage && open`; açıklama accepted'da "`Personel` kabul etti; işin tarihini ve saatini verin.", diğer "Kabulden önce de verebilirsiniz; `personel` görür."), **"İşlemler"** (`canManage`; açıklama = aşama ipucu, ör. "Personel henüz kabul etmedi"), yetkisiz izleyiciye mavi bilgi "Bu görevi görüntüleyebilirsiniz; değişiklik yetkiniz yok.", **"Geçmiş"** zaman çizelgesi.
  - Geçmiş olay adları: Görev atandı, Görev bilgileri güncellendi, Başka personele verildi, Personel kabul etti, Personel sorun bildirdi, Tarih / saat verildi, Personel işi bitirdiğini bildirdi, Tamamlandı olarak kapatıldı, Yeniden açıldı, Personele yeniden onaya gönderildi, İptal edildi, Dosya eklendi (merkez görevinde "Personel"→"Görevli", "Personele"→"Görevliye"). Her olay: zaman (İstanbul) · aktör, not (sorunda kırmızı). Nokta rengi: sorun kırmızı, kabul mavi, tamam/bitirdi yeşil, iptal gri. Olay yoksa "Kayıt yok."
- **Eylemler:**
  - **Düzenleme** (`?duzenle=1`): kart "Görevi düzenle" (açıklama: issue'da "Kaydedince görev `personele|kullanıcıya` yeniden onaya gönderilir."; aksi "Personeli değiştirirseniz görev yeni personelin onayına gider." / "Kullanıcıyı değiştirirseniz…"); "Vazgeç" bağlantısı. Aynı `TaskForm` (proje sabit, hedef değiştirilemez); gönder "Kaydet" ya da (issue) "Kaydet ve yeniden gönder" → `saveTask`. Sunucu: "Görev bulunamadı.", "Görevin türü (saha / merkez) değiştirilemez.", "Görevin projesi değiştirilemez.", "Tamamlanan ya da iptal edilen görev düzenlenemez; önce geri alın."; issue'da veya kabul edilmiş görevde kişi değişirse durum `pending` → "Görev güncellendi ve yeniden onaya gönderildi (`personel|kullanıcı` yeniden kabul edecek)."; aksi "Görev güncellendi." Sonra görev sayfasına gider.
  - **Tarih ve saat** (`ScheduleForm`, `src/components/tasks/task-manage.tsx`) → `scheduleTask`; şema `scheduleSchema`; alanlar "Tarih" (temizlenebilir), "Saat"; düğme "Tarih ve saati kaydet" (tarih yokken) / "Tarihi güncelle". Mesajlar "Tarih ve saat kaydedildi." / "Tarih kaldırıldı."; hatalar "Tamamlanan ya da iptal edilen göreve tarih verilemez.", "Bu görevde değişiklik yetkiniz yok.", "Saat verdiyseniz tarihi de seçin".
  - **İşlemler** (`TaskStatusButtons`) → `setTaskStatus(fd: id, op)` (mesajsız, sayfa yenilenir):
    - "Tamamlandı" (açıkken; yeşil) → `done`.
    - "Yeniden onaya gönder" (issue|accepted) → `pending`.
    - "Geri al (yeniden aç)" (done|cancelled) → `accepted`; iptalden ya da hiç kabul edilmeden kapatılmışsa `pending`.
    - "Görevi iptal et" (açıkken) → onay (warning) "“`başlık`” görevi iptal edilsin mi?" / "Görev personelin listesinden kalkar; kayıt ve geçmişi silinmez. İsterseniz sonra geri alabilirsiniz." / "İptal et" → `cancelled`.
    - "Sil" (her zaman, kırmızı) → onay "“`başlık`” görevi silinsin mi?" / "Görev, geçmişi ve eklenen dosyalar kalıcı olarak silinir. Yalnızca yanlış açılan görevler için kullanın; diğerlerini iptal edin." / "Kalıcı olarak sil" → `deleteTask(fd: id)` (atama yetkisi gerekir; dosyalar Storage'dan silinir) → `/is-planlama?silindi=1`.
  - **"Fotoğraf / belge ekle"** (`AddTaskFiles`; `canManage` ve durum `cancelled` değil): çoklu dosya; "Yükleniyor…"; hatalar düğme altında; aşama `assign`.
  - **Yanıt** (`TaskRespond`, yalnız atanan merkez kullanıcısı) → `respondTask({id, action, note})` (RPC `task_respond`):
    - pending/issue: "Kabul et" → "Görevi kabul ettiniz."
    - accepted & bitirilmemiş: "İşi bitirdim" → not alanı "Not (isteğe bağlı)" (≤2000, "Örn. Rapor hazırlandı, ekte.") + "Fotoğraf / PDF ekle" (≤6) → "İşi bitirdim" → "İşi bitirdiniz; görevi veren onaylayacak."
    - "Sorun var" / (issue'da) "Açıklamayı güncelle" → "Sorun nedir?" (zorunlu, ≥3 karakter: "Lütfen sorunu kısaca yazın.") + dosyalar → "Sorunu gönder" → "Sorun bildirildi; görevi veren görecek."; "Vazgeç".
    - Bilgi metinleri: bitirilmişse "İşi bitirdiğinizi bildirdiniz; görevi verenin onayı bekleniyor."; issue'da "Sorun bildirdiniz. Görev düzeltilince size yeniden gelir; isterseniz şimdi kabul edebilir ya da açıklamayı güncelleyebilirsiniz."
    - Kart açıklaması: pending "Bu görev size atandı. Kabul edin ya da sorun varsa yazın."; accepted "Görevi kabul ettiniz. İş bitince bildirin."
    - Dosya hatası "Bazı dosyalar yüklenemedi: …"; RPC hatası metni aynen.
- **İndirme/çıktı:** "PDF" → `/api/is-planlama/<id>/pdf`; dosyalar `/api/is-planlama/dosya/<fileId>` (`?goster=1` görüntüle; görselde sığdırılmış sayfa, `&ham=1` ham görsel; parametresiz 60 sn imzalı indirme).
- **Gezinme:** "‹ İş Planlama"; "Düzenle" → `?duzenle=1`; "Vazgeç" → görev sayfası; dosyalar yeni sekme.
- **Özel davranışlar:** Durum makinesi (`NEXT` kuralları); onay pencereleri; çoklu dosya yükleme. **Cihaz:** kamera/galeri, dosya seçici, yeni sekmede dosya açma.
- **Test senaryoları:**
  - ISP-21: Yönetici açar (pending saha görevi) → "Onay bekliyor" rozeti, Düzenle, Tarih ve saat, İşlemler (Tamamlandı, Görevi iptal et, Sil), Geçmiş "Görev atandı".
  - ISP-22: Yetkisiz müşteri izleyicisi → yalnız bilgiler + "Bu görevi görüntüleyebilirsiniz; değişiklik yetkiniz yok."
  - ISP-23: `/is-planlama/abc` → 404; görünmeyen görev → 404.
  - ISP-24: Tarih + saat kaydı → "Tarih ve saat kaydedildi.", bilgi "Görev tarihi GG.AA.YYYY · SS:DD", düğme "Tarihi güncelle"; tarihi temizleyip kaydet → "Tarih kaldırıldı."
  - ISP-25: "Tamamlandı" → rozet "Tamamlandı", Düzenle/Tarih kartı kaybolur, "Geri al (yeniden aç)" görünür; geri al → kabul edilmişse "Planlandı/Tarih bekliyor", hiç kabul edilmemişse "Onay bekliyor".
  - ISP-26: "Görevi iptal et" onayı → "İptal"; dosya ekle düğmesi gizlenir; geri al → "Onay bekliyor".
  - ISP-27: "Sil" onayı → `/is-planlama?silindi=1`; "Vazgeç" silmez.
  - ISP-28: Sorunlu görevde kırmızı kutu; "düzenleyip kaydedin" → düzenleme; "Kaydet ve yeniden gönder" → "Görev güncellendi ve yeniden onaya gönderildi (…)", durum "Onay bekliyor".
  - ISP-29: Kabul edilmiş görevde personel değiştirip kaydet → yeniden onaya gider; yalnız başlık değişirse "Görev güncellendi."
  - ISP-30: `?duzenle=1` tamamlanmış görevde düzenleme formu açmaz.
  - ISP-31: "Fotoğraf / belge ekle" ile görsel → küçük resim "Atamada eklendi"; tıklayınca yeni sekmede görüntü.
  - ISP-32: Merkez görevinin atananı: "Kabul et" → "Görevi kabul ettiniz.", Geçmiş "Görevli kabul etti".
  - ISP-33: Atanan "Sorun var" ile 2 karakter → "Lütfen sorunu kısaca yazın."; geçerli not + foto → "Sorun bildirildi; görevi veren görecek.", kırmızı kutu "Sorun bildirdiniz".
  - ISP-34: Atanan "İşi bitirdim" (notlu) → "İşi bitirdiniz; görevi veren onaylayacak.", yeşil kutu; yöneticide "Tamamlandı" ile kapatma.
  - ISP-35: "PDF" → `gorev-<slug>.pdf` içinde en çok 6 fotoğraf.

---
## 6. FORMLAR

### Bölüm başlığı — `src/app/(app)/formlar/layout.tsx`
- Başlık "Formlar"; açıklama "İzin, kıyafet teslim, savunma gibi form şablonları. Arama kutusuna birkaç harf yazarak formu bulun."; `/formlar/ekle`'de "Eklenen form, formları görme yetkisi olan tüm müşterilerde listelenir."
- Sekmeler yalnız merkez + `canAnywhere(documents.manage)`: "Form listesi" (`/formlar`, tam), "Form ekle".
- Menü: müşteride `formlar` modülü + `forms.read`; merkezde `forms.read`.

---

## /formlar  (`src/app/(app)/formlar/page.tsx`)
- **Erişim:** `requireAccess("formlar", "forms.read")` (modül kapalı/izin yok → 404). Silme: merkez + `canAnywhere(documents.manage)` (sunucu `assertStaff(documents.manage)`).
- **URL parametreleri:** Yok (arama ve sayfalama **istemci tarafında**, adreste tutulmaz).
- **Gösterilen veri:** `FormsLibrary` (`src/components/forms-library.tsx`). Kaynak `form_templates (id, title, description, file_name, size_bytes)` `is_active=true`, sıra `sort_order, title` (tümü tek seferde).
  - Kart başlığı: arama boşken "`N` form", aramada "`eşleşen` / `N` form"; açıklama "Formu seçip indirin; çıktı alıp doldurabilirsiniz."; sağda arama kutusu "Form ara… (birkaç harf yeter)" (≤60).
  - Arama: başlık + açıklama + dosya adında, Türkçe karakter ve büyük/küçük harf duyarsız (`fold`), boşlukla ayrılan **tüm** kelimeler geçmeli. Arama değişince 1. sayfaya dönülür.
  - Satır: kırmızı belge simgesi, başlık, alt satır "`açıklama` · `dosya adı` · `boyut`"; düğmeler "İndir", "Görüntüle", (yönetimde) "Sil".
  - Bellek içi sayfalama 10'ar: "`a`–`b` / `N` form" + ‹ 1 … › düğmeleri; alttaki düğmeyle geçince liste başı görünmüyorsa oraya kaydırır.
  - Boş: hiç form yoksa "Henüz form eklenmemiş" / "Merkez form eklediğinde burada görünür."; arama sonucu yoksa "Aramanıza uyan form yok" / "Farklı harfler deneyin."
- **Eylemler:**
  - **"Sil"** → onay "“`başlık`” silinsin mi?" / "Form şablonu ve dosyası kalıcı olarak silinir; müşteriler artık göremez. Bu işlem geri alınamaz." → `deleteFormTemplate(fd: id)` (`src/app/actions/forms.ts`).
- **İndirme/çıktı:** "İndir" → `/api/forms/<id>` (imzalı indirme); "Görüntüle" → görüntüleyicide `/api/forms/<id>/view`.
- **Gezinme:** Sekme "Form ekle".
- **Özel davranışlar:** Canlı istemci araması, bellek içi sayfalama, görüntüleyici. **Cihaz:** dosya indirme.
- **Test senaryoları:**
  - FRM-1: Müşteri (modül açık, forms.read) → liste, "İndir"/"Görüntüle", "Sil" yok, sekme yok.
  - FRM-2: Modül kapalı ya da forms.read yok → 404.
  - FRM-3: "izin" yazınca yalnız eşleşenler, başlık "`k` / `N` form"; "IZIN" ve "izın" aynı sonucu verir (Türkçe katlama).
  - FRM-4: Eşleşmeyen arama → "Aramanıza uyan form yok".
  - FRM-5: 11+ formda bellek içi sayfalama; aramayla 1. sayfaya döner.
  - FRM-6: Merkez (documents.manage) "Sil" onayı → form listeden kalkar; müşteride de görünmez.
  - FRM-7: "İndir" dosyayı indirir; "Görüntüle" görüntüleyicide açar.
  - FRM-8: Hiç form yokken "Henüz form eklenmemiş".

---

## /formlar/ekle  (`src/app/(app)/formlar/ekle/page.tsx`)
- **Erişim:** `requireAccess("formlar", "forms.read")` (404) **ve** merkez + `canAnywhere(documents.manage)` değilse → 404 (yönlendirme değil).
- **URL parametreleri:** Yok.
- **Gösterilen veri:** Kart "Form ekle" / "Form şablonunu (PDF, Word, Excel) seçin; başlık ve açıklama yazıp kaydedin."
- **Eylemler:** `FormTemplateUpload` (`src/components/forms/form-template-upload.tsx`) → `prepareFormUpload` + Storage PUT, sonra `registerFormTemplate(values)` (`src/app/actions/forms.ts`); şema `formTemplateSchema`.
  - "Form adı" * (yer tutucu "Örn. Yıllık İzin Talep Formu"; alandan çıkınca kelime başları büyük) — "Başlık zorunlu", "Başlık en fazla 140 karakter olabilir".
  - "Açıklama" ("İsteğe bağlı kısa not") — ≤300 "Açıklama en fazla 300 karakter olabilir".
  - "Dosya" * — "Form dosyasını seçmek için tıklayın (PDF, Word, Excel — en fazla 20 MB)"; tür kısıtı yok; seçilince hemen yüklenir ("Yükleniyor…" → "`ad` yüklendi"); >20 MB "Dosya 20 MB'tan büyük olamaz"; yüklenmemiş "Önce bir dosya yükleyin"; yükleme hatası "Dosya yüklenemedi" / "Yükleme hazırlanamadı.".
  - Gönder "Formu ekle" → "Form eklendi." (form ve dosya alanı sıfırlanır). Sunucu: yol `forms/` ile başlamıyorsa "Geçersiz dosya yolu."; ekleme hatasında yüklenen dosya silinir.
- **İndirme/çıktı:** Yok.
- **Gezinme:** Sekme "Form listesi".
- **Özel davranışlar:** Doğrudan Storage'a yükleme (`forms/<uuid>-<ad>`). **Cihaz:** dosya seçici.
- **Test senaryoları:**
  - FRM-9: Müşteri `/formlar/ekle` → 404; documents.manage olmayan merkez → 404.
  - FRM-10: Boş gönderim → "Başlık zorunlu" ve "Önce bir dosya yükleyin".
  - FRM-11: "yıllık izin talep formu" yazıp alandan çıkınca "Yıllık İzin Talep Formu".
  - FRM-12: 25 MB dosya → "Dosya 20 MB'tan büyük olamaz".
  - FRM-13: Geçerli .docx + başlık → "Form eklendi."; `/formlar` listesinde ve müşteride görünür.

---

## 7. EĞİTİMLER

## /egitimler  (`src/app/(app)/egitimler/page.tsx`)
- **Erişim:** `requireAccess("personel_egitim", "trainings.read")` (404). "Eğitim ekle" düğmesi (`AddTrainingButton`, `src/app/(app)/egitimler/add-training-button.tsx`) yalnız merkez + `hasPermission(documents.manage)`.
- **URL parametreleri:** `hat` (hizmet alanı), `ad` (Türkçe harf duyarsız regex, en çok 5 kelime, her kelime adda geçmeli), `sayfa` (10'ar; boş sayfada >1 ise 1. sayfaya yönlenir), `personel` (eski adres: uuid ise `/egitimler/<id>?hat=…`'e yönlenir).
- **Gösterilen veri:** `PersonnelFileList` + `EGITIM_SCREEN` (`src/components/personnel-file.tsx`).
  - Başlık "Eğitimler"; açıklama "Personel adına tıklayın; katıldığı tüm eğitimler açılır."; sağda "Eğitim ekle".
  - Süzgeç: "Hizmet" ("Tümü" + `getHatOptions`), "Ad soyad" (metin, "Birkaç harf yazın…").
  - Kaynak: `personnel` + aktif atama (`personnel_assignments!inner(end_date IS NULL, projects!inner(name, service_line))`), ada göre; her kişi için `documents` `category_code='egitim'` sayısı.
  - Kart "`N` personel" / "Eğitimleri görmek için personele tıklayın." Tablo: "Ad soyad" (bağlantı), "Görev" (unvan / "—"), "Hizmet" (hizmet adı), "Proje", "Eğitim" (sayı; 0 ise gri), "Detay ›".
  - Boş: "Personel bulunamadı" + "Aramanıza uyan personel yok." (ad varsa) / "Seçtiğiniz hizmette aktif personel yok." (hizmet varsa) / "Aktif personel yok."
- **Eylemler:** Veri değiştiren yok. "Eğitim ekle" → `/merkez/personel/evrak-ekle?kategori=egitim` (kapsam dışı sayfa).
- **İndirme/çıktı:** Yok.
- **Gezinme:** Ad ve "Detay" → `/egitimler/<id>?hat&ad&sayfa` (liste durumu taşınır).
- **Özel davranışlar:** Türkçe harf duyarsız ad araması ("ozturk" → "Öztürk").
- **Test senaryoları:**
  - EGT-1: Müşteri (modül + trainings.read) → liste; "Eğitim ekle" yok.
  - EGT-2: Modül kapalı / izin yok → 404.
  - EGT-3: Merkez (documents.manage) → "Eğitim ekle" → `/merkez/personel/evrak-ekle?kategori=egitim`.
  - EGT-4: Ad "ozturk" → "Öztürk" adlı personel bulunur; "ali veli" iki kelimeyle süzülür.
  - EGT-5: Hizmet süzgeci yalnız o hizmetteki aktif personeli gösterir; boşta "Seçtiğiniz hizmette aktif personel yok."
  - EGT-6: Eğitim sayısı 0 olan satırda sayı gri.
  - EGT-7: `?personel=<uuid>` → `/egitimler/<uuid>`.
  - EGT-8: `?sayfa=50` (boş) → `?sayfa` olmadan 1. sayfa.

---

## /egitimler/[id]  (`src/app/(app)/egitimler/[id]/page.tsx`)
- **Erişim:** `requireAccess("personel_egitim", "trainings.read")`; `id` uuid değilse veya personel RLS ile görünmüyorsa → 404.
- **URL parametreleri:** `[id]` personel; `hat`, `ad`, `sayfa` geri dönüş bağlantısına taşınır.
- **Gösterilen veri:** `PersonnelFileDetail` (list kipi):
  - Başlık alanı: üstte "‹ Eğitimler" (liste süzgeçleriyle); başlık = personel adı; açıklama "`Unvan` · `Hizmet` · `Proje`" (aktif atamaya göre); sağda (yetkiliyse) "Eğitim ekle" → `/merkez/personel/evrak-ekle?kategori=egitim&personel=<id>`.
  - Kart "Eğitimler" / "`N` eğitim belgesi · PDF indirebilir veya Görüntüle ile altta açabilirsiniz." Kaynak `documents` (`personnel_id`, `category_code='egitim'`, en yeni, ≤500).
  - Tablo: "Personel adı", "Eğitim" (başlık + dosya adı), "Yükleme tarihi", "PDF indir" + "Görüntüle".
  - Boş: "Kayıt yok" / "Bu personel için yüklenmiş eğitim belgesi yok."
- **Eylemler:** Yok (yalnız indirme/görüntüleme).
- **İndirme/çıktı:** `/api/documents/<id>`, `/api/documents/<id>/view`.
- **Gezinme:** "‹ Eğitimler"; "Eğitim ekle".
- **Özel davranışlar:** Görüntüleyici.
- **Test senaryoları:**
  - EGT-9: Listeden personele tıklanınca detay; "‹ Eğitimler" aynı süzgeçlerle listeye döner.
  - EGT-10: Eğitimi olmayan personel → "Kayıt yok".
  - EGT-11: "PDF indir" ve "Görüntüle" çalışır.
  - EGT-12: Geçersiz/başka firmanın personel id'si → 404.
  - EGT-13: Merkezde "Eğitim ekle" bağlantısı `personel=<id>` içerir.

---

## 8. DENETİMLER

### Bölüm başlığı — `src/app/(app)/denetimler/layout.tsx`
- Başlık "Denetimler"; açıklama "Yapılan denetimlerin raporları."; sekmeler yalnız merkez + `hasPermission(documents.manage)`: "Denetimler" (tam), "Yeni denetim ekle".
- Menü: müşteride `denetimler` + `inspections.read`; merkezde `inspections.read`.

---

## /denetimler  (`src/app/(app)/denetimler/page.tsx`)
- **Erişim:** `requireAccess("denetimler", "inspections.read")` (404). Silme: merkez + `documents.manage`.
- **URL parametreleri:** `proje` (uuid), `vardiya` (`gece | gunduz`), `ay` (varsayılan bu ay), `yil` (varsayılan bu yıl), `sayfa`.
- **Gösterilen veri:**
  - Süzgeç: "Proje" ("Tüm projeler"), "Gece / Gündüz" ("Tümü", Gece, Gündüz), "Ay" (Ocak…Aralık, "Tümü" yok), "Yıl" (yearOptions, "Tümü" yok).
  - Kaynak `documents` `category_code='denetim'`, `period_year`/`period_month` eşit; sıra `metadata->>inspection_date desc` (desteklenmezse yalnız `created_at desc`), sonra `created_at desc`.
  - Kart başlığı "`Ay adı` `Yıl`" (ör. "Aralık 2026"), açıklama "`N` kayıt".
  - Tablo: "Tarih" (denetim tarihi, yoksa yükleme), "Gece / Gündüz" (yoksa "—"), "Proje", "Denetim raporu" (kırmızı "PDF" rozeti indirme bağlantısı + "Görüntüle"), yönetimde "Sil".
  - Boş: "Bu dönemde denetim kaydı yok" (+ yönetimde "“Yeni denetim ekle” sekmesinden denetim raporu yükleyebilirsiniz.").
- **Eylemler:** "Sil" → `deleteDocument(fd: id, back="/denetimler")` (onay metni RSK ile aynı).
- **İndirme/çıktı:** PDF rozeti → `/api/documents/<id>`; "Görüntüle" → `/api/documents/<id>/view`.
- **Gezinme:** Sekme "Yeni denetim ekle".
- **Özel davranışlar:** Görüntüleyici.
- **Test senaryoları:**
  - DNT-1: Açılışta bu ay/yıl seçili, başlık "Aralık 2026".
  - DNT-2: Modül kapalı / izin yok → 404.
  - DNT-3: Vardiya "Gece" → yalnız gece denetimleri.
  - DNT-4: Proje süzgeci; ay/yıl değişimi; boşta "Bu dönemde denetim kaydı yok".
  - DNT-5: Satırlar denetim tarihine göre yeniden eskiye.
  - DNT-6: Müşteride "Sil" ve sekmeler yok; yalnız müşteriye açık raporlar.
  - DNT-7: Merkez "Sil" onayı → satır kalkar.
  - DNT-8: PDF rozeti dosyayı indirir; "Görüntüle" altta açar.

---

## /denetimler/ekle  (`src/app/(app)/denetimler/ekle/page.tsx`)
- **Erişim:** `requireStaff("documents.manage")` (müşteri → `/panel`, izinsiz merkez → `/merkez?yetki=yok`).
- **URL parametreleri:** Yok.
- **Gösterilen veri:** Kart "Yeni denetim ekle" / "Projeyi, denetim tarihini ve vardiyayı seçip raporu yükleyin. Başlık otomatik oluşur; dönem denetim tarihinden alınır."
- **Eylemler:** `InspectionUploadForm` → `addInspectionDocument(values)` (`src/app/actions/ops-docs.ts`); şema `inspectionDocSchema`.
  - "Proje adı" * (aranabilir; değişince dosya temizlenir) — "Proje seçin".
  - "Denetim tarihi" * (yerel `type=date` girişi) — "Denetim tarihi zorunlu", "Geçerli bir denetim tarihi girin".
  - "Vardiya" * (Gece / Gündüz; "Seçin…") — "Gece veya gündüz seçin".
  - Dosya * (`.pdf,image/*`, ≤50 MB; "Denetim raporunu seçin (PDF veya görsel — en fazla 50 MB)") — "Önce bir dosya seçin".
  - "Müşteri görebilsin" (varsayılan işaretli; "İşaretliyse müşteri Denetimler ekranında bu raporu görür (yetkisi varsa).").
  - "Başlık (otomatik): Denetim Raporu GG.AA.YYYY `Gece|Gündüz` – `Proje`".
  - Gönder "Denetimi ekle" → "Denetim raporu eklendi: `başlık`". Dönem (ay/yıl) denetim tarihinden; `metadata = {inspection_date, inspection_shift}`. Hata "Proje bulunamadı.".
- **İndirme/çıktı:** Yok.
- **Gezinme:** Sekme "Denetimler".
- **Özel davranışlar:** Doğrudan Storage yükleme (kategori `denetim`). **Cihaz:** dosya seçici/kamera, yerel tarih seçici.
- **Test senaryoları:**
  - DNT-9: Müşteri → `/panel`; izinsiz merkez → `/merkez?yetki=yok`.
  - DNT-10: Boş gönderim → "Proje seçin", "Denetim tarihi zorunlu", "Gece veya gündüz seçin", "Önce bir dosya seçin".
  - DNT-11: 05.11.2026 Gece + PDF → başlık önizlemesi "Denetim Raporu 05.11.2026 Gece – X"; kayıt sonrası `/denetimler?ay=11&yil=2026`'da görünür.
  - DNT-12: "Müşteri görebilsin" işaretsiz → müşteri listesinde görünmez.

---

## 9. ZİYARETÇİ TAKİP

## /ziyaretciler  (`src/app/(app)/ziyaretciler/page.tsx`)
- **Erişim:** `requireAccess("ziyaretci", "visitors.read")` (404). Defter (kayıt girme): `recordableProjects(user)` (`src/lib/visitors.ts`): merkezde `visitors.record` varsa tüm kapalı olmayan projeler; müşteride projede `visitors.record` + modül açık.
- **URL parametreleri** (`logFiltersFrom`): `proje` (uuid), `bas`/`bit` (varsayılan bugün — İstanbul; `bit` yoksa `bas`; ters ise yer değiştirir), `tur` (`ziyaretci | kargo`), `durum` (`iceride | cikti | bekliyor | reddedildi | kargo_bekliyor | teslim`), `ara` (≤60; ad, varış yeri, plaka (boşluksuz), telefon, kargo firması ILIKE), `sayfa`.
- **Gösterilen veri:**
  - Başlık "Ziyaretçi Takip"; açıklama "Güvenliğin deftere yazdığı ziyaretçi ve kargo kayıtları: giriş-çıkış saatleri, plaka, gidilen daire / firma, sakin onayı ve teslimatlar. Günlük raporu PDF olarak alın."
  - **Defter** ("Ziyaretçi defteri · `Proje`"): süzgeçte seçili proje kayıt yapılabilir projelerdense, ya da kayıt yapılabilir **tek** projesi olan müşteride otomatik. Defter yoksa ama kayıt yetkisi varsa mavi bilgi "Deftere kayıt girmek için aşağıdaki süzgeçte bir **Proje** seçin."
  - **"Kayıtlar"** kartı (lacivert başlık): 6 sayaç (tarih+proje+arama uygulanır; tür ve durum hariç): "Ziyaretçi" ("Seçili tarihlerde"), "İçeride" ("Çıkışı işaretlenmemiş", tıklanabilir → `durum=iceride`), "Onay bekleyen" ("Sakine ulaşılamadı", → `bekliyor`), "Reddedilen" ("İçeri alınmadı", → `reddedildi`), "Kargo / teslimat" ("Seçili tarihlerde"), "Kulübede bekleyen" ("Teslim edilmedi", → `kargo_bekliyor`). Tıklanabilir olanlar aktifken vurgulu; tekrar tıklama kaldırır.
  - Süzgeç: "Proje" (birden çok projede), "Tarih aralığı" (gelecek seçilemez), "Tür" (Tümü / Ziyaretçi / Kargo / teslimat), "Durum" (Tümü / İçeride / Çıkış yaptı / Onay bekliyor / Reddedildi / Kargo kulübede / Kargo teslim edildi), "Ara" ("Ad, plaka, daire, telefon…"); yanında kırmızı **"Rapor (PDF)"**.
  - Tablo (`visitor_logs`, en yeni giriş üstte, 10'ar; kaydeden adı servis anahtarıyla): "Giriş" (tek gün SS:DD, çok gün "GG.AA.YYYY SS:DD"), "Tür" (simge + "Kargo"/"Ziyaretçi"), "Ad soyad / firma" (kargoda "`Firma` · `n` paket" + "Kurye: `ad`"; not), "Telefon" (`tel:` bağlantısı / "—"), "Plaka" (mono / "—"), "Nereye", "Proje" (çok projede), "Durum" rozeti (Teslim edildi yeşil, Kulübede bekliyor amber, Reddedildi kırmızı, Onay bekliyor amber, Çıkış yaptı gri, İçeride mavi), "Çıkış / teslim" (saat + teslim alan / "—"), "Kaydeden". Reddedilen satır açık kırmızı zemin.
  - Boş: "Bu süzgece uyan kayıt yok" / "Tarih aralığını genişletin ya da süzgeci temizleyin."
- **Eylemler:** `VisitorDesk` (`src/components/visitors/visitor-desk.tsx`) → `src/app/actions/visitors.ts` (yazma servis anahtarıyla, önce `canRecordOn` denetlenir; hepsinde yetkisizse "Bu projede kayıt girme yetkiniz yok." / "Kayıt bulunamadı ya da yetkiniz yok.").
  - Sekmeler "Ziyaretçi girişi" / "Kargo / teslimat" (dar ekranda "Ziyaretçi"/"Kargo").
  - **Ziyaretçi formu** → `recordVisitor`; şema `visitorSchema` (`src/lib/schemas-visitors.ts`), istemcide de `safeParse`, ilk hata form altında + alan altlarında:
    - "Ad soyad" * ("Örn. Ahmet Yılmaz") — "Ad soyad zorunlu", "Ad soyad en az 2 harf olmalı", ≤120.
    - "Telefon" ("0532 123 45 67") — boş ya da `^\+?[0-9\s()-]{7,20}$`: "Geçerli bir telefon numarası girin (örn. 0532 123 45 67)".
    - "Araç plakası" ("Araçla geldiyse: 34ABC123") — yazarken büyük harf ve boşluksuz (`normalizePlate`, ≤15).
    - "Nereye geldi? (daire / firma)" * (son kullanılan 150 varış yeri önerisi — datalist) — "Nereye (daire / firma) zorunlu".
    - "Daire sakini / firma ziyaretçiyi onayladı mı?" * — "Onayladı" (yeşil) / "Ulaşılamadı" (amber, `bekliyor`) / "Reddetti" (kırmızı) — "Sakinin onayını seçin".
    - "Not (isteğe bağlı)" ("Örn. tadilat ustası, 2 kişi"; ≤500).
    - "Girişi kaydet" → "`Ad Soyad` giriş yaptı." / "… reddedildi (içeri alınmadı)." / "… kaydedildi, sakin onayı bekleniyor."; form temizlenir; ad baş harfleri büyük kaydedilir.
  - **Kargo formu** → `recordCargo`; şema `cargoSchema`:
    - Firma * (düğmeler: Yurtiçi, Aras, MNG, PTT, Sürat, Trendyol Express, Hepsijet, Amazon, Kolay Gelsin, Yemek / market, Diğer → "Firma adını yazın") — "Kargo firması zorunlu".
    - "Kime? (daire / firma)" * ("Örn. B Blok 7") — "Kime (daire / firma) zorunlu".
    - "Paket sayısı" (− / +, 1–99; varsayılan 1).
    - "Kurye adı (isteğe bağlı)".
    - "Kurye doğrudan sahibine teslim etti" (onay kutusu; açıklama "İşaretlemezseniz kargo "kulübede bekliyor" olarak kaydedilir") → işaretliyse "Teslim alan (isteğe bağlı)".
    - "Kargoyu kaydet" → "Kargo kaydedildi ve teslim edildi." (teslim alan boşsa "Sahibine teslim") / "Kargo kaydedildi; kulübede bekliyor."
  - **"Sakin onayı bekleyen"** bölümü (varsa; son 2 gün): "Onayladı" → `setApproval(onaylandi)` "Onaylandı; ziyaretçi içeride." / "Reddetti" → "Reddedildi; ziyaretçi içeri alınmadı." Satırda telefon `tel:` bağlantısı.
  - **"İçerideki ziyaretçiler"** (onaylı, çıkışsız, son 3 gün): "Çıkış yaptı" → `markExit` "Çıkış kaydedildi." (zaten işaretliyse "Çıkış zaten işaretlenmiş."). Boş: "Şu an içeride kayıtlı ziyaretçi yok."
  - **"Kulübede bekleyen kargolar"** (teslimsiz, son 30 gün): "Teslim et" → "Teslim alan (isteğe bağlı)" + "Teslim edildi" → `deliverCargo` "Kargo teslim edildi." / "Vazgeç". Boş: "Bekleyen kargo yok."
  - **"Bugünün defteri"** (bugün girilenler ≤300): saat, simge, kişi/kargo, varış · plaka · "çıkış SS:DD" · "teslim SS:DD (Ad)", durum rozeti; çöp kutusu → onay "Kayıt silinsin mi?" / "Yanlış girilen kaydı siler. Silme işlemi işlem geçmişinde kalır." / madde "SS:DD · `kim` · `nereye`" / "Sil" → `deleteLog` "Kayıt silindi.". Panelde (`canDeleteAny`) tüm kayıtlar silinebilir. Boş: "Bugün henüz kayıt yok."
  - Satır işlemlerinde hata satır altında kırmızı; başarıda sayfa tazelenir.
- **İndirme/çıktı:** "Rapor (PDF)" → `GET /api/ziyaretciler/rapor?proje&bas&bit&tur&durum&ara` (`goster=1` inline). Eskiden yeniye en çok 5000 kayıt; başlıkta "Tarih", "Proje", "Tür", "Durum", "Arama". Dosya `ziyaretci-raporu-<bas>[_<bit>].pdf`. Personel hesabı / `visitors.read` yok / müşteri modül kapalı → 404.
- **Gezinme:** Sayaç bağlantıları (`/ziyaretciler?…&durum=…`); telefon `tel:`.
- **Özel davranışlar:** Defter **60 sn'de bir** sekme görünürken kendiliğinden tazelenir (`router.refresh`). Büyük dokunmatik düğmeler (kulübe tableti). Datalist öneri. **Cihaz:** telefon araması (`tel:`), dokunmatik, PDF indirme. **loading.tsx yok.**
- **Test senaryoları:**
  - ZYR-1: Müşteri (modül + visitors.read, visitors.record tek projede) → defter otomatik açık "Ziyaretçi defteri · `Proje`".
  - ZYR-2: Kayıt yetkisi olan merkez, proje seçmemiş → mavi "Deftere kayıt girmek için … Proje seçin."; proje seçince defter görünür.
  - ZYR-3: visitors.read yok / modül kapalı → 404.
  - ZYR-4: Yalnız visitors.read olan kullanıcı → defter ve mavi bilgi yok, yalnız kayıtlar.
  - ZYR-5: Boş ziyaretçi formu → "Ad soyad zorunlu" (form altında ilk hata) + alan hataları; onay seçilmemiş → "Sakinin onayını seçin".
  - ZYR-6: Telefon "12" → "Geçerli bir telefon numarası girin (örn. 0532 123 45 67)".
  - ZYR-7: Plaka "34 abc 123" yazılınca "34ABC123".
  - ZYR-8: "Onayladı" ile kayıt → "`Ad` giriş yaptı.", "İçerideki ziyaretçiler"e eklenir; "Çıkış yaptı" → "Çıkış kaydedildi.", tabloda "Çıkış yaptı".
  - ZYR-9: "Ulaşılamadı" → "Sakin onayı bekleyen" bölümü; "Onayladı" → içeride; "Reddetti" → kırmızı satır.
  - ZYR-10: Kargo "Diğer" + boş firma → "Kargo firması zorunlu"; "Aras", 3 paket, kime "B Blok 7" → "Kargo kaydedildi; kulübede bekliyor."; "Teslim et" + "Ayşe" → "Kargo teslim edildi.", tabloda teslim saati + "Ayşe".
  - ZYR-11: "Kurye doğrudan sahibine teslim etti" işaretli → "Kargo kaydedildi ve teslim edildi.", teslim alan "Sahibine teslim".
  - ZYR-12: Paket sayısı − ile 1'in altına, + ile 99'un üstüne çıkmaz.
  - ZYR-13: Bugünün defterinde çöp kutusu → onay penceresi madde satırıyla → "Kayıt silindi."
  - ZYR-14: Sayaçlar: "İçeride" tıklanınca `durum=iceride`; "Ziyaretçi" ve "Kargo / teslimat" tıklanamaz.
  - ZYR-15: Süzgeçler: tür, durum (6 değer), ara (plaka boşluklu yazılsa da bulur), tarih aralığı (çok günde Giriş sütunu tarihli).
  - ZYR-16: "Rapor (PDF)" süzgeçlerle `ziyaretci-raporu-<bas>_<bit>.pdf` indirir.
  - ZYR-17: Başka cihazdan girilen kayıt en geç 60 sn içinde defterde görünür (sekme açıkken).
  - ZYR-18: "Nereye" kutusunda önceki varış yerleri öneri olarak çıkar.

---

## 10. VARDİYA PLANI

## /vardiya  (`src/app/(app)/vardiya/page.tsx`)
- **Erişim:** `requireUser()` + `requireModule("vardiya")` (müşteri + modül kapalı → 404; merkez her zaman). Görme izni denetlenmez (RLS). Düzenleme: `canAnywhere(shifts.manage)` **ve** merkez; "Planı puantaja aktar": düzenleme + `canAnywhere(timesheets.manage)`. **BELIRSIZ:** Sayfa hiçbir menüde/bağlantıda yok (yalnız adresle açılır); Expo'ya taşınıp taşınmayacağı ürün kararı.
- **URL parametreleri:** `proje` (uuid, erişilebilir ve kapalı olmayan; yoksa listedeki **ilk** proje), `ay` (varsayılan bu ay), `yil` (varsayılan bu yıl).
- **Gösterilen veri:**
  - Başlık "Vardiya Planı" / "Personelin aylık vardiya çizelgesi."
  - Proje yoksa "Görüntülenecek proje yok".
  - Süzgeç: "Proje" ("Tümü" yok), "Ay", "Yıl".
  - Kaynaklar: `personnel_assignments (start_date, end_date, personnel(id, full_name))` projede, ay sonundan önce başlamış ve ay başından sonra bitmemiş; `shift_assignments (personnel_id, work_date, shift_code)` ay içinde; `shift_types (code, name, color, is_off, start_time, end_time)` aktif, `sort_order`.
  - Personel yoksa "Bu projede bu ay görevli personel yok" / "Personeli proje sayfasından atayın."
  - Izgara (`ShiftGrid`, `src/app/(app)/vardiya/shift-grid.tsx`): satır başlığı personel (yapışkan), sütunlar ayın günleri (gün kısaltması Pz/Pt/Sa/Ça/Pe/Cu/Ct; hafta sonu başlık kırmızı ve sütun gri), hücrede vardiya kodu türün rengiyle (boş "·" görünmez), son sütun "Gün" = izin (`is_off`) olmayan vardiya sayısı.
  - Düzenleyemeyenlerde yalnız lejant (kod + ad).
- **Eylemler:** (`src/app/actions/shifts.ts`)
  - "Fırça:" paleti — her tür "`KOD` `Ad`[ · SS:DD–SS:DD]" + "Sil" (silgi). Varsayılan fırça ilk çalışma (izin olmayan) türü.
  - Hücreye tıklama: fırça ile boyar; aynı kod tekrar tıklanırsa ya da fırça "Sil" ise siler → `setShifts({projectId, entries})` (iyimser güncelleme; hata olursa geri alınır ve kırmızı mesaj). Satırdaki "Tüm ay" ("Seçili fırça ile tüm ayı doldur") tüm günleri boyar (fırça "Sil"ken çalışmaz).
  - Sunucu doğrulama: `assertStaff(shifts.manage)`; 1–500 giriş; uuid/tarih/kod `^[A-Z0-9]{0,3}$` → "Geçersiz istek." / "Geçersiz kayıt."
  - Bekleme sırasında "Kaydediliyor…".
  - **"Planı puantaja aktar"** (onaysız) → `applyShiftsToTimesheet({projectId, year, month})`: `assertStaff(timesheets.manage)`; plan boşsa "Bu ay için vardiya planı boş."; çalışma vardiyaları → `worked_days`, izin kodları `Y`/`R` → `leave_days`; `timesheets` upsert → yeşil "`N` personelin puantajı vardiya planından güncellendi."
- **İndirme/çıktı:** Yok.
- **Gezinme:** Yok.
- **Özel davranışlar:** Etkileşimli boyama ızgarası, yatay kaydırma, yapışkan ilk sütun, iyimser güncelleme. **Cihaz:** dokunmatik ızgara (Expo'da hücre boyutu ≥ dokunma hedefi).
- **Test senaryoları:**
  - VRD-1: Merkez (shifts.manage) açar → ilk proje, bu ay; fırça paleti görünür.
  - VRD-2: Müşteri, `vardiya` modülü kapalı → 404; açık → yalnız lejant, hücreler tıklanmaz.
  - VRD-3: Hücreye tıkla → renkli kod; "Gün" sayısı artar; yeniden tıkla → silinir.
  - VRD-4: "Sil" fırçasıyla dolu hücre boşalır.
  - VRD-5: "Tüm ay" → satırın tüm günleri seçili kodla dolar.
  - VRD-6: İzin türü (is_off) "Gün" sayısına eklenmez.
  - VRD-7: Sunucu hatasında hücre eski haline döner, kırmızı mesaj.
  - VRD-8: "Planı puantaja aktar" → "`N` personelin puantajı vardiya planından güncellendi."; boş ayda "Bu ay için vardiya planı boş."; timesheets.manage yoksa düğme yok.
  - VRD-9: `?proje=<başka>&ay=2&yil=2026` → Şubat 28 sütun; hafta sonları kırmızı.
  - VRD-10: Personeli olmayan proje → "Bu projede bu ay görevli personel yok".

---

## 11. SAVUNMALAR VE İHTARLAR

## /savunmalar  (`src/app/(app)/savunmalar/page.tsx`)
- **Erişim:** `requireAccess("personel_savunma", "defenses.read")` (404). Merkez ve müşteri aynı (salt okunur).
- **URL parametreleri:** `hat` (hizmet alanı), `ad` (Türkçe katlamalı içerir araması; tüm kelimeler), `sayfa` (10 kişi; aşan sayfa son sayfaya sıkışır, yönlendirme yok).
- **Gösterilen veri:** `PersonnelDocs` (`src/components/personnel-docs.tsx`), `categories = ["savunma","ihtar"]`, `mode="expand"`.
  - Başlık "Savunmalar ve İhtarlar"; açıklama "Personel adına tıklayınca savunma tutanakları ve ihtarlar açılır. PDF indirebilir veya Görüntüle ile altta açabilirsiniz."
  - Süzgeç: "Hizmet" ("Tümü"), "Personel adı" ("Birkaç harf yazın…").
  - Kaynak: aktif atamalar (`personnel_assignments` `end_date IS NULL`, ≤2000) tekilleştirilip ada göre; sayfadaki kişiler için `documents` (`category_code in (savunma, ihtar)`, en yeni).
  - Kart "`N` personel" / "Belgeleri görmek için personel adına tıklayın."
  - Her kişi açılır satır: ad, "`unvan` · `hizmetler`", geniş ekranda "`n` belge", ok. Açılınca belge listesi: başlık + "`dosya` · `tarih`" + "PDF indir" + "Görüntüle"; yoksa "Bu personel için yüklenmiş belge yok."
  - Boş: "Personel bulunamadı" + "Aramanıza uyan personel yok." / "Seçtiğiniz hizmet için aktif personel yok."
- **Eylemler:** Yok.
- **İndirme/çıktı:** `/api/documents/<id>`, `/api/documents/<id>/view`.
- **Gezinme:** Yok.
- **Özel davranışlar:** `<details>` aç/kapa; görüntüleyici.
- **Test senaryoları:**
  - SVN-1: Müşteri (modül + defenses.read) → kişi listesi; modül kapalı / izin yok → 404.
  - SVN-2: Kişiye tıklayınca savunma ve ihtar belgeleri; "n belge" sayısı doğru.
  - SVN-3: Belgesiz kişide "Bu personel için yüklenmiş belge yok."
  - SVN-4: Hizmet ve ad süzgeçleri ("ozturk" → "Öztürk").
  - SVN-5: 11+ kişide sayfalama; `?sayfa=99` son sayfayı gösterir.
  - SVN-6: "PDF indir" / "Görüntüle" çalışır.

---
## 12. PROFİL

## /profil  (`src/app/(app)/profil/page.tsx`)
- **Erişim:** `requireUser()` (merkez ve müşteri; personel hesabı layout'ta `/gorevlerim`'e gider).
- **URL parametreleri:** Yok.
- **Gösterilen veri:**
  - Başlık "Profil" / "Hesap bilgileriniz ve parola değişikliği."; rozet "Merkez" (mavi) ya da "Müşteri".
  - Kart "Hesap bilgileri" / "Bilgileri merkez yönetir." Satırlar: "Ad soyad", "Kullanıcı adı" ("@kullanıcıadı"), "Hesap türü" (rol adı; yoksa "Merkez"/"Müşteri"), "Firma" (yalnız firması varsa), "Telefon" (yoksa "—"), "Son giriş" (tarih-saat / "—").
- **Eylemler:**
  - Kart "Parolayı değiştir" → `changeOwnPassword(values)` (`src/app/actions/auth.ts`):
    - "Yeni parola" * (ipucu "En az 8 karakter"), "Yeni parola (tekrar)" *; her alanda göz düğmesi ("Parolayı göster" / "Parolayı gizle").
    - Doğrulama: "Parola en az 8 karakter olmalı", "Parola en fazla 72 karakter olabilir", "Parolayı tekrar girin", "Parolalar eşleşmiyor".
    - Gönder "Parolayı değiştir" → "Parolanız güncellendi." (ayrıca `must_change_password` bayrağı temizlenir).
    - Hatalar: "Oturum süresi doldu. Lütfen yeniden giriş yapın.", "Yeni parola eskisinden farklı olmalı." (Supabase aynı parola hatası), diğerleri genel hata.
  - **"Çıkış yap"** (yalnız dar ekranda, `lg:hidden`; geniş ekranda kabuktaki menüde) → `logoutAction` → `/`.
- **İndirme/çıktı:** Yok.
- **Gezinme:** Çıkışta `/`.
- **Özel davranışlar:** Parola göster/gizle. Expo: çıkış düğmesi mobilde bu ekranda bulunmalı.
- **Test senaryoları:**
  - PRF-1: Merkez kullanıcı → rozet "Merkez", hesap türü rol adı; müşteri → "Müşteri" + "Firma" satırı.
  - PRF-2: Telefonu boş kullanıcıda "Telefon" "—".
  - PRF-3: "1234567" → "Parola en az 8 karakter olmalı".
  - PRF-4: Farklı iki parola → "Parolalar eşleşmiyor"; ikinci alan boş → "Parolayı tekrar girin".
  - PRF-5: 73 karakter → "Parola en fazla 72 karakter olabilir".
  - PRF-6: Geçerli yeni parola → "Parolanız güncellendi."; çıkış + yeni parolayla giriş başarılı.
  - PRF-7: Mevcut parolanın aynısı → "Yeni parola eskisinden farklı olmalı."
  - PRF-8: Göz düğmesi parolayı gösterir/gizler.
  - PRF-9: Dar ekranda "Çıkış yap" → `/` (oturum kapanır; geri tuşuyla korumalı sayfa açılmaz).

---

## 13. PANEL (MÜŞTERİ ANA SAYFASI)

## /panel  (`src/app/(app)/panel/page.tsx`)
- **Erişim:** `requireCustomer()` → merkez kullanıcı **`/merkez`**'e yönlenir.
- **URL parametreleri:** Yok.
- **Gösterilen veri:**
  - Üst başlık: üst satırda firma adı (eyebrow), başlık "Ana Sayfa", açıklama "Projeleriniz ve operasyonunuzun anlık özeti."
  - **Hizmet alanı kartları** (renk geçişli): yalnız müşterinin projesi bulunan, aktif hizmet alanları; başlık "`Hizmet adı` Yönetimi", alt "`n` aktif proje · `m` personel", proje adları; kart → `/personel?hat=<kod>`. Hiç yoksa "Henüz size atanmış bir hizmet alanı yok" / "Merkez projenizi tanımladığında burada görünür."
  - **İstatistikler:** "Aktif Proje", "Personel Sayısı", "Yaklaşan Sözleşme" (yalnız `yaklasan_sozlesme` modülü açıksa; ipucu "60 gün içinde biten projeler"), "Okunmamış Mesaj".
  - Kart "Proje Bazlı Personel Dağılımı" / "Hizmet alanına göre aktif personel": halka grafik (ortada toplam + "personel"), lejant; boşsa "Henüz atanmış personel yok".
  - Kart "Son Mesajlar" + "Tümü" (`/mesajlar`): son 4 mesaj (yalnız `messages.use|messages.manage` varsa): baş harf avatarı, gönderen "Merkez" (merkezden) ya da proje adı, saat, "`konu`: `metin`" — satır → `/mesajlar/<konu id>`. Boşsa "Henüz mesaj yok".
  - Yalnız aktif hizmet alanındaki aktif projeler ve aktif atamalar sayılır.
- **Eylemler:** Yok.
- **İndirme/çıktı:** Yok.
- **Gezinme:** Hizmet kartları → `/personel?hat=…` (kapsam dışı sayfa); "Tümü" → `/mesajlar`; mesaj satırı → `/mesajlar/<id>`.
- **Özel davranışlar:** Halka grafik (Expo: SVG grafik).
- **Test senaryoları:**
  - PNL-1: Merkez kullanıcı `/panel` → `/merkez`.
  - PNL-2: Müşteri → firma adı başlıkta, istatistikler veritabanıyla tutarlı (aktif proje sayısı, aktif atanmış personel sayısı).
  - PNL-3: `yaklasan_sozlesme` modülü kapalı → "Yaklaşan Sözleşme" kutusu yok.
  - PNL-4: Projesi olmayan müşteri → "Henüz size atanmış bir hizmet alanı yok" ve "Henüz atanmış personel yok".
  - PNL-5: Hizmet kartına tıklama → `/personel?hat=<kod>`.
  - PNL-6: Son mesajlar en fazla 4; merkezin yazdığı "Merkez" görünür; tıklayınca konu açılır.
  - PNL-7: Mesaj izni olmayan müşteride "Henüz mesaj yok".
  - PNL-8: Okunmamış mesaj sayısı, konu açılınca azalır.

---

## 14. BİLDİRİMLER

## /bildirimler  (`src/app/(app)/bildirimler/page.tsx`)
- **Erişim:** `requireUser()`; her bölüm kendi koşuluyla görünür.
- **URL parametreleri:** Yok.
- **Gösterilen veri:** Başlık "Bildirimler" / "Dikkat etmeniz gereken gelişmeler." Bölümler (sırasıyla; boş olan bölüm çizilmez):
  1. **"Süresi yaklaşan belgeler"** (merkez + `personnel.read`): aktif personelin sağlık raporu / güvenlik kimlik kartı bitişi 6 ay içinde olanlar (bugün kapatılmamış). Satır "Sağlık raporu|Güvenlik kimlik kartı: `Ad Soyad` · `unvan`" → `/merkez/personel/<id>`; alt "Bitiş GG.AA.YYYY · `n` gün kaldı" / "Süresi bugün doluyor" / "Süresi `n` gün önce doldu" (geçmiş kırmızı). Düğme "Kapat".
  2. **"Yeni iletişim talepleri"** / "Web sitesindeki iletişim formundan" (yalnız süper yönetici; durumu `yeni`): konu (Teklif / Demo talebi / Destek / Diğer), gönderen, tarih → `/merkez/iletisim-talepleri/<id>`.
  3. **"İş Planlama: size atanan görevler"** / "Yanıtınızı bekliyor: kabul edin ya da sorun varsa yazın" (merkez; atanan yanıtı `pending`): başlık, proje, "Görev tarihi …" / "Tarih henüz verilmedi" → `/is-planlama/<id>`.
  4. **"İş Planlama: ilgilenmeniz gereken görevler"** / "Görevi alanın sorun bildirdiği ya da bitirdiğini söylediği görevler" (`tasks.read` + modül): "Sorun bildirildi: " / "Görevli işi bitirdi: " / "Personel işi bitirdi: " + başlık · kişi · proje ya da "Merkez"; sorun notu → `/is-planlama/<id>`.
  5. **"Okunmamış mesajlar"**: her konunun başkasından gelen son okunmamış mesajı → `/mesajlar/<id>`.
  6. **"Yaklaşan sözleşmeler"** / "60 gün içinde biten aktif projeler" (merkez ya da `yaklasan_sozlesme` modülü açık müşteri) → `/projeler/<id>`.
  7. **"Yeni belgeler"** / "Son 7 günde paylaşılanlar" (yalnız müşteri; ≤20) → `/projeler/<proje id>/belgeler`.
  - Hepsi boşsa: "Yeni bildirim yok" / "Mesaj, belge ve yaklaşan sözleşme bildirimleri burada görünür."
- **Eylemler:**
  - Süresi yaklaşan belgede **"Kapat"** → pencere "Personele bildirim evrakı basılsın mı?" (açıklama "… Uyarı bugün için kapanır, yarın yeniden çıkar. Evet derseniz imzalı tebliğ için bildirim yazısı yeni sekmede açılır.") düğmeler "Vazgeç", "Hayır, sadece kapat", "Evet, bas".
    - "Evet, bas" → yeni sekmede `/api/personel/<id>/form/saglik-raporu` ya da `/api/personel/<id>/form/guvenlik-kimlik` + `dismissExpiryAlert({personnelId, kind, printed: true})`.
    - "Hayır, sadece kapat" → `dismissExpiryAlert({…, printed: false})`.
    - Hatalar (`src/app/actions/expiry-alerts.ts`): "Yetkiniz yok.", "Geçersiz uyarı.", "Uyarı kapatılamadı."
- **İndirme/çıktı:** Bildirim yazısı (PDF) yeni sekmede.
- **Gezinme:** Her satır ilgili kayda.
- **Özel davranışlar:** Kapatma yalnız **bugün** için (ertesi gün yeniden çıkar). Zil rozeti ile aynı sayılar. **Cihaz:** yeni sekme / PDF açma (Expo: tarayıcı veya paylaşım).
- **Test senaryoları:**
  - BLD-1: Hiç bildirimi olmayan müşteri → "Yeni bildirim yok".
  - BLD-2: Sağlık raporu 10 gün sonra biten personel → "… · 10 gün kaldı"; geçmiş olan kırmızı "Süresi `n` gün önce doldu"; bugün biten "Süresi bugün doluyor".
  - BLD-3: "Kapat" → "Hayır, sadece kapat" → satır kalkar; ertesi gün (saat ileri alınarak) yeniden çıkar.
  - BLD-4: "Evet, bas" → yeni sekmede bildirim yazısı PDF'i + satır kalkar.
  - BLD-5: "Vazgeç" → hiçbir şey değişmez.
  - BLD-6: Süper yönetici dışındaki merkezde "Yeni iletişim talepleri" bölümü yok.
  - BLD-7: Merkeze atanmış `pending` görev → "İş Planlama: size atanan görevler"; kabul edince listeden çıkar.
  - BLD-8: Görevli "sorun bildirdi" → "Sorun bildirildi: …" ve not görünür.
  - BLD-9: Okunmamış mesaj → bölümde; konu açılınca kalkar.
  - BLD-10: Müşteride son 7 günde paylaşılan belge "Yeni belgeler"de; merkezde bu bölüm yok.
  - BLD-11: `yaklasan_sozlesme` modülü kapalı müşteride "Yaklaşan sözleşmeler" yok.

---

## 15. ARAMA

## /ara  (`src/app/(app)/ara/page.tsx`)
- **Erişim:** `requireUser()`.
- **URL parametreleri:** `q` (kırpılır, ≤60).
- **Gösterilen veri:**
  - Başlık "Ara" / "Proje, personel ve belge arayın."; GET formu, `q` kutusu kendiliğinden odaklı, yer tutucu "En az 2 karakter…".
  - `q` < 2 karakter: "Aramaya başlayın" / "Proje adı, personel adı veya belge başlığı yazın."
  - Hiç sonuç yok: "“`q`” için sonuç yok".
  - Aksi halde 3 kart (her biri en çok 8, ILIKE, RLS süzer): "Projeler" (→ `/projeler/<id>`, alt satır firma), "Personel" (merkez → `/merkez/personel/<id>`, müşteri → `/personel/<id>`; alt satır unvan), "Belgeler" (→ `/projeler/<proje id>/belgeler`; alt satır proje). Her kartın açıklaması "`n` sonuç"; boş kartta "Sonuç yok".
- **Eylemler:** Yok.
- **İndirme/çıktı:** Yok.
- **Gezinme:** Sonuç bağlantıları (kapsam dışı sayfalar).
- **Özel davranışlar:** Türkçe harf katlaması **yok** (ILIKE; büyük/küçük duyarsız ama "ö"≠"o").
- **Test senaryoları:**
  - ARA-1: `/ara` boş → "Aramaya başlayın".
  - ARA-2: "a" → yine "Aramaya başlayın".
  - ARA-3: "zzzqqq" → "“zzzqqq” için sonuç yok".
  - ARA-4: Bilinen proje adı parçası → "Projeler" kartında, tıklayınca proje sayfası.
  - ARA-5: Personel adı → merkezde `/merkez/personel/<id>`, müşteride `/personel/<id>` bağlantısı.
  - ARA-6: Müşteri başka firmanın projesini/personelini/belgesini bulamaz.
  - ARA-7: 9+ eşleşmede kartta en çok 8 sonuç.
  - ARA-8: 61+ karakterlik `q` 60'a kırpılır.

---

## Özet

- **Sayfa sayısı:** 28 `page.tsx`
  - Devriye 6 (`/devriye/rapor`, `/devriye/pinler`, `/devriye/noktalar`, `/devriye/noktalar/ekle`, `/devriye/noktalar/[id]`, `/devriye/noktalar/yazdir`); İzin 3 (`/izinler`, `/izinler/ekle`, `/izinler/tatiller`); Risk 2; Mesajlar 2; İş Planlama 2; Formlar 2; Eğitimler 2; Denetimler 2; Ziyaretçiler 1; Vardiya 1; Savunmalar 1; Profil 1; Panel 1; Bildirimler 1; Ara 1.
- **Test senaryosu sayısı:** 261 (DEV 56, IZN 30, RSK 15, MSJ 17, ISP 35, FRM 13, EGT 13, DNT 12, ZYR 18, VRD 10, SVN 6, PRF 9, PNL 8, BLD 11, ARA 8).

### Kullanılan sunucu eylemleri (`src/app/actions/`)
- `patrol.ts`: `generateProjectPin`, `removeProjectPin`, `addPatrolPoints`, `renamePatrolPoint`, `movePatrolPoint`, `removePatrolPoint`, `resetPatrolPointLocation`, `setPatrolPointActive`
- `leaves.ts`: `createLeaveRecord`, `deleteLeaveRecord`, `attachLeaveDocument`, `updateLeaveDays`, `updateLeaveBalance`
- `documents.ts`: `prepareUpload`, `registerDocument`, `deleteDocument`
- `ops-docs.ts`: `addRiskDocument`, `addInspectionDocument`
- `forms.ts`: `prepareFormUpload`, `registerFormTemplate`, `deleteFormTemplate`
- `messages.ts`: `createThread`, `sendMessage`, `markThreadRead`, `setThreadStatus`
- `tasks.ts`: `saveTask`, `scheduleTask`, `setTaskStatus`, `deleteTask`, `respondTask`, `prepareTaskUpload`, `registerTaskFile`
- `visitors.ts`: `recordVisitor`, `recordCargo`, `markExit`, `setApproval`, `deliverCargo`, `deleteLog`
- `shifts.ts`: `setShifts`, `applyShiftsToTimesheet`
- `expiry-alerts.ts`: `dismissExpiryAlert`
- `auth.ts`: `changeOwnPassword`, `logoutAction`
- Sayfa yüklenirken çağrılan RPC / yardımcılar: `purge_old_patrol_data` (RPC), `syncLeaveBalances()`, `markThreadRead()` (bkz. 0.9).

### Kullanılan API rotaları (`src/app/api/`)
- `GET /api/notifications/count` (kabuk, 25 sn yoklama)
- `GET /api/patrol/report` (devriye PDF raporu)
- `GET /api/documents/[id]`, `GET /api/documents/[id]/view`
- `GET /api/forms/[id]`, `GET /api/forms/[id]/view`
- `GET /api/is-planlama/rapor`, `GET /api/is-planlama/[id]/pdf`, `GET /api/is-planlama/dosya/[id]`
- `GET /api/ziyaretciler/rapor`
- `GET /api/personel/[id]/form/[tur]` (`saglik-raporu`, `guvenlik-kimlik` bildirim yazıları)
- Supabase Storage'a doğrudan imzalı yükleme (belgeler, formlar, görev dosyaları).

### Cihaz yetenekleri (Expo karşılıkları)
- **Kamera / galeri:** `image/*` yüklemeleri (izin belgesi, risk analizi, denetim raporu, görev dosyaları — HEIC dahil) → `expo-image-picker`.
- **Dosya seçici / sürükle-bırak:** PDF, Word, Excel (formlar, belgeler) → `expo-document-picker`.
- **Dosya indirme ve PDF görüntüleme:** imzalı adresler, sayfa içi görüntüleyici (iframe) → `expo-file-system` + `expo-sharing` / WebView.
- **Yazdırma:** devriye QR etiketleri (`window.print`, A7/A4) → `expo-print`.
- **QR üretimi:** devriye nokta etiketleri (okuma `/d/<kod>` kapsam dışı; orada GPS kullanılır).
- **Telefon araması:** `tel:` bağlantıları (ziyaretçi defteri) → `Linking`.
- **Harita:** dış harita bağlantıları (devriye noktaları) → `Linking`.
- **Yeni sekme:** `window.open` (bildirim yazısı, raporlar) → `WebBrowser`/`Linking`.
- **Yoklama / tazeleme:** bildirim sayısı 25 sn, ziyaretçi defteri 60 sn (yalnız ekran görünürken) → `AppState` ile.
- **Yerel tarih seçici:** denetim tarihi (`type=date`), tarih aralığı takvimi.
- **Dokunmatik ızgara:** vardiya planı boyama.

### BELIRSIZ maddeler (ürün sahibinin karar vermesi gerekenler)
1. `/izinler`: `leaves.read` izin kapısı yok; veriyi yalnız RLS süzüyor — Expo'da sayfa kapısı eklenecek mi?
2. `/izinler`: izin kaydı silme **onaysız** — bilinçli mi?
3. `/mesajlar`, `/mesajlar/[id]`: modül/izin kapısı yok (yalnız menüde koşul var) — adresle açılabiliyor.
4. `sendMessage` kapalı konuya yazmayı sunucuda engellemiyor (yalnız form gizli; RLS'ye bağlı).
5. Devriye başlat/bitir etiketinin ilk noktada kendiliğinden oluşması veritabanı tetikleyicisinde — kodda görünmüyor, doğrulanmalı.
6. `/vardiya` hiçbir menüde/bağlantıda yok (yetim sayfa) ve görme izni kapısı yok — Expo'ya taşınacak mı?
7. `/is-planlama` ve `/ziyaretciler` tarih aralığında gelecek günler seçilemiyor (`DateRangeField` `max` = bugün) — planlı görevler için bilinçli mi?
8. Tarih aralığı boşken düğme etiketi boş kalıyor.
9. `setTaskStatus` yalnız RLS'ye güveniyor (sunucu tarafı izin denetimi yok).
10. `/devriye/noktalar/[id]` kapalı projeleri açabiliyor, liste ise kapalı projeleri gizliyor.
11. `formatDate` sunucu saat dilimini kullanıyor (İstanbul dışı sunucuda tarih kayabilir).
