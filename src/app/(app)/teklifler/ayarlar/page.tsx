import type { Metadata } from "next";
import { Card, CardHeader } from "@/components/ui";
import { OfferSettingsForm } from "@/components/offers/offer-settings-form";
import { loadTeklifAyarlari } from "@/lib/loaders/finans";

export const metadata: Metadata = { title: "Teklif ayarları" };

export default async function OfferSettingsPage() {
  const { defaults } = await loadTeklifAyarlari();
  return (
    <div className="max-w-3xl space-y-6">
      <Card>
        <CardHeader title="Yeni teklif varsayılanları ve maliyet oranları" description="Her teklifte ayrıca değiştirilebilir. Kayıtlı teklifler bu ayardan etkilenmez." />
        <OfferSettingsForm defaults={defaults} />
      </Card>
    </div>
  );
}
