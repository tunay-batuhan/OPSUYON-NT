/** Müşteri hesabı aç (eski panel …/kullanicilar/(sekme)/musteri-ekle/page.tsx). ?firma= ile firma önceden seçilir. */
import { Text, View } from "react-native";
import type { MusteriKullaniciEkle } from "@/lib/loaders/merkez";
import { Card, CardHeader } from "~/components/ui";
import { CustomerUserForm } from "~/components/merkez/kullanici-formlari";
import { Ekran, Lnk, useArama, useBaslik, useMerkezVeri } from "~/components/merkez/ortak";

export default function CustomerUserAddPage() {
  useBaslik("Müşteri hesabı aç");
  const v = useMerkezVeri<MusteriKullaniciEkle>("merkez/kullanicilar/musteri-ekle", useArama());
  return (
    <Ekran v={v}>
      {({ orgs, projects, customerRoles, defaultRoleId, defaultOrgId }) => (
        <Card>
          <CardHeader
            title="Müşteri hesabı aç"
            description="1) Firmayı seçin  2) Erişeceği projeleri işaretleyin  3) Oluşan kullanıcı adı ve parolayı müşteriye iletin."
          />
          {orgs.length === 0 ? (
            <View className="p-5">
              <View className="flex flex-row flex-wrap items-center rounded-lg bg-warning-soft px-4 py-3">
                <Text className="text-sm text-warning">Müşteri hesabı açmadan önce bir firma eklemelisiniz. </Text>
                <Lnk href="/merkez/firmalar/ekle" textClassName="text-sm font-medium text-warning underline">Firma ekle</Lnk>
              </View>
            </View>
          ) : (
            <CustomerUserForm
              key={defaultOrgId ?? ""}
              orgs={orgs}
              projects={projects}
              customerRoles={customerRoles}
              defaultRoleId={defaultRoleId ?? undefined}
              defaultOrgId={defaultOrgId ?? undefined}
            />
          )}
        </Card>
      )}
    </Ekran>
  );
}
