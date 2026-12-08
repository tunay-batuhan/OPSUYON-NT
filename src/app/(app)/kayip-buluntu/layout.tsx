import type { ReactNode } from "react";
import { SectionHeader } from "@/components/section-header";
import { loadKayipKabuk } from "@/lib/loaders/operasyon-kayip";

/** Kayıp ve Buluntu: sabit başlık + sekmeler (Kayıtlar / Yeni kayıt). Yalnız web panelinde. */
export default async function LostFoundLayout({ children }: { children: ReactNode }) {
  const { manage } = await loadKayipKabuk();
  return (
    <>
      <SectionHeader
        title="Kayıp ve Buluntu"
        description="Bulunan eşyalar: fotoğrafı, bulunduğu yer, sahibi ve teslim alan kişi. Teslimde tutanak PDF olarak alınır."
        descriptions={{ "/kayip-buluntu/ekle": "Bulunan eşyayı kaydedin; fotoğrafını ekleyin. Sahibi gelince kayıttan “Sahibine teslim et” ile teslim edin." }}
        tabs={manage ? [{ href: "/kayip-buluntu", label: "Kayıtlar", exact: true }, { href: "/kayip-buluntu/ekle", label: "Yeni kayıt" }] : []}
      />
      {children}
    </>
  );
}
