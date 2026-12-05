import type { Metadata } from "next";
import { OfferForm } from "@/components/offers/offer-form";
import { loadYeniTeklif } from "@/lib/loaders/finans";

export const metadata: Metadata = { title: "Yeni teklif" };

export default async function NewOfferPage() {
  const { defaults, settings } = await loadYeniTeklif();
  return <OfferForm defaults={defaults} settings={settings} />;
}
