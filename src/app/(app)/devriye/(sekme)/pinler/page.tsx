import { loadDevriyePinler } from "@/lib/loaders/operasyon-devriye";

/**
 * Proje PIN'leri artık her projenin "Noktalar ve PIN" ekranında, "Devriye başlat / bitir" etiketinin yanında yönetilir
 * (PIN yalnızca devriye başlatılırken sorulur; noktalarda sorulmaz).
 */
export default async function PatrolPinsMovedPage() {
  return loadDevriyePinler();
}
