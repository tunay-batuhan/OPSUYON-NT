/**
 * Teklifler (yalnızca merkez, satış): sabit başlık + sekmeler (Teklifler / Yeni teklif / Ayarlar); sekme değişince
 * yalnızca içerik yüklenir. Eski panel src/app/(app)/teklifler/layout.tsx. Veri: "teklifler-kabuk" loader'ı
 * (yetkisiz kullanıcıyı /merkez?yetki=yok adresine yönlendirir).
 */
import { Slot } from "expo-router";
import type { TekliflerKabukData } from "@/lib/loaders/finans-teklifler";
import { SectionHeader } from "~/components/section-header";
import { PageSkeleton } from "~/components/skeletons";
import { useVeri } from "~/lib/use-veri";

export default function TekliflerDuzeni() {
  const { data } = useVeri<TekliflerKabukData>("teklifler-kabuk");
  if (!data) return <PageSkeleton header stats={false} />;
  return (
    <>
      <SectionHeader
        title="Teklifler"
        description="Müşteriye verilen teklifler ve teklif raporu. Bir teklife tıklayınca hesap tablosu, PDF ve durum açılır."
        descriptions={{
          "/teklifler/yeni": "1. adım: müşteri ve bugün satın aldığı hizmetler; bu haliyle kaydedip gönderebilirsiniz. 2. adım isteğe bağlı: maliyet karşılaştırma (OPSUYON tutarı, KDV, şirket kâr payı ve maliyet kalemleri). Tablette kullanmak için tasarlandı.",
          "/teklifler/ayarlar": "Yeni tekliflerin varsayılanları (kişi başı tutar, KDV, şirket kâr payı, hizmet satırları), fiyata dahil fonlar ve maliyet tablosu oranları.",
        }}
        tabs={data.tabs}
      />
      <Slot />
    </>
  );
}
