/** Firmalar › Yeni firma ekle (eski panel …/firmalar/(sekme)/ekle/page.tsx). Veri: merkez/firmalar/ekle (yetki). */
import type { FirmaEkle } from "@/lib/loaders/merkez";
import { Card, CardHeader } from "~/components/ui";
import { OrganizationForm } from "~/components/merkez/firma-formlari";
import { Ekran, useBaslik, useMerkezVeri } from "~/components/merkez/ortak";

export default function OrganizationAddPage() {
  useBaslik("Yeni firma ekle");
  const v = useMerkezVeri<FirmaEkle>("merkez/firmalar/ekle");
  return (
    <Ekran v={v}>
      {() => (
        <Card>
          <CardHeader title="Yeni firma" description="Firmayı ekledikten sonra proje tanımlayın ve müşteri için hesap açın." />
          <OrganizationForm />
        </Card>
      )}
    </Ekran>
  );
}
