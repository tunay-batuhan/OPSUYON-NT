import Link from "next/link";
import type { Metadata } from "next";
import { Badge, Card, CardHeader, EmptyState, Table, td } from "@/components/ui";
import { formatDate } from "@/lib/format";
import { loadFirmaProjeler } from "@/lib/loaders/merkez";

export const metadata: Metadata = { title: "Firma projeleri" };

/** Firma detayı › Projeler sekmesi. */
export default async function OrganizationProjectsPage({ params }: PageProps<"/merkez/firmalar/[id]/projeler">) {
  const { id } = await params;
  const { projects: prj } = await loadFirmaProjeler({ params: [id], searchParams: new URLSearchParams() });

  return (
    <Card>
      <CardHeader title="Projeler" description={`${prj.length} proje`} />
      {prj.length === 0 ? (
        <EmptyState title="Bu firmanın projesi yok" />
      ) : (
        <Table head={["Proje", "Hizmet alanı", "Bitiş", "Durum"]}>
          {prj.map((p) => (
            <tr key={p.id}>
              <td className={td}><Link href={`/projeler/${p.id}`} className="font-medium hover:text-brand">{p.name}</Link></td>
              <td className={td}>{p.lineName}</td>
              <td className={td}>{formatDate(p.end_date)}</td>
              <td className={td}><Badge tone={p.status === "active" ? "success" : p.status === "paused" ? "warning" : "neutral"}>{p.status === "active" ? "Aktif" : p.status === "paused" ? "Duraklatıldı" : "Pasif"}</Badge></td>
            </tr>
          ))}
        </Table>
      )}
    </Card>
  );
}
