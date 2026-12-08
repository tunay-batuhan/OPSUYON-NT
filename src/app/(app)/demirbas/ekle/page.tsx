import type { Metadata } from "next";
import { Card, CardHeader } from "@/components/ui";
import { AssetForm } from "@/components/assets/forms";
import { loadDemirbasEkle } from "@/lib/loaders/operasyon-demirbas";

export const metadata: Metadata = { title: "Demirbaş ekle" };

export default async function AssetAddPage() {
  const { projects, personnel } = await loadDemirbasEkle();
  return (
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
  );
}
