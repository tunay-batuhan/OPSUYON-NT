import Link from "next/link";
import type { Metadata } from "next";
import { ChevronRight } from "lucide-react";
import { Card, CardHeader, EmptyState, Table, cn, td } from "@/components/ui";
import { FilterBar } from "@/components/filter-bar";
import { Pagination } from "@/components/pagination";
import { formatDate } from "@/lib/format";
import { loadPersonnelList } from "@/lib/loaders/personel";
import { toSearchParams } from "@/lib/loaders/types";

export const metadata: Metadata = { title: "Personel" };

/**
 * Müşteri: Personel menüsüne tıklayınca projelerindeki tüm aktif personel listelenir.
 * Kişiye tıklayınca özlük, eğitim, izin, kıyafet ve savunma bilgileri tek sayfada açılır (/personel/[id]).
 */
export default async function PersonnelListPage({ searchParams }: PageProps<"/personel">) {
  const sp = await searchParams;
  const { fields, total, ad, filteredByLineOrProject, rows: people } = await loadPersonnelList({ params: [], searchParams: toSearchParams(sp) });

  return (
    <>
      <FilterBar action="/personel" fields={fields} />
      <Card>
        <CardHeader title={`${total} personel`} description="Ayrıntılar için personele tıklayın." />
        {people.length === 0 ? (
          <EmptyState title="Personel bulunamadı" description={ad ? "Aramanıza uyan personel yok." : filteredByLineOrProject ? "Seçiminize uyan aktif personel yok." : "Projelerinizde aktif personel yok."} />
        ) : (
          <>
            <Table head={["Ad soyad", "Görev", "Hizmet", "Proje", "İşe giriş", ""]}>
              {people.map((p) => {
                const { href, tenure } = p;
                return (
                  <tr key={p.id} className="hover:bg-surface-2/60">
                    <td className={cn(td, "font-medium")}>
                      <Link href={href} className="hover:text-brand">{p.full_name}</Link>
                    </td>
                    <td className={td}>{p.position ?? "—"}</td>
                    <td className={td}>{p.line ?? "—"}</td>
                    <td className={td}>{p.projectName ?? "—"}</td>
                    <td className={cn(td, "whitespace-nowrap")}>
                      {formatDate(p.hire_date)}
                      {tenure && <p className="text-xs text-muted">{tenure}</p>}
                    </td>
                    <td className={cn(td, "text-right")}>
                      <Link href={href} className="inline-flex items-center gap-1 whitespace-nowrap text-sm font-medium text-brand hover:underline">
                        Detay <ChevronRight className="size-4" aria-hidden />
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </Table>
            <Pagination path="/personel" searchParams={sp} total={total} />
          </>
        )}
      </Card>
    </>
  );
}
