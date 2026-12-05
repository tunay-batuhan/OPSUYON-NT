/** Nokta ekleme artık projenin kendi ekranında (eski panel devriye/(sekme)/noktalar/ekle/page.tsx): loader yönlendirir. */
import { PageSkeleton } from "~/components/skeletons";
import { useArama } from "~/components/operasyon/ortak";
import { useVeri } from "~/lib/use-veri";

export default function DevriyeNoktaEkle() {
  useVeri("devriye/noktalar/ekle", useArama());
  return <PageSkeleton header={false} stats={false} />;
}
