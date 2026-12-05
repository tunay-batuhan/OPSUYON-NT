/**
 * Bordrolar: sabit başlık + sekmeler (eski panel src/app/(app)/bordrolar/layout.tsx). Sekmeler yetkiye göre
 * ("bordrolar-kabuk" loader'ı → lib/menu.ts payrollPages).
 */
import { Slot } from "expo-router";
import type { BordrolarKabukData } from "@/lib/loaders/finans-bordrolar";
import { SectionHeader } from "~/components/section-header";
import { useVeri } from "~/lib/use-veri";

export default function BordrolarDuzeni() {
  const { data } = useVeri<BordrolarKabukData>("bordrolar-kabuk");
  return (
    <>
      {data && (
        <SectionHeader
          title="Bordrolar"
          description={
            data.customer
              ? "Bordrolar hizmet bazında toplu olarak yüklenir. Hizmet, ay ve yılı seçin; bordroyu indirin veya altta görüntüleyin."
              : "Tüm projelerin aylık bordroları. İndirebilir, Görüntüle ile açabilir veya silebilirsiniz."
          }
          descriptions={{
            "/bordrolar/ekle": "Proje, ay ve yıl seçip bordro dosyasını (Excel ya da PDF) ekleyin; işaretliyse müşteri Bordrolar ekranında görür.",
          }}
          tabs={data.tabs}
        />
      )}
      <Slot />
    </>
  );
}
