/**
 * Demirbaş ve Varlık: sabit başlık + sekmeler (Demirbaşlar / Demirbaş ekle). Eski panel src/app/(app)/demirbas/layout.tsx.
 * Veri: "demirbas-kabuk".
 */
import { Slot } from "expo-router";
import type { DemirbasKabukData } from "@/lib/loaders/operasyon-demirbas";
import { SectionHeader } from "~/components/section-header";
import { useVeri } from "~/lib/use-veri";

export default function DemirbasDuzeni() {
  const { data } = useVeri<DemirbasKabukData>("demirbas-kabuk");
  return (
    <>
      {data && (
        <SectionHeader
          title="Demirbaş ve Varlık"
          description="Masa, sandalye, bilgisayar, cihaz ve diğer demirbaşlar: zimmetli personel, konum, bakım tarihleri ve kullanım ömrü."
          descriptions={{ "/demirbas/ekle": "Demirbaşı ekleyin; personele zimmetlediyseniz kayıttan zimmet tutanağını yazdırabilirsiniz." }}
          tabs={data.manage ? [{ href: "/demirbas", label: "Demirbaşlar", exact: true }, { href: "/demirbas/ekle", label: "Demirbaş ekle" }] : []}
        />
      )}
      <Slot />
    </>
  );
}
