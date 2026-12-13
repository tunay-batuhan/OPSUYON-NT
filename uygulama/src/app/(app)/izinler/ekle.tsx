/** İzin evrakı ekle (eski panel src/app/(app)/izinler/ekle/page.tsx). Veri: "izinler/ekle" (personel + kalan izinler). */
import type { IzinEkleData } from "@/lib/loaders/operasyon-izinler";
import { Card, CardHeader } from "~/components/ui";
import { Ekran, useBaslik } from "~/components/operasyon/ortak";
import { LeaveRecordForm } from "~/components/operasyon/izinler/izin-formu";
import { useVeri } from "~/lib/use-veri";

export default function IzinEkle() {
  useBaslik("İzin evrakı ekle");
  const v = useVeri<IzinEkleData>("izinler/ekle");
  return (
    <Ekran v={v}>
      {({ people, balances }) => (
        <Card>
          <CardHeader
            title="İzin evrakı ekle"
            description="Personeli ve izin türünü seçin, izin tarihlerini (başlangıç–son gün) seçin; gün ve işe dönüş hesaplanır. Yıllık izinde hafta tatili sayılmaz (öneridir, günü elle değiştirebilirsiniz). Yıllık izin, kalan bakiyeden düşer."
          />
          {/* kayıttan sonra "kalan izin" kutusu güncel olsun (eski panelde revalidatePath("/izinler/ekle")) */}
          <LeaveRecordForm people={people} balances={balances} onSaved={() => void v.reload()} />
        </Card>
      )}
    </Ekran>
  );
}
