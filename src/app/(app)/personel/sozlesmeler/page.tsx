import { loadContractsMoved } from "@/lib/loaders/personel";
import { toSearchParams } from "@/lib/loaders/types";

/** Sekme kalktı: tüm sözleşmeler Özlük Evrakları altında (1. sırada Personel İş Sözleşmesi). */
export default async function ContractsMovedPage({ searchParams }: PageProps<"/personel/sozlesmeler">) {
  return loadContractsMoved({ params: [], searchParams: toSearchParams(await searchParams) });
}
