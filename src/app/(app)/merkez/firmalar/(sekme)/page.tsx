import Link from "next/link";
import type { Metadata } from "next";
import { Badge, Card, CardHeader, EmptyState, Table, td } from "@/components/ui";
import { FilterBar } from "@/components/filter-bar";
import { Pagination } from "@/components/pagination";
import { setOrganizationStatus } from "@/app/actions/projects";
import { loadFirmalar } from "@/lib/loaders/merkez";
import { toSearchParams } from "@/lib/loaders/types";

export const metadata: Metadata = { title: "Firmalar" };

const PATH = "/merkez/firmalar";
const tone = { active: "success", suspended: "warning", archived: "neutral" } as const;
const label = { active: "Aktif", suspended: "Askıda", archived: "Arşiv" } as const;

export default async function OrganizationsPage({ searchParams }: PageProps<"/merkez/firmalar">) {
  const sp = await searchParams;
  const { orgs, total, userCount, projectCount, manage, fields, filtered, durum } = await loadFirmalar({ params: [], searchParams: toSearchParams(sp) });

  return (
    <>
      <div>
        <div>
          <FilterBar action={PATH} fields={fields} />
          <Card>
            <CardHeader title={`${total} firma`} description={durum === "aktif" ? "Askıdaki ve arşivlenen firmalar için Durum filtresini değiştirin." : undefined} />
            {orgs.length === 0 ? (
              <EmptyState title={filtered ? "Filtrelere uyan firma yok" : "Henüz firma yok"} />
            ) : (
              <Table head={["Firma", "Projeler", "Hesaplar", "İletişim", "Durum", manage ? "İşlemler" : null].filter((h) => h !== null)}>
                {orgs.map((o) => (
                  <tr key={o.id}>
                    <td className={td}>
                      <Link href={`/merkez/firmalar/${o.id}`} className="font-medium hover:text-brand">{o.name}</Link>
                      {o.legal_name && <p className="text-xs text-muted">{o.legal_name}</p>}
                    </td>
                    <td className={td}>{projectCount[o.id] ?? 0}</td>
                    <td className={td}>{userCount[o.id] ?? 0}</td>
                    <td className={td}>
                      {o.contact_name && <p className="font-medium">{o.contact_name}</p>}
                      {o.email ?? (o.contact_name ? null : "—")}
                      {o.phone && <p className="text-xs text-muted">{o.phone}</p>}
                    </td>
                    <td className={td}><Badge tone={tone[o.status]}>{label[o.status]}</Badge></td>
                    {manage && (
                      <td className={td}>
                        <div className="mb-1 flex gap-3 text-sm">
                          <Link href={`/merkez/firmalar/${o.id}`} className="font-medium text-brand hover:underline">Düzenle</Link>
                          <Link href={`/merkez/projeler/ekle?firma=${o.id}`} className="font-medium text-brand hover:underline">+ Proje</Link>
                          <Link href={`/merkez/kullanicilar/musteri-ekle?firma=${o.id}`} className="font-medium text-brand hover:underline">+ Hesap aç</Link>
                        </div>
                        <form action={setOrganizationStatus} className="flex gap-2">
                          <input type="hidden" name="id" value={o.id} />
                          {o.status !== "active" && <button name="status" value="active" className="text-sm text-brand hover:underline">Aktifleştir</button>}
                          {o.status === "active" && <button name="status" value="suspended" className="text-sm text-warning hover:underline">Askıya al</button>}
                          {o.status !== "archived" && <button name="status" value="archived" className="text-sm text-muted hover:underline">Arşivle</button>}
                        </form>
                      </td>
                    )}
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
