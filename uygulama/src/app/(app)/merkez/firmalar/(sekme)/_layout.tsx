/** Firmalar (eski panel …/firmalar/(sekme)/layout.tsx): sabit başlık + sekmeler (Firma listesi · Yeni firma ekle). Veri: merkez/firmalar/_layout. */
import { Slot } from "expo-router";
import type { FirmalarSekme } from "@/lib/loaders/merkez";
import { SectionHeader } from "~/components/section-header";
import { useMerkezVeri } from "~/components/merkez/ortak";

export default function OrganizationsLayout() {
  const v = useMerkezVeri<FirmalarSekme>("merkez/firmalar/_layout");
  return (
    <>
      <SectionHeader title="Firmalar" description="Askıya alınan firmanın kullanıcıları sisteme erişemez." tabs={v.data?.tabs ?? []} />
      <Slot />
    </>
  );
}
