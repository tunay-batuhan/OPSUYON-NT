/**
 * Denetimler: sabit başlık + sekmeler (Denetimler / Yeni denetim ekle); sekme değişince yalnızca içerik yüklenir.
 * Eski panel src/app/(app)/denetimler/layout.tsx. Veri: "denetimler-kabuk".
 */
import { Slot } from "expo-router";
import type { DenetimlerKabukData } from "@/lib/loaders/operasyon-belgeler";
import { SectionHeader } from "~/components/section-header";
import { useVeri } from "~/lib/use-veri";

export default function DenetimlerDuzeni() {
  const { data } = useVeri<DenetimlerKabukData>("denetimler-kabuk");
  const manage = Boolean(data?.manage);
  return (
    <>
      <SectionHeader
        title="Denetimler"
        description="Yapılan denetimlerin raporları."
        tabs={manage ? [{ href: "/denetimler", label: "Denetimler", exact: true }, { href: "/denetimler/ekle", label: "Yeni denetim ekle" }] : []}
      />
      <Slot />
    </>
  );
}
