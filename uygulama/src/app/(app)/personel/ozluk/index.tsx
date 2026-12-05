/** Personel › Özlük Evrakları (eski panel src/app/(app)/personel/(sekme)/ozluk/page.tsx). Veri: "personel/ozluk". */
import type { PersonnelFileListData as PersonnelFilesData } from "@/lib/loaders/personel-dosya";
import { Ekran, useAramaParametreleri, useEkranVerisi } from "~/components/projeler/ortak";
import { PersonnelFileListView } from "~/components/projeler/personel-gorunum";
import { useBaslik } from "~/components/merkez/ortak";

export default function PersonnelFilesPage() {
  useBaslik("Özlük Evrakları");
  const sp = useAramaParametreleri();
  const v = useEkranVerisi<PersonnelFilesData>("personel/ozluk", sp);
  return <Ekran v={v}>{(data) => <PersonnelFileListView data={data} searchParams={sp} headless />}</Ekran>;
}
