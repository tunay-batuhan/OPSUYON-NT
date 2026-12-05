/** Firma detayı › Firma bilgileri (eski panel …/firmalar/[id]/page.tsx). Veri: merkez/firmalar/:id. */
import { Text, View } from "react-native";
import type { Firma } from "@/lib/loaders/merkez";
import { Card, CardHeader } from "~/components/ui";
import { OrganizationEditForm } from "~/components/merkez/firma-formlari";
import { Ekran, EylemDugmesi, useMerkezVeri, useParca } from "~/components/merkez/ortak";

export default function OrganizationInfoPage() {
  const id = useParca("id");
  const v = useMerkezVeri<Firma>(`merkez/firmalar/${id}`);
  return (
    <Ekran v={v}>
      {({ org: o, manage }) =>
        !manage ? (
          <Card>
            <CardHeader title="Firma bilgileri" />
            <View className="grid gap-4 p-5 text-sm sm:grid-cols-2">
              {([["Yetkili", o.contact_name], ["Vergi dairesi", o.tax_office], ["Vergi no", o.tax_no], ["Telefon", o.phone], ["E-posta", o.email], ["Adres", o.address]] as const).map(([k, val]) => (
                <View key={k}>
                  <Text className="text-sm text-muted">{k}</Text>
                  <Text className="text-sm font-medium text-fg">{val || "—"}</Text>
                </View>
              ))}
            </View>
          </Card>
        ) : (
          <Card>
            <CardHeader
              title="Firma bilgileri"
              description="Yetkili, vergi dairesi, vergi no, adres ve telefon zorunludur."
              action={
                <View className="flex flex-row gap-3 text-sm">
                  {o.status !== "active" && (
                    <EylemDugmesi ad="projects.setOrganizationStatus" alanlar={{ id: o.id, status: "active" }} textClassName="text-sm font-medium text-brand hover:underline">Aktifleştir</EylemDugmesi>
                  )}
                  {o.status === "active" && (
                    <EylemDugmesi ad="projects.setOrganizationStatus" alanlar={{ id: o.id, status: "suspended" }} textClassName="text-sm font-medium text-warning hover:underline">Askıya al</EylemDugmesi>
                  )}
                  {o.status !== "archived" && (
                    <EylemDugmesi ad="projects.setOrganizationStatus" alanlar={{ id: o.id, status: "archived" }} textClassName="text-sm text-muted hover:underline">Arşivle</EylemDugmesi>
                  )}
                </View>
              }
            />
            <OrganizationEditForm key={o.id} org={o} />
          </Card>
        )
      }
    </Ekran>
  );
}
