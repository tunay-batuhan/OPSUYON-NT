/** Kullanıcı detayı › Kişiye özel yetkiler (eski panel …/kullanicilar/[id]/yetkiler/page.tsx; yalnızca merkez kullanıcıları). */
import { Text, View } from "react-native";
import type { KullaniciYetkiler } from "@/lib/loaders/merkez";
import { moduleLabel } from "@/lib/permissions";
import { Card, CardHeader, cn } from "~/components/ui";
import { Acilir, Ekran, EylemDugmesi, useBaslik, useMerkezVeri, useParca } from "~/components/merkez/ortak";

export default function UserPermissionsPage() {
  useBaslik("Kişiye özel yetkiler");
  const id = useParca("id");
  const v = useMerkezVeri<KullaniciYetkiler>(`merkez/kullanicilar/${id}/yetkiler`);
  return (
    <Ekran v={v}>
      {(data) => {
        const { userId, isTargetSuper, canEditStaffPerms } = data;
        const staffOverrides = new Map(Object.entries(data.staffOverrides));
        const staffBase = new Set(data.staffBase);
        return (
          <Card>
            <CardHeader
              title="Kişiye özel yetkiler"
              description={isTargetSuper ? "Süper yönetici tüm yetkilere sahiptir; kısıtlanamaz." : "Rol bir şablondur. Aşağıdan bu kişi için tek tek izin verebilir veya engelleyebilirsiniz."}
              action={<Text className="text-sm text-muted">{staffOverrides.size} kişiye özel ayar</Text>}
            />
            {isTargetSuper ? null : (
              <View className="divide-y divide-border">
                {data.byModule.map(([mod, list]) => {
                  const n = list.filter((p) => staffOverrides.has(p.code)).length;
                  return (
                    <Acilir
                      key={mod}
                      open={list.some((p) => staffOverrides.has(p.code))}
                      className="group"
                      summaryClassName="flex flex-row items-center justify-between px-5 py-3"
                      summary={
                        <>
                          <Text className="text-sm font-semibold text-fg">{moduleLabel[mod] ?? mod}</Text>
                          <Text className="text-xs font-normal text-muted">{n || ""}</Text>
                        </>
                      }
                    >
                      <View role="list" className="divide-y divide-border border-t border-border bg-surface-2/40">
                        {list.map((p) => {
                          const state = staffOverrides.has(p.code) ? (staffOverrides.get(p.code) ? "allow" : "deny") : "default";
                          const effective = state === "allow" || (state === "default" && staffBase.has(p.code));
                          return (
                            <View role="listitem" key={p.code} className="flex flex-row flex-wrap items-center justify-between gap-3 px-5 py-2.5 text-sm">
                              <Text className="shrink text-sm text-fg">
                                {p.description}
                                <Text className={cn("ml-2 text-xs", effective ? "text-success" : "text-muted")}>{effective ? "• yapabilir" : "• yapamaz"}</Text>
                              </Text>
                              {canEditStaffPerms ? (
                                <View className="inline-flex flex-row overflow-hidden rounded-lg border border-border bg-surface text-xs">
                                  {([["default", `Rol (${staffBase.has(p.code) ? "var" : "yok"})`], ["allow", "İzin ver"], ["deny", "Engelle"]] as const).map(([mode, text]) => (
                                    <EylemDugmesi
                                      key={mode}
                                      ad="users.setStaffOverride"
                                      alanlar={{ user_id: userId, permission_code: p.code, mode }}
                                      aria-pressed={state === mode}
                                      className={cn("px-2.5 py-1.5", state === mode ? (mode === "deny" ? "bg-danger-soft" : mode === "allow" ? "bg-success-soft" : "bg-brand-soft") : "hover:bg-surface-2")}
                                      textClassName={cn("text-xs", state === mode ? (mode === "deny" ? "text-danger" : mode === "allow" ? "text-success" : "text-brand") : "text-muted")}
                                    >
                                      {text}
                                    </EylemDugmesi>
                                  ))}
                                </View>
                              ) : null}
                            </View>
                          );
                        })}
                      </View>
                    </Acilir>
                  );
                })}
              </View>
            )}
            {!canEditStaffPerms && !isTargetSuper && (
              <Text className="border-t border-border px-5 py-3 text-xs text-muted">Kişiye özel yetkiyi yalnızca süper yönetici değiştirebilir.</Text>
            )}
          </Card>
        );
      }}
    </Ekran>
  );
}
