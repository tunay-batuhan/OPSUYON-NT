import type { Metadata } from "next";
import { CategoryDocuments } from "@/components/category-documents";
import { loadSozlesmeler } from "@/lib/loaders/finans";
import { toSearchParams } from "@/lib/loaders/types";

export const metadata: Metadata = { title: "Sözleşmeler" };

export default async function ContractsPage({ searchParams }: PageProps<"/sozlesmeler">) {
  const sp = await searchParams;
  // belge listesini CategoryDocuments kendisi çeker (loader yalnızca yönlendirmeyi yapar)
  await loadSozlesmeler({ params: [], searchParams: toSearchParams(sp) }, { belgeler: false });
  return (
    <CategoryDocuments
      category="sozlesme"
      title="Sözleşmeler"
      description="Personel sözleşmeleri. Görüntüleyip indirebilirsiniz."
      path="/sozlesmeler"
      searchParams={sp}
    />
  );
}
