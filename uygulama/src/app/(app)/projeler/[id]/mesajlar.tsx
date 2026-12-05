/** Proje › Yazışma: Mesajlar ekranına yönlenir (eski panel src/app/(app)/projeler/[id]/mesajlar/page.tsx). */
import { useParca } from "~/components/projeler/ortak";
import { PageSkeleton } from "~/components/skeletons";
import { useVeri } from "~/lib/use-veri";

export default function ProjeMesajlar() {
  const id = useParca("id");
  // loader yönlendirir (/mesajlar?proje=…); useVeri oraya gider
  useVeri(`projeler/${id}/mesajlar`);
  return <PageSkeleton header={false} stats={false} />;
}
