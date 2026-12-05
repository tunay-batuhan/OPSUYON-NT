import "server-only";
import type { Loader } from "./types";
import {
  loadIletisimTalebi, loadIletisimTalepleri, loadIslemGecmisi, loadMerkezAna, loadModuller, loadProjeEkle, loadProjeler,
  loadProjelerDuzen,
} from "./merkez-genel";
import { loadFirma, loadFirmaDuzen, loadFirmaEkle, loadFirmaHesaplar, loadFirmaProjeler, loadFirmalar, loadFirmalarSekme } from "./merkez-firmalar";
import {
  loadKullaniciDuzen, loadKullaniciErisim, loadKullaniciErisimVer, loadKullaniciHesap, loadKullaniciYetkiler, loadKullanicilar,
  loadKullanicilarSekme, loadMerkezKullaniciEkle, loadMusteriKullaniciEkle,
} from "./merkez-kullanicilar";
import {
  loadPersonelDuzen, loadPersonelEkle, loadPersonelEvrakEkle, loadPersonelEvraklar, loadPersonelGorevler, loadPersonelKarti,
  loadPersonelListesi, loadPersonelSekme,
} from "./merkez-personel";
import { loadMerkezPano } from "./merkez-pano";
import { loadMusteriEkranlari, loadRolDuzenle, loadRolListesi, loadYetkilerGenel } from "./merkez-yetkiler";

export * from "./merkez-genel";
export * from "./merkez-firmalar";
export * from "./merkez-kullanicilar";
export * from "./merkez-personel";
export * from "./merkez-yetkiler";
export * from "./merkez-pano";

/**
 * merkez ekranlarının loader'ları: anahtar = /api/v1/veri/<anahtar> (ör. "merkez/kullanicilar").
 *
 * Layout'lar (sekme çubuğu, başlık, bölüm erişim denetimi) ayrı anahtardadır: klasör adresi + "/_layout"
 * (Next'teki (sekme) gibi grup klasörleri adreste yer almaz). Ör. "merkez/kullanicilar/:id/_layout" →
 * src/app/(app)/merkez/kullanicilar/[id]/layout.tsx, "merkez/firmalar/_layout" → merkez/firmalar/(sekme)/layout.tsx.
 * Bir sayfanın tam görünümü = ilgili _layout verisi + sayfa verisi (eski panelde ikisi de aynı istekte çalışır).
 */
export const LOADERS: Record<string, Loader> = {
  // Ana sayfa ve eski adresler
  "merkez": loadMerkezAna,
  // ana sayfa panosu (eski panelde Dashboard bileşeni kendi okur; yeni panel bu anahtarı ayrıca çağırır)
  "merkez/_pano": loadMerkezPano,
  "merkez/moduller": loadModuller,

  // Firmalar
  "merkez/firmalar/_layout": loadFirmalarSekme,
  "merkez/firmalar": loadFirmalar,
  "merkez/firmalar/ekle": loadFirmaEkle,
  "merkez/firmalar/:id/_layout": loadFirmaDuzen,
  "merkez/firmalar/:id": loadFirma,
  "merkez/firmalar/:id/hesaplar": loadFirmaHesaplar,
  "merkez/firmalar/:id/projeler": loadFirmaProjeler,

  // İletişim talepleri (yalnız Süper Yönetici) ve işlem geçmişi
  "merkez/iletisim-talepleri": loadIletisimTalepleri,
  "merkez/iletisim-talepleri/:id": loadIletisimTalebi,
  "merkez/islem-gecmisi": loadIslemGecmisi,

  // Kullanıcılar & hesaplar
  "merkez/kullanicilar/_layout": loadKullanicilarSekme,
  "merkez/kullanicilar": loadKullanicilar,
  "merkez/kullanicilar/merkez-ekle": loadMerkezKullaniciEkle,
  "merkez/kullanicilar/musteri-ekle": loadMusteriKullaniciEkle,
  "merkez/kullanicilar/:id/_layout": loadKullaniciDuzen,
  "merkez/kullanicilar/:id": loadKullaniciHesap,
  "merkez/kullanicilar/:id/erisim": loadKullaniciErisim,
  "merkez/kullanicilar/:id/erisim-ver": loadKullaniciErisimVer,
  "merkez/kullanicilar/:id/yetkiler": loadKullaniciYetkiler,

  // Personel
  "merkez/personel/_layout": loadPersonelSekme,
  "merkez/personel": loadPersonelListesi,
  "merkez/personel/ekle": loadPersonelEkle,
  "merkez/personel/evrak-ekle": loadPersonelEvrakEkle,
  "merkez/personel/:id/_layout": loadPersonelDuzen,
  "merkez/personel/:id": loadPersonelKarti,
  "merkez/personel/:id/evraklar": loadPersonelEvraklar,
  "merkez/personel/:id/gorevler": loadPersonelGorevler,

  // Projeler (merkez listesi)
  "merkez/projeler/_layout": loadProjelerDuzen,
  "merkez/projeler": loadProjeler,
  "merkez/projeler/ekle": loadProjeEkle,

  // Roller ve yetkiler (bölüm başlığı/sekmeleri sabit; erişim denetimi her sayfada)
  "merkez/yetkiler": loadYetkilerGenel,
  "merkez/yetkiler/merkez-rolleri": () => loadRolListesi("staff"),
  "merkez/yetkiler/merkez-rolleri/:id": ({ params }) => loadRolDuzenle("staff", params[0]),
  "merkez/yetkiler/musteri-rolleri": () => loadRolListesi("customer"),
  "merkez/yetkiler/musteri-rolleri/:id": ({ params }) => loadRolDuzenle("customer", params[0]),
  "merkez/yetkiler/musteri-ekranlari": loadMusteriEkranlari,
};
