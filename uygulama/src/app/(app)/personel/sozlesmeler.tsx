/** Sekme kalktı: tüm sözleşmeler Özlük Evrakları altında (eski panel src/app/(app)/personel/sozlesmeler/page.tsx, loadContractsMoved): loader yönlendirir; useVeri oraya gider. */
import { PageSkeleton } from "~/components/skeletons";
import { useAramaParametreleri } from "~/components/projeler/ortak";
import { useVeri } from "~/lib/use-veri";

export default function Yonlendir() {
  const sp = useAramaParametreleri();
  useVeri("personel/sozlesmeler", sp);
  return <PageSkeleton header={false} stats={false} />;
}
