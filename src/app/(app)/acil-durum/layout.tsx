import type { ReactNode } from "react";
import { SectionHeader } from "@/components/section-header";
import { loadAcilDurumKabuk } from "@/lib/loaders/operasyon-belgeler";

/** Acil Durum ve Tahliye: sabit başlık + sekmeler (Belgeler / Belge ekle). Yalnız web panelinde. */
export default async function EmergencyLayout({ children }: { children: ReactNode }) {
  const { customer, manage } = await loadAcilDurumKabuk();
  return (
    <>
      <SectionHeader
        title="Acil Durum ve Tahliye"
        description={
          customer
            ? "Merkezin yüklediği acil durum ve tahliye planları, tatbikat raporları. PDF olarak indirebilirsiniz."
            : "Tüm projelerin acil durum ve tahliye planları, tatbikat raporları. İndirebilir, Görüntüle ile açabilir veya silebilirsiniz."
        }
        descriptions={{ "/acil-durum/ekle": "Proje, belge türü ve tarihi seçip belgeyi ekleyin; işaretliyse müşteri Acil Durum ve Tahliye ekranında görür." }}
        tabs={manage ? [{ href: "/acil-durum", label: "Belgeler", exact: true }, { href: "/acil-durum/ekle", label: "Belge ekle" }] : []}
      />
      {children}
    </>
  );
}
