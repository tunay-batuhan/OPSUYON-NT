/** Savunmalar ve İhtarlar (eski panel src/app/(app)/savunmalar/page.tsx). Veri: "savunmalar" loader'ı. */
import type { SavunmalarData } from "@/lib/loaders/operasyon-personel-belgeler";
import { Ekran, useArama, useBaslik } from "~/components/operasyon/ortak";
import { PersonnelDocsView } from "~/components/operasyon/belgeler-personel/belgeler";
import { useVeri } from "~/lib/use-veri";

export default function Savunmalar() {
  useBaslik("Savunmalar ve İhtarlar");
  const sp = useArama();
  const v = useVeri<SavunmalarData>("savunmalar", sp);
  return (
    <Ekran v={v} header>
      {(data) => (
        <PersonnelDocsView
          data={data}
          title="Savunmalar ve İhtarlar"
          description="Personel adına tıklayınca savunma tutanakları ve ihtarlar açılır. PDF indirebilir veya Görüntüle ile altta açabilirsiniz."
          path="/savunmalar"
          mode="expand"
          searchParams={sp}
          onChanged={() => void v.reload()}
        />
      )}
    </Ekran>
  );
}
