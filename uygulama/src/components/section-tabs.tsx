/**
 * Bölüm alt sayfaları sekme olarak (Personel, Devriye Sistemi, Cari Hesap). Eski panelde sunucu bileşeniydi ve
 * sekmeleri kendisi hesaplıyordu (src/lib/menu.ts → sectionPages). Expo'da sekmeler ekranın loader verisiyle gelir:
 * loader `sectionPages(section, user, enabledModules)` sonucunu döndürür, ekran buraya verir. Tek sekme kalırsa çizilmez.
 */
import { Tabs, type TabItem } from "./tabs";

export function SectionTabs({ items }: { items: TabItem[] | null | undefined }) {
  return items && items.length > 1 ? <Tabs items={items} /> : null;
}
