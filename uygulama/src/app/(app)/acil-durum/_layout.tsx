/**
 * Acil Durum ve Tahliye: sabit başlık + sekmeler (Belgeler / Belge ekle). Eski panel src/app/(app)/acil-durum/layout.tsx.
 * Veri: "acil-durum-kabuk".
 */
import { Slot } from "expo-router";
import type { AcilDurumKabukData } from "@/lib/loaders/operasyon-belgeler";
import { SectionHeader } from "~/components/section-header";
import { useVeri } from "~/lib/use-veri";

export default function AcilDurumDuzeni() {
  const { data } = useVeri<AcilDurumKabukData>("acil-durum-kabuk");
  return (
    <>
      {data && (
        <SectionHeader
          title="Acil Durum ve Tahliye"
          description={
            data.customer
              ? "Merkezin yüklediği acil durum ve tahliye planları, tatbikat raporları. PDF olarak indirebilirsiniz."
              : "Tüm projelerin acil durum ve tahliye planları, tatbikat raporları. İndirebilir, Görüntüle ile açabilir veya silebilirsiniz."
          }
          descriptions={{ "/acil-durum/ekle": "Proje, belge türü ve tarihi seçip belgeyi ekleyin; işaretliyse müşteri Acil Durum ve Tahliye ekranında görür." }}
          tabs={data.manage ? [{ href: "/acil-durum", label: "Belgeler", exact: true }, { href: "/acil-durum/ekle", label: "Belge ekle" }] : []}
        />
      )}
      <Slot />
    </>
  );
}
