import Link from "next/link";
import type { Metadata } from "next";
import { Badge, Card, CardHeader, EmptyState, Table, td } from "@/components/ui";
import { FilterBar } from "@/components/filter-bar";
import { Pagination } from "@/components/pagination";
import { formatDateTime } from "@/lib/format";
import { loadKullanicilar } from "@/lib/loaders/merkez";
import { toSearchParams } from "@/lib/loaders/types";

export const metadata: Metadata = { title: "Kullanıcılar & hesaplar" };

const PATH = "/merkez/kullanicilar";
export default async function UsersPage({ searchParams }: PageProps<"/merkez/kullanicilar">) {
  const sp = await searchParams;
  const { rows, total, fields, filtered } = await loadKullanicilar({ params: [], searchParams: toSearchParams(sp) });

  return (
    <>
      <div>
        <div>
          <FilterBar action={PATH} fields={fields} />
          <Card>
            <CardHeader title="Mevcut hesaplar" description={`${total} kullanıcı`} />
            {rows.length === 0 ? (
              <EmptyState title={filtered ? "Filtrelere uyan kullanıcı yok" : "Kullanıcı yok"} />
            ) : (
              <Table head={["Kullanıcı", "Tür", "Firma / rol", "Son giriş", "Durum"]}>
                {rows.map((u) => (
                  <tr key={u.id} className="hover:bg-surface-2">
                    <td className={td}>
                      <Link
                        href={u.kind === "personnel" && u.personnel_id ? `/merkez/personel/${u.personnel_id}` : `/merkez/kullanicilar/${u.id}`}
                        className="font-medium hover:text-brand"
                      >
                        {u.full_name}
                      </Link>
                      <p className="text-xs text-muted">@{u.username}</p>
                    </td>
                    <td className={td}>
                      <Badge tone={u.kind === "staff" ? "brand" : u.kind === "personnel" ? "success" : "neutral"}>
                        {u.kind === "staff" ? "Merkez" : u.kind === "personnel" ? "Personel" : "Müşteri"}
                      </Badge>
                    </td>
                    <td className={td}>{u.kind === "staff" ? u.roles?.name : u.kind === "personnel" ? "Personel kartından yönetilir" : u.organizations?.name}</td>
                    <td className={td}>{formatDateTime(u.last_login_at)}</td>
                    <td className={td}><Badge tone={u.is_active ? "success" : "danger"}>{u.is_active ? "Aktif" : "Kısıtlı"}</Badge></td>
                  </tr>
                ))}
              </Table>
            )}
            <Pagination path={PATH} searchParams={sp} total={total} />
          </Card>
        </div>
      </div>
    </>
  );
}
