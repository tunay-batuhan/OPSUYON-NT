/**
 * Bir personelin eğitimleri (eski panel src/app/(app)/egitimler/[id]/page.tsx): PDF indir + Görüntüle; merkezde
 * "Eğitim ekle" bu personel seçili açılır. Veri: "egitimler/:id" (geçersiz ya da görünmeyen personel 404).
 */
import type { EgitimData } from "@/lib/loaders/operasyon-personel-belgeler";
import { Ekran, useArama, useBaslik, useParca } from "~/components/operasyon/ortak";
import { PersonnelFileDetailView } from "~/components/operasyon/belgeler-personel/dosya";
import { AddTrainingButton } from "~/components/operasyon/belgeler-personel/egitim-ekle";
import { useVeri } from "~/lib/use-veri";

export default function Egitim() {
  useBaslik("Eğitimler");
  const id = useParca("id");
  const sp = useArama(["id"]);
  const v = useVeri<EgitimData>(`egitimler/${id}`, sp);
  return (
    <Ekran v={v} header>
      {(data) => <PersonnelFileDetailView data={data} actions={<AddTrainingButton show={data.canAdd} personnelId={id} />} onChanged={() => void v.reload()} />}
    </Ekran>
  );
}
