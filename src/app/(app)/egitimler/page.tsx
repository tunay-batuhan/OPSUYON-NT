import type { Metadata } from "next";
import { loadEgitimler } from "@/lib/loaders/operasyon-personel-belgeler";
import { toSearchParams } from "@/lib/loaders/types";
import { PersonnelFileListView } from "../personel/_gorunum/dosya";
import { AddTrainingButton } from "./add-training-button";

export const metadata: Metadata = { title: "Eğitimler" };

/**
 * Aktif personel listesi (Hizmet + Ad soyad filtresi, eğitim sayısı); personele tıklayınca eğitimleri açılır (/egitimler/[id]).
 * Müşteride yalnızca görüntüleme; merkezde (evrak yükleme yetkisi varsa) sağ üstte "Eğitim ekle".
 */
export default async function TrainingsPage({ searchParams }: PageProps<"/egitimler">) {
  const sp = await searchParams;
  const data = await loadEgitimler({ params: [], searchParams: toSearchParams(sp) });
  return (
    <PersonnelFileListView
      data={data}
      searchParams={sp}
      actions={<AddTrainingButton show={data.canAdd} />}
    />
  );
}
