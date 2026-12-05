import type { ReactNode } from "react";
import { SectionHeader } from "@/components/section-header";
import { loadPersonnelSection } from "@/lib/loaders/personel";

/**
 * Müşteri › Personel: sabit başlık + sekmeler (Tüm Personel · Özlük Evrakları · Yıllık İzinler · Kıyafet ve Ekipman).
 * Sekme değişince yalnızca alttaki içerik yüklenir. Kişi detay sayfaları bu grubun dışında (sekmesiz).
 */
export default async function PersonnelSectionLayout({ children }: { children: ReactNode }) {
  const { title, tabs, descriptions } = await loadPersonnelSection();
  return (
    <>
      <SectionHeader title={title} tabs={tabs} descriptions={descriptions} />
      {children}
    </>
  );
}
