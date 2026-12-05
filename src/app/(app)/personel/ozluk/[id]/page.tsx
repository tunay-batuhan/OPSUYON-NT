import type { Metadata } from "next";
import { loadPersonnelFile } from "@/lib/loaders/personel";
import { toSearchParams } from "@/lib/loaders/types";
import { PersonnelFileDetailView } from "../../_gorunum/dosya";

export const metadata: Metadata = { title: "Özlük Evrakları" };

/** Bir personelin özlük evrakları, müşterinin istediği sırayla (iş sözleşmesi, İSG, kimlik, ikametgah, adli sicil, sağlık raporu, onam formları). */
export default async function PersonnelFileDetailPage({ params, searchParams }: PageProps<"/personel/ozluk/[id]">) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const data = await loadPersonnelFile({ params: [id], searchParams: toSearchParams(sp) });
  return <PersonnelFileDetailView data={data} />;
}
