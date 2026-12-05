import type { Metadata } from "next";

import { FormsLibrary } from "@/components/forms-library";
import { loadFormlar } from "@/lib/loaders/operasyon-belgeler";

export const metadata: Metadata = { title: "Formlar" };

/** Form şablonları (izin talep, kıyafet teslim, savunma…): merkez ekler, müşteriler indirir. */
export default async function FormsPage() {
  const { items, manage } = await loadFormlar();

  return (
    <>
      <FormsLibrary items={items} manage={manage} />
    </>
  );
}
