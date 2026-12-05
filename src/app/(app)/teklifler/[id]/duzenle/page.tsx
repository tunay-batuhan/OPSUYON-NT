import Link from "next/link";
import type { Metadata } from "next";
import { ChevronLeft } from "lucide-react";
import { OfferForm } from "@/components/offers/offer-form";
import { loadTeklifDuzenle } from "@/lib/loaders/finans";

export const metadata: Metadata = { title: "Teklifi düzenle" };

export default async function EditOfferPage({ params }: PageProps<"/teklifler/[id]/duzenle">) {
  const { id } = await params;
  const data = await loadTeklifDuzenle({ params: [id], searchParams: new URLSearchParams() });
  return (
    <>
      <Link href={`/teklifler/${id}`} className="mb-4 inline-flex items-center gap-1 text-sm text-muted hover:text-fg">
        <ChevronLeft className="size-4" aria-hidden /> {data.offerNo} · {data.customerName}
      </Link>
      <OfferForm defaults={data.defaults} settings={data.settings} />
    </>
  );
}
