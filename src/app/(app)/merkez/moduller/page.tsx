import { loadModuller } from "@/lib/loaders/merkez";

/** Eski adres: Müşteri modülleri artık Roller ve yetkiler › Müşteri ekranları sekmesinde. */
export default async function ModulesRedirect() {
  return loadModuller();
}
