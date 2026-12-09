/** Demirbaş ekle (eski panel src/app/(app)/demirbas/ekle/page.tsx). Veri: "demirbas/ekle". Kaydedince kayda gidilir. */
import type { DemirbasEkleData } from "@/lib/loaders/operasyon-demirbas";
import { Card, CardHeader } from "~/components/ui";
import { AssetForm } from "~/components/operasyon/demirbas/forms";
import { Ekran, useBaslik } from "~/components/operasyon/ortak";
import { useVeri } from "~/lib/use-veri";

export default function DemirbasEkleSayfasi() {
  useBaslik("Demirbaş ekle");
  const v = useVeri<DemirbasEkleData>("demirbas/ekle");
  return (
    <Ekran v={v}>
      {({ projects, personnel }) => (
        <Card>
          <CardHeader title="Demirbaş ekle" description="Demirbaşı tanımlayın; isterseniz projede görevli bir personele zimmetleyin." />
          <AssetForm
            projects={projects}
            personnel={personnel}
            initial={{
              id: "", project_id: projects.length === 1 ? projects[0].value : "", name: "", category: "diger", asset_code: "", location: "",
              personnel_id: "", assigned_at: "", purchase_date: "", useful_life_years: "", last_maintenance_date: "", next_maintenance_date: "",
              status: "kullanimda", note: "",
            }}
          />
        </Card>
      )}
    </Ekran>
  );
}
