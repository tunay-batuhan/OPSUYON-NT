import type { Metadata } from "next";
import { Card, CardHeader } from "@/components/ui";
import { PersonnelForm } from "@/components/forms/admin-forms";
import { loadPersonelEkle } from "@/lib/loaders/merkez";

export const metadata: Metadata = { title: "Personel ekle" };

export default async function AddPersonnelPage() {
  const { leavesManage, lines, orgs, canSensitive } = await loadPersonelEkle();

  return (
    <>
      <Card>
        <CardHeader
          title="Yeni personel"
          description={
            leavesManage
              ? "İşe giriş tarihi girilirse bu yılın yasal yıllık izin hakkı (İş Kanunu md. 53) izin bakiyesine otomatik yazılır."
              : undefined
          }
        />
        <PersonnelForm
          lines={lines}
          orgs={orgs}
          canSensitive={canSensitive}
        />
      </Card>
    </>
  );
}
