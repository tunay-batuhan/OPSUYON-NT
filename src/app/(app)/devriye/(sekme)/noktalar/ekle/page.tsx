import { loadDevriyeNoktaEkle } from "@/lib/loaders/operasyon-devriye";
import { toSearchParams } from "@/lib/loaders/types";

/** Nokta ekleme artık projenin kendi ekranında (Noktalar ve PIN → proje). */
export default async function PatrolPointAddMovedPage({ searchParams }: PageProps<"/devriye/noktalar/ekle">) {
  return loadDevriyeNoktaEkle({ params: [], searchParams: toSearchParams(await searchParams) });
}
