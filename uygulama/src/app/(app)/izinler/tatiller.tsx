/** /izinler/tatiller (eski panel src/app/(app)/izinler/tatiller/page.tsx): ekran kaldırıldı, loader /izinler'e yönlendirir. */
import { PageSkeleton } from "~/components/skeletons";
import { useVeri } from "~/lib/use-veri";

export default function Tatiller() {
  useVeri("izinler/tatiller");
  return <PageSkeleton header={false} stats={false} />;
}
