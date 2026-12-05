/** Savunmalar ayrı bölüme taşındı (eski panel src/app/(app)/personel/savunmalar/page.tsx, loadDefensesMoved): loader yönlendirir; useVeri oraya gider. */
import { PageSkeleton } from "~/components/skeletons";
import { useAramaParametreleri } from "~/components/projeler/ortak";
import { useVeri } from "~/lib/use-veri";

export default function Yonlendir() {
  const sp = useAramaParametreleri();
  useVeri("personel/savunmalar", sp);
  return <PageSkeleton header={false} stats={false} />;
}
