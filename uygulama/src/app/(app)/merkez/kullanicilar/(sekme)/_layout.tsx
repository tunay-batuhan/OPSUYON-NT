/**
 * Kullanıcılar & hesaplar (eski panel src/app/(app)/merkez/kullanicilar/(sekme)/layout.tsx): sabit başlık + sekmeler
 * (Hesaplar · Müşteri hesabı aç · Merkez personeli ekle). Veri: merkez/kullanicilar/_layout.
 */
import { Slot } from "expo-router";
import type { KullanicilarSekme } from "@/lib/loaders/merkez";
import { SectionHeader } from "~/components/section-header";
import { useMerkezVeri } from "~/components/merkez/ortak";

export default function UsersLayout() {
  const v = useMerkezVeri<KullanicilarSekme>("merkez/kullanicilar/_layout");
  return (
    <>
      <SectionHeader
        title="Kullanıcılar & hesaplar"
        description="Firmaları ve hesapları yalnızca merkez tanımlar. Müşteri, kendisine tanımlanan kullanıcı adı ve parola ile aynı giriş ekranından girer; yetkisi olan ekranlar otomatik açılır."
        tabs={v.data?.tabs ?? []}
      />
      <Slot />
    </>
  );
}
