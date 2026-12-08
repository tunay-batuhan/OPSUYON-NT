import "server-only";
import type { Loader } from "./types";
import { loadShell } from "./kabuk";
import { LOADERS as merkez } from "./merkez";
import { LOADERS as projeler } from "./projeler";
import { LOADERS as personel } from "./personel";
import { LOADERS as finans } from "./finans";
import { LOADERS as operasyon } from "./operasyon";
import { LOADERS as portal } from "./portal";
import { LOADERS as giris } from "./giris";
import { LOADERS as site } from "./site";

/** Tüm ekran loader'ları (her modül kendi dosyasına ekler; bu dosya yalnızca birleştirir). */
export const LOADERS: Record<string, Loader> = {
  // telefon uygulaması: yalnız web panelinde olan ekranlar menüye gelmez
  kabuk: async () => {
    const shell = await loadShell();
    return { ...shell, items: shell.items.filter((i) => !i.webOnly) };
  },
  ...merkez,
  ...projeler,
  ...personel,
  ...finans,
  ...operasyon,
  ...portal,
  ...giris,
  ...site,
};
