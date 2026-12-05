import type { Metadata } from "next";
import { loadAnnualLeave } from "@/lib/loaders/personel";
import { toSearchParams } from "@/lib/loaders/types";
import { PersonnelDocsView } from "../../_gorunum/belgeler";

export const metadata: Metadata = { title: "Yıllık İzinler" };

export default async function AnnualLeavePage({ searchParams }: PageProps<"/personel/izinler">) {
  const sp = await searchParams;
  const data = await loadAnnualLeave({ params: [], searchParams: toSearchParams(sp) });
  return (
    <PersonnelDocsView
      data={data}
      title="Yıllık İzinler"
      description="İşe giriş, hak edilen, kullanılan ve kalan izin. Personel adına tıklayınca izin formları açılır."
      path="/personel/izinler"
      mode="expand"
      headless
      searchParams={sp}
    />
  );
}
