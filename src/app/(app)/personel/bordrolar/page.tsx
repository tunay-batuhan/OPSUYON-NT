import { loadPayrollMoved } from "@/lib/loaders/personel";

/** Bordrolar artık Personel altında değil, üst menüde ayrı sekme (Puantaj gibi). */
export default async function PayrollMovedPage() {
  return loadPayrollMoved();
}
