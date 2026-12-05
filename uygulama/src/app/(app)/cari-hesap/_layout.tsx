/**
 * Cari Hesap: sabit başlık + sekmeler (eski panel src/app/(app)/cari-hesap/layout.tsx).
 * Merkez: Cari Hesap / Fatura girişi / Tahsilat girişi · Müşteri: Cari Hesap ("cari-hesap-kabuk" loader'ı).
 */
import { Slot } from "expo-router";
import type { CariHesapKabukData } from "@/lib/loaders/finans-cari";
import { SectionHeader } from "~/components/section-header";
import { useVeri } from "~/lib/use-veri";

export default function CariHesapDuzeni() {
  const { data } = useVeri<CariHesapKabukData>("cari-hesap-kabuk");
  return (
    <>
      {data && (
        <SectionHeader
          title="Cari Hesap"
          tabs={data.tabs}
          descriptions={{
            "/cari-hesap": "Firma bazında faturalar, tahsilatlar ve bakiye (tüm faturalar − tüm tahsilatlar). Ekli dosyaları görüntüleyin, Rapor al ile ekstre PDF alın.",
            "/cari-hesap/fatura-ekle": "Firmaya fatura girin: tarih, saat, açıklama, genel toplam ve isteğe bağlı fatura dosyası.",
            "/cari-hesap/tahsilat-ekle": "Firmadan yapılan tahsilatı girin: tarih, saat, açıklama, tahsilat tutarı ve isteğe bağlı dekont.",
            "/cari-hesap/faturalar": "Ay ve yıl seçin; o döneme ait faturayı PDF olarak indirin.",
          }}
        />
      )}
      <Slot />
    </>
  );
}
