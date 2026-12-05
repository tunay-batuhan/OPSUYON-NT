/** Projeler (eski panel …/merkez/projeler/layout.tsx): başlık + alt sekmeler (Proje listesi / Proje ekle). Veri: merkez/projeler/_layout. */
import { Slot } from "expo-router";
import type { ProjelerDuzen } from "@/lib/loaders/merkez";
import { Tabs } from "~/components/tabs";
import { PageHeader } from "~/components/ui";
import { useMerkezVeri } from "~/components/merkez/ortak";

export default function MerkezProjectsLayout() {
  const v = useMerkezVeri<ProjelerDuzen>("merkez/projeler/_layout");
  return (
    <>
      <PageHeader title="Projeler" description="Her proje bir firmaya ve bir hizmet alanına bağlıdır." />
      {v.data && <Tabs items={v.data.tabs} />}
      <Slot />
    </>
  );
}
