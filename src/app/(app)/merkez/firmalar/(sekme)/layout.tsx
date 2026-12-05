import type { ReactNode } from "react";
import { SectionHeader } from "@/components/section-header";
import { loadFirmalarSekme } from "@/lib/loaders/merkez";

/** Firmalar: sabit başlık + sekmeler (Firma listesi · Yeni firma ekle). Firma detayı bu grubun dışında. */
export default async function OrganizationsLayout({ children }: { children: ReactNode }) {
  const { tabs } = await loadFirmalarSekme();
  return (
    <>
      <SectionHeader title="Firmalar" description="Askıya alınan firmanın kullanıcıları sisteme erişemez." tabs={tabs} />
      {children}
    </>
  );
}
