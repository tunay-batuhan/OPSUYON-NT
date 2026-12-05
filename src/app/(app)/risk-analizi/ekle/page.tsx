import type { Metadata } from "next";
import { Card, CardHeader } from "@/components/ui";
import { RiskUploadForm } from "@/components/forms/ops-upload-forms";
import { loadRiskEkle } from "@/lib/loaders/operasyon-belgeler";

export const metadata: Metadata = { title: "Risk analizi ekle" };

/** Proje + dönem seçilip risk analizi raporu yüklenir; başlık otomatik "Risk Analizi AA/YYYY – Proje adı". */
export default async function RiskAddPage() {
  const { projects, years, month, year } = await loadRiskEkle();

  return (
    <Card>
      <CardHeader
        title="Risk analizi ekle"
        description="Projeyi ve dönemi seçin, raporu yükleyin. Başlık otomatik oluşur; müşteri, işaretliyse Risk Analizi ekranında görür."
      />
      <RiskUploadForm
        projects={projects}
        years={years}
        month={month}
        year={year}
      />
    </Card>
  );
}
