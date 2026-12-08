import type { ReactNode } from "react";
import { SectionHeader } from "@/components/section-header";
import { loadDemirbasKabuk } from "@/lib/loaders/operasyon-demirbas";

/** Demirbaş ve Varlık: sabit başlık + sekmeler (Demirbaşlar / Demirbaş ekle). Yalnız web panelinde. */
export default async function AssetsLayout({ children }: { children: ReactNode }) {
  const { manage } = await loadDemirbasKabuk();
  return (
    <>
      <SectionHeader
        title="Demirbaş ve Varlık"
        description="Masa, sandalye, bilgisayar, cihaz ve diğer demirbaşlar: zimmetli personel, konum, bakım tarihleri ve kullanım ömrü."
        descriptions={{ "/demirbas/ekle": "Demirbaşı ekleyin; personele zimmetlediyseniz kayıttan zimmet tutanağını yazdırabilirsiniz." }}
        tabs={manage ? [{ href: "/demirbas", label: "Demirbaşlar", exact: true }, { href: "/demirbas/ekle", label: "Demirbaş ekle" }] : []}
      />
      {children}
    </>
  );
}
