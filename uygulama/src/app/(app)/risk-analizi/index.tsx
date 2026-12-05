/**
 * Risk analizi raporları (eski panel src/app/(app)/risk-analizi/page.tsx): satır satır liste, PDF indirme; merkez
 * satırda silebilir. Veri: "risk-analizi" (erişim + ServiceDocuments verisi).
 */
import type { RiskAnaliziData } from "@/lib/loaders/operasyon-belgeler";
import { ServiceDocuments } from "~/components/operasyon/belgeler/hizmet-belgeleri";
import { Ekran, useArama, useBaslik } from "~/components/operasyon/ortak";
import { useVeri } from "~/lib/use-veri";

export default function RiskAnaliziSayfasi() {
  useBaslik("Risk Analizi");
  const sp = useArama();
  const v = useVeri<RiskAnaliziData>("risk-analizi", sp);
  return (
    <Ekran v={v}>
      {({ docs, path, emptyText }) =>
        docs && (
          <ServiceDocuments
            data={docs}
            title="Risk Analizi"
            description=""
            headless
            path={path}
            searchParams={sp}
            emptyText={emptyText}
            onChanged={() => void v.reload()}
          />
        )
      }
    </Ekran>
  );
}
