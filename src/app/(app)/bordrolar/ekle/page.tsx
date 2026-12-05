import type { Metadata } from "next";
import { Card, CardHeader } from "@/components/ui";
import { PayrollUploadForm } from "@/components/forms/ops-upload-forms";
import { loadBordroEkle } from "@/lib/loaders/finans";

export const metadata: Metadata = { title: "Bordro ekle" };

/** Proje + dönem seçilip bordro dosyası yüklenir; başlık otomatik "Bordro AA/YYYY – Proje adı". */
export default async function PayrollAddPage() {
  const { projects, years, month, year } = await loadBordroEkle();

  return (
    <Card>
      <CardHeader
        title="Bordro ekle"
        description="Projeyi ve dönemi seçin, bordro dosyasını yükleyin. Başlık otomatik oluşur; müşteri, işaretliyse Bordrolar ekranında görür."
      />
      <PayrollUploadForm
        projects={projects}
        years={years}
        month={month}
        year={year}
      />
    </Card>
  );
}
