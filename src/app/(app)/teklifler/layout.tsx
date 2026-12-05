import type { ReactNode } from "react";
import { SectionHeader } from "@/components/section-header";
import { loadTekliflerKabuk } from "@/lib/loaders/finans";

/**
 * Teklifler (yalnızca merkez, satış): sabit başlık + sekmeler (Teklifler / Yeni teklif / Ayarlar);
 * sekme değişince yalnızca içerik yüklenir.
 */
export default async function OffersLayout({ children }: { children: ReactNode }) {
  const { tabs } = await loadTekliflerKabuk();
  return (
    <>
      <SectionHeader
        title="Teklifler"
        description="Müşteriye verilen teklifler ve teklif raporu. Bir teklife tıklayınca hesap tablosu, PDF ve durum açılır."
        descriptions={{
          "/teklifler/yeni": "1. adım: müşteri ve bugün satın aldığı hizmetler; bu haliyle kaydedip gönderebilirsiniz. 2. adım isteğe bağlı: maliyet karşılaştırma (OPSUYON tutarı, KDV, şirket kâr payı ve maliyet kalemleri). Tablette kullanmak için tasarlandı.",
          "/teklifler/ayarlar": "Yeni tekliflerin varsayılanları (kişi başı tutar, KDV, şirket kâr payı, hizmet satırları), fiyata dahil fonlar ve maliyet tablosu oranları.",
        }}
        tabs={tabs}
      />
      {children}
    </>
  );
}
