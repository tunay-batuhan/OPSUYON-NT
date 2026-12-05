/**
 * Merkez: "Eğitim ekle" → personel evrakı ekleme ekranı, kategori "Eğitim" seçili (personel verilirse o da seçili).
 * Eski panel src/app/(app)/egitimler/add-training-button.tsx; görünürlük loader'da (`canAdd`).
 */
import { Text } from "react-native";
import { FilePlus2 } from "lucide-react-native";
import { Ikon } from "~/components/icon";
import { btn, btnText } from "~/components/ui";
import { Bag } from "~/components/operasyon/ortak";

export function AddTrainingButton({ show, personnelId, variant = "primary" }: { show: boolean; personnelId?: string; variant?: "primary" | "secondary" }) {
  if (!show) return null;
  const q = new URLSearchParams({ kategori: "egitim" });
  if (personnelId) q.set("personel", personnelId);
  return (
    <Bag href={`/merkez/personel/evrak-ekle?${q}`} className={btn(variant, "sm")}>
      <Ikon icon={FilePlus2} className={variant === "primary" ? "size-4 text-brand-fg" : "size-4 text-fg"} />
      <Text className={btnText(variant, "sm")}>Eğitim ekle</Text>
    </Bag>
  );
}
