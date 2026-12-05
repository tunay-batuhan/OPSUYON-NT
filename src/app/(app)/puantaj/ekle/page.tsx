import type { Metadata } from "next";
import { Card, CardHeader } from "@/components/ui";
import { TimesheetUploadForm } from "@/components/forms/ops-upload-forms";
import { loadPuantajEkle } from "@/lib/loaders/finans";

export const metadata: Metadata = { title: "Puantaj ekle" };

/** Proje + dönem seçilip puantaj dosyası yüklenir; başlık otomatik "Puantaj AA/YYYY – Proje adı". */
export default async function TimesheetAddPage() {
  const { projects, years, month, year } = await loadPuantajEkle();

  return (
    <>
      <Card>
        <CardHeader
          title="Puantaj ekle"
          description="Projeyi ve dönemi seçin, puantaj dosyasını yükleyin. Başlık otomatik oluşur; müşteri, işaretliyse Puantaj ekranında görür."
        />
        <TimesheetUploadForm
          projects={projects}
          years={years}
          month={month}
          year={year}
        />
      </Card>
    </>
  );
}
