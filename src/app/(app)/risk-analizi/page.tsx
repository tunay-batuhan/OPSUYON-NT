import type { Metadata } from "next";
import { ServiceDocuments } from "@/components/service-documents";
import { loadRiskAnalizi } from "@/lib/loaders/operasyon-belgeler";
import { toSearchParams } from "@/lib/loaders/types";

export const metadata: Metadata = { title: "Risk Analizi" };

/** Merkezin hazırlayıp yüklediği risk analizi raporları: satır satır liste, PDF indirme; merkez satırda silebilir. */
export default async function RiskAnalysisPage({ searchParams }: PageProps<"/risk-analizi">) {
  const sp = await searchParams;
  // belgeleri ServiceDocuments kendisi çeker (loader yalnızca erişimi ve seçenekleri verir)
  const { filters, deletable, emptyText } = await loadRiskAnalizi({ params: [], searchParams: toSearchParams(sp) }, { belgeler: false });
  return (
    <ServiceDocuments
      category="risk_analizi"
      title="Risk Analizi"
      description=""
      headless
      path="/risk-analizi"
      searchParams={sp}
      filters={filters}
      deletable={deletable}
      emptyText={emptyText}
    />
  );
}
