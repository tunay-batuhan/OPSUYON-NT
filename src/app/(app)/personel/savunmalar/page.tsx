import { loadDefensesMoved } from "@/lib/loaders/personel";

/** Savunmalar ve İhtarlar artık üst menüde ayrı sekme. */
export default async function DefensesMovedPage() {
  return loadDefensesMoved();
}
