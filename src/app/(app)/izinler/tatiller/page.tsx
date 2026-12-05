import { loadTatiller } from "@/lib/loaders/operasyon-izinler";

/** Resmi tatiller ekranı kaldırıldı (19 Kasım, müşteri isteği). Eski bağlantı İzin Yönetimi'ne döner. */
export default async function HolidaysPage() {
  return loadTatiller();
}
