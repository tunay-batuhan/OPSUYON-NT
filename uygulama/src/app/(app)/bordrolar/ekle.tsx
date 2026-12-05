/** Bordro ekle (eski panel bordrolar/ekle/page.tsx): proje + dönem seçilip bordro dosyası yüklenir. Veri: "bordrolar/ekle". */
import type { BordroEkleData } from "@/lib/loaders/finans-bordrolar";
import { DonemBelgesiFormu } from "~/components/finans/donem-belgesi-formu";
import { TeklifEkran } from "~/components/finans/teklif-ortak";
import { Card, CardHeader } from "~/components/ui";
import { useVeri } from "~/lib/use-veri";
import { useBaslik } from "~/components/merkez/ortak";

export default function BordroEkle() {
  useBaslik("Bordro ekle");
  const v = useVeri<BordroEkleData>("bordrolar/ekle");
  return (
    <TeklifEkran v={v} stats={false}>
      {({ projects, years, month, year }) => (
        <Card>
          <CardHeader
            title="Bordro ekle"
            description="Projeyi ve dönemi seçin, bordro dosyasını yükleyin. Başlık otomatik oluşur; müşteri, işaretliyse Bordrolar ekranında görür."
          />
          <DonemBelgesiFormu kind="bordro" projects={projects} years={years} month={month} year={year} />
        </Card>
      )}
    </TeklifEkran>
  );
}
