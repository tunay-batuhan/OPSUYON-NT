/** Teklif ayarları (eski panel teklifler/ayarlar/page.tsx). Veri: "teklifler/ayarlar" loader'ı. */
import { View } from "react-native";
import type { TeklifAyarlariData } from "@/lib/loaders/finans-teklifler";
import { OfferSettingsForm } from "~/components/finans/teklif-ayarlar-form";
import { TeklifEkran } from "~/components/finans/teklif-ortak";
import { Card, CardHeader } from "~/components/ui";
import { useVeri } from "~/lib/use-veri";
import { useBaslik } from "~/components/merkez/ortak";

export default function TeklifAyarlari() {
  useBaslik("Teklif ayarları");
  const v = useVeri<TeklifAyarlariData>("teklifler/ayarlar");
  return (
    <TeklifEkran v={v} stats={false}>
      {({ defaults }) => (
        <View className="max-w-3xl gap-6">
          <Card>
            <CardHeader title="Yeni teklif varsayılanları ve maliyet oranları" description="Her teklifte ayrıca değiştirilebilir. Kayıtlı teklifler bu ayardan etkilenmez." />
            <OfferSettingsForm defaults={defaults} />
          </Card>
        </View>
      )}
    </TeklifEkran>
  );
}
