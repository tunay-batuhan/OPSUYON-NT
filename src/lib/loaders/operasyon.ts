import "server-only";
import type { Loader } from "./types";
import { LOADERS as devriye } from "./operasyon-devriye";
import { LOADERS as isPlanlama } from "./operasyon-is-planlama";
import { LOADERS as genel } from "./operasyon-genel";
import { LOADERS as izinler } from "./operasyon-izinler";
import { LOADERS as personelBelgeler } from "./operasyon-personel-belgeler";
import { LOADERS as mesajlar } from "./operasyon-mesajlar";
import { LOADERS as vardiya } from "./operasyon-vardiya";
import { LOADERS as ziyaretciler } from "./operasyon-ziyaretciler";
import { LOADERS as belgeler } from "./operasyon-belgeler";
import { LOADERS as kayip } from "./operasyon-kayip";
import { LOADERS as demirbas } from "./operasyon-demirbas";

/*
 * Operasyon ekranları (devriye, izinler, risk analizi, mesajlar, iş planlama, formlar, eğitimler, denetimler,
 * ziyaretçiler, vardiya, savunmalar, profil, panel, bildirimler, ara). Loader'lar alan dosyalarında (operasyon-*.ts);
 * eski panel sayfaları oradan içe aktarır. Bölüm layout'larının verisi "<bölüm>-kabuk" anahtarıyla.
 */

/** operasyon ekranlarının loader'ları: anahtar = /api/v1/veri/<anahtar> (ör. "is-planlama/:id"). */
export const LOADERS: Record<string, Loader> = {
  ...genel,
  ...devriye,
  ...isPlanlama,
  ...izinler,
  ...personelBelgeler,
  ...mesajlar,
  ...vardiya,
  ...ziyaretciler,
  ...belgeler,
  ...kayip,
  ...demirbas,
};
