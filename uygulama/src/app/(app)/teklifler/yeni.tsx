/** Yeni teklif (eski panel teklifler/yeni/page.tsx): varsayılanlar Ayarlar'dan. Veri: "teklifler/yeni" loader'ı. */
import type { YeniTeklifData } from "@/lib/loaders/finans-teklifler";
import { OfferForm } from "~/components/finans/teklif-form";
import { TeklifEkran } from "~/components/finans/teklif-ortak";
import { useVeri } from "~/lib/use-veri";
import { useBaslik } from "~/components/merkez/ortak";

export default function YeniTeklif() {
  useBaslik("Yeni teklif");
  const v = useVeri<YeniTeklifData>("teklifler/yeni");
  return <TeklifEkran v={v} stats={false}>{({ defaults, settings }) => <OfferForm defaults={defaults} settings={settings} />}</TeklifEkran>;
}
