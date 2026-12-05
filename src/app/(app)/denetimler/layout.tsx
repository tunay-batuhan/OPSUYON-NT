import type { ReactNode } from "react";
import { SectionHeader } from "@/components/section-header";
import { loadDenetimlerKabuk } from "@/lib/loaders/operasyon-belgeler";

/** Denetimler: sabit başlık + sekmeler (Denetimler / Yeni denetim ekle); sekme değişince yalnızca içerik yüklenir. */
export default async function InspectionsLayout({ children }: { children: ReactNode }) {
  const { manage } = await loadDenetimlerKabuk();
  return (
    <>
      <SectionHeader
        title="Denetimler"
        description="Yapılan denetimlerin raporları."
        tabs={manage ? [{ href: "/denetimler", label: "Denetimler", exact: true }, { href: "/denetimler/ekle", label: "Yeni denetim ekle" }] : []}
      />
      {children}
    </>
  );
}
