/** Merkez › Personel: sabit başlık + sekmeler (eski panel src/app/(app)/merkez/personel/(sekme)/layout.tsx). Veri: merkez/personel/_layout. */
import { Slot } from "expo-router";
import type { PersonelSekme } from "@/lib/loaders/merkez";
import { NotFound } from "~/components/not-found";
import { SectionHeader } from "~/components/section-header";
import { useMerkezVeri } from "~/components/merkez/ortak";

export default function MerkezPersonnelLayout() {
  const v = useMerkezVeri<PersonelSekme>("merkez/personel/_layout");
  if (v.notFound) return <NotFound />;
  return (
    <>
      <SectionHeader
        title="Personel"
        tabs={v.data?.tabs ?? []}
        descriptions={{
          "/merkez/personel": "Müşteri firmaların kadrosundaki personel. Projelere atamalar proje sayfasından yapılır.",
          "/merkez/personel/ekle": "Yeni personel kartı. Projeye atama, proje sayfasının Personel sekmesinden yapılır.",
          "/merkez/personel/evrak-ekle": "Personele ait evrak (özlük, sağlık raporu, eğitim belgesi…) yükleyin. Evrak, personelin çalıştığı projeye bağlanır.",
        }}
      />
      <Slot />
    </>
  );
}
