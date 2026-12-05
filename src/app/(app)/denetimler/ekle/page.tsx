import type { Metadata } from "next";
import { Card, CardHeader } from "@/components/ui";
import { InspectionUploadForm } from "@/components/forms/ops-upload-forms";
import { loadDenetimEkle } from "@/lib/loaders/operasyon-belgeler";

export const metadata: Metadata = { title: "Yeni denetim ekle" };

/** Proje, denetim günü ve vardiya seçilip rapor yüklenir; başlık "Denetim Raporu GG.AA.YYYY Gece/Gündüz – Proje". */
export default async function InspectionAddPage() {
  const { projects } = await loadDenetimEkle();

  return (
    <>
      <Card>
        <CardHeader
          title="Yeni denetim ekle"
          description="Projeyi, denetim tarihini ve vardiyayı seçip raporu yükleyin. Başlık otomatik oluşur; dönem denetim tarihinden alınır."
        />
        <InspectionUploadForm projects={projects} />
      </Card>
    </>
  );
}
