import Link from "next/link";
import type { Metadata } from "next";
import { Badge, Card, CardHeader, EmptyState, Table, btn, td } from "@/components/ui";
import { FilterBar } from "@/components/filter-bar";
import { Pagination } from "@/components/pagination";
import { formatDate } from "@/lib/format";
import { loadPersonelListesi } from "@/lib/loaders/merkez";
import { toSearchParams } from "@/lib/loaders/types";

export const metadata: Metadata = { title: "Personel" };

const PATH = "/merkez/personel";
const tone = { active: "success", passive: "warning", terminated: "neutral" } as const;
const label = { active: "Aktif", passive: "Pasif", terminated: "Ayrıldı" } as const;

export default async function PersonnelPage({ searchParams }: PageProps<"/merkez/personel">) {
  const sp = await searchParams;
  const { list, total, manage, fields, durum } = await loadPersonelListesi({ params: [], searchParams: toSearchParams(sp) });

  return (
    <>
      <FilterBar action={PATH} fields={fields} />
      <Card>
        <CardHeader title={`${total} personel`} description={durum.db ? `Durum: ${durum.label}` : undefined} />
        {list.length === 0 ? (
          <EmptyState
            title="Personel bulunamadı"
            description={durum.value === "aktif" ? "Pasif veya ayrılan personeli görmek için Durum filtresini değiştirin." : "Filtreleri değiştirip tekrar deneyin."}
            action={manage ? <Link href="/merkez/personel/ekle" className={btn("primary", "sm")}>Personel ekle</Link> : undefined}
          />
        ) : (
          <Table head={["Ad soyad", "Çalıştığı firma", "Ünvan", "Hizmet alanı", "İşe giriş", "Durum"]}>
            {list.map((p) => (
              <tr key={p.id} className="hover:bg-surface-2">
                <td className={td}><Link href={`/merkez/personel/${p.id}`} className="font-medium hover:text-brand">{p.full_name}</Link></td>
                <td className={td}>{p.organizationName ?? "—"}</td>
                <td className={td}>{p.title ?? "—"}</td>
                <td className={td}>{p.lineName ?? "—"}</td>
                <td className={td}>{formatDate(p.hire_date)}</td>
                <td className={td}><Badge tone={tone[p.status]}>{label[p.status]}</Badge></td>
              </tr>
            ))}
          </Table>
        )}
        <Pagination path={PATH} searchParams={sp} total={total} />
      </Card>
    </>
  );
}
