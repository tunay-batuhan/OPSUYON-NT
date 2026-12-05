/**
 * Sözleşmeler (eski panel sozlesmeler/page.tsx → CategoryDocuments, kategori "sozlesme"). Müşteri loader'da
 * /personel/sozlesmeler adresine yönlenir. Veri: "sozlesmeler" loader'ı.
 */
import { View } from "react-native";
import type { SozlesmelerData } from "@/lib/loaders/finans-puantaj";
import { KategoriBelgeleri } from "~/components/finans/belge-listeleri";
import { TeklifEkran, useTeklifArama } from "~/components/finans/teklif-ortak";
import { PageSkeleton } from "~/components/skeletons";
import { useVeri } from "~/lib/use-veri";
import { useBaslik } from "~/components/merkez/ortak";

export default function Sozlesmeler() {
  useBaslik("Sözleşmeler");
  const sp = useTeklifArama();
  const v = useVeri<SozlesmelerData>("sozlesmeler", sp);
  if (!v.data && !v.notFound && !v.error) return <PageSkeleton stats={false} />;
  return (
    <>
      <TeklifEkran v={v} stats={false}>
        {(data) =>
          data.documents ? (
            <KategoriBelgeleri
              data={data.documents}
              title="Sözleşmeler"
              description="Personel sözleşmeleri. Görüntüleyip indirebilirsiniz."
              path="/sozlesmeler"
              searchParams={sp}
              onChanged={v.reload}
            />
          ) : (
            <View />
          )
        }
      </TeklifEkran>
    </>
  );
}
