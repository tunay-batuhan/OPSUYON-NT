/**
 * Müşteri › Personel (eski panel src/app/(app)/personel/(sekme)/layout.tsx): sekmeli ekranlarda (Tüm Personel ·
 * Özlük Evrakları · Yıllık İzinler · Kıyafet ve Ekipman) sabit başlık + sekmeler. Veri: "personel/sekme".
 * Kişi detay sayfaları sekmesizdir (eskide (sekme) grubunun dışında).
 *
 * Neden grup yok: expo-router "(sekme)/index" ekranının adresini "/personel/" (sonda eğik çizgi) üretiyor; eski
 * panel ve testler "/personel" bekler. Sekmeli ekranlar bu düzende adrese bakılarak seçilir.
 */
import { Slot, usePathname } from "expo-router";
import type { PersonnelSectionData } from "@/lib/loaders/personel";
import { SectionHeader } from "~/components/section-header";
import { useVeri } from "~/lib/use-veri";

const SEKMELER = ["/personel", "/personel/ozluk", "/personel/izinler", "/personel/kiyafet"];

export default function PersonnelLayout() {
  const pathname = usePathname().replace(/\/$/, "");
  const sekmeli = SEKMELER.includes(pathname);
  const v = useVeri<PersonnelSectionData>(sekmeli ? "personel/sekme" : null);
  return (
    <>
      {sekmeli && <SectionHeader title={v.data?.title ?? "Personel"} tabs={v.data?.tabs ?? []} descriptions={v.data?.descriptions ?? {}} />}
      <Slot />
    </>
  );
}
