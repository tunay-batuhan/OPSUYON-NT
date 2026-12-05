# Telefon uygulaması (iOS / Android) durumu

Kapsam (2026-12-05 kararı): yalnız **merkez** kullanıcıları, merkezin gördüğü bütün ekranlar. Müşteri ve personel
hesapları web'i (opsuyon.com) kullanır; telefonda giriş yapmaya çalışınca oturum hemen kapatılır ve
"Telefon uygulaması merkez kullanıcıları içindir…" mesajı gösterilir. Telefonda tanıtım sitesi, portal ve `/d/[kod]`
yoktur; bu adresler giriş ekranına yönlenir.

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

## Açık işler

- Son tablo / form düzeltmeleri Android'de doğrulandı; iOS'ta yeniden bakılmalı (iki öykünücü aynı anda açılmaz).
- Gerçek cihazda: kamera ile çekip yükleme, yazdırma kâğıt boyu (Android önizlemesi Letter ile açılıyor, A4 seçilmeli).
- Sayfa değişince listenin başına kaydırma (`capaya`, teklif adımları) telefonda yok; küçük kolaylık.
- EAS derlemesi ve mağaza: Apple Developer ve Google Play hesapları gerekir (kullanıcıdan).
- Eğitimler listesinde pasif hizmet kolu ham kodla görünüyor ("kurumsal_tedarik"); web'de de aynı (veri).
