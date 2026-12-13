# Telefon sürümünü bekleyen değişiklikler

Web değişiklikleri hemen canlıya alınır. Telefon (iOS / Android) sürümleri toplu çıkar. Bu dosya, son mağaza
sürümünden sonra telefona da yapılmış ama henüz mağazaya gönderilmemiş değişiklikleri ve nasıl test edileceklerini
listeler. Telefon sürümü mağazaya gönderilince bu liste temizlenir.

**Mağazadaki son sürümler:** iOS 1.0.0 build 6 (2026-12-09'da incelemeye gönderildi) · Android 1.0.0 versionCode 4
(2026-12-11'de incelemeye gönderildi).

## 1. Belge silme: yetkisi olan her ekranda (2026-12-11) · iOS + Android

Belge yöneten merkez kullanıcısı (rolünde "Belgeleri yönet" yetkisi) belgeyi listelendiği her ekrandan silebilir.
Her silmede "… silinsin mi? Bu işlem geri alınamaz." onayı çıkar. Yetkisi olmayan merkez kullanıcısı ve müşteri
düğmeyi görmez.

Test (merkez hesabıyla, yetkili ve yetkisiz iki hesapla):
- Personel › bir personel › Evraklar: her belgede "Sil" var; silince grup "Yüklenmemiş" olur, sayı azalır.
- Personel › Özlük Evrakları › bir personel: her belgede "Sil".
- Eğitimler › bir personel: her eğitim belgesinde "Sil".
- Savunmalar ve İhtarlar, Yıllık İzinler, Kıyafet ve Ekipman: personel adına dokunup açılan belgelerde "Sil".
- Projeler › bir proje › Belgeler: çöp kutusu artık onay soruyor (önceden sormadan siliyordu).
- Silinen belge yerine "Evrak ekle" ile yenisi yüklenebiliyor.
- Yetkisiz merkez hesabında ve müşteri hesabında bu ekranlarda "Sil" görünmüyor.

## 2. Metin kutusu odak görünümü (2026-12-11) · yalnız iOS

Odaklanan metin kutusunun çevresindeki mavi halka kaldırıldı (Android'de yazıyı kenara yapıştırıyordu); odak artık
kenar rengiyle belli. Android versionCode 4'te var, iOS'ta build 6'dan sonraki sürümle gelecek.

Test: herhangi bir formda kutuya dokunun: kenar maviye döner, yazı soldan boşluklu başlar; aranabilir seçimde yazı
büyütecin üstüne binmez.

## 3. İzin Yönetimi: yıl aralığı, silme onayı, takvimde yıl geçişi (2026-12-13) · iOS + Android

Bakiye hesabı sunucuda (web canlıya alınınca telefonda da hemen geçerli): işe girişten bu yana her yıl kazanılan hak
birikir (2023 girişte 3 yıl), 50 / 18 yaş kuralında hakkın doğduğu yıldönümündeki yaş esas (yıl dolduğunda
50 yaşındaysa 20 gün), geçmiş yıla girilen / silinen izin bu yılın kalanına hemen yansır; Proje › İzinler'de kalan artık girilen
izinleri de düşer. Telefon sürümünü bekleyenler yalnız şu ekran değişiklikleri:
- İzin Yönetimi'nde tek "Yıl" yerine "Yıldan" ve "Yıla" (kayıtlar aralıkta, bakiye ve kalan aralığın son yılına göre).
- İzin kaydını silerken onay penceresi (kişi, tür, tarih, gün; "Silinen günler bakiyeye geri eklenir").
- Takvimde ay oklarının yanında "önceki yıl / sonraki yıl" çift okları (geçmiş yıl izni girmek için).

Test (merkez hesabıyla):
- İzin Yönetimi › Yıldan 2025, Yıla 2026 › Uygula: başlık "2025–2026 izin kayıtları", her iki yılın izinleri listede.
- İzin evrakı ekle › İzin başlangıç takvimi › çift okla 2025'e gidin, bir gün seçin, yıllık izin kaydedin: İzin
  kayıtlarında o kişinin bu yılki kalan izni o kadar azalır.
- Kaydın çöp kutusu: onay penceresi çıkar; "Vazgeç" bir şey yapmaz, "Sil" kaydı siler ve kalan izin geri artar.

## 4. Evrak durumu tüm türler; izin formunda hafta tatili önce (2026-12-13) · iOS + Android

- Personel › Evrak ekle › personel seçilince "Evrak durumu" yalnız 10 zorunlu özlük türünü değil, Kategori
  listesindeki TÜM türleri gösterir (zorunlu eksik kırmızı "Yüklenmemiş", isteğe bağlı eksik gri "Yok").
- İzin evrakı ekle: "Hafta tatili" artık Gün ve tarihlerden önce. Tarihler elle (aralık) seçildikten sonra hafta tatili
  değişince gün sayısı kendiliğinden yeniden hesaplanır (önceden yalnız uyarı çıkıyordu).

Test (merkez hesabıyla):
- Evrak ekle › bir personel seçin: başlıkta "zorunlu x / y · toplam a / b tür yüklü", listede tüm kategoriler.
- İzin evrakı ekle › Yıllık izin › Tarihleri elle değiştir › 2–15 Kasım seçin: Pazar tatilde 12 gün; hafta tatilini
  "Cumartesi ve Pazar" yapın: Gün kutusu 10 olur.
- (aynı gün, ek) İzin evrakı ekle: tarih girişi tek aralık seçici ("İzin tarihleri": başlangıç–son gün). Ayrı "İzin
  başlangıç" ve "Tarihleri elle değiştir" kalktı; Gün aralıktan, İşe dönüş son günden kendiliğinden dolar (ikisi de
  düzeltilebilir). Test: Yıllık izin › 2–15 Kasım seçin: Gün 12, İşe dönüş 16.11; hafta tatili "Cumartesi ve Pazar" → 10.
- (aynı gün, ek; Kadir Bey isteği) İzin Yönetimi ve Proje › İzinler bakiye tabloları üç sütun: "Hak edilen toplam",
  "Kullanılan izin toplamı", "Kalan izin süresi" (Devreden sütunu yok; toplamlar işe girişten bu yana). İzin
  Yönetimi'nde Kullanılan altında "İzin kayıtları →": o kişinin işe giriş yılından bu yana tüm izinleri (başlıkta adı,
  sağda "Tüm personel"). Test: geçmiş yıl izni olan personelde ör. 60 / 23 / 37; bağlantıya dokununca yalnız onun
  kayıtları gelir.
- (aynı gün, ek) İzin kayıtları tablosunda "Kalan izin" sütunu kaldırıldı (her satırda aynı sayı kafa karıştırıyordu;
  kalan izin alttaki bakiye tablosunda). Test: İzin Yönetimi kayıt tablosu sütunları: Personel, Kategori, Başlangıç,
  Son tarih, İşe dönüş, Süre, Evrak.
- (2026-12-13) Müşteri "Yıllık İzinler" listesi ve personel kartı artık İzin Yönetimi ile aynı toplamı gösterir
  (işe girişten bu yana hak edilen / kullanılan / kalan; önceden yalnız bu yılın devreden + bu yıl kullanılanı: ör. 17 / 15).
  Sayılar sunucudan geldiği için mobilde web canlıya alınınca hemen düzelir; store sürümü yalnızca personel kartı
  başlığı için ("Yıllık İzin 2026" → "Yıllık İzin", açıklamada "işe girişten bu yana toplam"). Test: müşteri hesabıyla
  Personel → Yıllık İzinler'de bir kişinin Hak edilen / Kullanılan / Kalan'ı, merkezde İzin Yönetimi bakiye tablosuyla aynı.
- (2026-12-13) Personel hesabı: geçici parola elle yazılabilir (Hesap aç / Parolayı sıfırla; boşsa otomatik).
  Yeni: **Panel hesabı (özel yetkiler)** kartı (uygulama/src/components/projeler/panel-hesabi.tsx; müşteri
  personel/[id] ve merkez personel kartı). Personele kind=customer panel hesabı açılır, rolü customer_custom (yetkisiz),
  seçilen yetkiler member_permission_overrides'a yazılır; yalnız personelin projesi. İlk girişte /profil'e yönlenir ve
  "Geçici parolayla giriş yaptınız" uyarısı çıkar (mobil profil.tsx'te de). Sunucu tarafı web canlıya alınınca mobilde de
  geçerli (menü yetkiye göre süzülür); store sürümü gereken: personel kartındaki parola kutusu ve Panel hesabı kartı,
  profildeki uyarı. Test: merkez ya da Firma Yöneticisi → personel kartı → Panel hesabı → yalnız "Ziyaretçi" işaretle →
  aç → o hesapla gir: parola değiştir, menüde yalnız Ana Sayfa + Ziyaretçi Takip.
