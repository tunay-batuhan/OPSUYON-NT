import type { Metadata } from "next";
import { loadUniform } from "@/lib/loaders/personel";
import { toSearchParams } from "@/lib/loaders/types";
import { PersonnelDocsView } from "../../_gorunum/belgeler";

export const metadata: Metadata = { title: "Kıyafet ve Ekipman" };

export default async function UniformPage({ searchParams }: PageProps<"/personel/kiyafet">) {
  const sp = await searchParams;
  const data = await loadUniform({ params: [], searchParams: toSearchParams(sp) });
  return (
    <PersonnelDocsView
      data={data}
      title="Kıyafet ve Ekipman"
      description="Personel adına tıklayınca kıyafet ve ekipman teslim tutanakları açılır."
      path="/personel/kiyafet"
      mode="expand"
      headless
      searchParams={sp}
    />
  );
}
