/**
 * Risk analizi ekle (eski panel src/app/(app)/risk-analizi/ekle/page.tsx): proje + dönem seçilip rapor yüklenir;
 * başlık otomatik "Risk Analizi AA/YYYY – Proje adı". Veri: "risk-analizi/ekle".
 */
import type { RiskEkleData } from "@/lib/loaders/operasyon-belgeler";
import { Card, CardHeader } from "~/components/ui";
import { RiskUploadForm } from "~/components/operasyon/belgeler/yukleme";
import { Ekran, useBaslik } from "~/components/operasyon/ortak";
import { useVeri } from "~/lib/use-veri";

export default function RiskEkleSayfasi() {
  useBaslik("Risk analizi ekle");
  const v = useVeri<RiskEkleData>("risk-analizi/ekle");
  return (
    <Ekran v={v}>
      {({ projects, years, month, year }) => (
        <Card>
          <CardHeader
            title="Risk analizi ekle"
            description="Projeyi ve dönemi seçin, raporu yükleyin. Başlık otomatik oluşur; müşteri, işaretliyse Risk Analizi ekranında görür."
          />
          <RiskUploadForm projects={projects} years={years} month={month} year={year} />
        </Card>
      )}
    </Ekran>
  );
}
