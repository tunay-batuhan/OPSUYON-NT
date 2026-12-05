# Expo geçişi — Envanter: Personel portalı, Giriş, Panel kabuğu, API rotaları

> Bu dosya kabul listesidir (sözleşme). Expo (web + iOS + Android) sürümü buradaki her maddeyi BİREBİR sağlamalıdır.
> Kaynak: kod tabanı (Next.js 16.4.3, `@supabase/ssr` 0.12.7, `@supabase/supabase-js` 2.117.3), `main` @ `01e6771`.
> Kapsam dışı: `src/app/(site)` tanıtım sitesi (yalnızca girişe bağlanan noktaları yazıldı) ve `(app)` altındaki tek tek
> sayfa içerikleri (diğer envanter dosyaları). Bu dosyadaki "Test senaryoları" uçtan uca testlerin kaynağıdır.
>
> Kısaltmalar: **SA** = server action (`"use server"`), **RLS** = Supabase satır güvenliği, **admin istemci** =
> servis anahtarlı Supabase istemcisi (RLS'yi atlar; `src/lib/supabase/admin.ts`). Hesap türleri (`profiles.kind`):
> **staff** (merkez), **customer** (müşteri / site yönetimi), **personnel** (saha personeli).
> **BELIRSIZ** işaretli maddeler davranışı koddan kesinleştirilemeyen ya da tutarsız görünen noktalardır (Özet'te toplu).

---

## İçindekiler

1. [Oturum ve yönlendirme kuralları](#oturum-ve-yönlendirme-kuralları)
2. Giriş ve giriş noktaları: `/giris`, `/giris/[hat]`, `/d/[code]`, `/api/session`
3. Personel portalı: `(portal)` düzeni, `/gorevlerim`, `/hesabim`, `/ziyaretci-defteri`, `/bordrolarim`
4. Panel kabuğu: `(app)` düzeni, AppShell, Nav, bildirim zili, Opsuyon AI, arama, ilerleme çubuğu, belge görüntüleyici
5. [Menü ağacı](#menü-ağacı)
6. [Yetki listesi](#yetki-listesi)
7. [API rotaları](#api-rotaları)
8. [Özet](#özet)

---

## Oturum ve yönlendirme kuralları

### Kimlik modeli
- Giriş **kullanıcı adı + parola** ile yapılır. Supabase Auth e-posta istediği için kullanıcı adı özel bir e-postaya
  çevrilir: `usernameToEmail(u) = u.trim().toLowerCase() + "@portal.opsuyon.com"` (`src/lib/supabase/env.ts`).
  Sonuç: kullanıcı adı **büyük/küçük harf duyarsız** ve **baştaki/sondaki boşluklar yok sayılır**.
- E-posta ile giriş, sihirli bağlantı, OAuth, kayıt ol, "parolamı unuttum" e-postası **YOK**. Parola sıfırlama yalnızca
  yönetici tarafından yapılır (aşağıda).
- **Hat ("line") ile giriş kaldırıldı**: eskiden `/giris/guvenlik`, `/giris/merkez` … vardı; artık tek giriş `/giris`.
  `/giris/<herhangi>` → `/giris` yönlenir. "Hizmet alanları" (`service_lines`: guvenlik, temizlik, danisma_tesis,
  tesis_yonetimi, teknik_personel; `src/lib/lines.ts`) yalnızca proje sınıflandırması ve tanıtım sitesi kartları içindir;
  girişte rolü yoktur. Ziyaretçi defteri sekmesi `guvenlik` ve `danisma_tesis` hatlarına bağlıdır (bkz. portal).

### Oturumun doğrulanması (`src/lib/auth.ts`)
- `getCurrentUser()` (istek başına önbellekli): `supabase.auth.getUser()` (sunucuya gidip doğrular) → `profiles` satırı
  (`*, roles:staff_role_id(code,name)`) → **`is_active=false` ise `null`** döner (oturum çerezi dursa da kullanıcı yok
  sayılır) → izinler: staff için `rpc("my_global_permissions")`, herkes için `rpc("my_permission_union")`.
  Dönen nesne: profil alanları + `email`, `roleCode`, `roleName`, `permissions` (genel/merkez), `allPermissions`
  (herhangi bir projede sahip olunan izinlerin birleşimi).
- `hasPermission(user, p)`: yalnızca **staff** için; `roleCode === "super_admin"` ise **her izin true**; değilse
  `permissions.includes(p)`. customer/personnel için daima `false`.
- `canAnywhere(user, p)`: staff ve `hasPermission` → true; değilse `allPermissions.includes(p)` (müşterinin proje izinleri).
- `isSuperAdmin(user)`: staff + roleCode `super_admin`.

### Koruma (guard) fonksiyonları ve sonuçları
| Fonksiyon | Koşul | Başarısızlıkta |
|---|---|---|
| `requireUser()` | `getCurrentUser()` null değil | `redirect("/")` (tanıtım ana sayfası; dönüş adresi parametresi YOK) |
| `requireStaff(perm?)` | kind=staff | staff değilse `redirect(homePathFor(user))`; izin yoksa `redirect("/merkez?yetki=yok")` |
| `requireCustomer()` | kind=customer | `redirect(homePathFor(user))` |
| `requirePersonnel({passwordPage?})` | kind=personnel ve `personnel_id` dolu | değilse `redirect(homePathFor(user))`; `must_change_password=true` ve `passwordPage` değilse `redirect("/hesabim?ilk=1")` |
| `requireSuperAdmin()` | staff + super_admin | `redirect("/merkez?yetki=yok")` |
| `assertStaff(perm)` (SA içinde) | staff + izin | `throw Error("Bu işlem için yetkiniz yok.")` |
| `assertSuperAdmin()` (SA içinde) | super_admin | `throw Error("Bu işlem için yetkiniz yok.")` |
| `requireModule(code)` (`src/lib/modules.ts`) | oturum var; staff her zaman geçer; customer için modül açık | oturum yoksa `/`; modül kapalıysa `notFound()` (404) |
| `requireAccess(code, perm)` | customer için modül açık + `canAnywhere(perm)` | oturum yoksa `/`; aksi `notFound()` (404) |

- `/merkez?yetki=yok` → merkez ana sayfasında uyarı kutusu: **"Bu bölüme erişim yetkiniz bulunmuyor."**
- 404 sayfası (`src/app/not-found.tsx`): "404 / Sayfa bulunamadı / Aradığınız sayfa yok ya da bu hesapta kullanıma açık değil." + "Ana sayfaya dön" (`/`).

### Rol bazlı ana sayfa (`homePathFor`)
| kind | Ana sayfa |
|---|---|
| staff | `/merkez` |
| personnel | `/gorevlerim` (ilk girişte / parola sıfırlandıysa önce `/hesabim?ilk=1`) |
| customer | `/panel` |

- `(app)` düzeni: personnel → `redirect("/gorevlerim")` (panel menüsünü görmez).
- `(portal)` düzeni: personnel olmayan → `redirect(homePathFor(user))`.

### Proxy (Next 16 "proxy", eski adıyla middleware) — `src/proxy.ts`
- Eşleşen yollar: `/((?!_next/static|_next/image|favicon.ico|.*\.(svg|png|jpg|jpeg|gif|webp|ico)$).*)` (API dahil her istek).
- Her istekte `createServerClient(...).auth.getClaims()` çalışır: süresi dolmuş erişim belirtecini **yeniler** ve yeni
  çerezleri hem isteğe hem yanıta yazar (oturum yenileme burada olur; Server Component'ler çerez yazamaz).
- Korunan önekler (oturum yoksa `/`'a yönlendirir, **sorgu dizesi silinir**):
  `panel, merkez, projeler, mesajlar, personel, puantaj, vardiya, izinler, sozlesmeler, bordrolar, faturalar, cari-hesap,
  bildirimler, profil, ara, is-planlama, teklifler, gorevlerim, bordrolarim, hesabim, ziyaretciler, ziyaretci-defteri`.
  Listede OLMAYAN panel yolları (`devriye, egitimler, savunmalar, formlar, denetimler, risk-analizi`) proxy'den geçer ama
  sayfadaki `requireUser()` yine `/`'a yönlendirir (son sonuç aynı).
- **Hata halinde açık kalır (fail-open)**: yapılandırma eksik ya da Supabase'e ulaşılamazsa istek aynen geçer; asıl yetki
  veri katmanında (`requireUser` + RLS).
- Oturum çerezi: `sb-<proje-ref>-auth-token` (büyükse `.0`, `.1` parçaları). Tanıtım sitesindeki düğme yalnızca bu
  çerezin VARLIĞINA bakar.

### Oturum açma / kapatma
- Giriş: `loginAction` (aşağıda `/giris`). Başarılıysa sunucu `redirect()` yapar; istemci `NEXT_REDIRECT`'i hata saymaz.
- Çıkış: `logoutAction()` (`src/app/actions/auth.ts`) → `supabase.auth.signOut()` → `redirect("/")`.
  **Not:** supabase-js `signOut()` varsayılan kapsamı `global` → kullanıcının **tüm cihazlardaki** oturumları da
  sonlandırılır (refresh token'lar iptal). Expo bu davranışı korumalı (bkz. BELIRSIZ-6).
- Çıkış düğmeleri: panel yan menü altı "Çıkış yap"; `/profil` sayfasında yalnız mobilde (`lg:hidden`) "Çıkış yap";
  portal üst çubuğu (simge, `aria-label="Çıkış yap"`); `/hesabim` altta büyük "Çıkış yap".
- Hesap kısıtlama: `setUserActive` (merkez kullanıcıları, `users.manage`) ve `setPersonnelAccountActive` hem
  `profiles.is_active` hem Auth `ban_duration: "876000h"` yazar → açık oturumlar yenilenemez, giriş Auth tarafında reddedilir.

### Parola akışları (tam liste)
| Akış | Ekran | SA | Sonuç |
|---|---|---|---|
| Kendi parolasını değiştir (staff/customer) | `/profil` → "Parolayı değiştir" kartı | `changeOwnPassword` | "Parolanız güncellendi." form temizlenir |
| Kendi parolasını değiştir (personnel) | `/hesabim` | `changeOwnPassword` | `router.refresh()` |
| İlk giriş zorunlu parola (personnel) | `/hesabim?ilk=1` | `changeOwnPassword` | `must_change_password=false`, `router.replace("/gorevlerim")` |
| Merkez/müşteri kullanıcısının parolasını sıfırla | `/merkez/kullanicilar/[id]` (başka envanter) | `users.resetPassword` (`assertStaff("users.manage")`) | Boşsa üretilir; mesaj "Yeni parola: X (bir daha gösterilmez)." — `must_change_password` YAZILMAZ |
| Personel hesabı aç | personel kartı (başka envanter) | `personnel-accounts.createPersonnelAccount` | Kullanıcı adı addan (`mehmet.kaya`, çakışırsa `mehmet.kaya2`…), geçici parola `kalu4827` biçimi (4 harf sessiz-sesli + 4 rakam), `must_change_password=true` |
| Personel parolası sıfırla | personel kartı | `resetPersonnelPassword` | Yeni geçici parola + `must_change_password=true` |
| Personel hesabı kapat/aç | personel kartı | `setPersonnelAccountActive` | is_active + Auth ban |
| "Parolanızı mı unuttunuz?" | `/giris` | — | `/iletisim?konu=destek` bağlantısı ("Merkeze yazın") |

Yetki: personel hesabı işlemlerini staff (`personnel.accounts` veya `users.manage`) ya da personelin AKTİF projesinde
`personnel.accounts` izni olan müşteri yapar.

### Kullanılan veritabanı RPC'leri (Expo da aynılarını çağırmalı ya da aynı sonucu üreten API'ye gitmeli)
`my_global_permissions`, `my_permission_union`, `my_project_permissions(p_project_id)`, `my_notification_counts`,
`close_expired_projects` (staff girişinde), `task_respond(p_task,p_action,p_note)`, `patrol_check_pin`,
`patrol_tour_scan`, `patrol_tour_start`, `patrol_tour_end`, `patrol_tour_resume`, `app.my_personnel_id()` (RLS içinde).

### Genel güvenlik başlıkları (`next.config.ts`, tüm yollar)
`X-Frame-Options: SAMEORIGIN`, `CSP: frame-ancestors 'self'`, `X-Content-Type-Options: nosniff`,
`Referrer-Policy: strict-origin-when-cross-origin`, `Cross-Origin-Opener-Policy: same-origin`,
`Permissions-Policy: camera=(self), geolocation=(self), microphone=(), payment=(), usb=()`.
Giriş arkasındaki tüm düzenler `robots: noindex, nofollow`.

### Oturum testleri
- **GIR-1** Oturumsuz `/merkez`, `/panel`, `/gorevlerim`, `/hesabim`, `/ziyaretci-defteri`, `/ara?q=x` → `/` (sorgu dizesi yok).
- **GIR-2** Oturumsuz `/devriye/rapor`, `/egitimler`, `/formlar` → `/` (sayfa guard'ı ile).
- **GIR-3** staff oturumu `/panel` → `/merkez`; `/gorevlerim` → `/merkez`; customer `/merkez` → `/panel`; customer `/hesabim` → `/panel`.
- **GIR-4** personnel oturumu `/merkez`, `/panel`, `/profil`, `/bildirimler` → `/gorevlerim`.
- **GIR-5** personnel `must_change_password=true` iken `/gorevlerim`, `/ziyaretci-defteri`, `/bordrolarim` → `/hesabim?ilk=1`.
- **GIR-6** staff, `requireStaff("<izin>")` ile korunan sayfaya izinsiz gider → `/merkez?yetki=yok` ve "Bu bölüme erişim yetkiniz bulunmuyor." görünür.
- **GIR-7** customer, kapalı modülün sayfasına (ör. modül `puantaj` kapalı → `/puantaj`) gider → 404 sayfası.
- **GIR-8** Oturum açıkken profil `is_active=false` yapılır (Auth ban'sız) → sonraki panel isteği `/`'a gider; `/giris` formu gösterir.
- **GIR-9** Erişim belirteci süresi dolmuş, refresh geçerli → herhangi bir sayfa isteğinde oturum sessizce yenilenir, kullanıcı çıkmaz.
- **GIR-10** Cihaz A ve B'de aynı kullanıcı; A'da "Çıkış yap" → B'nin bir sonraki yenilemesi başarısız, B oturumsuz olur (global signOut).
- **GIR-11** Çıkış sonrası adres `/`; geri tuşu ile panel sayfası açılmaya çalışılınca `/`'a yönlenir.

---

## /giris  (`src/app/giris/page.tsx`)

- **Erişim**: Herkese açık. Oturum geçerliyse (`getCurrentUser()` null değil) hemen `redirect(homePathFor(user))`.
  `getCurrentUser` hata fırlatırsa yutulur ve form gösterilir. Metadata: başlık "Giriş · OPSUYON", canonical `/giris`
  (bu sayfa aranabilir; site dizinlenebilirse).
- **URL parametreleri**: yok.
- **Gösterilen veri**:
  - Site üst çubuğu (`SiteHeader auth={false}`: "Giriş Yap" düğmesi gizli, yerinde boşluk) ve site alt bilgisi.
  - "İçeriğe geç" atlama bağlantısı (`#icerik`).
  - Form kartı: kilit simgesi, başlık **"Panele giriş"**, açıklama "Size tanımlanan kullanıcı adı ve parola ile giriş yapın. Hesabınıza tanımlı ekranlar otomatik açılır."
  - Form altı: "Parolanızı mı unuttunuz? **Merkeze yazın**, parolanız sıfırlansın." (`/iletisim?konu=destek`) ve "Bağlantınız şifreli (HTTPS)".
  - Lacivert tanıtım kartı: üst yazı "Müşteri ve merkez paneli", başlık "Operasyonunuz tek ekranda, her an yanınızda", alt metin, 4 madde
    (Projeler ve personel / Puantaj, izin ve bordro / Fatura ve cari hesap / QR devriye raporları — açıklamalarıyla), slogan (`BRAND_SLOGAN`),
    "Hesabınız yok mu? Demo isteyin" (`/iletisim?konu=demo`).
  - Düzen: geniş ekranda solda tanıtım kartı, sağda form (27rem); dar ekranda **form önce**.
- **Eylemler**:
  - **"Giriş yap"** — SA `loginAction` (`src/app/actions/auth.ts`).
    - Alanlar: `username` ("Kullanıcı adı", placeholder `ornek.kullanici`, autocomplete `username`, sol simge kullanıcı),
      `password` ("Parola", placeholder `••••••••`, autocomplete `current-password`, sol simge kilit, sağda göster/gizle düğmesi
      `aria-label` "Parolayı göster"/"Parolayı gizle"). Büyük (h-12) kutular. İkisi de zorunlu yıldızlı.
    - Zod `loginSchema` (`src/lib/schemas.ts`): `username: string().trim().min(1,"Kullanıcı adınızı girin")`,
      `password: string().min(1,"Parolanızı girin")`. Tarayıcıda react-hook-form `mode:"onTouched"`; sunucuda aynı şema
      (`validate`) → hata halinde üst mesaj **"Lütfen işaretli alanları düzeltin."** + alan hataları.
    - Gönderimde düğme devre dışı + dönen simge (`formState.isSubmitting`). Başarıda form sıfırlanmaz (`resetOnSuccess=false`).
    - Sunucu akışı:
      1. `signInWithPassword({ email: usernameToEmail(username), password })`. Hata/kullanıcı yok → **"Kullanıcı adı veya parola hatalı."**
         (Auth'ta ban'lı hesap da bu mesajı alır.)
      2. `profiles` satırı yok → signOut + "Kullanıcı adı veya parola hatalı."
      3. `is_active=false` → signOut + **"Hesabınız kısıtlanmıştır. Lütfen merkez ile iletişime geçin."**
      4. customer: RLS ile görünen `projects` sayısı 0 → signOut + **"Hesabınıza henüz proje tanımlanmamış. Lütfen merkez ile iletişime geçin."**
      5. staff: `rpc("close_expired_projects")` (bitiş tarihi geçmiş projeleri pasife alır).
      6. admin istemci ile `profiles.last_login_at = now()`.
      7. `redirect(personnel && must_change_password ? "/hesabim?ilk=1" : homePathFor(profile))`.
    - Hata mesajları formun altında kırmızı `role="alert"` kutuda.
- **İndirme/çıktı**: yok.
- **Gezinme**: başarı → `/merkez` | `/panel` | `/gorevlerim` | `/hesabim?ilk=1`. Bağlantılar: `/iletisim?konu=destek`, `/iletisim?konu=demo`, site menüsü.
  Önceki sayfaya geri dönüş (return-to) **yok**.
- **Özel davranışlar**: parola yöneticisi uyumu (autocomplete değerleri). Cihaz yeteneği gerekmez.
- **Test senaryoları**:
  - **GIR-20** Oturumsuz `/giris` açılır; "Panele giriş" başlığı, iki alan, "Giriş yap" düğmesi görünür; üst çubukta "Giriş Yap" düğmesi YOK.
  - **GIR-21** Boş gönder → "Kullanıcı adınızı girin" ve "Parolanızı girin" alan hataları; ağ isteği gitmez.
  - **GIR-22** Yanlış parola → "Kullanıcı adı veya parola hatalı." ve sayfa `/giris`'te kalır.
  - **GIR-23** Kullanıcı adı `  Ornek.Kullanici  ` (büyük harf + boşluk) doğru parolayla → başarılı giriş.
  - **GIR-24** staff girişi → `/merkez`; `profiles.last_login_at` güncellenmiş.
  - **GIR-25** customer (≥1 projesi var) → `/panel`.
  - **GIR-26** customer (0 proje) → "Hesabınıza henüz proje tanımlanmamış…" ve oturum açılmamış (çerez yok; `/panel` → `/`).
  - **GIR-27** `is_active=false` (ban yok) → "Hesabınız kısıtlanmıştır…"; oturum kapalı.
  - **GIR-28** Auth ban'lı (panelden kısıtlanmış) hesap → "Kullanıcı adı veya parola hatalı."
  - **GIR-29** personnel `must_change_password=true` → `/hesabim?ilk=1`; `false` → `/gorevlerim`.
  - **GIR-30** Oturum açıkken `/giris` → rolüne göre ana sayfaya yönlenir.
  - **GIR-31** Parola göz simgesi tıklanınca alan `type=text`, tekrar tıklanınca `password`; aria-label değişir.
  - **GIR-32** "Merkeze yazın" → `/iletisim?konu=destek`; "Demo isteyin" → `/iletisim?konu=demo`.
  - **GIR-33** Dar ekranda (≤1023px) form kartı tanıtım kartından önce görünür.

## /giris/[hat]  (`src/app/giris/[hat]/page.tsx`)

- **Erişim**: Herkese açık.
- **URL parametreleri**: `hat` (herhangi bir değer; ör. `guvenlik`, `merkez`, `temizlik`).
- **Gösterilen veri**: yok.
- **Eylemler**: yok.
- **Gezinme**: her zaman `redirect("/giris")` (eski hat bazlı giriş bağlantıları).
- **Özel davranışlar**: yok.
- **Test senaryoları**:
  - **GIR-40** `/giris/guvenlik`, `/giris/merkez`, `/giris/xyz` → `/giris` (oturumlu kullanıcıda ardından ana sayfasına).

## /d/[code]  (`src/app/d/[code]/page.tsx` + `src/components/patrol-scan.tsx`)

Herkese açık devriye QR okutma sayfası. Görevli giriş YAPMAZ. (Expo'ya taşınıp taşınmayacağı: BELIRSIZ-2.)

- **Erişim**: Herkese açık; proxy korumaz; `robots: noindex,nofollow`; başlık "Devriye". Veri admin istemci ve
  `security definer` RPC'lerle okunur/yazılır.
- **URL parametreleri**: `code` — `decodeURIComponent` → `normalizeCode` (trim, BÜYÜK harf, boşluklar silinir) → ilk 40 karakter.
  Geçerli biçim `^[A-Z0-9-]{6,32}$`. Geçerliyse `patrol_points` içinde `code` eşleşen ve `is_active=true` satır aranır
  (`name, kind ("nokta"|"tur"), projects(name)`).
- **Gösterilen veri**:
  - Üstte logo. Kod geçersiz/bulunamadı/pasif → QR simgesi + **"QR kodu tanınmadı"** + "Bu kod sistemde kayıtlı değil ya da devre dışı bırakılmış. Devriye noktasındaki etiketi okuttuğunuzdan emin olun."
  - Kod geçerli: üst yazı "Devriye turu" (kind=tur) ya da "Devriye noktası" (kind=nokta), başlık nokta adı, altında proje adı.
  - Açılışta (bir kez) otomatik `tourScan` çağrılır. Bekleme: dönen simge + "Okutma kaydediliyor…" (nokta) / "Devriye durumu alınıyor…" (tur).
- **Eylemler** (hepsi SA, `src/app/actions/patrol-tour.ts` ve `src/app/actions/patrol.ts`; zod yok, elle doğrulama):
  - `tourScan(code, loc, token)` — sayfa açılınca. Nokta ise önce konum (en çok 4 sn, ≤25 m isabet gelirse hemen) alınır; tur etiketinde konum alınmaz.
    Durumlar:
    - `start` (tur etiketi, açık tur bulunamadı): "Devriyeyi başlatmak için PIN'i girip adınızı seçin. Sonra noktalardaki QR kodlarını telefonunuzun kamerasıyla okutun."
      ya da (projede N açık tur varsa) "Bu projede şu an N devriye sürüyor. Kendi devriyenize devam etmek ya da yeni devriye başlatmak için PIN'i girip adınızı seçin." + PIN formu.
    - `no_tour` (nokta, tur bulunamadı; kayıt YAPILMADI): açık tur 0 → "Devriye başlatılmamış" + "Bu nokta **kaydedilmedi**. Önce **“Devriye başlat / bitir”** QR kodunu okutup devriyeyi başlatın." + "1 saatten uzun okutma yapılmadıysa devriye kendiliğinden kapanmış olabilir."
      Açık tur >0 → "Hangi devriye?" + açıklama + **"PIN ve adımla kaydet"** düğmesi (→ resume modu). Titreşim `[60,40,60]`.
    - `scanned` (nokta kaydedildi): "Nokta okutuldu" ya da (aynı okutma) "Zaten kaydedildi"; büyük saat (sunucu saati, `fmtClock`); tekrar okutmada "Bu nokta bu turda daha önce de okutulmuştu; yeniden kaydedildi.";
      ilerleme "X / Y nokta okutuldu" + kişi adı + çubuk + "Kalan noktalar (n)" çipleri; hepsi bitti ise "Tüm noktalar okutuldu. Şimdi “Devriye başlat / bitir” QR kodunu okutup devriyeyi bitirin." değilse "Sonraki noktanın QR kodunu okutun." Titreşim `[90]`.
    - `active` (tur etiketi, tur açık): "Devriye devam ediyor", "Başlangıç HH:MM · süre", ilerleme ("Okutulmayan noktalar"), **"Devriyeyi bitir"** düğmesi; okutulmayan nokta varsa önce onay kutusu:
      "N nokta okutulmadı. Devriye yine de bitirilsin mi?" / "Okutulmayan noktalar raporda “atlandı” olarak görünür." → "Vazgeç" | **"Yine de bitir"**.
      Tur bu telefonun değilse (`mine=false`): "Bu devriye **<ad>** adına. Siz başka biriyseniz yeni devriye başlatın" (→ PIN formu: "Yeni devriye başlatmak için PIN'i girip adınızı seçin. Açık olan diğer devriye kapanmaz." + Geri).
      Ek metin: "Devam edecekseniz bu sayfayı kapatıp noktaları okutmaya devam edin."
    - `started`: "Devriye başladı" + saat + kişi + "Okutulacak noktalar" + "Şimdi noktalardaki QR kodlarını telefonunuzun kamerasıyla okutun (sıra serbest). Bitirirken bu QR'ı tekrar okutun."
    - `ended`: eksik yoksa "Devriye tamamlandı" (yeşil) + "Tüm noktalar okutuldu. Kolay gelsin."; eksik varsa "Devriye bitti — eksik nokta var" (sarı) + "Atlanan noktalar (n)" + "Atlanan noktalar raporda görünür."; saat; "<ad> · süre X dk / X sa Y dk".
    - Hata: kırmızı kutu + **"Tekrar dene"** (tourScan'i yeniden çalıştırır). Bağlantı hatası metni: "Bağlantı hatası. İnternetinizi kontrol edip tekrar deneyin." Geçersiz kod: "Bu QR kodu tanınmadı."
  - **PIN + ad** (`PinAndName`): "Proje PIN kodu" (yalnız rakam, 4 hane, `inputMode=numeric`, otomatik odak, `••••`), yardım "Merkezin verdiği 4 haneli PIN. Sonra listeden adınızı seçeceksiniz; noktalarda tekrar sorulmaz."
    "Devam" (4 hane değilse devre dışı; beklerken "Kontrol ediliyor…") → SA `checkPatrolPin(code,pin)` (`src/app/actions/patrol.ts`):
    - Hatalar (veritabanı `app.patrol_verify`): "Bu QR kodu tanınmadı veya devre dışı bırakılmış." / "PIN hatalı. Tekrar deneyin." / 10 dk içinde 5 hatalı PIN → "Bu noktada çok fazla hatalı PIN denendi. 10 dakika sonra tekrar deneyin."; istemci: "PIN 4 haneli olmalı.", bağlantı: "Bağlantı hatası. Tekrar deneyin."
      Hatalı PIN'de titreşim `[60,40,60]`, PIN temizlenir, odak geri gelir.
    - Doğru → bugün projede aktif görevli personel listesi (ada göre). Liste boş → "Bu projede bugün görevli personel bulunamadı. Merkez ile iletişime geçin."
    - Ad listesi: "Adınızı seçin", "‹ PIN" (geri), 8'den fazla kişi varsa "Adınızı yazın…" süzgeci (Türkçe küçük harf eşleşme), boşsa "Bu adla personel yok.";
      bu telefonda son seçilen kişi en üstte ve "Son seçiminiz" etiketli (localStorage `opsuyon:devriye:son`).
    - Ad seçilince: start modunda `tourStart(code,pin,personnelId,loc)`, resume modunda `tourResume(...)`. Beklerken "Konum alınıyor, birkaç saniye sürebilir…".
  - `tourStart` / `tourResume`: konum (start: en çok 8 sn, ≤15 m; resume: 4 sn, ≤25 m). Sunucu 32 baytlık rastgele anahtar üretir; DB'de yalnız SHA-256 özeti tutulur;
    anahtar **httpOnly çerez** `opsuyon_devriye` (12 saat, `sameSite=lax`, prod'da `secure`) ve sayfada **localStorage** `opsuyon:devriye:anahtar` (`{token, at}`, 12 saatten eskisi yok sayılır) olarak saklanır.
    Kişinin zaten açık turu varsa yeni tur açılmaz, o tur bu telefona bağlanır (`active`).
  - `tourEnd(code, tourId, loc, token)`: başarıda çerez silinir (yol `/` ve eski `/d`), localStorage anahtarı silinir.
  - Anahtar gelmezse (QR uygulaması ayrı pencere açtı vb.) veritabanı projedeki **TEK** açık turu kullanır; birden fazla ise PIN + adla seçilir.
- **İndirme/çıktı**: yok (rapor PDF'i panelde, `/api/patrol/report`).
- **Gezinme**: sayfa içinde durum geçişleri; dış bağlantı yok.
- **Özel davranışlar** (cihaz): **Konum** (`navigator.geolocation.watchPosition`, yüksek isabet; izin yoksa beklemeden konumsuz kayıt, ekranda "Konum alınamadı; kayıt konumsuz yapıldı."),
  **Titreşim** (`navigator.vibrate`), **Kamera** dolaylı (QR, telefonun KENDİ kamera uygulamasıyla okutulur; sayfa kamera açmaz), **localStorage** (2 anahtar), **çerez**.
  Saat sunucudan alınır. Çift çalıştırmaya karşı `sent` ref (ilk tarama bir kez).
- **Test senaryoları**:
  - **GIR-50** `/d/abc` (biçim dışı) → "QR kodu tanınmadı" ve RPC çağrılmaz.
  - **GIR-51** Pasif noktanın kodu → "QR kodu tanınmadı".
  - **GIR-52** `/d/<kod>` küçük harf/boşluklu yazım (`/d/ab%20cd-1234`) normalize edilip doğru nokta açılır.
  - **GIR-53** Tur etiketi, açık tur yok → PIN formu; 3 hane girilince "Devam" devre dışı.
  - **GIR-54** Yanlış PIN → "PIN hatalı. Tekrar deneyin.", alan temizlenir; 5. yanlıştan sonra 10 dk kilit mesajı.
  - **GIR-55** Doğru PIN → bugün görevli personel listesi; ad seçilince "Devriye başladı", `opsuyon_devriye` çerezi ve `opsuyon:devriye:anahtar` localStorage kaydı oluşur.
  - **GIR-56** Aynı telefonda nokta QR'ı → PIN sorulmadan "Nokta okutuldu", ilerleme 1/N.
  - **GIR-57** Aynı noktayı hemen tekrar okut → "Zaten kaydedildi".
  - **GIR-58** Tur yokken nokta QR'ı → "Devriye başlatılmamış", kayıt oluşmaz.
  - **GIR-59** Projede 2 açık tur, anahtarsız tarayıcıda nokta QR'ı → "Hangi devriye?" → "PIN ve adımla kaydet" → PIN + ad → nokta o kişinin turuna kaydedilir.
  - **GIR-60** Tur etiketi tekrar okutulunca "Devriye devam ediyor" (tur kendiliğinden kapanmaz); eksik varsa "Yine de bitir" onayı; bitince "Devriye bitti — eksik nokta var" ve çerez + localStorage temizlenir.
  - **GIR-61** Konum izni reddedilmiş → kayıt yapılır, "Konum alınamadı; kayıt konumsuz yapıldı." görünür.
  - **GIR-62** İkinci başlatmada son seçilen ad listenin başında "Son seçiminiz" ile görünür.
  - **GIR-63** Başkasının açık turu bu telefonda `active` + `mine=false` → "Bu devriye X adına…" bağlantısı yeni devriye PIN formunu açar.

## /api/session — giriş düğmesi bağlantısı (bkz. API-1)

Tanıtım sitesindeki `AuthButton` (`src/components/site/auth-button.tsx`): varsayılan **"Giriş Yap"** → `/giris`. Tarayıcıda
`sb-*-auth-token` çerezi varsa `/api/session` sorulur; `href` dönerse düğme **"Panele git →"** olur ve o adrese gider.
Site altbilgisi: "Müşteri ve merkez girişi" → `/giris`; `/iletisim` sayfasında "Giriş sayfasından" → `/giris`.
- **GIR-70** Çerezsiz ziyaretçide `/api/session` isteği HİÇ gitmez; düğme "Giriş Yap".
- **GIR-71** Geçerli staff oturumunda düğme "Panele git" ve `/merkez`'e gider; personnel'de `/gorevlerim`.

---

## (portal) düzeni  (`src/app/(portal)/layout.tsx` + `src/components/portal-shell.tsx`)

- **Erişim**: `requireUser()`; `kind !== "personnel"` → `redirect(homePathFor(user))`. `robots: noindex`.
- **Gösterilen veri**:
  - Lacivert, yapışkan üst çubuk (h-14, orta sütun max-w-xl): logo (`/gorevlerim`'e bağlantı), sağda personelin tam adı (taşarsa kesilir), çıkış simgesi (`aria-label`/`title` "Çıkış yap" → `logoutAction`).
  - İçerik: `main#icerik`, max-w-xl ortalı, alt boşluk (alt çubuk için pb-28).
  - Alt sekme çubuğu (sabit, `aria-label="Personel menüsü"`, alt güvenli alan `env(safe-area-inset-bottom)`, bulanık arka plan):
    **Görevlerim** (`/gorevlerim`) · **Ziyaretçi** (`/ziyaretci-defteri`, yalnız `visitorTab`) · **Hesabım** (`/hesabim`). Etkin sekme: yol eşit ya da alt yol → marka rengi + `aria-current="page"`.
  - `visitorTab = guardProjects(personnel_id).length > 0` (bkz. `/ziyaretci-defteri`).
  - `locked = must_change_password` → **alt sekme çubuğu tamamen gizlenir**.
- **Eylemler**: Çıkış (`logoutAction`, form POST).
- **Gezinme**: sekmeler; logo `/gorevlerim`.
- **Özel davranışlar**: telefon öncelikli tasarım; masaüstünde dar orta sütun. Personel bordro GÖRMEZ (menüde yok).
- **Test senaryoları**:
  - **PRT-1** customer/staff `/gorevlerim` → kendi ana sayfası.
  - **PRT-2** Güvenlik/danışma projesinde aktif görevli + `ziyaretci` modülü açık personel: 3 sekme (Görevlerim, Ziyaretçi, Hesabım).
  - **PRT-3** Temizlik projesindeki personel ya da modül kapalı: 2 sekme (Görevlerim, Hesabım).
  - **PRT-4** `must_change_password=true` personel: alt sekme çubuğu görünmez; üst çubuk ve çıkış görünür.
  - **PRT-5** Üst çubuktaki çıkış → `/`, oturum kapalı.
  - **PRT-6** Etkin sekmede `aria-current="page"` var.

## /gorevlerim  (`src/app/(portal)/gorevlerim/page.tsx`, yükleme: `loading.tsx`)

- **Erişim**: `requirePersonnel()` (personel değil → ana sayfası; parola değiştirilmemiş → `/hesabim?ilk=1`). Başlık "Görevlerim".
- **URL parametreleri**: yok.
- **Gösterilen veri** (admin istemci, `personnel_id = me.personnel_id` süzgeciyle; yalnız kendi görevleri):
  - Başlık **"Görevlerim"**, alt metin "Merhaba <ilk ad>. Size atanan görevler aşağıda."
  - Açık görevler: `status in (pending, issue, accepted)`, sıralama `planned_date` artan (boşlar sonda) sonra `created_at` azalan, en çok 100.
  - Tamamlananlar: `status = done` ve `completed_at >= bugün-30 gün` (UTC tarih), `completed_at` azalan, en çok 20. İptal edilenler hiç görünmez.
  - Dosyalar: `work_task_files` (id, stage, file_name, mime_type, size_bytes, created_at) görev başına, oluşturma sırasıyla.
  - Hiç görev yoksa: pano simgesi + "Şu an size atanmış görev yok" + "Yeni görev atandığında burada görünür."
  - Gruplar (boş grup gizlenir; başlık yanında adet):
    1. **"Yanıtınızı bekleyen"** — "Kabul edin ya da sorun varsa yazın" — `pending`
    2. **"Yapılacak işlerim"** — "Kabul ettiğiniz görevler" — `accepted`
    3. **"Sorun bildirdiklerim"** — "Müdürünüz inceliyor" — `issue`
    4. **"Son tamamlananlar"** — "Son 30 gün" — `done`
  - Görev kartı (`PersonnelTaskCard`, `src/components/tasks/personnel-task-card.tsx`): kenar rengi duruma göre; başlık; "Görevi · Proje adı";
    durum çipi: pending "Yanıtınızı bekliyor" (kum saati), issue "Sorun bildirdiniz", accepted "Kabul ettiniz" ya da (personel bitirdiyse) "Onay bekleniyor", done "Tamamlandı";
    tarih satırı `tr-TR` uzun biçim ("Salı, 3 Aralık" + " · HH:MM") ya da "Tarih henüz verilmedi"; konum; açıklama (satır sonları korunur);
    dosyalar (`TaskFiles`: görseller 3'lü küçük resim ızgarası + aşama etiketi "Atamada eklendi"/"Sorun bildirirken"/"İş bitince", PDF'ler satır; tıklayınca **yeni sekmede** `/api/is-planlama/dosya/<id>?goster=1`; küçük resim `…?goster=1&ham=1`);
    issue ise "Bildirdiğiniz sorun: <not>" + "Müdürünüz inceliyor. Düzeltilince görev size yeniden gelir.";
    accepted + bitirildi ise "İşi bitirdiğinizi bildirdiniz; müdürünüzün onayı bekleniyor. Notunuz: …".
- **Eylemler** (SA `respondTask` — `src/app/actions/tasks.ts`; dosya için `prepareTaskUpload` + `registerTaskFile`):
  | Durum | Düğmeler |
  |---|---|
  | pending | **"Kabul et"** (yeşil) · **"Sorun var"** |
  | issue | **"Kabul et"** · **"Açıklamayı güncelle"** |
  | accepted (bitirilmemiş) | **"İşi bitirdim"** (yeşil) · **"Sorun var"** |
  | accepted (bitirilmiş) / done | düğme yok |
  - "Kabul et" → hemen `respondTask({id, action:"accept"})`. Onay penceresi yok.
  - "Sorun var" / "Açıklamayı güncelle" / "İşi bitirdim" → kartın altında panel açılır:
    - Metin kutusu: etiket "Sorun nedir?" (issue) ya da "Not (isteğe bağlı)" (finish); 3 satır, en çok 2000 karakter, otomatik odak;
      yer tutucu "Örn. Asansör arızalı, giriş kapalı." / "Örn. Temizlik bitti, fotoğraf ekledim."
    - **"Fotoğraf ekle"** (kamera simgesi) → gizli `<input type=file accept="image/*,application/pdf,.pdf" multiple>`; seçilenler listeye eklenir (en çok **6**), her biri "<ad> çıkar" (X) ile çıkarılabilir.
    - "Vazgeç" (paneli kapatır, hatayı siler) · **"Sorunu gönder"** (kırmızı) ya da **"İşi bitirdim"** (yeşil).
    - İstemci doğrulaması: issue'da not < 3 karakter → **"Lütfen sorunu kısaca yazın."** (gönderilmez).
    - Gönderim sırası: önce her fotoğraf yüklenir (`uploadTaskFile(taskId, file, "issue"|"finish")`), sonra `respondTask({id, action, note})`.
      Fotoğraf hataları toplanır; yanıt başarılıysa "Bazı fotoğraflar yüklenemedi: …" gösterilir. Yanıt başarısızsa hata gösterilir ve panel açık kalır (yüklenen fotoğraflar göreve EKLİ kalır — BELIRSIZ-10).
  - Dosya yükleme kuralları (`uploadTaskFile`, `src/components/tasks/upload.ts` + `taskFileExt`):
    uzantı/MIME `jpg|jpeg|png|webp|gif|heic|heif|pdf` (uzantı yoksa MIME'dan) değilse "<ad>: yalnızca fotoğraf (JPG, PNG, WEBP, HEIC) ya da PDF eklenebilir";
    0 bayt "<ad>: dosya boş"; > 50 MB "<ad>: dosya 50 MB'tan büyük olamaz".
    `prepareTaskUpload` (yetki: personel yalnız KENDİ ve AÇIK — pending/issue/accepted — görevine; aksi "Bu göreve dosya ekleme yetkiniz yok.") → yol `tasks/<görev>/<uuid>-<slug>.<uzantı>` için Storage imzalı yükleme adresi + anon anahtar →
    tarayıcı `PUT` (FormData: `cacheControl=3600`, dosya; başlık `apikey`, `x-upsert:false`; hata "<ad>: yüklenemedi") → `registerTaskFile` (`work_task_files` satırı; personelde aşama `issue`/`finish`; hata olursa Storage'dan silinir).
  - `respondTask` sunucu kuralları: id UUID değil/aksiyon geçersiz → "Geçersiz istek."; kullanıcı personnel/staff değil → "Bu işlem yalnızca görevin atandığı kişi tarafından yapılabilir.";
    RPC `task_respond` hataları aynen gösterilir: "Görev bulunamadı.", "Açıklama en fazla 2000 karakter olabilir.", "Bu görev artık onay beklemiyor." (accept yalnız pending/issue), "Bu görevde sorun bildirilemez.", "Lütfen sorunu kısaca yazın.",
    "Yalnızca kabul ettiğiniz görevi bitirdi olarak işaretleyebilirsiniz.", "Bu görevi zaten bitirdi olarak işaretlediniz.", "Geçersiz işlem."
  - Başarı mesajları (kartta yeşil, `role=status`): accept **"Görevi kabul ettiniz."**, issue **"Sorun bildirildi; müdürünüz görecek."**, finish **"İşi bitirdiniz; müdürünüz onaylayacak."**; ardından panel kapanır, not/fotoğraflar temizlenir, `router.refresh()`.
  - Gönderim sırasında tüm düğmeler devre dışı, ana düğmede dönen simge.
  - Durum geçişleri (DB): accept → `accepted` (+`accepted_at`); issue → `issue` + `issue_note` (zaten issue ise not güncellenir ve olay kaydı yazılır); finish → `finished_by_personnel_at=now`, `finish_note` (durum `accepted` kalır, merkez/müdür "Tamamlandı" ile kapatır).
- **İndirme/çıktı**: görev dosyalarını yeni sekmede açma (API-14). Görev PDF'i (`/api/is-planlama/[id]/pdf`) personel için RLS ile erişilebilir ama portalda bağlantısı YOK (BELIRSIZ-11).
- **Gezinme**: yok (sekme çubuğu).
- **Özel davranışlar**: **Kamera/galeri** (dosya seçici `image/*`; iPhone HEIC'i JPEG'e çevirebilir), **dosya yükleme** (doğrudan Storage'a imzalı PUT), yükleme iskeleti (`loading.tsx`: 4 gri kutu, ilerleme çubuğu tetiklemez).
  Revalidate: yanıt sonrası `/is-planlama`, `/is-planlama/<id>`, `/gorevlerim`.
- **Test senaryoları**:
  - **PRT-10** Görevsiz personel → "Şu an size atanmış görev yok".
  - **PRT-11** pending + accepted + issue + done (son 30 gün) görevleri olan personel → 4 grup doğru başlık/ipucu/adetle ve bu sırada.
  - **PRT-12** 31 gün önce tamamlanan ve iptal edilen görev listelenmez.
  - **PRT-13** Başka personele ait görev hiçbir koşulda görünmez.
  - **PRT-14** pending görevde "Kabul et" → "Görevi kabul ettiniz.", kart "Yapılacak işlerim" grubuna geçer, çip "Kabul ettiniz".
  - **PRT-15** "Sorun var" → not boş/2 karakter → "Lütfen sorunu kısaca yazın." ve istek gitmez.
  - **PRT-16** "Sorun var" + 5+ karakter not + 1 JPG → "Sorun bildirildi; müdürünüz görecek."; kart "Sorun bildirdiklerim"de, "Bildirdiğiniz sorun: …" ve fotoğraf "Sorun bildirirken" etiketiyle.
  - **PRT-17** issue görevinde "Açıklamayı güncelle" → yeni not kaydedilir, olay geçmişine ikinci "issue" yazılır.
  - **PRT-18** accepted görevde "İşi bitirdim" (notsuz) → "İşi bitirdiniz; müdürünüz onaylayacak."; çip "Onay bekleniyor", düğmeler kaybolur, yeşil bilgi kutusu görünür.
  - **PRT-19** 7 fotoğraf seçilir → listede 6 kalır.
  - **PRT-20** `.docx` dosyası → "<ad>: yalnızca fotoğraf (JPG, PNG, WEBP, HEIC) ya da PDF eklenebilir"; yanıt yine gönderilir ve "Bazı fotoğraflar yüklenemedi: …" görünür.
  - **PRT-21** 51 MB fotoğraf → "dosya 50 MB'tan büyük olamaz".
  - **PRT-22** Aynı görev başka cihazda kabul edilmişken bu cihazda "Kabul et" → "Bu görev artık onay beklemiyor." (eski durum ekranda).
  - **PRT-23** Görev dosyası küçük resmine tıklanınca yeni sekmede sığdırılmış görsel sayfası açılır; tıklayınca büyür.
  - **PRT-24** `prepareTaskUpload` başka personelin görev id'siyle doğrudan çağrılır → "Bu göreve dosya ekleme yetkiniz yok."

## /hesabim  (`src/app/(portal)/hesabim/page.tsx`)

- **Erişim**: `requirePersonnel({ passwordPage: true })` (parola değiştirmemiş personel de girer). Başlık "Hesabım".
- **URL parametreleri**: `ilk` — boş olmayan herhangi bir değer "ilk giriş" sayılır (`first = must_change_password || ilk`).
- **Gösterilen veri**:
  - `must_change_password=true`: başlık **"Parolanızı belirleyin"** + mavi kutu "Hoş geldiniz <ilk ad>. Size verilen parola geçicidir; devam etmek için kendi parolanızı belirleyin." (hesap bilgileri GİZLİ).
  - Aksi: başlık **"Hesabım"** + tablo: "Ad soyad" / tam ad, "Kullanıcı adı" / kullanıcı adı (eşaralıklı, `@` yok).
  - Parola kartı: başlık `first ? "Yeni parola" : "Parolayı değiştir"` (anahtar simgesi).
  - Altta büyük kırmızı yazılı **"Çıkış yap"**.
- **Eylemler**:
  - Parola formu (`PersonnelPasswordForm`, `src/components/forms/personnel-password-form.tsx`) → SA `changeOwnPassword` (`src/app/actions/auth.ts`).
    - Alanlar: `password` "Yeni parola" (ipucu "En az 8 karakter", `new-password`), `confirm` "Yeni parola (tekrar)"; büyük kutular, göster/gizle düğmeleri.
    - Zod `changePasswordSchema`: `password` min 8 "Parola en az 8 karakter olmalı", max 72 "Parola en fazla 72 karakter olabilir"; `confirm` min 1 "Parolayı tekrar girin"; eşleşmezse `confirm` alanında "Parolalar eşleşmiyor".
    - Düğme: `must_change_password ? "Parolamı kaydet ve devam et" : "Parolayı değiştir"`.
    - Sunucu: oturum yok → "Oturum süresi doldu. Lütfen yeniden giriş yapın."; `auth.updateUser({password})`; hata mesajı "different|same" içeriyorsa → "Yeni parola eskisinden farklı olmalı." (+ alan hatası), değilse Supabase mesajı aynen.
      Başarı: admin istemci ile `must_change_password=false` (yalnız true ise) → **"Parolanız güncellendi."** (yeşil kutu), form temizlenir.
    - Başarı sonrası: `must_change_password` idiyse `router.replace("/gorevlerim")`; değilse `router.refresh()`.
  - Çıkış: `logoutAction`.
- **İndirme/çıktı**: yok.
- **Gezinme**: ilk parola sonrası `/gorevlerim`; çıkış `/`.
- **Özel davranışlar**: parola yöneticisi (`new-password`). Kilitliyken alt sekme yok; üst logo `/gorevlerim`'e gider ama oradan yine `/hesabim?ilk=1`'e döner.
- **Test senaryoları**:
  - **PRT-30** Geçici parolalı personel girişte `/hesabim?ilk=1`; başlık "Parolanızı belirleyin", ad/kullanıcı adı tablosu yok, düğme "Parolamı kaydet ve devam et".
  - **PRT-31** 7 karakter → "Parola en az 8 karakter olmalı"; farklı tekrar → "Parolalar eşleşmiyor"; 73 karakter → "Parola en fazla 72 karakter olabilir".
  - **PRT-32** Geçici parolanın aynısı girilir → "Yeni parola eskisinden farklı olmalı."
  - **PRT-33** Geçerli yeni parola → `/gorevlerim`'e geçer, alt sekmeler görünür, `profiles.must_change_password=false`; eski parola ile giriş başarısız, yeniyle başarılı.
  - **PRT-34** Normal personel `/hesabim`: "Hesabım", ad ve kullanıcı adı görünür; parola değişimi sonrası "Parolanız güncellendi." ve sayfada kalır.
  - **PRT-35** Normal personel `/hesabim?ilk=1`: başlık "Hesabım" ama kart başlığı "Yeni parola", düğme "Parolayı değiştir" (mevcut tutarsızlık korunur — BELIRSIZ-9).
  - **PRT-36** "Çıkış yap" → `/`.

## /ziyaretci-defteri  (`src/app/(portal)/ziyaretci-defteri/page.tsx` + `src/components/visitors/visitor-desk.tsx`)

- **Erişim**: `requirePersonnel()`. Defter yalnızca `guardProjects(personnel_id)` boş değilse açılır:
  `app_modules.ziyaretci` `enabled && implemented`; `personnel_assignments` (`end_date IS NULL`) → projenin `service_line ∈ {guvenlik, danisma_tesis}` ve `status ≠ closed`; ada göre (tr) sıralı, tekil.
  Başlık "Ziyaretçi defteri".
- **URL parametreleri**: `proje` (proje id). Listede yoksa/boşsa **ilk proje** seçilir (hata yok).
- **Gösterilen veri**:
  - Proje yoksa: kapı simgesi + **"Ziyaretçi defteri size açık değil"** + "Defter, Güvenlik ya da Danışma projesinde görevli personele açılır."
  - Başlık "Ziyaretçi defteri", alt metin "<proje> · ziyaretçi ve kargo girişlerini buradan kaydedin."
  - Birden çok proje: hap şeklinde proje bağlantıları (`/ziyaretci-defteri?proje=<id>`, seçili `aria-current="page"`).
  - Defter verisi (`loadDesk`, admin istemci; Türkiye saatiyle):
    - **İçerideki ziyaretçiler**: kind=ziyaretci, approval=onaylandi, exited_at null, giriş ≥ 2 gün öncesinin başı; en çok 200.
    - **Sakin onayı bekleyen**: kind=ziyaretci, approval=bekliyor, giriş ≥ 1 gün öncesinin başı; en çok 100 (boşsa bölüm gizli).
    - **Kulübede bekleyen kargolar**: kind=kargo, delivered_at null, giriş ≥ 30 gün öncesi; en çok 200.
    - **Bugünün defteri**: bugünkü (TR) tüm kayıtlar; en çok 300.
    - Hedef önerileri: projenin son 400 kaydının `destination`'ları, tekil, ilk 150 → `<datalist>`.
    - Kaydeden adı: personel kaydıysa personel adı, değilse panel kullanıcısının adı.
- **Eylemler** (SA'lar `src/app/actions/visitors.ts`; her yazma öncesi `canRecordOn(user, projectId)` → personelde `guardProjects` içinde mi; değilse "Bu projede kayıt girme yetkiniz yok." / "Kayıt bulunamadı ya da yetkiniz yok."; yazma admin istemci + `x-actor-id`):
  - Sekmeler (`role=tablist`, `aria-label="Kayıt türü"`): **"Ziyaretçi"** (geniş ekranda "Ziyaretçi girişi") / **"Kargo"** ("Kargo / teslimat"). Varsayılan Ziyaretçi.
  - **Ziyaretçi formu** → **"Girişi kaydet"** → `recordVisitor` (zod `visitorSchema`, `src/lib/schemas-visitors.ts`; istemci ve sunucuda aynı):
    - `full_name` "Ad soyad" * (zorunlu "Ad soyad zorunlu", max 120, min 2 "Ad soyad en az 2 harf olmalı"; `autoCapitalize=words`),
      `phone` "Telefon" (boş ya da `^\+?[0-9\s()-]{7,20}$`, hata "Geçerli bir telefon numarası girin (örn. 0532 123 45 67)"; `type=tel`),
      `plate` "Araç plakası" (yazarken `normalizePlate`: TR büyük harf, harf/rakam dışı silinir, max 15; şema max 20),
      `destination` "Nereye geldi? (daire / firma)" * (max 120, datalist önerili),
      `approval` 3 düğme (aria-pressed): **"Onayladı"**=onaylandi, **"Ulaşılamadı"**=bekliyor, **"Reddetti"**=reddedildi; seçilmezse "Sakinin onayını seçin",
      `note` "Not (isteğe bağlı)" max 500.
    - Hata: alan altında kırmızı + form altında ilk hata mesajı. Sunucu: ad TitleCase, plaka normalize, `personnel_id` ve `created_by` yazılır.
    - Başarı: "<Ad Soyad> giriş yaptı." / "… reddedildi (içeri alınmadı)." / "… kaydedildi, sakin onayı bekleniyor." → form temizlenir, `router.refresh()`.
  - **Kargo formu** → **"Kargoyu kaydet"** → `recordCargo` (zod `cargoSchema`):
    - Firma düğmeleri: Yurtiçi, Aras, MNG, PTT, Sürat, Trendyol Express, Hepsijet, Amazon, Kolay Gelsin, Yemek / market, **Diğer** (Diğer → "Firma adını yazın" kutusu); zorunlu "Kargo firması zorunlu" (max 60).
    - `destination` "Kime? (daire / firma)" * (max 120, datalist), `package_count` "Paket sayısı" − / + düğmeleri ("Bir azalt"/"Bir artır"), 1–99 ("En az 1 paket"/"En fazla 99 paket"),
      `full_name` "Kurye adı (isteğe bağlı)" max 120, onay kutusu "Kurye doğrudan sahibine teslim etti" (+ "İşaretlemezseniz kargo "kulübede bekliyor" olarak kaydedilir"),
      işaretliyse `delivered_to` "Teslim alan (isteğe bağlı)" max 120. (Not alanı şemada var, formda yok.)
    - Başarı: "Kargo kaydedildi ve teslim edildi." (teslim alan boşsa "Sahibine teslim") / "Kargo kaydedildi; kulübede bekliyor."
  - İçerideki satır: ad, "<hedef> · giriş HH:MM", plaka rozeti → **"Çıkış yaptı"** (`aria-label` "<ad> çıkış yaptı") → `markExit` ("Çıkış kaydedildi."; zaten işaretliyse "Çıkış zaten işaretlenmiş."; kargoda "Yalnızca ziyaretçi çıkışı işaretlenir.").
  - Onay bekleyen satır: ad, hedef, saat, telefon `tel:` bağlantısı → **"Onayladı"** / **"Reddetti"** → `setApproval` ("Onaylandı; ziyaretçi içeride." / "Reddedildi; ziyaretçi içeri alınmadı." / "Onay bekliyor."; kargoda "Onay yalnızca ziyaretçide."; geçersiz "Geçersiz seçim.").
  - Kargo satırı: hedef, "<firma> · N paket · HH:MM" → **"Teslim et"** → "Teslim alan (isteğe bağlı)" + **"Teslim edildi"** / "Vazgeç" → `deliverCargo` ("Kargo teslim edildi."; zaten → "Kargo zaten teslim edilmiş."; ziyaretçide "Yalnızca kargo teslim edilir.").
  - Bugünün satırı: saat, simge (kargo/kişi), "<ad>" ya da "<firma> kargo · N paket", hedef · plaka · "çıkış HH:MM" · "teslim HH:MM (kişi)", durum rozeti
    (`logStatus`: Teslim edildi / Kulübede bekliyor / Reddedildi / Onay bekliyor / Çıkış yaptı / İçeride).
    **Çöp kutusu** yalnızca: kaydı BU personel girdiyse ve giriş zamanı ≥ sayfa çizildiği andan 30 dk öncesi → onay penceresi
    "Kayıt silinsin mi?" / "Yanlış girilen kaydı siler. Silme işlemi işlem geçmişinde kalır." / öğe "HH:MM · <kim> · <hedef>" / **"Sil"** / "Vazgeç" → `deleteLog`
    (sunucu tekrar denetler: "Yalnızca kendi girdiğiniz kaydı ilk 30 dakika içinde silebilirsiniz. Düzeltme için yöneticinize yazın."; başarı "Kayıt silindi.").
  - Boş durum metinleri: "Şu an içeride kayıtlı ziyaretçi yok.", "Bekleyen kargo yok.", "Bugün henüz kayıt yok."
  - Satır işlemleri: istekte düğme devre dışı + dönen simge; hata satırın altında kırmızı; başarıda `router.refresh()`.
- **İndirme/çıktı**: yok (PDF rapor yalnız panelde `/api/ziyaretciler/rapor`; personel alamaz).
- **Gezinme**: proje hapları.
- **Özel davranışlar**: **dakikada bir otomatik yenileme** (`router.refresh()` yalnız sekme görünürken); `tel:` bağlantısı (telefon arama); büyük dokunma hedefleri (h-14/h-16); datalist otomatik tamamlama. Saatler `Europe/Istanbul`.
  Revalidate: `/ziyaretci-defteri`, `/ziyaretciler`.
- **Test senaryoları**:
  - **PRT-40** Temizlik projesindeki personel `/ziyaretci-defteri` → "Ziyaretçi defteri size açık değil".
  - **PRT-41** `ziyaretci` modülü kapatılınca güvenlik personeli için de aynı boş durum ve alt sekmede "Ziyaretçi" yok.
  - **PRT-42** Ziyaretçi formu boş gönder → "Ad soyad zorunlu" ve "Sakinin onayını seçin" alan hataları.
  - **PRT-43** Telefon "12ab" → telefon hatası.
  - **PRT-44** Plaka "34 abc 123" yazılınca kutuda "34ABC123".
  - **PRT-45** Onayladı ile kayıt → "<Ad> giriş yaptı.", "İçerideki ziyaretçiler" ve "Bugünün defteri"nde görünür; ad TitleCase.
  - **PRT-46** Ulaşılamadı ile kayıt → "Sakin onayı bekleyen" bölümü görünür; "Onayladı" → içeriye taşınır.
  - **PRT-47** "Çıkış yaptı" → içeriden kalkar, bugünün satırında "çıkış HH:MM" ve "Çıkış yaptı" rozeti.
  - **PRT-48** Kargo: firma seçmeden → "Kargo firması zorunlu"; "Diğer" + ad yazılınca kabul; paket 1'in altına inmez, 99'u geçmez.
  - **PRT-49** Kargo "sahibine teslim" işaretli, teslim alan boş → "Kargo kaydedildi ve teslim edildi.", satırda "(Sahibine teslim)".
  - **PRT-50** Kulübedeki kargo "Teslim et" → "Teslim edildi" → listeden kalkar.
  - **PRT-51** Kendi 10 dk önceki kaydında çöp kutusu var, sil onayı → kayıt kalkar; 31 dk önceki ya da başkasının kaydında çöp kutusu yok.
  - **PRT-52** `deleteLog` 31 dk önceki kendi kaydı için doğrudan çağrılır → 30 dakika hata mesajı.
  - **PRT-53** İki projeli personel: hap bağlantıları görünür; `?proje=<geçersiz>` → ilk proje.
  - **PRT-54** Başka cihazdan kayıt eklenir → en geç 60 sn sonra ekranda görünür (sekme görünürken).
  - **PRT-55** Başka projenin kaydı için `markExit` doğrudan çağrılır → "Kayıt bulunamadı ya da yetkiniz yok."

## /bordrolarim  (`src/app/(portal)/bordrolarim/page.tsx`)

- **Erişim**: (portal) düzeni (personnel değilse ana sayfası).
- **URL parametreleri**: yok.
- **Gösterilen veri**: yok — personel bordro görmez (18 Kasım müşteri isteği).
- **Eylemler**: yok.
- **Gezinme**: her zaman `redirect("/gorevlerim")` (ardından `/gorevlerim` kuralları; staff/customer sonunda kendi ana sayfasına).
- **Özel davranışlar**: eski bağlantı uyumluluğu. Bordro API'leri de personele 404 döner (API-5, API-6).
- **Test senaryoları**:
  - **PRT-60** personnel `/bordrolarim` → `/gorevlerim`; parola değiştirmemişse → `/hesabim?ilk=1`.
  - **PRT-61** staff `/bordrolarim` → `/merkez`.

---

## (app) düzeni — panel kabuğu  (`src/app/(app)/layout.tsx`, `src/components/app-shell.tsx`, `src/components/nav.tsx`)

- **Erişim**: `requireUser()`; personnel → `redirect("/gorevlerim")`. `robots: noindex`. Tüm merkez/müşteri sayfaları bu kabukta.
- **Sunucuda hesaplanan**: `getNotificationCounts()`, `getEnabledModules()` (app_modules `enabled && implemented`; `cari_faturalar` her durumda hariç),
  `taskAlerts` = staff: `openTaskAlerts(user.id)`; customer: `canAnywhere("tasks.read")` ise `openTaskAlerts()`, değilse 0.
  `openTaskAlerts`: RLS ile görünen `status=issue` VEYA (`accepted` ve `finished_by_personnel_at` dolu) görev sayısı + (staff) kendisine atanmış `pending` merkez görevleri.
- **AppShell props**: `items = menuFor(user, enabled, {taskAlerts})`, `home` (staff `/merkez`, customer `/panel`), `kind`, `notifications = counts.total`, `unreadMessages = counts.unread_threads`,
  `assistant = enabled.has("opsuyon_ai") && CLAUDE_API_KEY tanımlı`, kullanıcı: `fullName`, `username`, `roleLabel` (staff: rol adı ya da "Merkez"; customer: "Müşteri"),
  `initials` (adın ilk iki kelimesinin baş harfleri, TR büyük), `greetingName` (staff "Merkez Yönetim · <ad>", customer "<ad>").
- **Gösterilen veri / düzen**:
  - **Masaüstü (≥1024px)**: solda 16.5rem lacivert yapışkan yan menü (logo → `home`; kaydırılabilir menü; altta "Çıkış yap").
    Üst çubuk (yapışkan, bulanık): solda "Hoş Geldiniz," + `greetingName`; sağda arama kutusu (yer tutucu "Proje, personel, belge ara…", `name=q`, GET `/ara`),
    zil bağlantısı (`/bildirimler`, `aria-label` "Bildirimler (N)"), profil çipi (baş harfler, ad, rol etiketi → `/profil`).
  - **Mobil/tablet (<1024px)**: lacivert üst çubuk (h-14): hamburger ("Menüyü aç", `aria-expanded`, `aria-controls=mobile-drawer`), ortada logo, sağda arama simgesi (`/ara`).
    Çekmece: soldan kayan 17.5rem (max %85), `role=dialog aria-modal aria-label="Menü"`, karartılmış arka plan; kapatma: "Menüyü kapat" (X), arka plana dokunma, **Escape**, menüde bir bağlantıya dokunma.
    Açıkken `body` kaydırması kilitli.
    Alt sekme çubuğu (sabit, 3 sütun, güvenli alan): staff → **Mesajlar** (`/mesajlar`, rozet = okunmamış konu) · customer → **Ana Sayfa** (`/panel`, rozet = okunmamış konu); ardından **Bildirimler** (`/bildirimler`, rozet = toplam, zil sallanır) · **Profil** (`/profil`).
    Etkin sekme `aria-current=page`; rozetli sekmenin `aria-label`'ı "<etiket> (N)".
  - İçerik: `max-w-6xl`; mobilde alt boşluk pb-24. İçerik `DocViewerProvider` ile sarılı, altta `DocViewerHost`.
  - Ekran okuyucu duyurusu (`NotifAnnouncer`, `aria-live=polite`): toplam artınca "Yeni bildirim var. Toplam N bildirim."
  - Opsuyon AI düğmesi (koşullu, aşağıda).
- **Nav (`src/components/nav.tsx`)**: `nav aria-label="Ana menü"`. Öğe: simge + etiket + isteğe bağlı rozet (amber, büyük harf; İş Planlama için sayı, >99 → "99+") + bekleme dönen simgesi (`useLinkStatus`, bağlantı yüklenirken).
  Etkinlik: `exact` ise tam eşitlik; değilse `href` ve `match` öneklerinden biri (eşit ya da `p + "/"` ile başlar). Grup başlığı (ör. "Yönetim") önceki öğeden farklı grup başlarken bir kez yazılır.
  `children` destekli açılır alt menü bileşeni (`NavGroup`, "<etiket> alt menüsü" düğmesi) var ama `menuFor` artık alt öğe üretmiyor (alt sayfalar sayfa içi sekme).
- **Eylemler**: çıkış (`logoutAction`); arama formu; menü/çekmece; bildirim/profil gezinmesi.
- **İndirme/çıktı**: yok.
- **Özel davranışlar**: canlı bildirim yoklaması (aşağıda), ilerleme çubuğu, belge görüntüleyici, yazdırmada asistan gizli (`print:hidden`).

### Bildirim zili ve sayaçlar (`src/components/notification-bell.tsx`, `src/lib/notifications.ts`)
- Sayaç kaynağı `loadNotificationCounts(user)`:
  - `unread_threads` (RPC `my_notification_counts`): erişebildiği konularda, kendisinden başkasının gönderdiği ve son okumasından yeni mesajı olan konu sayısı.
  - `upcoming_contracts`: aktif, bitişi bugün…+60 gün arasında, `projects.read` izinli projeler; **customer'da yalnız `yaklasan_sozlesme` modülü açıksa**, staff'ta her zaman.
  - `new_documents`: yalnız customer, son 7 günde eklenen ve okuyabildiği belgeler.
  - `contact_messages`: yalnız super_admin, `contact_messages.status='yeni'` (admin istemci).
  - `task_alerts`: kullanıcı personnel değil + `canAnywhere("tasks.read")` + (staff ya da `is_planlama` modülü açık) ise issue/bitirildi görevleri; + staff'a atanmış pending merkez görevleri.
  - `expiry_alerts`: `hasPermission("personnel.read")` olan staff için; ayrılmamış personelde sağlık raporu / güvenlik kimlik kartı bitişi ≤ bugün+6 ay (geçmiş dahil), bugün kapatılanlar hariç.
  - `total` = hepsinin toplamı.
- Canlı güncelleme (`useLiveNotifications`): `/api/notifications/count` yoklanır — sekme görünürken **25 sn**'de bir; sekme görünür olunca/pencere odaklanınca hemen (olaylar arası en az 2 sn); sayfa (pathname) değişince **1.5 sn** sonra (ilk açılışta değil); sekme gizliyken yoklama durur; önceki istek iptal edilir; hatalar yutulur.
  Sunucudan yeni sayı gelirse (server action sonrası) o da alınır. Toplam artınca zil "notif-ring" animasyonu, rozet "notif-pop"; okunmamış artınca Mesajlar/Ana Sayfa rozeti pop. İlk çizimde animasyon yok. Rozet >99 → "99+"; 0 → gizli.
- Süre uyarıları ekranı `/bildirimler`'dedir (`ExpiryAlertList`): satır "Sağlık raporu: <ad> · <unvan>" (→ `/merkez/personel/<id>`), "Bitiş GG.AA.YYYY · N gün kaldı / Süresi bugün doluyor / Süresi N gün önce doldu";
  **"Kapat"** → pencere "Personele bildirim evrakı basılsın mı?" → "Vazgeç" | "Hayır, sadece kapat" | **"Evet, bas"** (yeni sekmede `/api/personel/<id>/form/saglik-raporu|guvenlik-kimlik` açılır) → SA `dismissExpiryAlert` (`src/app/actions/expiry-alerts.ts`; yetki "Yetkiniz yok.", geçersiz "Geçersiz uyarı.", hata "Uyarı kapatılamadı."; `expiry_alert_dismissals` upsert, bugün için) → `router.refresh()`. Ertesi gün yeniden çıkar.

### Genel arama (kabuktaki yeri)
- Masaüstü üst çubuk kutusu ve mobil arama simgesi → `/ara?q=<metin>` (`NavForm`: aynı adrese tekrar gönderimde ilerleme çubuğu başlamaz).
- `/ara` (`src/app/(app)/ara/page.tsx`): `requireUser`; q kırpılır (60), < 2 karakter → "Aramaya başlayın"; RLS ile projeler/personel/belgeler (her biri 8) `ilike`;
  sonuç bağlantıları: proje → `/projeler/<id>`; personel → staff `/merkez/personel/<id>`, customer `/personel/<id>`; belge → `/projeler/<proje>/belgeler`. Sonuç yoksa `"<q>" için sonuç yok`.

### Opsuyon AI asistanı (`src/components/assistant.tsx`, `src/app/api/assistant/route.ts`, `src/lib/assistant/*`)
- Görünürlük: yalnız panel kabuğunda (portalda yok), `opsuyon_ai` modülü açık ve sunucuda `CLAUDE_API_KEY` tanımlıysa.
- Yüzen düğme sağ alt (mobilde alt çubuğun üstünde `bottom-20`, masaüstünde `bottom-6`): "Opsuyon AI" (dar ekranda yalnız simge), `aria-label` "Opsuyon AI'ya sor"/"Asistanı kapat".
- Pencere (`role=dialog`, "Opsuyon AI yardım asistanı"): başlık "Opsuyon AI" / "Portal yardım asistanı · test sürümü"; mesaj varsa "Yeni sohbet" (sıfırla, akışı iptal eder); "Asistanı kapat"; Escape kapatır; açılınca giriş kutusuna odak.
  Boşken karşılama "Merhaba, ben Opsuyon AI 👋" + açıklama + "Örnek sorular" (customer: "Yıllık izin bilgilerini nereden görürüm?", "Bordromu nasıl indiririm?", "Denetim raporlarına nasıl ulaşırım?", "Cari hesabımda faturaları nasıl görürüm?";
  staff: "Yeni müşteri nasıl eklenir?", "Belge nasıl yüklerim?", "Müşteri hesabı nasıl açılır?", "Vardiya planı nasıl yapılır?") — tıklayınca gönderilir.
- Giriş: textarea (en çok 1000 karakter, "Sorunuzu yazın…"); **Enter gönderir, Shift+Enter yeni satır** (IME bileşimi sırasında göndermez); "Gönder" boş/meşgulken devre dışı.
- İstek: `POST /api/assistant` `{messages:[…geçmiş], path: pathname}`; yanıt düz metin **akış** (parça parça ekrana yazılır), bekleme üç nokta animasyonu.
  Hata: "⚠️ <sunucu hatası>" ya da "⚠️ Şu an yanıt veremiyorum. Lütfen biraz sonra tekrar deneyin."; bağlantı kopması "⚠️ Bağlantı kesildi. Lütfen tekrar deneyin."; boş yanıt "Bir yanıt oluşturamadım, sorunuzu farklı sormayı dener misiniz?".
  Biçim: yalnız `**kalın**`, numaralı ve madde listeleri, paragraflar (HTML basılmaz). Sohbet yalnız bellekte; sayfa yenilenince kaybolur (gezinmede kabuk yaşadığı için kalır).
- Sunucu: model `claude-haiku-5-5`, `max_tokens` 1500, son 20 mesaj, mesaj başına 2000 karakter; sistem = sabit rehber (`ASSISTANT_GUIDE`, önbellekli) + kullanıcı bağlamı (`userContext`: hesap türü, ad, mevcut yol, kullanıcının menü etiketleri).

### İlerleme çubuğu (`src/components/nav-progress.tsx`, kök düzen `src/app/layout.tsx`)
- Tüm uygulamada üstte 3px marka renginde çubuk (`@bprogress/next`, dönen simge yok). Bağlantı tıklamasında başlar, sayfa gelince biter.
- `/api/...` ve dış bağlantılarda başlamaz (`data-prevent-progress`).
- `PageSkeleton` içeren `loading.tsx` ekrandayken çubuk dolmaya devam eder (`RouteProgress`). (Portal `/gorevlerim` iskeleti bunu kullanmaz.)
- `NavForm` (GET formları) adres değişecekse çubuğu başlatır.

### Belge görüntüleyici (`src/components/doc-viewer.tsx`)
- Kabuk içindeki her "Görüntüle" (`ViewButton`) belgeyi sayfanın en altındaki panelde iframe ile açar (yükseklik 75vh), başlık, "PDF indir" (varsa) ve "Kapat"; açılınca panele yumuşak kaydırılır.
  Sayfa değişince kendiliğinden kapanır. Etkin düğme `aria-pressed`. Sağlayıcı yoksa yeni sekmede açar. Yazdırmada gizli.
  (Expo'da iframe yerine yerleşik PDF/görsel görüntüleyici gerekir — aynı API adresleri.)

### Kabuk testleri
- **KBK-1** staff girişi: yan menü, "Hoş Geldiniz, Merkez Yönetim · <ad>", profil çipinde rol adı.
- **KBK-2** customer: "Hoş Geldiniz, <ad>", profil çipinde "Müşteri", logo `/panel`'e gider.
- **KBK-3** Masaüstü arama kutusuna "ab" + Enter → `/ara?q=ab`; mobil arama simgesi → `/ara`.
- **KBK-4** Mobil: hamburger çekmeceyi açar, `body` kaymaz; Escape, X, arka plan ve menü bağlantısı ayrı ayrı kapatır.
- **KBK-5** Mobil alt çubuk staff'ta "Mesajlar/Bildirimler/Profil", customer'da "Ana Sayfa/Bildirimler/Profil".
- **KBK-6** Okunmamış 3 konu → mobil Mesajlar/Ana Sayfa rozeti 3; toplam bildirim 120 → rozet "99+".
- **KBK-7** Başka kullanıcı mesaj gönderir → ≤25 sn içinde zil sayısı artar, zil sallanır, ekran okuyucu "Yeni bildirim var. Toplam N bildirim." duyurur; sayfa değişmeden.
- **KBK-8** Sekme arka plandayken `/api/notifications/count` istekleri durur; geri gelince hemen bir istek gider.
- **KBK-9** Sayfa değişiminden 1.5 sn sonra sayaç isteği gider (ilk açılışta gitmez).
- **KBK-10** İş Planlama'da sorun bildirilmiş 2 görev → menüde "İş Planlama" yanında "2" rozeti.
- **KBK-11** super_admin'de "İletişim talepleri" menüsü ve yeni talep sayısı toplamda; diğer staff'ta yok.
- **KBK-12** `personnel.read` izinli staff, 5 ay sonra sağlık raporu biten personel → toplamda +1; `/bildirimler`'de "Kapat → Hayır, sadece kapat" sonrası bugün görünmez, sayaç düşer.
- **KBK-13** "Evet, bas" → yeni sekmede bildirim PDF'i açılır (API-17) ve uyarı kapanır.
- **KBK-14** customer'da `yaklasan_sozlesme` modülü kapalı → yaklaşan sözleşmeler sayaca girmez.
- **KBK-15** Menü bağlantısına tıklanınca bağlantının yanında dönen simge ve üstte ilerleme çubuğu; `/api/...` bağlantısında çubuk başlamaz.
- **KBK-16** `opsuyon_ai` modülü kapalı → asistan düğmesi yok; `POST /api/assistant` → 404 "Asistan kapalı."
- **KBK-17** Asistan: örnek soru tıklanır → akışlı yanıt; Enter gönderir, Shift+Enter satır ekler; "Yeni sohbet" temizler; Escape kapatır.
- **KBK-18** Belge "Görüntüle" → sayfa altında görüntüleyici açılır; başka sayfaya geçince kapanır.
- **KBK-19** personnel `/ara` → `/gorevlerim` (kabuk düzeni).

---

## Menü ağacı

Kaynak `src/lib/menu.ts` → `menuFor(user, enabledModules, {taskAlerts})`. personnel için **boş** (portal sekmeleri ayrı: Görevlerim · [Ziyaretçi] · Hesabım).
`can(p)` = `canAnywhere(user, p)` (staff: genel izin ya da super_admin, ya da herhangi bir projedeki izin; customer: herhangi bir projedeki izin).
`on(m)` = modül `enabled && implemented` (`app_modules`). Menü sırası tablodaki sıradır. Rozet: İş Planlama = `taskAlerts` (0 ise yok, >99 "99+").

### Müşteri (customer) menüsü — her öğe bir modüle bağlı
| # | Etiket | Rota (href) | Etkinlik eşleşmesi | Kural |
|---|---|---|---|---|
| 1 | Ana Sayfa | `/panel` | tam eşitlik | her zaman |
| 2 | Projeler | `/projeler` | `/projeler/*` | `on(projeler)` && `can(projects.read)` |
| 3 | Personel | ilk erişilebilir sekme (aşağıda) | `/personel/*` | personel sekmelerinden en az biri |
| 4 | Eğitimler | `/egitimler` | önek | `on(personel_egitim)` && `can(trainings.read)` |
| 5 | Bordrolar | ilk bordro sekmesi (`/bordrolar`) | `/bordrolar/*` | `on(personel_bordro)` && bordro sekmesi var (`can(payroll.read)`; hesaplama sekmeleri kapalı) |
| 6 | Savunmalar ve İhtarlar | `/savunmalar` | önek | `on(personel_savunma)` && `can(defenses.read)` |
| 7 | İş Planlama [+rozet] | `/is-planlama` | önek | `on(is_planlama)` && `can(tasks.read)` |
| 8 | Formlar | `/formlar` | önek | `on(formlar)` && `can(forms.read)` |
| 9 | Puantaj | `/puantaj` | önek | `on(puantaj)` && `can(timesheets.read)` |
| 10 | İzin Yönetimi | `/izinler` | önek | `on(izin_yonetimi)` && `can(leaves.read)` |
| 11 | Denetimler | `/denetimler` | önek | `on(denetimler)` && `can(inspections.read)` |
| 12 | Devriye Sistemi | `/devriye/rapor` | `/devriye/*` | `on(devriye)` && `can(patrol.read)` |
| 13 | Ziyaretçi Takip | `/ziyaretciler` | önek | `on(ziyaretci)` && `can(visitors.read)` |
| 14 | Risk Analizi | `/risk-analizi` | önek | `on(risk_analizi)` && `can(risk.read)` |
| 15 | Cari Hesap | `/cari-hesap` | `/cari-hesap/*` | `on(cari_hesap)` && `can(ledger.read)` |
| 16 | Mesajlar | `/mesajlar` | önek | `on(mesajlar)` && (`can(messages.use)` \|\| `can(messages.manage)`) |

**Müşteri "Personel" sekmeleri** (`sectionPages("personel")`, sayfa üstünde sekme; menü öğesi ilk uygun sekmeye gider):
| Sekme | Rota | Kural |
|---|---|---|
| Tüm Personel | `/personel` (exact) | `can(personnel.read)` |
| Özlük Evrakları | `/personel/ozluk` | `on(personel_ozluk)` && (`can(personnel.files.read)` \|\| `can(contracts.read)`) |
| Yıllık İzinler | `/personel/izinler` | `on(personel_izin)` && `can(leaves.read)` |
| Kıyafet ve Ekipman | `/personel/kiyafet` | `on(personel_kiyafet)` && `can(uniform.read)` |

**Devriye sekmeleri** (`sectionPages("devriye")`): müşteri için `on(devriye)` şart.
| Sekme | Rota | Kural |
|---|---|---|
| Devriye Kayıtları | `/devriye/rapor` | `can(patrol.read)` |
| Noktalar ve PIN | `/devriye/noktalar` | yalnız staff && `can(patrol.manage)` |

**Cari sekmeleri** (`sectionPages("cari")`): müşteri → yalnız "Cari Hesap" `/cari-hesap` (`on(cari_hesap)` && `can(ledger.read)`); staff → "Cari Hesap" `/cari-hesap` (`ledger.read`), "Fatura girişi" `/cari-hesap/fatura-ekle` (`finance.manage`), "Tahsilat girişi" `/cari-hesap/tahsilat-ekle` (`finance.manage`).

**Bordro sekmeleri** (`payrollPages`): "Bordrolar" `/bordrolar` (exact; `can(payroll.read)` \|\| (staff && `can(documents.manage)`)), "Bordro ekle" `/bordrolar/ekle` (staff && `documents.manage`).
`PAYROLL_CALC_ENABLED = false` olduğundan gizli (kod duruyor): "Maaş bordrosu" `/bordrolar/maas` (payroll.run\|\|payroll.read), "Avanslar" `/bordrolar/avans` (payroll.advances\|\|payroll.read), "Ücret tanımları" `/bordrolar/ucretler` (payroll.manage\|\|payroll.read), "Bordro şablonu" `/bordrolar/sablon` (staff && payroll.manage).

### Merkez (staff) menüsü — modül kontrolü YOK (merkez her modülü görür); `anyOf` izinlerinden biri yeterli; super_admin hepsini görür
| # | Etiket | Rota | Etkinlik eşleşmesi | Kural | Grup |
|---|---|---|---|---|---|
| 1 | Ana Sayfa | `/merkez` | tam eşitlik | her zaman | — |
| 2 | Projeler | `/merkez/projeler` | `/projeler`, `/merkez/projeler` | `projects.read` | — |
| 3 | Personel | `/merkez/personel` | `/personel`, `/merkez/personel` | `personnel.read` | — |
| 4 | Eğitimler | `/egitimler` | önek | `trainings.read` | — |
| 5 | Puantaj | `/puantaj` | önek | `timesheets.read` | — |
| 6 | İzin Yönetimi | `/izinler` | önek | `leaves.read` | — |
| 7 | Bordrolar | `/bordrolar` (ilk bordro sekmesi) | `/bordrolar/*` | `payroll.read` \|\| `documents.manage` | — |
| 8 | İş Planlama [+rozet] | `/is-planlama` | önek | **her staff** (kendisine atanan merkez görevleri için) | — |
| 9 | Formlar | `/formlar` | önek | `forms.read` | — |
| 10 | Denetimler | `/denetimler` | önek | `inspections.read` | — |
| 11 | Devriye Sistemi | `patrol.read` varsa `/devriye/rapor`, yoksa `/devriye/noktalar` | `/devriye/*` | `patrol.read` \|\| `patrol.manage` | — |
| 12 | Ziyaretçi Takip | `/ziyaretciler` | önek | `visitors.read` | — |
| 13 | Risk Analizi | `/risk-analizi` | önek | `risk.read` | — |
| 14 | Cari Hesap | `/cari-hesap` | `/cari-hesap/*` | `ledger.read` | — |
| 15 | Mesajlar | `/mesajlar` | önek | `messages.use` \|\| `messages.manage` | — |
| 16 | Teklifler | `/teklifler` | önek | `offers.read` \|\| `offers.manage` | — |
| 17 | Firmalar | `/merkez/firmalar` | önek | `organizations.read` | Yönetim |
| 18 | Kullanıcılar & hesaplar | `/merkez/kullanicilar` | önek | `users.read` | Yönetim |
| 19 | Roller ve yetkiler | `/merkez/yetkiler` | `/merkez/yetkiler`, `/merkez/moduller` | `access.manage` | Yönetim |
| 20 | İşlem geçmişi | `/merkez/islem-gecmisi` | önek | `audit.read` | Yönetim |
| 21 | İletişim talepleri | `/merkez/iletisim-talepleri` | önek | yalnız **super_admin** | Yönetim |

Not: menüde olmayan ama kabukta bulunan rotalar: `/bildirimler`, `/profil`, `/ara`, `/vardiya`, `/sozlesmeler`, `/faturalar`, `/personel/bordrolar`, `/personel/savunmalar`, `/personel/sozlesmeler`, `/merkez/moduller` (yetkiler altında).
Mobil alt çubuk menüden bağımsızdır: staff'ta "Mesajlar" sekmesi `messages.*` izni olmasa da görünür (BELIRSIZ-4).

### Modül kodları (`app_modules`)
`projeler, personel_sozlesme, personel_ozluk, personel_bordro, personel_izin, personel_kiyafet, personel_savunma, personel_egitim, puantaj, izin_yonetimi, denetimler, devriye, ziyaretci, risk_analizi, cari_hesap, cari_faturalar (kodda her zaman çıkarılır), formlar, is_planlama, mesajlar, yaklasan_sozlesme, opsuyon_ai`.
Customer için kapalı modül = menüde yok + `requireModule/requireAccess` ile 404. Staff modül kapalı olsa da görür (istisna: `opsuyon_ai` herkes için, `ziyaretci` personel defteri için, `is_planlama`/`yaklasan_sozlesme` customer sayaçları için).

### Menü testleri
- **KBK-30** Yalnız `projects.read` + `messages.use` izinli customer, `projeler`/`mesajlar` modülleri açık → menü: Ana Sayfa, Projeler, Mesajlar (başka öğe yok).
- **KBK-31** Aynı customer, `projeler` modülü kapatılınca → Projeler menüden kalkar ve `/projeler` 404.
- **KBK-32** customer `personnel.read` yok ama `leaves.read` + `personel_izin` açık → "Personel" menüsü `/personel/izinler`'e gider.
- **KBK-33** İzinsiz staff (rolsüz) → menü: Ana Sayfa, İş Planlama (yalnızca).
- **KBK-34** super_admin → 21 öğenin tamamı, son 5'i "Yönetim" başlığı altında.
- **KBK-35** staff yalnız `patrol.manage` → "Devriye Sistemi" `/devriye/noktalar`'a gider.
- **KBK-36** `/merkez/moduller` açıkken "Roller ve yetkiler" etkin görünür; `/projeler/<id>` açıkken staff menüsünde "Projeler" etkin.
- **KBK-37** staff `documents.manage` var, `payroll.read` yok → "Bordrolar" görünür ve `/bordrolar`'a gider.

---

## Yetki listesi

Kaynak: veritabanı `permissions` tablosu (migration'lar). `src/lib/permissions.ts` yalnızca grup adlarını tutar:
projeler "Projeler", personel "Personel ve izin", isplanlama "İş Planlama", belgeler "Belgeler", finans "Finans ve cari hesap",
devriye "Devriye", ziyaretci "Ziyaretçi Takip", iletisim "Mesajlar", teklif "Teklifler", yonetim "Yönetim". `.manage` ile biten = değiştirme yetkisi.
`super_admin` rolü her izne sahip sayılır (kodda `hasPermission`, DB'de `has_global_permission`). customer rolüne yalnız `customer_grantable=true` izinler verilebilir.
Silinmiş kodlar: `patrol.scan` (20261107), `reports.read` (20261111). Personel hesabının hiç izni yoktur.

| Kod | Modül | Açıklama (DB) | Müşteriye verilebilir | Kullanıldığı yer (src) |
|---|---|---|---|---|
| organizations.read | yonetim | Firmaları görüntüle | hayır | menu; merkez/firmalar/*; api/firma-logo; components/dashboard |
| organizations.manage | yonetim | Firma oluştur / düzenle / askıya al | hayır | merkez/(ana), merkez/firmalar/*; actions/projects |
| users.read | yonetim | Kullanıcıları görüntüle | hayır | menu; merkez/kullanicilar/*; lib/task-data |
| users.manage | yonetim | Kullanıcı oluştur / yetkilendir / kısıtla | hayır | merkez/(ana), merkez/kullanicilar/*; actions/users, actions/personnel-accounts; lib/personnel-account |
| access.manage | yonetim | Müşteri panelindeki ekranları aç / kapat; rol tanımlarını görüntüle | hayır | menu; merkez/yetkiler/*; actions/modules |
| audit.read | yonetim | İşlem geçmişini görüntüle | hayır | menu; merkez/islem-gecmisi |
| imports.manage | yonetim | Excel içe aktarma işlemleri | hayır | projeler/[id]/aktar, projeler/[id]/layout; api/imports, api/imports/template |
| projects.read | projeler | Proje bilgilerini görüntüle | evet | menu; merkez/projeler/*; DB yaklaşan sözleşme sayacı |
| projects.manage | projeler | Proje oluştur / düzenle | hayır | merkez/(ana), merkez/projeler/*, projeler/[id]; actions/projects |
| personnel.read | personel | Proje personel listesini görüntüle | evet | menu; merkez/personel/*, personel/*, projeler/[id]/*; api/personel/[id]/form/[tur]; lib/expiry-alerts |
| personnel.manage | personel | Personel kayıtlarını yönet | hayır | merkez/personel/*, projeler/[id]/personel; actions/personnel; import "personnel" |
| personnel.sensitive.read | personel | TC kimlik, IBAN gibi hassas bilgileri gör | hayır | merkez/personel/*; actions/personnel; api/imports |
| personnel.personal.read | personel | Kişisel bilgiler (doğum tarihi, adres, telefon, yakını, beden) | hayır | yalnız veritabanı (kodda string yok) |
| personnel.files.read | personel | Özlük evraklarını görüntüle / indir | evet | menu; personel/*, projeler/[id]/layout |
| personnel.accounts | personel | Personel hesaplarını aç, parolasını sıfırla, kapat | evet | actions/personnel-accounts; lib/personnel-account |
| contracts.read | personel | Personel sözleşmelerini görüntüle / indir | evet | menu; personel/*, projeler/[id]/layout |
| payroll.read | personel | Bordroları görüntüle / indir | evet | menu; bordrolar/*; projeler/[id]/layout; DB RLS (api/bordro/*) |
| payroll.run | personel | Aylık maaş hesapla ve bordroyu onayla | evet | menu; bordrolar/maas; actions/payroll |
| payroll.advances | personel | Personele verilen avansları gir / sil | evet | menu; bordrolar/avans |
| payroll.manage | personel | Ücret tanımları, kesintiler, onaylı bordro kilidi | hayır | menu; bordrolar/maas, sablon, ucretler; actions/payroll |
| timesheets.read | personel | Puantajları görüntüle / indir | evet | menu; puantaj, projeler/[id]/* |
| timesheets.manage | personel | Puantaj kayıtlarını yönet | hayır | projeler/[id]/puantaj, vardiya; actions/personnel, actions/shifts; import "timesheet" |
| leaves.read | personel | Yıllık izin durumlarını görüntüle | evet | menu; personel/*, projeler/[id]/* |
| leaves.manage | personel | İzin kayıtlarını yönet | hayır | izinler/*; merkez/personel/(sekme)/ekle; actions/documents, leaves, personnel; import "leave" |
| shifts.read | personel | Vardiya planını görüntüle | evet | kodda kullanılmıyor (yalnız DB) |
| shifts.manage | personel | Vardiya planını düzenle | hayır | vardiya; actions/shifts |
| uniform.read | personel | Kıyafet ve ekipman tutanaklarını görüntüle | evet | menu; personel/(sekme)/kiyafet, personel/[id] |
| defenses.read | personel | Savunma tutanaklarını görüntüle | evet | menu; savunmalar, personel/[id] |
| trainings.read | personel | Personelin eğitim belgelerini görüntüle ve indir | evet | menu; egitimler/*, personel/[id] |
| documents.read | belgeler | Genel belgeleri görüntüle / indir | evet | projeler/[id]/layout; DB RLS (api/documents) |
| documents.manage | belgeler | Belge yükle / sil / görünürlüğünü ayarla | hayır | menu (Bordrolar staff); 29 dosya: bordrolar, denetimler, egitimler, formlar, puantaj, risk-analizi, merkez/personel ekleme; actions/documents, forms, ledger, ops-docs, personnel-docs |
| inspections.read | belgeler | Denetim raporlarını görüntüle | evet | menu; denetimler |
| risk.read | belgeler | Risk analizi raporunu görüntüle | evet | menu; risk-analizi |
| forms.read | belgeler | Form şablonlarını görüntüle ve indir | evet | menu; formlar/*; DB RLS (api/forms) |
| invoices.read | finans | Aylık faturaları görüntüle / indir | evet | projeler/[id]/layout; components/role-form |
| payments.read | finans | Ödemeleri görüntüle | evet | projeler/[id]/layout; components/role-form |
| ledger.read | finans | Cari hesap ekstresini görüntüle | evet | menu; cari-hesap, projeler/[id]/*; lib/ledger-access (api/ledger/*) |
| finance.manage | finans | Fatura / ödeme kayıtlarını yönet | hayır | menu (cari sekmeleri); cari-hesap/*, projeler/[id]/finans; actions/firm-ledger, ledger; import "ledger" |
| messages.use | iletisim | Merkez ile yazış | evet | menu; projeler/[id]/layout; dashboard |
| messages.manage | iletisim | Tüm yazışmaları yönet (merkez) | hayır | menu; mesajlar/[id]; actions/messages; dashboard |
| patrol.read | devriye | Devriye raporlarını görüntüle ve PDF indir | evet | menu; devriye/(sekme)/rapor; api/patrol/report (proje izni) |
| patrol.manage | devriye | Devriye noktalarını tanımla ve etiket yazdır | hayır | menu; devriye/(sekme)/noktalar/*, devriye/noktalar/yazdir; actions/patrol (PIN üret/kaldır) |
| tasks.read | isplanlama | Görevleri görüntüle ve PDF indir | evet | menu; (app)/layout (rozet); is-planlama; bildirimler; api/is-planlama/rapor; lib/notifications, task-data, tasks |
| tasks.assign | isplanlama | Görev ata, düzenle, tarih ver, tamamla veya iptal et | evet | is-planlama/[id]; actions/tasks; lib/task-data |
| offers.read | teklif | Teklifleri ve teklif raporlarını görüntüle, PDF indir | hayır | menu; teklifler/*; api/teklifler/* |
| offers.manage | teklif | Teklif hazırla, düzenle, durumunu değiştir, sil | hayır | menu; teklifler/*; actions/offers; api/teklifler/* |
| visitors.read | ziyaretci | Ziyaretçi ve kargo kayıtlarını görüntüle, günlük rapor (PDF) | evet | menu; ziyaretciler; api/ziyaretciler/rapor |
| visitors.record | ziyaretci | Ziyaretçi / kargo kaydı gir, çıkış ve teslim işaretle, kaydı sil | evet | lib/visitors (`recordableProjects`) |

Toplam aktif izin kodu: **48**.

- **KBK-40** customer rolüne `organizations.read` (müşteriye verilemez) eklenmeye çalışılır → DB tetikleyicisi reddeder.
- **KBK-41** super_admin olmayan staff'a yalnız `audit.read` verilince menüde "İşlem geçmişi" görünür, kaldırılınca kaybolur ve sayfa `/merkez?yetki=yok`'a yönlenir.

---

## API rotaları

Ortak kural: kimlik doğrulama **çerezdeki Supabase oturumu** ile yapılır (Authorization başlığı okunmaz → Expo istemcisi için çerez ya da başlık desteği eklenmeli). Çoğu rota yetkisizlikte bilgi sızdırmamak için **404** döner.
`?goster=1` (herhangi bir değer) → `Content-Disposition: inline`, aksi `attachment`. Hemen hepsinde `Cache-Control: private, no-store`.
İmzalı Storage adresleri 60 sn geçerlidir.

| ID | Yöntem | Yol | Parametreler | Yetki | Dönen | Kullanan ekran |
|---|---|---|---|---|---|---|
| API-1 | GET | `/api/session` | — | yok (oturum varsa) | JSON `{href: "/merkez"\|"/panel"\|"/gorevlerim"\|null}`, `private, no-store` | site `AuthButton` |
| API-2 | GET | `/api/health` | — | yok; `force-dynamic` | JSON `{ready, env:{SUPABASE_URL,SUPABASE_PUBLIC_KEY,SUPABASE_SECRET_KEY: bool}, supabase:"ok"\|"unreachable"\|"not-configured"}`; ready değilse **503** | izleme (UI yok) |
| API-3 | GET | `/api/notifications/count` | — | oturum; yoksa **401** `{error:"Unauthorized"}` | JSON `NotificationCounts` (`unread_threads, upcoming_contracts, new_documents, contact_messages, task_alerts, expiry_alerts, total`) | kabuk zili (25 sn yoklama) |
| API-4 | POST | `/api/assistant` | JSON `{messages:[{role,content}], path}` | oturum (401 "Oturum gerekli."); `opsuyon_ai` kapalı **404** "Asistan kapalı."; anahtar yok **503** "Asistan henüz yapılandırılmamış."; bozuk JSON **400** "Geçersiz istek."; son mesaj kullanıcıdan değil/boş **400** "Soru boş." | `text/plain; charset=utf-8` akış, `X-Accel-Buffering: no`; model hatasında metne "⚠️ Şu an yanıt veremiyorum…" eklenir; `maxDuration 60` | kabuk asistanı |
| API-5 | GET | `/api/bordro/donem/[id]` | `id` UUID; `format=xlsx\|pdf` (vars. pdf); `goster` | oturum + personnel değil; satırlar RLS (payroll.read/run); customer yalnız `approved` dönem; aksi **404** | PDF `maas-bordrosu-<firma>-<dönem>.pdf` ya da XLSX (attachment) | `/bordrolar/maas` (`run-actions`; hesaplama kapalı) |
| API-6 | GET | `/api/bordro/satir/[id]` | `id` UUID; `goster` | oturum (401); personnel **404**; RLS; customer yalnız onaylı | PDF `bordro-<ad>-<dönem>.pdf` | `/bordrolar/maas` (`payroll-table`) |
| API-7 | GET | `/api/documents/[id]` | `id` UUID | oturum (401); satır RLS ile okunur, yoksa 404 | **302** → imzalı Storage adresi (`download=<file_name>`) | `/projeler/[id]/belgeler`, `/sozlesmeler`, `/izinler`, `/puantaj`, `/denetimler`, `/bordrolar`, `/egitimler`, `/risk-analizi`, `/savunmalar`, `/personel/*`, `/merkez/personel/[id]/evraklar`, `/cari-hesap` (doc-ui, category-documents, personnel-docs, service-documents, leave-forms) |
| API-8 | GET | `/api/documents/[id]/view` | `id`; `ham` | aynı | `streamInline`: PDF/görsel akış `inline; filename*=UTF-8''…`, `nosniff`; görselde önce sığdırılmış HTML sayfası (`?ham=1` görselin kendisi); önizlenemeyen tür → "Bu dosya türü sayfada görüntülenemez. İndirerek açabilirsiniz." + "İndir" HTML | aynı ekranlar ("Görüntüle", görüntüleyici iframe) |
| API-9 | GET | `/api/firma-logo/[id]` | `id` firma UUID | oturum (401); staff+`organizations.read` ya da kendi firmasının customer'ı, aksi **403** | görsel (logo MIME), `private, max-age=300`, `CSP default-src 'none'`; logo yoksa 404 | `/merkez/firmalar/[id]` form önizlemesi (admin-forms) |
| API-10 | GET | `/api/forms/[id]` | `id` | oturum (401); RLS | **302** imzalı adres (indir) | `/formlar` (forms-library) |
| API-11 | GET | `/api/forms/[id]/view` | `id`; `ham` | aynı | `streamInline` | `/formlar` |
| API-12 | POST | `/api/imports` | multipart: `file` (.xlsx, ≤10 MB), `project_id` UUID, `type` (`timesheet\|leave\|personnel\|ledger`), `mode` (`preview`\|`commit`), `year`, `month` | staff + `imports.manage` (403) + türün izni (`timesheets.manage`/`leaves.manage`/`personnel.manage`/`finance.manage`, 403); proje RLS ile görünmeli (404) | JSON `{report}` ya da `{error}` (400/403/404/500); commit'te dosya Storage'a ve `imports` kaydına yazılır; `maxDuration 60` | `/projeler/[id]/aktar` (import-wizard) |
| API-13 | GET | `/api/imports/template` | `type` | staff + `imports.manage` (403 "Yetkisiz"); geçersiz tür 400 "Geçersiz tür" | XLSX `opsuyon-<type>-sablon.xlsx` (attachment) | `/projeler/[id]/aktar` |
| API-14 | GET | `/api/is-planlama/dosya/[id]` | `id`; `goster`; `ham=1` | satır kullanıcının oturumuyla (RLS: projede tasks.read ya da kendi görevi; personel dahil); yoksa 404 (oturumsuzda da 404) | `goster` varsa `streamInline`; yoksa **302** imzalı indirme | `/gorevlerim`, `/is-planlama/[id]` (task-parts) |
| API-15 | GET | `/api/is-planlama/[id]/pdf` | `id` UUID; `goster` | oturum (401); görev RLS (personel kendi görevi dahil) | PDF `gorev-<başlık>.pdf` (en çok 6 JPG/PNG, ≤8 MB, gömülü) | `/is-planlama`, `/is-planlama/[id]` |
| API-16 | GET | `/api/is-planlama/rapor` | İş Planlama süzgeçleri (`taskFiltersFrom`: proje, ad, görevi, tarih, durum `acik\|bekleyen\|tarih\|planlanan\|sorun\|bitirdi\|tamam\|iptal`, kapsam); `goster` | staff her zaman; diğerleri `canAnywhere(tasks.read)`; customer'da `is_planlama` açık; aksi 404 | PDF `is-planlama-YYYY-AA-GG.pdf` (en çok 1000 satır) | `/is-planlama` |
| API-17 | GET | `/api/personel/[id]/form/[tur]` | `id`; `tur` = `yemek-karti\|saglik-raporu\|guvenlik-kimlik`; yemek kartında `no` | oturum (401); staff + `personnel.read` (403); eksik tarih/numara **400** ("Geçerlilik bitiş tarihi girilmemiş." / "Yemek kartı numarası girilmemiş.") | PDF **inline** `yemek-karti-teslim-<ad>.pdf` / `<tur>-bildirimi-<ad>.pdf` | `/bildirimler` (süre uyarısı "Evet, bas"), personel kartı yemek kartı (admin-forms) |
| API-18 | GET | `/api/ledger/files/[id]` | `id` | `ledgerReader()` (staff ledger.read; customer: `cari_hesap` açık + firmaya bağlı + ledger.read), aksi 404; satır RLS | **302** imzalı indirme | `/cari-hesap` (DownloadLink base) |
| API-19 | GET | `/api/ledger/files/[id]/view` | `id`; `ham` | aynı | `streamInline` | `/cari-hesap` |
| API-20 | GET | `/api/ledger/statement` | `firma` (staff zorunlu UUID → aksi 400 "Geçersiz istek"; customer başka firma → 404), `bas`, `bit` (YYYY-AA-GG), `tur=fatura\|tahsilat`, `goster` | `ledgerReader()` | PDF `cari-ekstre-<başlangıç>_<bitiş>.pdf` | `/cari-hesap` |
| API-21 | GET | `/api/patrol/report` | `proje` UUID + (`tarih` ya da `bas`+`bit`, aralık ≤ saklama süresi+1 gün; aksi 400 "Geçersiz istek"/"Aralık çok uzun"), `durum=tamam\|eksik\|zaman_asimi\|yeni_tur\|devam`, `personel` (≤60), `goster` | oturum (401); `my_project_permissions(proje)` ∋ `patrol.read` değilse 404 | PDF `devriye-raporu-<tarih>.pdf` / `devriye-raporu-<bas>_<bit>.pdf` | `/devriye/rapor` |
| API-22 | GET | `/api/teklifler/[id]/pdf` | `id`; `goster` | `hasPermission(offers.read\|\|offers.manage)` (yalnız staff), aksi 404 | PDF `teklif-<no>-<müşteri>.pdf` | `/teklifler/[id]` |
| API-23 | GET | `/api/teklifler/rapor` | `bas, bit, durum, hazirlayan, musteri`, `goster` | aynı | PDF `teklif-raporu-YYYY-AA-GG.pdf` (≤2000) | `/teklifler` |
| API-24 | GET | `/api/ziyaretciler/rapor` | `proje, bas, bit, tur=ziyaretci\|kargo, durum=iceride\|cikti\|bekliyor\|reddedildi\|kargo_bekliyor\|teslim, ara`, `goster` | oturum + personnel DEĞİL + `canAnywhere(visitors.read)`; customer'da `ziyaretci` açık; aksi 404; satırlar RLS | PDF `ziyaretci-raporu-<bas>[_<bit>].pdf` (≤5000) | `/ziyaretciler` |

Toplam: **24 rota** (22 GET, 2 POST).

### API test senaryoları
- **API-T1** (API-1) Çerezsiz `GET /api/session` → 200 `{href:null}`; staff → `{href:"/merkez"}`; personnel → `{href:"/gorevlerim"}`; `Cache-Control: private, no-store`.
- **API-T2** (API-2) `GET /api/health` → 200 `ready:true` ve yalnız bool değerler (gizli değer yok).
- **API-T3** (API-3) Oturumsuz → 401 JSON; oturumlu → 7 alanlı JSON, `total` diğerlerinin toplamı.
- **API-T4** (API-4) Oturumsuz POST → 401 "Oturum gerekli."; `{messages:[]}` → 400 "Soru boş."; geçerli soru → `text/plain` akış.
- **API-T5** (API-5/6) personnel oturumuyla `/api/bordro/satir/<id>` → 404; customer onaylanmamış dönem → 404; staff → PDF attachment; `?goster=1` → inline.
- **API-T6** (API-7) Başka müşterinin belgesi → 404; kendi belgesi → 302 Storage adresine, dosya adıyla iner; oturumsuz → 401.
- **API-T7** (API-8) `.xlsx` belge `/view` → HTML "Bu dosya türü sayfada görüntülenemez…" + "İndir" (`/api/documents/<id>`); JPG → HTML sayfa, `?ham=1` → `image/jpeg`.
- **API-T8** (API-9) customer başka firmanın logosu → 403; kendi firması → görsel; logo yok → 404.
- **API-T9** (API-12) customer POST → 403 "Bu işlem için yetkiniz yok."; `.xls` → 400 dönüştürme mesajı; 11 MB → "Dosya 10 MB'tan büyük olamaz."; preview → `{report}` ve DB değişmez.
- **API-T10** (API-13) `type=foo` → 400 "Geçersiz tür"; `type=timesheet` → `opsuyon-timesheet-sablon.xlsx`.
- **API-T11** (API-14) Personel kendi görev dosyası → 302/akış; başka personelin dosyası → 404.
- **API-T12** (API-15) Personel kendi görev PDF'i → 200 PDF; başkasının → 404.
- **API-T13** (API-16) `tasks.read` izinsiz customer → 404; `is_planlama` kapalı customer → 404; staff → PDF.
- **API-T14** (API-17) customer → 403; staff `personnel.read`, sağlık raporu tarihi boş → 400 "Geçerlilik bitiş tarihi girilmemiş."; dolu → inline PDF.
- **API-T15** (API-18–20) `cari_hesap` modülü kapalı customer → 404; customer `?firma=<başka>` → 404; staff `firma` yok → 400.
- **API-T16** (API-21) `proje` geçersiz → 400; `bas>bit` yer değiştirir; patrol.read olmayan projede → 404.
- **API-T17** (API-22/23) customer → 404; `offers.read` staff → PDF.
- **API-T18** (API-24) personnel → 404; customer `ziyaretci` kapalı → 404; süzgeçler PDF başlığında listelenir.

---

## Özel davranışlar ve cihaz yetenekleri — toplu liste (Expo için)

| Yetenek | Nerede | Not |
|---|---|---|
| Kamera / galeri seçici | `/gorevlerim` "Fotoğraf ekle" (`image/*,application/pdf`, çoklu, ≤6) | Expo: ImagePicker + DocumentPicker; HEIC → JPEG dönüşümü beklenir |
| Dosya yükleme (imzalı PUT) | `/gorevlerim` | `prepareTaskUpload` → PUT (FormData, `apikey`, `x-upsert:false`) → `registerTaskFile` |
| Konum (GPS) | `/d/[code]` | izin reddi kaydı engellemez |
| Titreşim | `/d/[code]` | başarı `[90]`, hata `[60,40,60]` |
| QR okutma | `/d/[code]` | telefonun kendi kamerasıyla; sayfa kamera açmaz |
| Yerel depolama | `/d/[code]` (`opsuyon:devriye:son`, `opsuyon:devriye:anahtar`) | 12 saat ömür |
| Çerez | oturum (`sb-*-auth-token`), devriye (`opsuyon_devriye`) | Expo'da güvenli depolama + başlık |
| Telefon araması | `/ziyaretci-defteri` `tel:` | |
| Yeni sekmede açma | görev dosyaları, süre uyarısı PDF'i | Expo: sistem görüntüleyici / paylaşım |
| Satır içi PDF/görsel görüntüleme | belge görüntüleyici (iframe) | Expo: yerleşik PDF görüntüleyici |
| Arka plan yoklaması | bildirim zili (25 sn, görünürken), ziyaretçi defteri (60 sn) | AppState ile durdur/başlat |
| Akış (streaming) | Opsuyon AI | fetch stream / SSE |
| Push bildirim | **YOK** (yalnız yoklama) | Expo'da eklenirse yeni özellik olur, parity dışı |
| Güvenli alan | portal ve panel alt çubukları `env(safe-area-inset-bottom)` | SafeAreaView |
| Klavye | asistanda Enter=gönder; çekmece/pencerelerde Escape | web sürümünde korunmalı |

---

## Özet

### Sayılar
- Sayfalar (bu dosya): **7** — `/giris`, `/giris/[hat]`, `/d/[code]`, `/gorevlerim`, `/hesabim`, `/ziyaretci-defteri`, `/bordrolarim`; düzenler: `(portal)`, `(app)` (+ kök düzen ilerleme çubuğu).
- API rotaları: **24** (22 GET, 2 POST).
- Menü öğeleri: müşteri **16** (+ 4 personel sekmesi, 2 devriye sekmesi, 1 cari sekme, 2 bordro sekmesi); merkez **21** (+ 3 cari sekme); personel portal sekmesi **3**; mobil alt çubuk **3**.
- Yetki kodları: **48** aktif (2 silinmiş: `patrol.scan`, `reports.read`); kodda hiç geçmeyen: `personnel.personal.read`, `shifts.read`.
- Modül kodları: **21** (`cari_faturalar` kodda her zaman dışlanır).
- Test senaryoları: GIR **42**, PRT **46**, KBK **29**, API-T **18** (toplam 135) (+ API tablosundaki 24 rota satırı).

### Server action'lar (bu kapsamdaki ekranlardan çağrılan)
| Dosya | Fonksiyonlar |
|---|---|
| `src/app/actions/auth.ts` | `loginAction`, `logoutAction`, `changeOwnPassword` |
| `src/app/actions/tasks.ts` | `respondTask`, `prepareTaskUpload`, `registerTaskFile` |
| `src/app/actions/visitors.ts` | `recordVisitor`, `recordCargo`, `markExit`, `setApproval`, `deliverCargo`, `deleteLog` |
| `src/app/actions/patrol-tour.ts` | `tourScan`, `tourStart`, `tourEnd`, `tourResume` |
| `src/app/actions/patrol.ts` | `checkPatrolPin` |
| `src/app/actions/expiry-alerts.ts` | `dismissExpiryAlert` |

Toplam **18**. İlişkili (parola/hesap akışı, başka ekranlarda): `users.resetPassword`, `users.setUserActive`, `personnel-accounts.createPersonnelAccount`, `resetPersonnelPassword`, `setPersonnelAccountActive` (**5**).
Expo notu: server action'lar React Native'den çağrılamaz; hepsi için aynı doğrulama/mesajları koruyan HTTP uç noktası (ya da doğrudan RPC + RLS) gerekir.

### BELIRSIZ maddeler
1. **firma-logo**: `/api/firma-logo/[id]` yorumu "müşteri panelinin sol üstü buradan okur" diyor ama kabukta (AppShell/Logo) firma logosu gösterilmiyor; tek kullanım firma formu önizlemesi. Müşteri panelinde logo gösterilecek mi?
2. **/d/[code]** herkese açık devriye sayfası Expo'ya mı taşınacak yoksa Next.js'te mi kalacak? (QR etiketleri bu web adresini açıyor; giriş gerektirmiyor.)
3. **Proxy koruma listesi** `devriye, egitimler, savunmalar, formlar, denetimler, risk-analizi` yollarını içermiyor; sonuç sayfa guard'ı sayesinde aynı (`/`) ama bilinçli mi?
4. **Mobil alt çubuk "Mesajlar"** (staff) `messages.use/manage` izni olmayan merkez kullanıcısına da gösteriliyor; menüde ise gizli. Korunacak mı?
5. **Opsuyon AI API'si personel hesabına açık**: `/api/assistant` kind kontrolü yapmıyor; personel için bağlam "Müşteri (firma) kullanıcısı" ve boş menü. UI portalda yok.
6. **Çıkış = global signOut**: bir cihazdan çıkış tüm cihazlardaki oturumları kapatıyor (supabase-js varsayılanı). Bilinçli mi; Expo'da da global mi olmalı?
7. **Ban'lı hesap mesajı**: panelden kısıtlanan (Auth ban) kullanıcı "Hesabınız kısıtlanmıştır…" yerine "Kullanıcı adı veya parola hatalı." görüyor; kısıtlama mesajı yalnız `is_active=false` + ban'sız durumda çıkıyor.
8. **Dönüş adresi yok**: oturumsuz kullanıcı korumalı sayfadan `/`'a atılıyor (tanıtım ana sayfası, `/giris` değil) ve girişten sonra istediği sayfaya değil ana sayfasına gidiyor. Expo'da derin bağlantı (deep link) sonrası da böyle mi olmalı?
9. **/hesabim?ilk=1** (parola zorunlu değilken): kart başlığı "Yeni parola", sayfa başlığı "Hesabım", düğme "Parolayı değiştir" — tutarsız ama mevcut davranış.
10. **Görev fotoğrafları yanıttan önce yükleniyor**: `respondTask` başarısız olursa (ör. görev başka cihazda değişmiş) fotoğraflar göreve "issue/finish" aşamasıyla ekli kalıyor.
11. **Personel görev PDF'i**: RLS ile `/api/is-planlama/[id]/pdf`'e erişebiliyor ama portalda bağlantı yok. Expo'da da gizli mi kalacak?
12. **Çoklu proje seçimi** (`/ziyaretci-defteri`): "bir kişi bir proje" migration'ı (20261028) nedeniyle personelin birden çok aktif görevi pratikte olmayabilir; hap seçicinin gerçek kullanımı belirsiz.
13. **`changeOwnPassword`**: Supabase "secure password change" (yeniden kimlik doğrulama) ayarı kodda bilinmiyor; açıksa `updateUser` nonce isteyebilir. Mevcut eski parola SORULMUYOR.
14. **İnaktif profil + geçerli çerez**: `is_active=false` olunca `getCurrentUser` null döner ama oturum çerezi kalır ve proxy "oturumlu" sayar; kullanıcı `/`'a düşer, oturumu kapatılmaz. Expo'da oturum temizlenecek mi?
15. **Müşteri menü rozeti**: `(app)` düzeni customer için `is_planlama` modülünü kontrol etmeden `openTaskAlerts()` hesaplıyor (öğe modül kapalıyken zaten gizli; görünür etkisi yok, ama sayaç `/api/notifications/count` ile farklı kurala sahip).
16. **`/bordrolarim`** eski rota: Expo derin bağlantılarında desteklenecek mi (yalnız yönlendirme)?
