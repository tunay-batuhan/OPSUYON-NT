/**
 * Puantaj: sabit başlık + sekmeler (Puantajlar / Puantaj ekle) (eski panel src/app/(app)/puantaj/layout.tsx).
 * Veri: "puantaj-kabuk" loader'ı.
 */
import { Slot } from "expo-router";
import type { PuantajKabukData } from "@/lib/loaders/finans-puantaj";
import { SectionHeader } from "~/components/section-header";
import { useVeri } from "~/lib/use-veri";

export default function PuantajDuzeni() {
  const { data } = useVeri<PuantajKabukData>("puantaj-kabuk");
  return (
    <>
      {data && (
        <SectionHeader
          title="Puantaj"
          description={
            data.customer
              ? "Hizmet, ay ve yıl seçin; ilgili puantaj aşağıda görünür. PDF olarak indirebilirsiniz."
              : "Tüm projelerin puantaj dosyaları. PDF indirebilir, indirmeden Görüntüle ile açabilir veya silebilirsiniz."
          }
          descriptions={{ "/puantaj/ekle": "Proje, ay ve yıl seçip puantaj dosyasını ekleyin; müşteri Puantaj ekranında görür." }}
          tabs={data.tabs}
        />
      )}
      <Slot />
    </>
  );
}
