/** Kullanıcı detayı › Proje erişimleri (eski panel …/kullanicilar/[id]/erisim/page.tsx): proje rolü, erişimi kaldır, izin istisnaları. */
import { useState } from "react";
import { Text, View } from "react-native";
import type { KullaniciErisim, Member } from "@/lib/loaders/merkez";
import { Select } from "~/components/select";
import { Card, CardHeader, EmptyState, cn, inputClsOto } from "~/components/ui";
import { Acilir, Ekran, EylemDugmesi, Lnk, useBaslik, useMerkezVeri, useParca } from "~/components/merkez/ortak";

type Data = KullaniciErisim;

function RoleChange({ m, userId, roles }: { m: Member; userId: string; roles: Data["customerRoles"] }) {
  const [roleId, setRoleId] = useState(m.role_id);
  return (
    <View className="flex flex-row items-center gap-2">
      <Select
        aria-label="Rol"
        name="role_id"
        value={roleId}
        onValueChange={setRoleId}
        options={roles.map((r) => ({ value: r.id, label: r.name }))}
        className={inputClsOto + " h-9"}
      />
      <EylemDugmesi
        ad="users.changeMembershipRole"
        alanlar={{ id: m.id, user_id: userId, role_id: roleId }}
        className="h-9 justify-center rounded-lg border border-border px-3 text-sm hover:bg-surface-2"
        textClassName="text-sm text-fg"
      >
        Rolü değiştir
      </EylemDugmesi>
    </View>
  );
}

function MemberItem({ m, data }: { m: Member; data: Data }) {
  const { userId, manage, roleGrants, overrides, permissions, customerRoles } = data;
  const base = new Set(roleGrants[m.role_id] ?? []);
  const ov = new Map(Object.entries(overrides[m.id] ?? {}));
  return (
    <View role="listitem" className="p-5">
      <View className="flex flex-row flex-wrap items-center justify-between gap-3">
        <Lnk href={`/projeler/${m.projects?.id}`} className="hover:text-brand" textClassName="font-medium text-fg hover:text-brand">
          {m.projects?.name ?? ""}
        </Lnk>
        {manage && (
          <View className="flex flex-row flex-wrap items-center gap-2">
            <RoleChange key={m.role_id} m={m} userId={userId} roles={customerRoles} />
            <EylemDugmesi
              ad="users.removeMembership"
              alanlar={{ id: m.id, user_id: userId }}
              className="h-9 justify-center rounded-lg px-3 text-sm text-danger hover:bg-danger-soft"
              textClassName="text-sm text-danger"
            >
              Erişimi kaldır
            </EylemDugmesi>
          </View>
        )}
      </View>

      <Acilir
        className="mt-4 rounded-xl border border-border"
        summaryClassName="px-4 py-2.5"
        summary={
          <Text className="text-sm font-medium text-fg">
            İzinleri ince ayarla <Text className="text-muted">({ov.size} istisna)</Text>
          </Text>
        }
      >
        <View role="list" className="divide-y divide-border border-t border-border">
          {permissions.map((p) => {
            const state = ov.has(p.code) ? (ov.get(p.code) ? "allow" : "deny") : "default";
            const effective = state === "allow" || (state === "default" && base.has(p.code));
            return (
              <View role="listitem" key={p.code} className="flex flex-row flex-wrap items-center justify-between gap-3 px-4 py-2.5 text-sm">
                <Text className="shrink text-sm text-fg">
                  {p.description}
                  <Text className={cn("ml-2 text-xs", effective ? "text-success" : "text-muted")}>{effective ? "• erişebilir" : "• erişemez"}</Text>
                </Text>
                {manage && (
                  <View className="inline-flex flex-row overflow-hidden rounded-lg border border-border text-xs">
                    {([["default", `Rol (${base.has(p.code) ? "var" : "yok"})`], ["allow", "İzin ver"], ["deny", "Engelle"]] as const).map(([mode, text]) => (
                      <EylemDugmesi
                        key={mode}
                        ad="users.setOverride"
                        alanlar={{ member_id: m.id, user_id: userId, permission_code: p.code, mode }}
                        aria-pressed={state === mode}
                        className={cn(
                          "px-2.5 py-1.5",
                          state === mode
                            ? mode === "deny" ? "bg-danger-soft" : mode === "allow" ? "bg-success-soft" : "bg-brand-soft"
                            : "hover:bg-surface-2",
                        )}
                        textClassName={cn(
                          "text-xs",
                          state === mode ? (mode === "deny" ? "text-danger" : mode === "allow" ? "text-success" : "text-brand") : "text-muted",
                        )}
                      >
                        {text}
                      </EylemDugmesi>
                    ))}
                  </View>
                )}
              </View>
            );
          })}
        </View>
      </Acilir>
    </View>
  );
}

export default function UserAccessPage() {
  useBaslik("Proje erişimleri");
  const id = useParca("id");
  const v = useMerkezVeri<Data>(`merkez/kullanicilar/${id}/erisim`);
  return (
    <Ekran v={v}>
      {(data) => (
        <Card>
          <CardHeader title="Proje erişimleri" description="Kullanıcı yalnızca burada tanımlı projelere ve verilen izinlere ulaşır." />
          {data.members.length === 0 ? (
            <EmptyState title="Henüz hiçbir projeye erişimi yok" description="Projeye erişim ver sekmesinden bir proje ekleyin." />
          ) : (
            <View role="list" className="divide-y divide-border">
              {data.members.map((m) => <MemberItem key={m.id} m={m} data={data} />)}
            </View>
          )}
        </Card>
      )}
    </Ekran>
  );
}
