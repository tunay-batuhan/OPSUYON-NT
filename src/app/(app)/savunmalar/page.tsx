import type { Metadata } from "next";
import { loadSavunmalar } from "@/lib/loaders/operasyon-personel-belgeler";
import { toSearchParams } from "@/lib/loaders/types";
import { PersonnelDocsView } from "../personel/_gorunum/belgeler";

export const metadata: Metadata = { title: "Savunmalar ve İhtarlar" };

export default async function DefensesPage({ searchParams }: PageProps<"/savunmalar">) {
  const sp = await searchParams;
  const data = await loadSavunmalar({ params: [], searchParams: toSearchParams(sp) });
  return (
    <PersonnelDocsView
      data={data}
      title="Savunmalar ve İhtarlar"
      description="Personel adına tıklayınca savunma tutanakları ve ihtarlar açılır. PDF indirebilir veya Görüntüle ile altta açabilirsiniz."
      path="/savunmalar"
      mode="expand"
      searchParams={sp}
    />
  );
}
