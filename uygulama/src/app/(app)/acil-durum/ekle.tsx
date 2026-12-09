/**
 * Acil durum belgesi ekle (eski panel src/app/(app)/acil-durum/ekle/page.tsx): proje + belge türü + tarih seçilip belge
 * yüklenir; başlık otomatik "<Tür> GG.AA.YYYY – Proje adı". Veri: "acil-durum/ekle".
 */
import type { AcilDurumEkleData } from "@/lib/loaders/operasyon-belgeler";
import { Card, CardHeader } from "~/components/ui";
import { EmergencyUploadForm } from "~/components/operasyon/belgeler/yukleme";
import { Ekran, useBaslik } from "~/components/operasyon/ortak";
import { useVeri } from "~/lib/use-veri";

export default function AcilDurumEkleSayfasi() {
  useBaslik("Acil durum belgesi ekle");
  const v = useVeri<AcilDurumEkleData>("acil-durum/ekle");
  return (
    <Ekran v={v}>
      {({ projects }) => (
        <Card>
          <CardHeader
            title="Belge ekle"
            description="Projeyi, belge türünü ve tarihi seçin, dosyayı yükleyin. Başlık otomatik oluşur; müşteri, işaretliyse Acil Durum ve Tahliye ekranında görür."
          />
          <EmergencyUploadForm projects={projects} />
        </Card>
      )}
    </Ekran>
  );
}
