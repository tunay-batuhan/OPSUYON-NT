/** Teklifi düzenle (eski panel teklifler/[id]/duzenle/page.tsx). Veri: "teklifler/:id/duzenle" loader'ı. */
import { Text } from "react-native";
import { ChevronLeft } from "lucide-react-native";
import type { TeklifDuzenleData } from "@/lib/loaders/finans-teklifler";
import { OfferForm } from "~/components/finans/teklif-form";
import { TeklifBag, TeklifEkran, useTeklifParca } from "~/components/finans/teklif-ortak";
import { Ikon } from "~/components/icon";
import { useVeri } from "~/lib/use-veri";
import { useBaslik } from "~/components/merkez/ortak";

export default function TeklifDuzenle() {
  useBaslik("Teklifi düzenle");
  const id = useTeklifParca("id");
  const v = useVeri<TeklifDuzenleData>(`teklifler/${id}/duzenle`);
  return (
    <TeklifEkran v={v} stats={false}>
      {(data) => (
        <>
          <TeklifBag href={`/teklifler/${id}`} className="mb-4 inline-flex flex-row items-center gap-1 self-start text-sm text-muted hover:text-fg">
            <Ikon icon={ChevronLeft} className="size-4 text-muted" />
            <Text className="text-sm text-muted">{`${data.offerNo} · ${data.customerName}`}</Text>
          </TeklifBag>
          <OfferForm key={data.id} defaults={data.defaults} settings={data.settings} />
        </>
      )}
    </TeklifEkran>
  );
}
