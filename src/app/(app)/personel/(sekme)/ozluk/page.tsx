import type { Metadata } from "next";
import { loadPersonnelFiles } from "@/lib/loaders/personel";
import { toSearchParams } from "@/lib/loaders/types";
import { PersonnelFileListView } from "../../_gorunum/dosya";

export const metadata: Metadata = { title: "Özlük Evrakları" };

/** Aktif personel listesi (Hizmet + Ad soyad filtresi); personele tıklayınca evrakları sırayla açılır (/personel/ozluk/[id]). */
export default async function PersonnelFilesPage({ searchParams }: PageProps<"/personel/ozluk">) {
  const sp = await searchParams;
  const data = await loadPersonnelFiles({ params: [], searchParams: toSearchParams(sp) });
  return <PersonnelFileListView data={data} searchParams={sp} headless />;
}
