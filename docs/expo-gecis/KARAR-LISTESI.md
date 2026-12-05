# Karar listesi: bugünkü web'de hatalı görünen davranışlar

Testler bugünkü davranışı **olduğu gibi** kayıt altına alıyor. Yeni panel de varsayılan olarak aynısını yapacak.
Aşağıdakiler hata gibi duruyor; her biri için "aynen kalsın" ya da "düzeltilsin" kararı gerekiyor.
"Düzeltilsin" denenler hem eski panelde hem yenide düzeltilir, ilgili test güncellenir.

| # | Ekran | Bugünkü davranış | Öneri |
|---|---|---|---|
| 1 | Merkez › Kullanıcılar arama | Aranan kelimedeki `_` siliniyor; alt çizgili kullanıcı adı (ör. `ahmet_y`) aranınca bulunmuyor | Düzelt |
| 2 | Ziyaretçi defteri (personel ve müşteri) | Çıkış, onay, kargo teslim, silme sonrası başarı mesajı hiç görünmüyor (yalnızca hatalar görünüyor) | Düzelt |
| 3 | İş Planlama görev düzenleme | "Görev güncellendi" mesajı, sayfa hemen yönlendiği için görünmeden kayboluyor | Düzelt |
| 4 | Teklif oranları / Teklif ayarları | Oran alanındaki hata (örn. %100'ü aşan değer) alanın altında yazmıyor; ayarlarda hiçbir uyarı yok, kayıt sessizce yapılmıyor | Düzelt |
| 5 | Proje › Puantaj / İzinler | Adrese `?ay=13` gibi geçersiz değer yazılınca başlıkta "undefined" çıkıyor | Düzelt |
| 6 | Proje › Belgeler | Satırdaki çöp kutusu onay sormadan siliyor; diğer ekranlarda onay soruluyor | Düzelt (onay sor) |
| 7 | Merkez › Projeler | "Süresi dolmuş" filtresi varsayılan "Aktif" durumla birleşince hiç sonuç vermiyor | Düzelt |
| 8 | Menü: Bordrolar / Puantaj | Yalnız `documents.manage` yetkisi olan merkez kullanıcısına menüde görünüyor ama açınca 404 | Düzelt (menüde gizle) |
| 9 | Teklifler listesi | Var olmayan sayfa numarası (`?sayfa=99`) boş liste gösteriyor; diğer listeler son sayfaya gidiyor | Düzelt |
| 10 | Müşteri paneli ana sayfa | Mesajlar modülü kapalı olsa da mesaj kutuları görünüyor | Düzelt |
| 11 | Giriş | Panelden kısıtlanmış hesap "Kullanıcı adı veya parola hatalı." görüyor, "Hesabınız kısıtlanmıştır" değil | Karar sizde |
| 12 | Çıkış | Bir cihazdan çıkış, kullanıcının **tüm** cihazlardaki oturumlarını kapatıyor | Karar sizde (mobil gelince önemli) |
| 13 | Giriş sonrası | Oturumsuz kullanıcı korumalı bir adrese gelirse tanıtım ana sayfasına atılıyor; giriş sonrası istediği sayfaya değil kendi ana sayfasına gidiyor | Mobil bildirimlerden açılan bağlantılar için "dönüş adresi" eklenmeli |
| 14 | Bazı durumlar yalnızca renkle gösteriliyor | Eksi izin bakiyesi, rozet renkleri, son satır vurgusu: ekran okuyucu ve testler göremiyor | Yeni panelde metin/etiket de eklensin |
| 15 | Merkez › Firmalar (ve Kullanıcılar, İletişim talepleri, İşlem geçmişi) | Var olmayan sayfa numarası (`?sayfa=5`) son sayfaya değil 1. sayfaya gidiyor (kod yorumu "son sayfaya" diyor). Test: MRK-18 | Düzelt |
| 16 | Devriye raporu | Var olmayan sayfa numarası (`?sayfa=99`) "Bu sayfa yüklenemedi" hata ekranı gösteriyor. Test: DEV-17 | Düzelt (son sayfaya git) |
| 17 | Firma logosu adresi (`/api/firma-logo/[id]`) | Route'un koyduğu sıkı güvenlik başlığı (`default-src 'none'`) `next.config.ts`'teki genel başlıkla eziliyor. Test: API-T8 | Düzelt (güvenlik) |
| 18 | Excel içe aktarma (`/api/imports`) | 10 MB'tan büyük dosyada "Dosya 10 MB'tan büyük olamaz." yerine sunucu hatası (500); proxy 10 MB'ta gövdeyi kesiyor. Test: API-T9 | Düzelt |
| 19 | Devriye QR (`/d/[kod]`) "Devriyeyi bitir" | Tur bitince telefon anahtarı çerezi (`opsuyon_devriye`, Path=/) silinmiyor: `tourEnd` aynı adlı çerezi iki yol için siler, Next aynı adlı silmelerden yalnız sonuncusunu (Path=/d) gönderir. Telefon kapanmış tura bağlı kalır. Yeni panel çerezi siliyor. Test: GIR-60 (ve ona bağlı GIR-62) | **Düzeltildi (2026-12-04, kullanıcı onayı):** yalnız "/" yolu silinir; köprüdeki geçici çözüm kaldırıldı |
| 20 | Görevlerim (Kabul et / Sorun var / İşi bitirdim) ve Merkez › Yeni rol | Başarı mesajı ("Görevi kabul ettiniz.", "Rol oluşturuldu.") sunucu hızlı yanıt verince hiç görünmüyor: görev kartı başka gruba taşınınca yeniden kurulur, yeni rol sayfasına hemen geçilir ve mesaj kaybolur. Yavaş bağlantıda bir an görünür. Görevlerim'de yeni panel de aynı (PRT-14, PRT-16, PRT-18); rol mesajını yeni panel gösteriyor, eski panel hızlı sunucuda göstermiyor (MRK-203, MRK-208) | Düzelt (mesaj sayfa düzeyinde gösterilsin, kart taşınınca/sayfa değişince kalsın) |

Bu kararlar geçişi bekletmez: karar gelene kadar bugünkü davranış korunur.
