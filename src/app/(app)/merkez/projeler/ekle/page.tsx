import type { Metadata } from "next";
import { Card, CardHeader } from "@/components/ui";
import { ProjectCreateForm } from "@/components/forms/admin-forms";
import { loadProjeEkle } from "@/lib/loaders/merkez";
import { toSearchParams } from "@/lib/loaders/types";

export const metadata: Metadata = { title: "Proje ekle" };

export default async function ProjectCreatePage({ searchParams }: PageProps<"/merkez/projeler/ekle">) {
  const { lineNames, orgs, lines, defaultOrg } = await loadProjeEkle({ params: [], searchParams: toSearchParams(await searchParams) });

  return (
    <Card>
      <CardHeader
        title="Yeni proje"
        description={`Proje bir firmaya ve bir hizmet alanına (${lineNames.join(" / ")}) bağlanır.`}
      />
      <ProjectCreateForm
        orgs={orgs}
        lines={lines}
        defaultOrg={defaultOrg}
      />
    </Card>
  );
}
