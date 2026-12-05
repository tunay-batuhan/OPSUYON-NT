/**
 * Devriye Sistemi (eski panel src/app/(app)/devriye/(sekme)/layout.tsx): sabit başlık + sekmeler; sekme değişince
 * yalnızca içerik yüklenir. Etiket yazdırma sayfası bu grubun dışında. Veri: "devriye-kabuk" loader'ı.
 */
import { Slot } from "expo-router";
import type { DevriyeKabukData } from "@/lib/loaders/operasyon-devriye";
import { SectionHeader } from "~/components/section-header";
import { useVeri } from "~/lib/use-veri";

export default function DevriyeDuzeni() {
  const { data } = useVeri<DevriyeKabukData>("devriye-kabuk");
  return (
    <>
      <SectionHeader
        title="Devriye Sistemi"
        tabs={data?.tabs ?? []}
        descriptions={{
          "/devriye/rapor": "Görevli devriyeyi “Devriye başlat / bitir” QR'ını okutup proje PIN'ini girerek ve adını seçerek başlatır; ardından noktaları PIN sorulmadan okutur ve aynı QR'la devriyeyi bitirir. Kayıtlar burada saniyesiyle listelenir; tarih aralığı seçebilirsiniz, kayıtlar 1 ay saklanır, raporu PDF olarak indirebilirsiniz.",
          "/devriye/noktalar": "Bir projeyi açın: noktalarını adlarıyla ekleyin, sıralayın, başlat / bitir etiketiyle birlikte QR etiketlerini (A7) yazdırıp yapıştırın ve projeye 4 haneli PIN verin; PIN yalnızca devriye başlatılırken sorulur.",
        }}
      />
      <Slot />
    </>
  );
}
