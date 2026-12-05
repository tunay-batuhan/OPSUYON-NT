import type { ReactNode } from "react";
import { SectionHeader } from "@/components/section-header";
import { loadKullanicilarSekme } from "@/lib/loaders/merkez";

/** Kullanıcılar & hesaplar: sabit başlık + sekmeler (Hesaplar · Müşteri hesabı aç · Merkez personeli ekle). Kullanıcı detayı bu grubun dışında. */
export default async function UsersLayout({ children }: { children: ReactNode }) {
  const { tabs } = await loadKullanicilarSekme();
  return (
    <>
      <SectionHeader
        title="Kullanıcılar & hesaplar"
        description="Firmaları ve hesapları yalnızca merkez tanımlar. Müşteri, kendisine tanımlanan kullanıcı adı ve parola ile aynı giriş ekranından girer; yetkisi olan ekranlar otomatik açılır."
        tabs={tabs}
      />
      {children}
    </>
  );
}
