/** Personel › Kıyafet ve Ekipman (eski panel src/app/(app)/personel/(sekme)/kiyafet/page.tsx). Veri: "personel/kiyafet". */
import type { PersonnelDocsData as UniformData } from "@/lib/loaders/personel-belgeler";
import { Ekran, useAramaParametreleri, useEkranVerisi } from "~/components/projeler/ortak";
import { PersonnelDocsView } from "~/components/projeler/personel-gorunum";
import { useBaslik } from "~/components/merkez/ortak";

export default function Page() {
  useBaslik("Kıyafet ve Ekipman");
  const sp = useAramaParametreleri();
  const v = useEkranVerisi<UniformData>("personel/kiyafet", sp);
  return (
    <Ekran v={v}>
      {(data) => (
        <PersonnelDocsView
          data={data}
          title="Kıyafet ve Ekipman"
          description="Personel adına tıklayınca kıyafet ve ekipman teslim tutanakları açılır."
          path="/personel/kiyafet"
          mode="expand"
          headless
          searchParams={sp}
          onChanged={() => void v.reload()}
        />
      )}
    </Ekran>
  );
}
