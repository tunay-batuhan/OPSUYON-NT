/**
 * Roller ve yetkiler (eski panel src/app/(app)/merkez/yetkiler/layout.tsx): sabit başlık + sekmeler; sekme değişince
 * yalnızca içerik yüklenir. Erişim denetimi her ekranın loader'ında yapılır.
 */
import { Slot } from "expo-router";
import { SectionHeader } from "~/components/section-header";

export default function AccessLayout() {
  return (
    <>
      <SectionHeader
        title="Roller ve yetkiler"
        tabs={[
          { href: "/merkez/yetkiler", label: "Genel bakış", exact: true },
          { href: "/merkez/yetkiler/merkez-rolleri", label: "Merkez rolleri" },
          { href: "/merkez/yetkiler/musteri-rolleri", label: "Müşteri rolleri" },
          { href: "/merkez/yetkiler/musteri-ekranlari", label: "Müşteri ekranları" },
        ]}
        descriptions={{
          "/merkez/yetkiler": "Kim neyi görür, neyi değiştirebilir? Roller birer yetki paketidir; buradan tanımlanır ve hesaplara verilir.",
          "/merkez/yetkiler/merkez-rolleri": "Merkez çalışanlarının rolleri. Yeni rol açabilir, rollerin yetkilerini seçebilirsiniz.",
          "/merkez/yetkiler/musteri-rolleri": "Müşteri hesaplarının rolleri. Hesaba proje bazında verilir; görme yetkileri ve site müdürü işlemleri (görev atama, personel hesabı, avans, maaş hesaplama) içerir.",
          "/merkez/yetkiler/musteri-ekranlari": "Müşteri panelinde hangi ekranların bulunduğu: tüm müşteriler için tek açma/kapama. Merkez tarafı etkilenmez.",
        }}
      />
      <Slot />
    </>
  );
}
