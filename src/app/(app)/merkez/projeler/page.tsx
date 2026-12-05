import Link from "next/link";
import type { Metadata } from "next";
import { Badge, Card, EmptyState, Table, td, lineColor } from "@/components/ui";
import { FilterBar } from "@/components/filter-bar";
import { Pagination } from "@/components/pagination";
import { formatDate } from "@/lib/format";
import { loadProjeler } from "@/lib/loaders/merkez";
import { toSearchParams } from "@/lib/loaders/types";

export const metadata: Metadata = { title: "Projeler" };

const PATH = "/merkez/projeler";

const statusLabel = { active: "Aktif", paused: "Duraklatıldı", closed: "Pasif" } as const;
const statusTone = { active: "success", paused: "warning", closed: "neutral" } as const;

export default async function ProjectsPage({ searchParams }: PageProps<"/merkez/projeler">) {
  const sp = await searchParams;
  const { list, total, fields, filtered } = await loadProjeler({ params: [], searchParams: toSearchParams(sp) });

  return (
    <>
      <FilterBar action={PATH} fields={fields} />
      <Card>
        {list.length === 0 ? (
          <EmptyState
            title={filtered ? "Bu filtrelere uyan proje yok" : "Aktif proje yok"}
            description={filtered ? "Filtreleri değiştirerek tekrar deneyin." : "Pasif ve duraklatılmış projeler için Durum filtresinde “Tümü”nü seçin."}
          />
        ) : (
          <Table head={["Proje", "Firma", "Hizmet alanı", "Bitiş", "Durum"]}>
            {list.map((p) => {
              const line = p.line;
              return (
                <tr key={p.id} className="hover:bg-surface-2">
                  <td className={td}>
                    <Link href={`/projeler/${p.id}`} className="font-medium hover:text-brand">{p.name}</Link>
                    {p.code && <p className="text-xs text-muted">{p.code}</p>}
                  </td>
                  <td className={td}>{p.organizations?.name ?? "—"}</td>
                  <td className={td}>
                    <span className="inline-flex items-center gap-2">
                      <span className="size-2.5 rounded-full" style={{ background: lineColor(p.service_line) }} aria-hidden />
                      {line?.name ?? p.service_line}
                      {line && !line.is_active && <span className="text-xs text-muted">(pasif)</span>}
                    </span>
                  </td>
                  <td className={td}>{formatDate(p.end_date)}</td>
                  <td className={td}>
                    <Badge tone={statusTone[p.status]}>{statusLabel[p.status]}</Badge>
                  </td>
                </tr>
              );
            })}
          </Table>
        )}
        <Pagination path={PATH} searchParams={sp} total={total} />
      </Card>
    </>
  );
}
