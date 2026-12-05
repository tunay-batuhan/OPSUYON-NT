/**
 * Yeni denetim ekle (eski panel src/app/(app)/denetimler/ekle/page.tsx): proje, denetim günü ve vardiya seçilip rapor
 * yüklenir; başlık "Denetim Raporu GG.AA.YYYY Gece/Gündüz – Proje". Veri: "denetimler/ekle".
 */
import type { DenetimEkleData } from "@/lib/loaders/operasyon-belgeler";
import { Card, CardHeader } from "~/components/ui";
import { InspectionUploadForm } from "~/components/operasyon/belgeler/yukleme";
import { Ekran, useBaslik } from "~/components/operasyon/ortak";
import { useVeri } from "~/lib/use-veri";

export default function DenetimEkleSayfasi() {
  useBaslik("Yeni denetim ekle");
  const v = useVeri<DenetimEkleData>("denetimler/ekle");
  return (
    <Ekran v={v}>
      {({ projects }) => (
        <Card>
          <CardHeader
            title="Yeni denetim ekle"
            description="Projeyi, denetim tarihini ve vardiyayı seçip raporu yükleyin. Başlık otomatik oluşur; dönem denetim tarihinden alınır."
          />
          <InspectionUploadForm projects={projects} />
        </Card>
      )}
    </Ekran>
  );
}
