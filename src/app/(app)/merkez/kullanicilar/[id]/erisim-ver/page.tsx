import type { Metadata } from "next";
import { Card, CardHeader, EmptyState } from "@/components/ui";
import { MembershipForm } from "@/components/forms/user-forms";
import { loadKullaniciErisimVer } from "@/lib/loaders/merkez";

export const metadata: Metadata = { title: "Projeye erişim ver" };

/** Kullanıcı detayı › Projeye erişim ver (müşteri; yalnızca kendi firmasının projeleri). */
export default async function UserGrantPage({ params }: PageProps<"/merkez/kullanicilar/[id]/erisim-ver">) {
  const { id } = await params;
  const { userId, availableProjects, customerRoles } = await loadKullaniciErisimVer({ params: [id], searchParams: new URLSearchParams() });
  return (
    <Card>
      <CardHeader title="Projeye erişim ver" description="Yalnızca kullanıcının firmasına ait projeler listelenir." />
      {availableProjects.length === 0 ? (
        <EmptyState title="Eklenecek proje yok" description="Kullanıcı, firmasının tüm projelerine zaten erişebiliyor." />
      ) : (
        <MembershipForm
          userId={userId}
          projects={availableProjects.map((p) => ({ value: p.id, label: p.name }))}
          roles={customerRoles.map((r) => ({ value: r.id, label: r.name }))}
          defaultRoleId={customerRoles.find((r) => r.code === "customer_viewer")?.id}
        />
      )}
    </Card>
  );
}
