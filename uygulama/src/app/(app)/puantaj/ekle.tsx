/** Puantaj ekle (eski panel puantaj/ekle/page.tsx): proje + dönem seçilip puantaj dosyası yüklenir. Veri: "puantaj/ekle". */
import type { PuantajEkleData } from "@/lib/loaders/finans-puantaj";
import { DonemBelgesiFormu } from "~/components/finans/donem-belgesi-formu";
import { TeklifEkran } from "~/components/finans/teklif-ortak";
import { Card, CardHeader } from "~/components/ui";
import { useVeri } from "~/lib/use-veri";
import { useBaslik } from "~/components/merkez/ortak";

export default function PuantajEkle() {
  useBaslik("Puantaj ekle");
  const v = useVeri<PuantajEkleData>("puantaj/ekle");
  return (
    <TeklifEkran v={v} stats={false}>
      {({ projects, years, month, year }) => (
        <Card>
          <CardHeader
            title="Puantaj ekle"
            description="Projeyi ve dönemi seçin, puantaj dosyasını yükleyin. Başlık otomatik oluşur; müşteri, işaretliyse Puantaj ekranında görür."
          />
          <DonemBelgesiFormu kind="puantaj" projects={projects} years={years} month={month} year={year} />
        </Card>
      )}
    </TeklifEkran>
  );
}
