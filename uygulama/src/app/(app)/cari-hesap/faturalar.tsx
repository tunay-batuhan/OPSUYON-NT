/** Faturalar sekmesi kaldırıldı (18 Kasım): loader (cari-hesap/faturalar) /cari-hesap'a yönlenir. */
import { PageSkeleton } from "~/components/skeletons";
import { useVeri } from "~/lib/use-veri";

export default function CariFaturalar() {
  useVeri("cari-hesap/faturalar");
  return <PageSkeleton header={false} stats={false} />;
}
