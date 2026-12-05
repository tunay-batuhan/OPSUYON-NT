/**
 * Sekmeli bölümün sabit başlığı (eski panel src/components/section-header.tsx; layout içinde): sekme değişince
 * yeniden çizilmez, yalnızca alttaki içerik yüklenir. Açıklama seçili sekmeye göre değişir.
 */
import type { ReactNode } from "react";
import { usePathname } from "expo-router";
import { PageHeader } from "./ui";
import { Tabs, type TabItem } from "./tabs";

export function SectionHeader({
  title, tabs, descriptions = {}, description, children,
}: {
  title: string;
  tabs: TabItem[];
  /** sekme adresi → açıklama (en uzun eşleşen adres seçilir) */
  descriptions?: Record<string, string>;
  /** eşleşme yoksa açıklama */
  description?: string;
  /** başlık ile sekmeler arasında (ör. Demo uyarısı) */
  children?: ReactNode;
}) {
  const pathname = usePathname();
  const key = Object.keys(descriptions)
    .filter((k) => pathname === k || pathname.startsWith(k + "/"))
    .sort((a, b) => b.length - a.length)[0];
  return (
    <>
      <PageHeader title={title} description={key ? descriptions[key] : description} />
      {children}
      {tabs.length > 1 && <Tabs items={tabs} />}
    </>
  );
}
