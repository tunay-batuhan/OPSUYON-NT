/**
 * Maaş hesaplama ekranı (eski panel bordrolar/maas/page.tsx). Bugün PAYROLL_CALC_ENABLED kapalı: loader
 * ("bordrolar/maas") /bordrolar'a yönlendirir. Bayrak açılınca ekranın tamamı taşınmalı (bkz. rapor).
 */
import { TeklifEkran, useTeklifArama } from "~/components/finans/teklif-ortak";
import { useVeri } from "~/lib/use-veri";
import { useBaslik } from "~/components/merkez/ortak";

export default function Ekran() {
  useBaslik("Maaş bordrosu");
  const sp = useTeklifArama();
  const v = useVeri<unknown>("bordrolar/maas", sp);
  return <TeklifEkran v={v} stats={false}>{() => null}</TeklifEkran>;
}
