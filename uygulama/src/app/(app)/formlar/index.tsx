/** Form şablonları (eski panel src/app/(app)/formlar/page.tsx). Veri: "formlar". */
import type { FormlarData } from "@/lib/loaders/operasyon-belgeler";
import { FormsLibrary } from "~/components/operasyon/belgeler/formlar-listesi";
import { Ekran, useBaslik } from "~/components/operasyon/ortak";
import { useVeri } from "~/lib/use-veri";

export default function FormlarSayfasi() {
  useBaslik("Formlar");
  const v = useVeri<FormlarData>("formlar");
  return <Ekran v={v}>{({ items, manage }) => <FormsLibrary items={items} manage={manage} onChanged={() => void v.reload()} />}</Ekran>;
}
