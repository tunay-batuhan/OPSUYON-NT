/** Kullanıcı detayı › Projeye erişim ver (eski panel …/kullanicilar/[id]/erisim-ver/page.tsx; yalnızca kendi firmasının projeleri). */
import { useState } from "react";
import { Text, View } from "react-native";
import { CheckCircle2 } from "lucide-react-native";
import type { KullaniciErisimVer } from "@/lib/loaders/merkez";
import { Ikon } from "~/components/icon";
import { Card, CardHeader, EmptyState } from "~/components/ui";
import { MembershipForm } from "~/components/merkez/kullanici-formlari";
import { Ekran, useBaslik, useMerkezVeri, useParca } from "~/components/merkez/ortak";

export default function UserGrantPage() {
  useBaslik("Projeye erişim ver");
  const id = useParca("id");
  const v = useMerkezVeri<KullaniciErisimVer>(`merkez/kullanicilar/${id}/erisim-ver`);
  // Son proje eklenince form kalkar; sonuç mesajı yine görünsün
  const [last, setLast] = useState<string | null>(null);
  return (
    <Ekran v={v}>
      {({ userId, availableProjects, customerRoles }) => (
        <Card>
          <CardHeader title="Projeye erişim ver" description="Yalnızca kullanıcının firmasına ait projeler listelenir." />
          {availableProjects.length === 0 ? (
            <>
              {last && (
                <View role="status" className="mx-5 mt-5 flex flex-row items-start gap-2 rounded-lg bg-success-soft px-3 py-2.5">
                  <Ikon icon={CheckCircle2} className="mt-0.5 size-4 shrink-0 text-success" />
                  <Text className="shrink text-sm text-success">{last}</Text>
                </View>
              )}
              <EmptyState title="Eklenecek proje yok" description="Kullanıcı, firmasının tüm projelerine zaten erişebiliyor." />
            </>
          ) : (
            <View>
              <MembershipForm
                key={userId}
                userId={userId}
                projects={availableProjects.map((p) => ({ value: p.id, label: p.name }))}
                roles={customerRoles.map((r) => ({ value: r.id, label: r.name }))}
                defaultRoleId={customerRoles.find((r) => r.code === "customer_viewer")?.id}
                onDone={setLast}
              />
            </View>
          )}
        </Card>
      )}
    </Ekran>
  );
}
