import type { Metadata } from "next";
import { Card, CardHeader } from "@/components/ui";
import { EmergencyUploadForm } from "@/components/forms/ops-upload-forms";
import { loadAcilDurumEkle } from "@/lib/loaders/operasyon-belgeler";

export const metadata: Metadata = { title: "Acil durum belgesi ekle" };

/** Proje + belge türü + tarih seçilip belge yüklenir; başlık otomatik "<Tür> GG.AA.YYYY – Proje adı". */
export default async function EmergencyAddPage() {
  const { projects } = await loadAcilDurumEkle();
  return (
    <Card>
      <CardHeader
        title="Belge ekle"
        description="Projeyi, belge türünü ve tarihi seçin, dosyayı yükleyin. Başlık otomatik oluşur; müşteri, işaretliyse Acil Durum ve Tahliye ekranında görür."
      />
      <EmergencyUploadForm projects={projects} />
    </Card>
  );
}
