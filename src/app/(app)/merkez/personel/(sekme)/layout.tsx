import type { ReactNode } from "react";
import { SectionHeader } from "@/components/section-header";
import { loadPersonelSekme } from "@/lib/loaders/merkez";

/** Merkez › Personel: sabit başlık + sekmeler (Personel listesi · Personel ekle · Evrak ekle). Kişi detayı bu grubun dışında. */
export default async function MerkezPersonnelLayout({ children }: { children: ReactNode }) {
  const { tabs } = await loadPersonelSekme();
  return (
    <>
      <SectionHeader
        title="Personel"
        tabs={tabs}
        descriptions={{
          "/merkez/personel": "Müşteri firmaların kadrosundaki personel. Projelere atamalar proje sayfasından yapılır.",
          "/merkez/personel/ekle": "Yeni personel kartı. Projeye atama, proje sayfasının Personel sekmesinden yapılır.",
          "/merkez/personel/evrak-ekle": "Personele ait evrak (özlük, sağlık raporu, eğitim belgesi…) yükleyin. Evrak, personelin çalıştığı projeye bağlanır.",
        }}
      />
      {children}
    </>
  );
}
