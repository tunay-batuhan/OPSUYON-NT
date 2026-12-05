import type { ReactNode } from "react";
import { SectionHeader } from "@/components/section-header";
import { loadIzinlerKabuk } from "@/lib/loaders/operasyon-izinler";

/** İzin Yönetimi: sabit başlık + sekmeler (İzin kayıtları / İzin evrakı ekle); sekme değişince yalnızca içerik yüklenir. */
export default async function LeavesLayout({ children }: { children: ReactNode }) {
  const { tabs } = await loadIzinlerKabuk();
  return (
    <>
      <SectionHeader
        title="İzin Yönetimi"
        description="Personelin izin kayıtları, kalan yıllık izin süresi ve izin evrakları."
        tabs={tabs}
      />
      {children}
    </>
  );
}
