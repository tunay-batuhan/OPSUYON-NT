import type { ReactNode } from "react";
import { SectionHeader } from "@/components/section-header";
import { loadPuantajKabuk } from "@/lib/loaders/finans";

/** Puantaj: sabit başlık + sekmeler (Puantajlar / Puantaj ekle); sekme değişince yalnızca içerik yüklenir. */
export default async function TimesheetsLayout({ children }: { children: ReactNode }) {
  const { customer, tabs } = await loadPuantajKabuk();
  return (
    <>
      <SectionHeader
        title="Puantaj"
        description={
          customer
            ? "Hizmet, ay ve yıl seçin; ilgili puantaj aşağıda görünür. PDF olarak indirebilirsiniz."
            : "Tüm projelerin puantaj dosyaları. PDF indirebilir, indirmeden Görüntüle ile açabilir veya silebilirsiniz."
        }
        descriptions={{ "/puantaj/ekle": "Proje, ay ve yıl seçip puantaj dosyasını ekleyin; müşteri Puantaj ekranında görür." }}
        tabs={tabs}
      />
      {children}
    </>
  );
}
