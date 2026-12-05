import { Tabs } from "@/components/tabs";
import { PageHeader } from "@/components/ui";
import { loadProjelerDuzen } from "@/lib/loaders/merkez";

/** Projeler: üstte alt sekmeler (Proje listesi / Proje ekle). */
export default async function MerkezProjectsLayout({ children }: LayoutProps<"/merkez/projeler">) {
  const { tabs } = await loadProjelerDuzen();

  return (
    <>
      <PageHeader title="Projeler" description="Her proje bir firmaya ve bir hizmet alanına bağlıdır." />
      <Tabs items={tabs} />
      {children}
    </>
  );
}
