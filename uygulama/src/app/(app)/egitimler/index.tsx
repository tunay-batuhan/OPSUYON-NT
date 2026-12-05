/**
 * Eğitimler (eski panel src/app/(app)/egitimler/page.tsx): aktif personel listesi (Hizmet + Ad soyad filtresi, eğitim
 * sayısı); merkezde (evrak yükleme yetkisi varsa) "Eğitim ekle". Veri: "egitimler" loader'ı.
 *
 * Sayfa başlığı sabit metin (src/components/personnel-file.tsx EGITIM_SCREEN): veri beklenmeden çizilir; "Eğitim ekle"
 * yetkiye bağlı olduğundan veri gelince eklenir. Loader 404 ya da hata verirse başlık gösterilmez.
 */
import type { EgitimlerData } from "@/lib/loaders/operasyon-personel-belgeler";
import { PageHeader } from "~/components/ui";
import { Ekran, useArama, useBaslik } from "~/components/operasyon/ortak";
import { PersonnelFileListView } from "~/components/operasyon/belgeler-personel/dosya";
import { AddTrainingButton } from "~/components/operasyon/belgeler-personel/egitim-ekle";
import { useVeri } from "~/lib/use-veri";

export default function Egitimler() {
  useBaslik("Eğitimler");
  const sp = useArama();
  const v = useVeri<EgitimlerData>("egitimler", sp);
  const failed = v.notFound || (v.error !== null && v.data === undefined);
  return (
    <>
      {!failed && (
        <PageHeader
          title="Eğitimler"
          description="Personel adına tıklayın; katıldığı tüm eğitimler açılır."
          actions={v.data ? <AddTrainingButton show={v.data.canAdd} /> : undefined}
        />
      )}
      <Ekran v={v}>{(data) => <PersonnelFileListView data={data} searchParams={sp} headless />}</Ekran>
    </>
  );
}
