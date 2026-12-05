/**
 * Maaş hesaplama ekranı (eski panel bordrolar/avans/page.tsx). Bugün PAYROLL_CALC_ENABLED kapalı: loader
 * ("bordrolar/avans") /bordrolar'a yönlendirir. Bayrak açılınca ekranın tamamı taşınmalı (bkz. rapor).
 */
import { TeklifEkran, useTeklifArama } from "~/components/finans/teklif-ortak";
import { useVeri } from "~/lib/use-veri";
import { useBaslik } from "~/components/merkez/ortak";

export default function Ekran() {
  useBaslik("Avanslar");
  const sp = useTeklifArama();
  const v = useVeri<unknown>("bordrolar/avans", sp);
  return <TeklifEkran v={v} stats={false}>{() => null}</TeklifEkran>;
}
