/** Personel › Yıllık İzinler (eski panel src/app/(app)/personel/(sekme)/izinler/page.tsx). Veri: "personel/izinler". */
import type { PersonnelDocsData as AnnualLeaveData } from "@/lib/loaders/personel-belgeler";
import { Ekran, useAramaParametreleri, useEkranVerisi } from "~/components/projeler/ortak";
import { PersonnelDocsView } from "~/components/projeler/personel-gorunum";
import { useBaslik } from "~/components/merkez/ortak";

export default function Page() {
  useBaslik("Yıllık İzinler");
  const sp = useAramaParametreleri();
  const v = useEkranVerisi<AnnualLeaveData>("personel/izinler", sp);
  return (
    <Ekran v={v}>
      {(data) => (
        <PersonnelDocsView
          data={data}
          title="Yıllık İzinler"
          description="İşe giriş, hak edilen, kullanılan ve kalan izin. Personel adına tıklayınca izin formları açılır."
          path="/personel/izinler"
          mode="expand"
          headless
          searchParams={sp}
          onChanged={() => void v.reload()}
        />
      )}
    </Ekran>
  );
}
