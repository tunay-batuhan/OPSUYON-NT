/** Proje PIN'leri artık her projenin "Noktalar ve PIN" ekranında (eski panel devriye/(sekme)/pinler/page.tsx): loader yönlendirir. */
import { PageSkeleton } from "~/components/skeletons";
import { useVeri } from "~/lib/use-veri";

export default function DevriyePinler() {
  useVeri("devriye/pinler");
  return <PageSkeleton header={false} stats={false} />;
}
