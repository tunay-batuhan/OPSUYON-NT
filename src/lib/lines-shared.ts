// Hizmet alanlarının saf (sunucuya bağlı olmayan) parçaları: src/lib/lines.ts ve Expo uygulaması (tanıtım sitesi) ortak kullanır.
import type { ServiceLine } from "@/lib/types";

/** Used only if the database is unreachable, so the landing page still renders. */
export const FALLBACK_SERVICE_LINES: ServiceLine[] = [
  { code: "guvenlik", name: "Güvenlik", description: "Özel güvenlik personeli ve operasyon yönetimi", icon: "shield-check", sort_order: 10, is_active: true },
  { code: "temizlik", name: "Temizlik", description: "Temizlik personeli ve operasyon yönetimi", icon: "sparkles", sort_order: 20, is_active: true },
  { code: "danisma_tesis", name: "Danışma", description: "Danışma ve resepsiyon personeli yönetimi", icon: "concierge-bell", sort_order: 40, is_active: true },
  { code: "tesis_yonetimi", name: "Tesis Yönetimi", description: "Tesis ve bina yönetimi hizmetleri", icon: "building-2", sort_order: 45, is_active: true },
  { code: "teknik_personel", name: "Teknik Personel", description: "Teknik personel hizmetleri", icon: "wrench", sort_order: 50, is_active: true },
];

/** Kart başlığı: "Güvenlik Yönetimi"; ad zaten "Yönetimi" ile bitiyorsa tekrar eklenmez ("Tesis Yönetimi"). */
export function lineTitle(name: string): string {
  const n = name.trim();
  return n.toLocaleLowerCase("tr").endsWith("yönetimi") ? n : `${n} Yönetimi`;
}
