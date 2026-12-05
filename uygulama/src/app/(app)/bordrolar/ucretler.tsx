/**
 * Maaş hesaplama ekranı (eski panel bordrolar/ucretler/page.tsx). Bugün PAYROLL_CALC_ENABLED kapalı: loader
 * ("bordrolar/ucretler") /bordrolar'a yönlendirir. Bayrak açılınca ekranın tamamı taşınmalı (bkz. rapor).
 */
import { TeklifEkran, useTeklifArama } from "~/components/finans/teklif-ortak";
import { useVeri } from "~/lib/use-veri";
import { useBaslik } from "~/components/merkez/ortak";

export default function Ekran() {
  useBaslik("Ücret tanımları");
  const sp = useTeklifArama();
  const v = useVeri<unknown>("bordrolar/ucretler", sp);
  return <TeklifEkran v={v} stats={false}>{() => null}</TeklifEkran>;
}
