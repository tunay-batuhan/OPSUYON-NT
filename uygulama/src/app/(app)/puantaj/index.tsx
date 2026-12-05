/**
 * Puantaj (eski panel puantaj/page.tsx): müşteri → hizmet bazlı puantajlar (önizlemeli);
 * merkez → tüm projelerin puantaj dosyaları (süzgeç, indir, görüntüle, sil). Veri: "puantaj" loader'ı.
 */
import type { PuantajData } from "@/lib/loaders/finans-puantaj";
import { ServisBelgeleri } from "~/components/finans/belge-listeleri";
import { DonemBelgeleri } from "~/components/finans/donem-belgeleri";
import { TeklifEkran, useTeklifArama } from "~/components/finans/teklif-ortak";
import { useVeri } from "~/lib/use-veri";
import { useBaslik } from "~/components/merkez/ortak";

export default function Puantaj() {
  useBaslik("Puantaj");
  const sp = useTeklifArama();
  const v = useVeri<PuantajData>("puantaj", sp);
  return (
    <TeklifEkran v={v} stats={false}>
      {(data) =>
        data.view === "musteri" ? (
          data.documents && (
            <ServisBelgeleri data={data.documents} path="/puantaj" searchParams={sp} emptyText="Seçtiğiniz hizmet ve dönem için puantaj yüklenmemiş." onChanged={v.reload} />
          )
        ) : (
          <DonemBelgeleri kind="puantaj" data={data} searchParams={sp} onChanged={v.reload} />
        )
      }
    </TeklifEkran>
  );
}
