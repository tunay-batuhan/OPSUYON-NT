/**
 * Portal kabuğunun verisini (portal-kabuk: ad, `locked`, Ziyaretçi sekmesi) yeniler. Eski panelde parola değişince
 * (oturum çerezi yenilenir) Next.js tüm ağacı, düzen dahil, sunucudan yeniden çizer; Expo'da bunu ekran çağırır.
 */
import { createContext, useContext } from "react";

const KabukYenile = createContext<() => Promise<void>>(async () => {});
export const KabukYenileSaglayici = KabukYenile.Provider;
export const useKabukYenile = () => useContext(KabukYenile);
