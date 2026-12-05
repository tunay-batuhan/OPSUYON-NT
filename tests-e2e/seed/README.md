# Test verisi (seed)

Eşdeğerlik testleri (eski Next.js paneli ve yeni Expo paneli) **aynı sabit veriyle** koşar. Bu klasör o veriyi
TEST Supabase projesine yükler. Canlı veritabanına hiçbir koşulda bağlanmaz: `lib/env.mjs` yalnızca
`.env.test.local` dosyasını okur ve canlı proje ref'lerini görürse çalışmayı durdurur.

| Dosya | Ne yapar |
|---|---|
| `../lib/fixtures.mjs` | **Tek kaynak.** Testler kullanıcı adlarını, kimlikleri (UUID), adları, tutarları ve beklenen sayıları buradan okur; metin sabiti yazmaz (`fixtures.projects.alfa.name`). |
| `seed.sql` | Tüm uygulama verisini siler, referans tabloları migration'ların son hâline getirir, test verisini yazar. Tekrar çalıştırılabilir. |
| `files.mjs` | Seed'deki kayıtların işaret ettiği dosyaları (PDF, PNG, XLSX yer tutucu) Storage'daki `documents` kovasına yükler. |
| `../scripts/seed.mjs` | `seed.sql`'i tek işlemde çalıştırır, tablo başına satır sayısını yazar, sonra `files.mjs`'i çağırır. |
| `verify-pglite.mjs` + `pglite-supabase.mjs` | İnternetsiz doğrulama: bellek içi Postgres'e (PGlite) Supabase taklidi kurar, 47 migration'ı ve seed'i iki kez uygular, yetki (RLS) denetimlerini yapar. |

## Çalıştırma

```bash
cd tests-e2e
cp ornek.env.test.local ../.env.test.local   # TEST projesinin bilgileriyle doldurun (git'e girmez)
npm run db:push                              # migration'lar (bir kez ve her yeni migration'dan sonra)
npm run seed                                 # veri + dosyalar
```

