import { loadBordrolarim } from "@/lib/loaders/portal";

/** Personel bordrosunu görmez (18 Kasım, müşteri isteği). Eski bağlantı Görevlerim'e döner (loadBordrolarim). */
export default async function MyPayslipsPage() {
  return loadBordrolarim();
}
