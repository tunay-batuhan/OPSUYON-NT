import type { Metadata } from "next";
import { ServiceDocuments } from "@/components/service-documents";
import { loadAcilDurum } from "@/lib/loaders/operasyon-belgeler";
import { toSearchParams } from "@/lib/loaders/types";

export const metadata: Metadata = { title: "Acil Durum ve Tahliye" };

/** Acil durum / tahliye planları ve tatbikat raporları: satır satır liste, PDF indirme; merkez satırda silebilir. */
export default async function EmergencyPage({ searchParams }: PageProps<"/acil-durum">) {
  const sp = await searchParams;
  // belgeleri ServiceDocuments kendisi çeker (loader yalnızca erişimi ve seçenekleri verir)
  const { filters, deletable, emptyText } = await loadAcilDurum({ params: [], searchParams: toSearchParams(sp) }, { belgeler: false });
  return (
    <ServiceDocuments
      category="acil_durum"
      title="Acil Durum ve Tahliye"
      description=""
      headless
      path="/acil-durum"
      searchParams={sp}
      filters={filters}
      deletable={deletable}
      emptyText={emptyText}
    />
  );
}
