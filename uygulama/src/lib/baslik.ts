import { useEffect } from "react";
import { Platform } from "react-native";
import { BRAND, BRAND_TAGLINE } from "@/lib/brand";

/** Kök düzenin varsayılan başlığı (eski panel src/app/layout.tsx → metadata.title.default). */
export const VARSAYILAN_BASLIK = `${BRAND} — ${BRAND_TAGLINE}`;

/**
 * Sekme başlığı (eski: export const metadata = { title }), şablon "<başlık> · OPSUYON".
 * Ekrandan çıkınca varsayılana döner: başlığı olmayan ekrana geçince öncekinin başlığı kalmaz (eski panelde her
 * sayfa kendi metadata'sını taşır, olmayan varsayılanı gösterir). React önce eski ekranın temizliğini, sonra yeni
 * ekranın etkisini çalıştırır; sıra doğru kalır.
 */
export function useBaslik(title: string | undefined) {
  useEffect(() => {
    if (Platform.OS !== "web" || !title || typeof document === "undefined") return;
    document.title = `${title} · ${BRAND}`;
    return () => {
      document.title = VARSAYILAN_BASLIK;
    };
  }, [title]);
}
