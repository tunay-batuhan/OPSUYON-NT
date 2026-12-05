/** Merkez › Personel › Personel ekle (eski panel src/app/(app)/merkez/personel/(sekme)/ekle/page.tsx). Veri: merkez/personel/ekle. */
import type { PersonelEkle } from "@/lib/loaders/merkez";
import { Card, CardHeader } from "~/components/ui";
import { PersonnelForm } from "~/components/merkez/personel-formlari";
import { Ekran, useBaslik, useMerkezVeri, yenile } from "~/components/merkez/ortak";

export default function AddPersonnelPage() {
  useBaslik("Personel ekle");
  const v = useMerkezVeri<PersonelEkle>("merkez/personel/ekle");
  return (
    <Ekran v={v}>
      {({ leavesManage, lines, orgs, canSensitive }) => (
        <Card>
          <CardHeader
            title="Yeni personel"
            description={
              leavesManage
                ? "İşe giriş tarihi girilirse bu yılın yasal yıllık izin hakkı (İş Kanunu md. 53) izin bakiyesine otomatik yazılır."
                : undefined
            }
          />
          <PersonnelForm lines={lines} orgs={orgs} canSensitive={canSensitive} onSaved={yenile} />
        </Card>
      )}
    </Ekran>
  );
}
