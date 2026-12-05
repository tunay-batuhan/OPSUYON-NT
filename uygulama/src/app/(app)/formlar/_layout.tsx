/**
 * Formlar: sabit başlık + sekmeler (Form listesi / Form ekle); sekme değişince yalnızca içerik yüklenir.
 * Eski panel src/app/(app)/formlar/layout.tsx. Veri: "formlar-kabuk".
 */
import { Slot } from "expo-router";
import type { FormlarKabukData } from "@/lib/loaders/operasyon-belgeler";
import { SectionHeader } from "~/components/section-header";
import { useVeri } from "~/lib/use-veri";

export default function FormlarDuzeni() {
  const { data } = useVeri<FormlarKabukData>("formlar-kabuk");
  const manage = Boolean(data?.manage);
  return (
    <>
      <SectionHeader
        title="Formlar"
        description="İzin, kıyafet teslim, savunma gibi form şablonları. Arama kutusuna birkaç harf yazarak formu bulun."
        descriptions={{ "/formlar/ekle": "Eklenen form, formları görme yetkisi olan tüm müşterilerde listelenir." }}
        tabs={manage ? [{ href: "/formlar", label: "Form listesi", exact: true }, { href: "/formlar/ekle", label: "Form ekle" }] : []}
      />
      <Slot />
    </>
  );
}
