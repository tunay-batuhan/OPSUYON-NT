/** Bir personelin özlük evrakları (eski panel src/app/(app)/personel/ozluk/[id]/page.tsx). Veri: "personel/ozluk/:id". */
import type { PersonnelFileDetailData as PersonnelFileData } from "@/lib/loaders/personel-dosya";
import { Ekran, useAramaParametreleri, useParca, useEkranVerisi } from "~/components/projeler/ortak";
import { PersonnelFileDetailView } from "~/components/projeler/personel-gorunum";
import { useBaslik } from "~/components/merkez/ortak";

export default function PersonnelFileDetailPage() {
  useBaslik("Özlük Evrakları");
  const id = useParca("id");
  const sp = useAramaParametreleri(["id"]);
  const v = useEkranVerisi<PersonnelFileData>(`personel/ozluk/${id}`, sp);
  return <Ekran v={v} header>{(data) => <PersonnelFileDetailView data={data} onChanged={() => void v.reload()} />}</Ekran>;
}
