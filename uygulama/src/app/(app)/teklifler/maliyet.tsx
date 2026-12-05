/**
 * Maliyet karşılaştırma artık "Yeni teklif"in 2. adımı (isteğe bağlı); eski adres oraya yönlenir
 * (eski panel teklifler/maliyet/page.tsx). Loader yönlendirir; o sırada içerik iskeleti görünür.
 */
import { PageSkeleton } from "~/components/skeletons";
import { useVeri } from "~/lib/use-veri";

export default function TeklifMaliyet() {
  useVeri<never>("teklifler/maliyet");
  return <PageSkeleton header={false} stats={false} />;
}
