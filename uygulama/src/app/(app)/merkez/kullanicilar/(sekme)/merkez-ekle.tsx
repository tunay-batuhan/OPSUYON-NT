/** Merkez personeli ekle (eski panel …/kullanicilar/(sekme)/merkez-ekle/page.tsx). Yalnızca süper yönetici (loader 404). */
import type { MerkezKullaniciEkle } from "@/lib/loaders/merkez";
import { Card, CardHeader } from "~/components/ui";
import { StaffUserForm } from "~/components/merkez/kullanici-formlari";
import { Ekran, useBaslik, useMerkezVeri } from "~/components/merkez/ortak";

export default function StaffUserAddPage() {
  useBaslik("Merkez personeli ekle");
  const v = useMerkezVeri<MerkezKullaniciEkle>("merkez/kullanicilar/merkez-ekle");
  return (
    <Ekran v={v}>
      {({ staffRoles }) => (
        <Card>
          <CardHeader title="Merkez personeli ekle" description="Her merkez kullanıcısına ayrı yetki verebilirsiniz: hesabı açtıktan sonra kullanıcı sayfasından tek tek izin verin veya engelleyin." />
          <StaffUserForm staffRoles={staffRoles} />
        </Card>
      )}
    </Ekran>
  );
}
