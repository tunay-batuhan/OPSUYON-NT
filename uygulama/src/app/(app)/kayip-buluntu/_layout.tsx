/**
 * Kayıp ve Buluntu: sabit başlık + sekmeler (Kayıtlar / Yeni kayıt). Eski panel src/app/(app)/kayip-buluntu/layout.tsx.
 * Veri: "kayip-buluntu-kabuk".
 */
import { Slot } from "expo-router";
import type { KayipKabukData } from "@/lib/loaders/operasyon-kayip";
import { SectionHeader } from "~/components/section-header";
import { useVeri } from "~/lib/use-veri";

export default function KayipBuluntuDuzeni() {
  const { data } = useVeri<KayipKabukData>("kayip-buluntu-kabuk");
  return (
    <>
      {data && (
        <SectionHeader
          title="Kayıp ve Buluntu"
          description="Bulunan eşyalar: fotoğrafı, bulunduğu yer, sahibi ve teslim alan kişi. Teslimde tutanak PDF olarak alınır."
          descriptions={{ "/kayip-buluntu/ekle": "Bulunan eşyayı kaydedin; fotoğrafını ekleyin. Sahibi gelince kayıttan “Sahibine teslim et” ile teslim edin." }}
          tabs={data.manage ? [{ href: "/kayip-buluntu", label: "Kayıtlar", exact: true }, { href: "/kayip-buluntu/ekle", label: "Yeni kayıt" }] : []}
        />
      )}
      <Slot />
    </>
  );
}
