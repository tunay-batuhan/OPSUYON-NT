/**
 * İzin Yönetimi (eski panel src/app/(app)/izinler/layout.tsx): sabit başlık + sekmeler (yalnızca merkez + leaves.manage:
 * İzin kayıtları · İzin evrakı ekle). Veri: "izinler-kabuk".
 */
import { Slot } from "expo-router";
import type { IzinlerKabukData } from "@/lib/loaders/operasyon-izinler";
import { SectionHeader } from "~/components/section-header";
import { useVeri } from "~/lib/use-veri";

export default function IzinlerDuzeni() {
  const v = useVeri<IzinlerKabukData>("izinler-kabuk");
  return (
    <>
      <SectionHeader
        title="İzin Yönetimi"
        description="Personelin izin kayıtları, kalan yıllık izin süresi ve izin evrakları."
        tabs={v.data?.tabs ?? []}
      />
      <Slot />
    </>
  );
}