- `npm run seed -- --no-files`: yalnızca veritabanı (Storage'a dokunmaz).
- `npm run seed -- --force`: veritabanında 50'den fazla firma ya da test dışı 50'den fazla hesap varsa seed
  "yanlış veritabanı" diyerek durur. Bu koruma bilerek aşılacaksa kullanılır.
- Seed tek işlemdir: hata olursa hiçbir değişiklik kalmaz.

**Her test koşusundan önce yeniden seed edin.** Uygulama bazı ekranlar açılınca veriyi kendisi değiştirir:
- İzin ekranı yıllık izin bakiyesi olmayan personele satır açar (`leave_balances` sayısı artar).
- Devriye sayfası son okutmadan 1 saat geçmiş açık turu "zaman aşımı" ile kapatır.
- Merkez girişi bitiş tarihi geçmiş projeyi kapatır.
- Her giriş `last_login_at` alanını günceller.

## Çevrimdışı doğrulama

```bash
npm run seed:verify
```

Supabase ya da Docker gerekmez. Denetimler:

1. 47 migration PGlite'ta hatasız uygulanır.
2. `seed.sql` iki kez hatasız çalışır. İkinci çalıştırmada satır sayıları ve kimlikler birincisiyle aynıdır.
3. Satır sayıları `fixtures.counts` ile aynıdır.
4. Referans tablolar seed'den sonra migration'ların bıraktığı hâldedir.
5. `auth.users` ve `auth.identities` doğru yazılmıştır: ortak parola tutar, yasaklı hesap yasaklıdır, token sütunları boş metindir.
6. `fixtures.mjs` ile veritabanı uyuşur: kullanıcılar, firmalar, projeler, personel, roller, görevler, teklifler, cari, devriye, formlar, mesajlar ve bordro.
7. Her test kullanıcısı `set role authenticated` ile yalnızca görmesi gereken satırları görür. Örnekler:
   - müşteri yalnızca kendi 2 projesini görür,
   - personel yalnızca kendi görevlerini görür,
   - kısıtlı merkez kullanıcısı teklif ekleyemez,
   - dar müşteride personel izni engellidir.
8. `my_notification_counts` ve `account_statement` beklenen değerleri döndürür.

Yeni bir migration referans veriyi (yetkiler, roller, modüller, belge türleri, vardiya türleri, resmi tatiller)
değiştirirse 4. denetim kırmızı olur. O zaman `seed.sql`'deki referans bloğunu yeniden üretin:

```bash
node seed/verify-pglite.mjs --write-reference
```

## Tarih kuralı

Tarihler sabit yazılmaz; seed'in çalıştığı güne (Türkiye saatiyle "bugün") göre yazılır:

| SQL (`seed.sql`) | JS (`fixtures.mjs`) | Anlamı |
|---|---|---|
| `pg_temp.d(n)` | `addDays(n)` | bugün + n gün |
| `pg_temp.ts(n, 'SS:DD')` | `addDays(n)` + saat | o gün, o saatte (TR) |
| `pg_temp.ago(dk)` | — | şu andan dk dakika önce |
| `pg_temp.py(k)`, `pg_temp.pm(k)` | `period(k)` | bu aydan k ay sonraki ayın yılı ve ayı (geçen ay: k = −1) |

Bu sayede "sağlık raporu 150 gün sonra bitiyor (uyarı çıkar)", "görev 31 gün önce tamamlandı (listede görünmez)",
"son 7 günde yüklenen belge" gibi durumlar her gün aynı kalır. Testler tarihi `addDays()` / `period()` /
`fmtDate()` ile hesaplar. Seed ile test **aynı gün** koşmalıdır.

Dakika hassasiyetindeki kayıtlar (`ago`) seed anına bağlıdır:
- Açık devriye turu: seed'den 15 dk önce başladı. Son okutmadan 1 saat sonra kendiliğinden kapanır.
- Personelin kendi ziyaretçi kayıtları: 10 ve 31 dk önce. Silme düğmesi 30 dk içinde görünür.

Bu kayıtlara bakan testler seed'den hemen sonra koşmalıdır.

## Ne yüklenir

### Hesaplar (ortak parola: `fixtures.PASSWORD`)

| Kullanıcı adı | Tür | Rol / kapsam | Girişte açılan |
|---|---|---|---|
| `test_admin` | merkez | Süper Yönetici | `/merkez` |
| `test_kisitli` | merkez | özel rol "Kısıtlı Merkez (Test)": `organizations.read`, `projects.read`, `personnel.read`, `tasks.read`; kişiye özel izin `audit.read` | `/merkez` |
| `test_musteri` | müşteri (Anadolu Yapı) | Firma Yöneticisi; Alfa ve Beta projeleri | `/panel` |
| `test_musteri_dar` | müşteri (Boğaziçi) | özel rol "Firma Dar (Test)"; yalnızca Delta. Üyelik istisnası `personnel.read`'i engeller, geriye `projects.read` ve `messages.use` kalır | `/panel` |
| `test_personel` | personel (Ahmet Yılmaz) | Alfa'da aktif atama, güvenlik hattı (ziyaretçi defteri açık) | `/gorevlerim` |
| `test_personel_ilk` | personel (Ayşe Demir) | Beta, temizlik hattı (ziyaretçi defteri yok). İlk girişte parola değiştirmek zorunda | `/hesabim?ilk=1` |
| `test_pasif` | müşteri | kısıtlı hesap (`is_active = false`) ve Auth'ta yasaklı. Uygulama hesabı kısıtlarken böyle yapar. Giriş "Kullanıcı adı veya parola hatalı." ile reddedilir | — |

Hesaplar Supabase'in SQL kalıbıyla açılır. `auth.users` satırında parola `crypt(parola, gen_salt('bf'))` ile tutulur, `email_confirmed_at` doludur, `aud` ve `role` `authenticated`'dır. Her hesabın bir `email` kimliği (`auth.identities`) vardır; `provider_id` kullanıcı kimliğidir. E-posta `{kullanıcı adı}@portal.opsuyon.com` biçimindedir.

`profiles` satırları uygulama kodunun eklediği sütunlarla yazılır (`users.ts` ve `personnel-accounts.ts`).

### Firmalar ve projeler

- **Anadolu Yapı** (aktif, logolu)
  - Alfa: Güvenlik, sözleşme 30 gün sonra bitiyor
  - Beta: Temizlik
  - Gama: Danışma, kapalı
- **Boğaziçi Tesis Yönetimi** (aktif)
  - Delta: Güvenlik, sözleşme 61 gün sonra bitiyor (yaklaşan sözleşme kutusuna girmez)
  - Zeta: pasif hizmet alanı Kurumsal Tedarik
- **Çamlıca Lojistik** (askıda)
  - Epsilon: duraklatıldı
- **Ege Danışmanlık** (arşiv)
- **Fırat Enerji** (aktif, projesiz, hareketsiz)

### Modüller

| Modül | İçerik |
|---|---|
| Personel | 11 kişi: aktif, pasif, ayrılmış, firmasız, gelecekte başlayan atama, geçmiş ataması olan. TC kimlik ve IBAN bilgisi 3 kişide var. |
| Özlük ve belgeler | 40 belge. Ahmet'in 10 zorunlu evrakının hepsi var (yeşil); Mehmet'in 3'ü var; Ayşe'nin hiç yok (kırmızı). Eğitim, kıyafet, savunma ve ihtar belgeleri; PDF ve XLSX bordro; puantaj; gece ve gündüz denetimleri (`metadata.inspection_*`); risk analizi; cari ekstre; fatura. 2 belge müşteriden gizli, 2 belge son 7 günde yüklendi. |
| Süre uyarıları | 4 uyarı: sağlık raporu 150 gün sonra, bugün ve 100 gün sonra bitiyor; güvenlik kimliği 10 gün önce bitti. 215 gün sonra biten uyarı vermez; ayrılan personel dışarıda kalır. Admin bir uyarıyı bugün kapattı. |
| İş Planlama | 12 saha görevi ve 3 merkez görevi. Her durumdan görev var: bekleyen, tarihsiz, sorunlu, kabul edilmiş, "bitirdim" denmiş, yeni tamamlanmış, 31 gün önce tamamlanmış, iptal. Görevlerin 3 dosyası ve 33 olay kaydı var. |
| Puantaj, vardiya, izin | Bu ay ve geçen ayın puantajı. 7 günlük vardiya planı. 3 izin bakiyesi (biri eksi). 7 izin kaydı: yıllık, babalık, raporlu, mazeret, ücretsiz; geçmiş ve gelecek. |
| İçe aktarma | 3 kayıt: tamamlandı, başarısız, işleniyor. |
| Cari hesap | Firma bazlı 8 hareket; bakiyeler +3.000, −1.000, 0, +1.500. İlk faturanın dosyası var. Proje bazlı Excel ekstresi: güncel ve önceki. Eski fatura ve ödeme tablolarında da kayıt var. |
| Bordro | Ücret tanımları ve avanslar. Alfa'nın geçen ayı onaylı (kilitli), bu ayı taslak; Beta'nın geçen ayı taslak. Maaş hesaplama ekranları uygulamada kapalı; tablolar API için dolu. |
| Teklifler | 6 teklif: 2 kabul, 1 red (eksi kâr, hazırlayan hesap silinmiş), 2 taslak (biri karşılaştırmasız), 1 gönderildi. Yeni teklif numarası `OPS-<yıl>-0007` olur. |
| Mesajlar | 3 konu (biri kapalı), 7 mesaj. Admin, müşteri ve dar müşterinin her birinde 1 okunmamış konu var. |
| Devriye | 2 projede PIN ve başlat/bitir etiketi. 5 nokta artı 1 pasif nokta. 4 tur: bitti, zaman aşımı (2 nokta atlandı), açık, bitti. 13 okutma. |
| Ziyaretçi | 10 kayıt: içeride, onay bekliyor, reddedildi, çıktı; bekleyen ve teslim edilmiş kargo; personelin kendi kayıtları. |
| Formlar | 4 şablon (biri pasif). |
| İletişim talepleri | 3 talep: yeni, okundu, yanıtlandı. |
| İşlem geçmişi | Sabit 8 kayıt: kullanıcının yaptığı, hesapsız işlem (`actor_note`), sistem, silinmiş hesap ve 5'ten fazla alanı değişen güncelleme. |

Referans tablolar silinmez; migration'ların son hâline geri getirilir. Testler bunları değiştirmiş olabilir (ör. bir modülü kapatmış, rol yetkisi düzenlemiş). Bu tablolar: hizmet alanları, yetkiler, sistem rolleri ve yetkileri, belge türleri, müşteri modülleri, vardiya türleri, resmi tatiller, teklif varsayılanları.

## Bilinen boşluklar

- **İzin talebi / onay akışı yok:** veritabanında izin talebi tablosu ya da onay durumu yoktur. İzinler yalnızca kayıt (`leave_records`) ve bakiye (`leave_balances`) olarak tutulur; seed bunları doldurur.
- **Eğitim, denetim, risk analizi, savunma, sözleşme** ayrı tablolar değildir. Hepsi `documents` tablosunda belge türü (`category_code`) olarak tutulur.
- **`payroll_templates` boş bırakıldı:** uygulamadaki hazır şablon kullanılır. Maaş hesaplama ekranları zaten kapalıdır (`PAYROLL_CALC_ENABLED = false`).
- **`patrol_pin_failures` boş bırakıldı:** hatalı PIN denemesi testte üretilir. Seed'de olsaydı kilit sayacı testleri etkilerdi.
- **`contact_messages.ip_hash` boş bırakıldı:** ham IP özeti gerçek veriye benzemesin diye.
- **Storage yer tutucuları:** belgelerin `size_bytes` alanı sabittir (PDF 2048, XLSX 6144, PNG 1024). Yüklenen dosyanın gerçek boyutu farklıdır; arayüzde görünen boyut veritabanındaki değerdir.
