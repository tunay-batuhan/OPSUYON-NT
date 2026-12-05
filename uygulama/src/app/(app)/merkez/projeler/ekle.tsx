/** Projeler › Proje ekle (eski panel …/merkez/projeler/ekle/page.tsx). Veri: merkez/projeler/ekle (?firma= seçili firma). */
import type { ProjeEkle } from "@/lib/loaders/merkez";
import { Card, CardHeader } from "~/components/ui";
import { ProjectCreateForm } from "~/components/merkez/firma-formlari";
import { Ekran, useArama, useBaslik, useMerkezVeri } from "~/components/merkez/ortak";

export default function ProjectCreatePage() {
  useBaslik("Proje ekle");
  const v = useMerkezVeri<ProjeEkle>("merkez/projeler/ekle", useArama());
  return (
    <Ekran v={v}>
      {({ lineNames, orgs, lines, defaultOrg }) => (
        <Card>
          <CardHeader title="Yeni proje" description={`Proje bir firmaya ve bir hizmet alanına (${lineNames.join(" / ")}) bağlanır.`} />
          <ProjectCreateForm key={defaultOrg} orgs={orgs} lines={lines} defaultOrg={defaultOrg} />
        </Card>
      )}
    </Ekran>
  );
}
