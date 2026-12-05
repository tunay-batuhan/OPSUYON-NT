import Link from "next/link";
import type { Metadata } from "next";
import { Badge, Card, CardHeader, EmptyState, Table, td } from "@/components/ui";
import { formatDateTime } from "@/lib/format";
import { loadFirmaHesaplar } from "@/lib/loaders/merkez";

export const metadata: Metadata = { title: "Firma hesapları" };

/** Firma detayı › Hesaplar sekmesi. */
export default async function OrganizationUsersPage({ params }: PageProps<"/merkez/firmalar/[id]/hesaplar">) {
  const { id } = await params;
  const { users: usr } = await loadFirmaHesaplar({ params: [id], searchParams: new URLSearchParams() });

  return (
    <Card>
      <CardHeader title="Hesaplar" description={`${usr.length} kullanıcı`} />
      {usr.length === 0 ? (
        <EmptyState title="Bu firmaya ait hesap yok" />
      ) : (
        <Table head={["Kullanıcı", "Son giriş", "Durum"]}>
          {usr.map((u) => (
            <tr key={u.id}>
              <td className={td}><Link href={`/merkez/kullanicilar/${u.id}`} className="font-medium hover:text-brand">{u.full_name}</Link><p className="text-xs text-muted">@{u.username}</p></td>
              <td className={td}>{formatDateTime(u.last_login_at)}</td>
              <td className={td}><Badge tone={u.is_active ? "success" : "danger"}>{u.is_active ? "Aktif" : "Kısıtlı"}</Badge></td>
            </tr>
          ))}
        </Table>
      )}
    </Card>
  );
}
