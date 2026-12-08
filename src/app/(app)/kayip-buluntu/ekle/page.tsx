import type { Metadata } from "next";
import { Card, CardHeader } from "@/components/ui";
import { LostItemForm } from "@/components/lost-items/forms";
import { loadKayipEkle } from "@/lib/loaders/operasyon-kayip";

export const metadata: Metadata = { title: "Yeni kayıt · Kayıp ve Buluntu" };

export default async function LostFoundAddPage() {
  const { projects, today } = await loadKayipEkle();
  return (
    <Card>
      <CardHeader title="Bulunan eşyayı kaydet" description="Eşyayı, bulunduğu yeri ve zamanı yazın; fotoğrafını ekleyin." />
      <LostItemForm
        projects={projects}
        initial={{
          id: "", project_id: projects.length === 1 ? projects[0].value : "", found_date: today, found_time: "",
          item: "", location: "", found_by: "", owner_name: "", note: "", photo_path: "",
        }}
      />
    </Card>
  );
}
