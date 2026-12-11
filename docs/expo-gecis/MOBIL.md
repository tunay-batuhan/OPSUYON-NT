# Telefon uygulaması (iOS / Android) durumu

Kapsam: **merkez, müşteri ve personel** hesapları. 2026-12-05'te yalnız merkez vardı; aynı gün App Store'un
"tek şirketin iç uygulaması" reddine (3.2) karşı müşteri hesapları açıldı. 2026-12-08'den (1.1) itibaren personel de
girer: portal (Görevlerim, Ziyaretçi defteri, Hesabım) telefonda web'dekiyle aynı. Telefonda tanıtım sitesi ve
`/d/[kod]` (QR okutma sayfası) yoktur; bu adresler giriş ekranına yönlenir.

Hedef (2026-12-08, kullanıcı kararı): web 13f4c59'da dondu; telefon web ile birebir aynı ve hatasız olana kadar yeni
özellik eklenmez, yalnız hata düzeltilir.

## Mimari

- Ekranlar `uygulama/src/app`, veri Next.js sunucusundaki aynı loader'lardan: `/api/v1/veri/<ad>`; işlemler aynı
  server action'lar: `/api/v1/eylem/<ad>`. Oturum çerezi telefonda da çalışır (React Native fetch çerezi saklar).
- Sunucu adresi: `EXPO_PUBLIC_API_URL` (geliştirmede `http://localhost:3400`, mağaza derlemesinde `https://opsuyon.com`).
- Dosya / yazdırma / pano: `uygulama/src/lib/dosya.ts`
  - `dosyaSec` sistem dosya seçicisi; `operasyon/dosya.tsx` `telefondaSec` görsel alanlarda "Fotoğraf çek / Galeriden
    seç / Dosya seç" sorar.
  - `dosyaAc` / `dosyaGoster`: `/api/...` dosyası oturum çereziyle indirilir, sistemin önizleme/paylaşma sayfası açılır
    (Safari'de çerez olmadığı için doğrudan bağlantı 401 verirdi). `DisLink` `/api/` adreslerinde bunu kullanır.
  - `yazdir` (expo-print), `kopyala` (expo-clipboard). Devriye QR etiketleri A4 yatay basılır (`etiketHtml`).
- İzin metinleri (kamera, fotoğraflar): `uygulama/app.json` → `expo-image-picker` eklentisi.
- **`EXPO_PUBLIC_USE_RN_FETCH=1` zorunlu** (`eas.json` ve geliştirme Metro'su). Expo SDK 58 genel `fetch`'i
  expo/fetch ile değiştirir; onun FormData çevirisi React Native'in `{ uri, name, type }` dosya parçasını tanımaz
  ("Unsupported FormDataPart implementation") ve telefondaki **bütün dosya yüklemeleri** bozulur. Bayrak RN'nin kendi
  fetch'ini bırakır; oturum çerezi iOS'ta ve Android'de bununla da çalışır.
- Menü: `kabuk` verisi `webOnly` menü öğelerini çıkarır; 1.1 ve sonrası `?tam=1` ile ister (`(app)/_layout.tsx`).
  Böylece mağazadaki eski sürüm, kendisinde olmayan ekranların (Kayıp ve Buluntu, Demirbaş, Acil Durum) menüsünü görmez.

## Telefona özel düzeltmeler (2026-12-05)

| Sorun | Düzeltme |
|---|---|
| Sekme şeridi ekranı kaplıyordu (52 ekran) | `components/tabs.tsx`: yatay ScrollView büyümez; seçili sekmeye kaydırılır |
| Tablolarda sözcükler harf harf kırılıyordu | `components/table.tsx`: sütun en az 150 px, tablo yatay kayar, başlık/satır hizalı |
| "FIRMA", "BITIŞ" (iOS Türkçe büyük harf bilmez) | tablo başlıkları ve `UstMetin` Türkçe kuralla büyütür |
| Süzgeç kutuları düzensiz | `filter-bar.tsx`: telefonda listeler iki sütun, arama/tarih/Filtrele tam satır, ok simgesi |
| Satırdaki açılır liste kartın dışına taşıyordu | `inputClsOto` (`cn` sınıf birleştirmez; `w-full` `w-auto`'yu eziyordu) |
| Form simgeleri üstte duruyordu | `components/icon.tsx`: `absolute … my-auto` simgeler telefonda ortalanır |
| Alt çubuk rozetleri simgeyi örtüyordu | `notification-bell.tsx` rozet konumu |
| Klavye alanları örtüyordu / ilk dokunuş kayboluyordu | `app-shell.tsx`, `dialog.tsx` |
| Tarih alanı düz metin kutusuydu | `forms/form.tsx`: takvim düğmesi (Modal içinde mevcut `Calendar`) |
| Yükleme kutuları telefonda çalışmıyordu | cari, dönem belgesi, belge yükle, personel evrakı, firma logosu, iş planlama, izin/form evrakı |
| Excel aktarımı telefonda hata verirdi | `aktar-sihirbazi.tsx`: `FormData.set` yok → `append` |
| İşlem hataları telefonda görünmüyordu | `operasyon/ortak.tsx` `useEylem`: `Alert` |

## Denetim

iOS simülatöründe (iPhone 17, Expo Go) 67 merkez adresi ekran görüntüsüyle tarandı; çökme / "Bu sayfa yüklenemedi"
yok. Tasarım gereği yönlenenler: `/bordrolar/{maas,avans,ucretler,sablon}` (maaş hesaplama bayrağı kapalı),
`/devriye/pinler` → noktalar, `/faturalar` ve `/cari-hesap/faturalar` → cari hesap, `/personel` ve `/projeler` → merkez.

Android öykünücüsünde (Pixel 7, Android 15, Expo Go 58.0.6) 29 ekran ve 9 akış denendi: yan menü, tablo yatay
kaydırma, süzgeç seçimi, takvim, klavye, PDF açma (paylaşma sayfası), dosya seçici, QR etiket yazdırma, çıkış —
hepsi çalışıyor. Bu turda düzeltilenler:

| Sorun | Düzeltme |
|---|---|
| Düğme grubu olan sütun yan sütunun üstüne taşıyordu; son düğmeye kaydırılamıyordu | `table.tsx`: sütun, içeriği en geniş hücre kadar (150–320 px) |
| Metin kutusunda "İ"nin noktası çıkmıyordu (Android) | `control` / `inputCls`: `py-0` (Android'in kendi iç boşluğu yazıyı kırpıyordu) |
| Etiket sayfasında "DEVRIYE" | etiket metni Türkçe kuralla büyütülür |
| Roller matrisi sütunları kayıyordu | satır başlığı telefonda tablo hücresi |
| Parola göz simgesi / takvim düğmesi üstte | `form.tsx`: telefonda kutu boyunca uzayan düğme |
| Paylaşılan dosya adı "1796…-is-sozlesmesi.pdf" | her açılan dosya kendi klasöründe, asıl adıyla |
| Belge yüklemede kamera yoktu | `dosyaSec` görsel kabul eden her alanda "Fotoğraf çek / Galeriden seç / Dosya seç" sorar |

## 1.1 tur denetimi (2026-12-08)

Yeni ekranlar: Kayıp ve Buluntu (liste, kayıt, fotoğraf, teslim, tutanak PDF), Demirbaş ve Varlık (liste, kayıt,
zimmet tutanağı), Acil Durum ve Tahliye (belge listesi, belge ekle), personel kartında Ayrılış tarihi/açıklaması.

- iOS (iPhone 17, Expo Go): merkez 75 adres, müşteri 38 adres, personel portalı 4 adres ekran görüntüsüyle tarandı.
  Beklenen 404'ler: `/devriye/noktalar/yazdir` (proje gerekir), müşteride `/projeler*` (yalnız merkez), `/vardiya`
  (modül kapalıysa), `/demirbas/ekle` (yönetme yetkisi yoksa). `/bordrolarim` → Görevlerim (personel bordro görmez).
- Akışlar (iOS): kayıp eşya + galeriden fotoğraf + teslim + tutanak, demirbaş + zimmet, acil durum belgesi yükleme,
  personel görev kabul, ziyaretçi kaydı.
- Android (Pixel 7, Expo Go): giriş/oturum (RN fetch), yeni ekranlar, personel kartı, ziyaretçiler, profil.
- Düzeltilenler: ziyaretçi defterinde "Sakin onayı bekleyen" satırı telefonda alt alta kırılır; Android'de klavye açıkken
  alt sekme çubuğu gizlenir (`lib/klavye.ts`); personel portalında klavye alanı örtmez (`portal-shell.tsx`).

## App Store (iOS)

- Apple ekibi 9C799TVH4P (bireysel hesap, satıcı adı VOYAFI DIGITAL LTD), bundle id `com.opsuyon.app`.
- EAS projesi `@jetsims-team/opsuyon`; sürüm numarası EAS'ta tutulur (`appVersionSource: remote`, `autoIncrement`).
  Mağaza derlemesi `EXPO_PUBLIC_API_URL=https://opsuyon.com` ile (`uygulama/eas.json`).
- İmza: Voyafi ile ortak dağıtım sertifikası (EAS'ta). İlk derleme etkileşimli onay ister; sonrakiler
  `eas build -p ios --profile production --non-interactive` ile gider (ASC API anahtarı ortam değişkenleriyle).
- Mağaza metinleri ve ekran görüntüsü: `uygulama/magaza/ios/` (fastlane deliver biçimi, yalnız Türkçe, yalnız Türkiye).
- Elle yapılanlar (API desteklemiyor): uygulama kaydını App Store Connect'te açmak, Uygulama Gizliliği etiketleri.
- İnceleme hesabı: canlıda "Apple İnceleme" merkez rolü, bütün modüller salt okuma (kullanıcı kararı).
- App Store kaydı: Apple ID 6843364903, yalnız Türkiye, ücretsiz, onaylanınca otomatik yayın. Gizlilik etiketleri: ad,
  telefon, mesajlar, fotoğraf, diğer içerik, kullanıcı kimliği (uygulama işlevi, kimliğe bağlı, izleme yok).
- Yükleme: `eas submit` API anahtarını etkileşimsiz kuramıyor; IPA `fastlane pilot upload --api_key_path …` ile yüklenir.

### İlk ret (2026-12-06): 2.1.0 — girişte çökme

- Apple: "The app crashed after the initial launch" (otomatik mesaj, çökme kaydı ekli değil).
- Neden: düğmelerdeki yükleme simgesi (`Loader2` + `animate-spin`). react-native-css bu sınıfı Reanimated CSS
  animasyonuna çevirir; animasyon doğrudan SVG simgeye uygulanınca mağaza derlemesinde
  `[Reanimated] No interpolator factory found for property: transform` hatası çıkar ve uygulama kapanır. Expo Go'da
  görünmez. "Giriş yap"a basıldığı anda olur.
- Düzeltme: `components/icon.tsx` telefonda `animate-spin`'i simgeden alır, simgeyi Reanimated ile dönen bir
  `Animated.View` içinde çizer. Kullanıcı adı kutusunda otomatik büyük harf / düzeltme kapatıldı (`form.tsx`).
- Ders: mağazaya göndermeden önce **Release derlemesi** denenmeli, Expo Go yetmez. Yerelde:
  `npx expo prebuild -p ios --no-install && cd ios && pod install && xcodebuild … -configuration Release -sdk iphonesimulator`.
  Sonra `ios/` silinir ve `package.json` geri alınır (prebuild betikleri değiştirir; `ios/` kalırsa EAS onu kullanır).

## Google Play (Android)

- Voyafi kurumsal geliştirici hesabı (5565473091657549010), uygulama kimliği 4972092618431383288, paket `com.opsuyon.app`.
  Kurumsal hesap olduğu için 12 test kullanıcısı / 14 gün kuralı yok; doğrudan üretim kanalı.
- Derleme: `eas build -p android --profile production` (ilk derlemede EAS anahtar deposu oluşturuldu; Play Uygulama
  İmzalama açık, EAS anahtarı yükleme anahtarı). Mikrofon izni Android'de engelli (`blockedPermissions`), uygulama yalnız
  fotoğraf çeker.
- Mağaza görselleri: `uygulama/magaza/android/gorseller/` (512 simge, 1024×500 öne çıkan görsel, 4 telefon görüntüsü
  1080×1920; öykünücüde test veritabanıyla çekildi, çerçeve/başlık sharp ile).
- Her şey Play Console arayüzünden yapıldı: Voyafi'nin paylaşılan `fastlane` servis hesabına OPSUYON yetkisi verilmedi
  (kullanıcı kararı: Voyafi ayarlarına dokunulmaz). Tarayıcı uzantı modunda dosya seçici kapalı olduğundan dosyalar
  yerel bir sunucudan `fetch` + `DataTransfer` ile yüklendi.
- Beyanlar: reklam yok, reklam kimliği yok, hedef yaş 18+, IARC "Diğer" (kullanıcı etkileşimi: yalnız davetli hesaplar),
  veri güvenliği iOS etiketleriyle aynı (ad, telefon, kullanıcı kimliği, mesajlar, fotoğraf, dosyalar; paylaşım yok,
  aktarımda şifreli; hesaplar kurum tarafından açılır). Oturum açma bilgisi: `apple.inceleme` (salt okuma).
- Dağıtım: yalnız Türkiye, ücretsiz, yönetilen yayınlama kapalı (onaylanınca yayına girer). 1.0.0 (versionCode 2)
  2026-12-05'te incelemeye gönderildi.

## Android 1.1 (2026-12-11)

- Odaklanan metin kutusu yatay iç boşluğunu kaybediyordu (yazı sol kenara yapışık, aranabilir seçimde büyütecin
  üstüne biniyordu). Kaynak `focus:ring-2`: Android'de halka gelince TextInput dolgusu siliniyor. Halka artık yalnız
  web'de (`ui.tsx` `focusRing`); telefonda odak kenar rengiyle belli. Öykünücüde form, aranabilir seçim ve süzgeç denendi.
- Fotoğraf yükleme (RN fetch, imzalı adrese FormData) öykünücüde denendi: Kayıp ve Buluntu kaydı galeriden fotoğrafla
  eklendi. Görev dosyası, belge ve personel evrakı aynı yolu kullanır.

## Açık işler

- Release derlemesi mağazaya göndermeden önce denenir (iOS: `simulator` profili; Android: `apk` profili, öykünücüye
  `adb install`).
- Gerçek cihazda: kamera ile çekip yükleme, yazdırma kâğıt boyu (Android önizlemesi Letter ile açılıyor, A4 seçilmeli).
- Mağaza notları: inceleme notu ve tanıtım metni personel hesaplarını da anmalı.
- Sayfa değişince listenin başına kaydırma (`capaya`, teklif adımları) telefonda yok; küçük kolaylık.
- Eğitimler listesinde pasif hizmet kolu ham kodla görünüyor ("kurumsal_tedarik"); web'de de aynı (veri).
