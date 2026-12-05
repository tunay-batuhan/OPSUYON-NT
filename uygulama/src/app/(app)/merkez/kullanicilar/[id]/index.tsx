/** Kullanıcı detayı › Hesap (eski panel …/kullanicilar/[id]/page.tsx): parola, erişim (kısıtla/aktifleştir), merkez rolü. */
import { Platform, Text, View } from "react-native";
import type { KullaniciHesap } from "@/lib/loaders/merkez";
import { formatDateTime } from "@/lib/format";
import { Card, CardHeader, cn } from "~/components/ui";
import { ResetPasswordForm, StaffRoleForm } from "~/components/merkez/kullanici-formlari";
import { Ekran, EylemDugmesi, useMerkezVeri, useParca } from "~/components/merkez/ortak";

const web = Platform.OS === "web";

export default function UserAccountPage() {
  const id = useParca("id");
  const v = useMerkezVeri<KullaniciHesap>(`merkez/kullanicilar/${id}`);
  return (
    <Ekran v={v}>
      {({ u, manage, isSelf, staffRoles }) => (
        <Card>
          <CardHeader title="Hesap" description={`Son giriş: ${formatDateTime(u.last_login_at)}`} />
          {manage ? (
            <View className={cn("gap-6 p-5", web && "grid lg:grid-cols-2")}>
              <ResetPasswordForm key={u.id} userId={u.id} />

              <View className="space-y-3">
                <Text className="text-sm font-medium text-fg">Erişim</Text>
                <Text className="text-sm text-muted">
                  {u.is_active ? "Kısıtlandığında kullanıcı anında sisteme giremez." : "Hesap kısıtlı; yeniden aktifleştirebilirsiniz."}
                </Text>
                <View className="flex-row">
                  <EylemDugmesi
                    ad="users.setUserActive"
                    alanlar={{ id: u.id, active: u.is_active ? "0" : "1" }}
                    disabled={isSelf}
                    className={cn("h-10 justify-center rounded-lg px-4 text-sm font-medium disabled:opacity-50", u.is_active ? "bg-danger-soft text-danger" : "bg-success-soft text-success")}
                    textClassName={cn("text-sm font-medium", u.is_active ? "text-danger" : "text-success")}
                  >
                    {u.is_active ? "Hesabı kısıtla" : "Hesabı aktifleştir"}
                  </EylemDugmesi>
                </View>
                {isSelf && <Text className="text-xs text-muted">Kendi hesabınızı kısıtlayamazsınız.</Text>}
              </View>

              {u.kind === "staff" && (
                <View className="lg:col-span-2">
                  <StaffRoleForm key={u.id} userId={u.id} roleId={u.staff_role_id ?? ""} roles={staffRoles.map((r) => ({ value: r.id, label: r.name }))} />
                </View>
              )}
            </View>
          ) : (
            <Text className="p-5 text-sm text-muted">Kullanıcıları yönetme yetkiniz yok.</Text>
          )}
        </Card>
      )}
    </Ekran>
  );
}
