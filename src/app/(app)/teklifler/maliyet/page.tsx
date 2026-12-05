import { loadTeklifMaliyet } from "@/lib/loaders/finans";

/** Maliyet karşılaştırma artık "Yeni teklif"in 2. adımı (isteğe bağlı); eski adres oraya yönlenir. */
export default async function CostOfferPage() {
  return loadTeklifMaliyet();
}
