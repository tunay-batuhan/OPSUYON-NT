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
