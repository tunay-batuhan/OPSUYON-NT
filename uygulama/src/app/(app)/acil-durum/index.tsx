/**
 * Acil durum / tahliye planları ve tatbikat raporları (eski panel src/app/(app)/acil-durum/page.tsx): satır satır liste,
 * PDF indirme; merkez satırda silebilir. Veri: "acil-durum" (erişim + ServiceDocuments verisi).
 */
import type { AcilDurumData } from "@/lib/loaders/operasyon-belgeler";
import { ServiceDocuments } from "~/components/operasyon/belgeler/hizmet-belgeleri";
import { Ekran, useArama, useBaslik } from "~/components/operasyon/ortak";
import { useVeri } from "~/lib/use-veri";

export default function AcilDurumSayfasi() {
  useBaslik("Acil Durum ve Tahliye");
  const sp = useArama();
  const v = useVeri<AcilDurumData>("acil-durum", sp);
  return (
    <Ekran v={v}>
      {({ docs, path, emptyText }) =>
        docs && (
          <ServiceDocuments
            data={docs}
            title="Acil Durum ve Tahliye"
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
