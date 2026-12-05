/**
 * Risk Analizi: sabit başlık + sekmeler (Risk analizleri / Risk analizi ekle); sekme değişince yalnızca içerik yüklenir.
 * Eski panel src/app/(app)/risk-analizi/layout.tsx. Veri: "risk-analizi-kabuk".
 */
import { Slot } from "expo-router";
import type { RiskAnaliziKabukData } from "@/lib/loaders/operasyon-belgeler";
import { SectionHeader } from "~/components/section-header";
import { useVeri } from "~/lib/use-veri";

export default function RiskAnaliziDuzeni() {
  const { data } = useVeri<RiskAnaliziKabukData>("risk-analizi-kabuk");
  const manage = Boolean(data?.manage);
  return (
    <>
      {data && (
        <SectionHeader
          title="Risk Analizi"
          description={
            data.customer
              ? "Merkez tarafından hazırlanıp yüklenen risk analizi raporları. PDF olarak indirebilirsiniz."
              : "Tüm projelerin risk analizi raporları. İndirebilir, Görüntüle ile açabilir veya silebilirsiniz."
          }
          descriptions={{ "/risk-analizi/ekle": "Proje, ay ve yıl seçip risk analizi raporunu ekleyin; işaretliyse müşteri Risk Analizi ekranında görür." }}
          tabs={manage ? [{ href: "/risk-analizi", label: "Risk analizleri", exact: true }, { href: "/risk-analizi/ekle", label: "Risk analizi ekle" }] : []}
        />
      )}
      <Slot />
    </>
  );
}
