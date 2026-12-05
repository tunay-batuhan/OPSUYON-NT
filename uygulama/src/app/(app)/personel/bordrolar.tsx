/** Bordrolar ayrı bölüme taşındı (eski panel src/app/(app)/personel/bordrolar/page.tsx, loadPayrollMoved): loader yönlendirir; useVeri oraya gider. */
import { PageSkeleton } from "~/components/skeletons";
import { useAramaParametreleri } from "~/components/projeler/ortak";
import { useVeri } from "~/lib/use-veri";

export default function Yonlendir() {
  const sp = useAramaParametreleri();
  useVeri("personel/bordrolar", sp);
  return <PageSkeleton header={false} stats={false} />;
}
