import type { Metadata } from "next";
import { Card, CardHeader } from "@/components/ui";
import { LeaveRecordForm } from "@/components/forms/leave-forms";
import { loadIzinEkle } from "@/lib/loaders/operasyon-izinler";

export const metadata: Metadata = { title: "İzin evrakı ekle" };

/** İzin kaydı + imzalı izin evrakı tek formda. Personel seçilince bu yılın kalan yıllık izni görünür. */
export default async function LeaveAddPage() {
  const { people, balances } = await loadIzinEkle();

  return (
    <>
      <Card>
        <CardHeader
          title="İzin evrakı ekle"
          description="Personeli ve izin türünü seçin, izin tarihlerini (başlangıç–son gün) seçin; gün ve işe dönüş hesaplanır. Yıllık izinde hafta tatili sayılmaz (öneridir, günü elle değiştirebilirsiniz). Yıllık izin, kalan bakiyeden düşer."
        />
        <LeaveRecordForm people={people} balances={balances} />
      </Card>
    </>
  );
}
