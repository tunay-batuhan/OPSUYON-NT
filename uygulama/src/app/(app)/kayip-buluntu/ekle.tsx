/** Yeni kayıt (eski panel src/app/(app)/kayip-buluntu/ekle/page.tsx). Veri: "kayip-buluntu/ekle". Kaydedince kayda gidilir. */
import type { KayipEkleData } from "@/lib/loaders/operasyon-kayip";
import { Card, CardHeader } from "~/components/ui";
import { LostItemForm } from "~/components/operasyon/kayip/forms";
import { Ekran, useBaslik } from "~/components/operasyon/ortak";
import { useVeri } from "~/lib/use-veri";

export default function KayipEkleSayfasi() {
  useBaslik("Yeni kayıt · Kayıp ve Buluntu");
  const v = useVeri<KayipEkleData>("kayip-buluntu/ekle");
  return (
    <Ekran v={v}>
      {({ projects, today }) => (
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
      )}
    </Ekran>
  );
}
