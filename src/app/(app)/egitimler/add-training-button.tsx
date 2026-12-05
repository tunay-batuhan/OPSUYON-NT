import Link from "next/link";
import { FilePlus2 } from "lucide-react";
import { btn } from "@/components/ui";

/**
 * Merkez: "Eğitim ekle" → personel evrakı ekleme ekranı, kategori "Eğitim" seçili (personel verilirse o da seçili).
 * Müşteride ya da evrak yükleme yetkisi olmayan merkez kullanıcısında hiç görünmez (`show`: loader hesaplar,
 * src/lib/loaders/operasyon-personel-belgeler.ts).
 */
export function AddTrainingButton({ show, personnelId, variant = "primary" }: { show: boolean; personnelId?: string; variant?: "primary" | "secondary" }) {
  if (!show) return null;
  const q = new URLSearchParams({ kategori: "egitim" });
  if (personnelId) q.set("personel", personnelId);
  return (
    <Link href={`/merkez/personel/evrak-ekle?${q}`} className={btn(variant, "sm")}>
      <FilePlus2 className="size-4" aria-hidden /> Eğitim ekle
    </Link>
  );
}
