import { loadCariFaturalar } from "@/lib/loaders/finans";

/** Faturalar sekmesi kaldırıldı (18 Kasım): fatura ve dosyası Cari Hesap hareketlerinde görülür. */
export default async function InvoiceDocsPage() {
  return loadCariFaturalar();
}
