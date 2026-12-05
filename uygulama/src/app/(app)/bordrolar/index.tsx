/**
 * Bordrolar (eski panel bordrolar/page.tsx): müşteri → hizmet bazlı toplu bordrolar (önizlemeli);
 * merkez → tüm projelerin bordroları (süzgeç, indir, görüntüle, sil). Veri: "bordrolar" loader'ı.
 */
import type { BordrolarData } from "@/lib/loaders/finans-bordrolar";
import { ServisBelgeleri } from "~/components/finans/belge-listeleri";
import { DonemBelgeleri } from "~/components/finans/donem-belgeleri";
import { TeklifEkran, useTeklifArama } from "~/components/finans/teklif-ortak";
import { useVeri } from "~/lib/use-veri";
import { useBaslik } from "~/components/merkez/ortak";

export default function Bordrolar() {
  useBaslik("Bordrolar");
  const sp = useTeklifArama();
  const v = useVeri<BordrolarData>("bordrolar", sp);
  return (
    <TeklifEkran v={v} stats={false}>
      {(data) =>
        data.view === "musteri" ? (
          data.documents && (
            <ServisBelgeleri data={data.documents} path="/bordrolar" searchParams={sp} emptyText="Seçtiğiniz hizmet ve dönem için bordro yüklenmemiş." onChanged={v.reload} />
          )
        ) : (
          <DonemBelgeleri kind="bordro" data={data} searchParams={sp} onChanged={v.reload} />
        )
      }
    </TeklifEkran>
  );
}
