/** Eski adres: Müşteri modülleri artık Roller ve yetkiler › Müşteri ekranları sekmesinde (loader yönlendirir). */
import { PageSkeleton } from "~/components/skeletons";
import { useMerkezVeri } from "~/components/merkez/ortak";

export default function ModulesRedirect() {
  useMerkezVeri<never>("merkez/moduller");
  return <PageSkeleton stats={false} />;
}
