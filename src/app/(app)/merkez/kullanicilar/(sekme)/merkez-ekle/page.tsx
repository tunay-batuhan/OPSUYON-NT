import type { Metadata } from "next";
import { Card, CardHeader } from "@/components/ui";
import { StaffUserForm } from "@/components/forms/user-forms";
import { loadMerkezKullaniciEkle } from "@/lib/loaders/merkez";

export const metadata: Metadata = { title: "Merkez personeli ekle" };

/** Merkez kullanıcısını yalnızca süper yönetici açar. */
export default async function StaffUserAddPage() {
  const { staffRoles } = await loadMerkezKullaniciEkle();

  return (
    <>
      <Card>
        <CardHeader title="Merkez personeli ekle" description="Her merkez kullanıcısına ayrı yetki verebilirsiniz: hesabı açtıktan sonra kullanıcı sayfasından tek tek izin verin veya engelleyin." />
        <StaffUserForm staffRoles={staffRoles} />
      </Card>
    </>
  );
}
