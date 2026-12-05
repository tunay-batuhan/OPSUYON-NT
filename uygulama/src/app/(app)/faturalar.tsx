/** Faturalar menüsü kaldırıldı (18 Kasım): eski adres loader'da (faturalar) /cari-hesap'a yönlenir. */
import { PageSkeleton } from "~/components/skeletons";
import { useVeri } from "~/lib/use-veri";

export default function Faturalar() {
  useVeri("faturalar");
  return <PageSkeleton stats={false} />;
}
