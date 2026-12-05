import { loadFaturalar } from "@/lib/loaders/finans";

/** Faturalar menüsü kaldırıldı (18 Kasım): faturalar Cari Hesap'ta girilir ve görülür. Eski bağlantılar oraya döner. */
export default async function InvoicesPage() {
  return loadFaturalar();
}
