/**
 * /bordrolarim (eski panel src/app/(portal)/bordrolarim/page.tsx): personel bordro görmez (18 Kasım, müşteri isteği).
 * Eski bağlantı Görevlerim'e döner: "bordrolarim" loader'ı (loadBordrolarim) yönlendirir, useVeri oraya gider.
 */
import { useVeri } from "~/lib/use-veri";

export default function BordrolarimEkrani() {
  useVeri<never>("bordrolarim");
  return null;
}
