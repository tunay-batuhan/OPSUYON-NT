import Link from "next/link";
import { ArrowRight, Download, Eye, EyeOff, Trash2 } from "lucide-react";
import { Card, CardHeader, EmptyState, Table, cn, td } from "@/components/ui";
import { FilterBar } from "@/components/filter-bar";
import { Pagination } from "@/components/pagination";
import { ViewButton } from "@/components/doc-viewer";
import { formatBytes, formatDate, formatPeriod } from "@/lib/format";
import { loadProjectDocuments } from "@/lib/loaders/projeler";
import { toSearchParams } from "@/lib/loaders/types";
import { deleteDocument, setDocumentVisibility } from "@/app/actions/documents";
import { UploadForm } from "./upload-form";

/**
 * Belgeler, ait oldukları belge türünün altında gruplanarak listelenir.
 * "Tümü" görünümünde her türden en yeni 10 belge + "Tümünü gör"; tek tür seçiliyken 10'ar sayfalanır.
 */
export default async function DocumentsPage({ params, searchParams }: PageProps<"/projeler/[id]/belgeler">) {
  const { id } = await params;
  const sp = await searchParams;
  const { base, manage, categories, people, active, filtered, allChip, chips, fields, sections } = await loadProjectDocuments({
    params: [id],
    searchParams: toSearchParams(sp),
  });

  return (
    <div className="space-y-6">
      {manage && (
        <Card>
          <CardHeader title="Belge yükle" description="Yüklenen belge, 'Müşteri görebilsin' işaretlenmedikçe yalnızca merkezde görünür." />
          <UploadForm projectId={id} categories={categories} people={people} defaultCategory={active ?? undefined} />
        </Card>
      )}

      <div id="liste" className="scroll-mt-6 space-y-6">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Belge türü">
          <Link href={allChip.href} className={chip(!active)}>Tümü ({allChip.total})</Link>
          {chips.map((c) => (
            <Link key={c.code} href={c.href} className={chip(active === c.code)}>
              {c.name} ({c.count})
            </Link>
          ))}
        </div>

        <FilterBar action={`${base}#liste`} fields={fields}>
          {active && <input type="hidden" name="kategori" value={active} />}
        </FilterBar>

        {sections.length === 0 && (
          <Card>
            <EmptyState
              title={filtered ? "Filtrelere uyan belge yok" : "Henüz belge yok"}
              description={filtered ? "Farklı harfler deneyin veya filtreleri temizleyin." : "Merkez belge paylaştığında burada görünür."}
            />
          </Card>
        )}

        {sections.map((c) => {
          const { rows, count } = c;
          return (
            <Card key={c.code} id={c.code}>
              <CardHeader title={c.name} description={`${count} belge`} />
              {rows.length === 0 ? (
                <EmptyState
                  title={filtered ? "Filtrelere uyan belge yok" : "Bu belge türünde belge yok"}
                  description={manage && !filtered ? "Yukarıdaki formdan yükleyebilirsiniz." : undefined}
                />
              ) : (
                <Table head={["Belge", "Personel", "Dönem", "Boyut", "Tarih", manage ? "Görünürlük" : null, ""].filter((h) => h !== null)}>
                  {rows.map((d) => (
                    <tr key={d.id}>
                      <td className={td}>
                        <p className="font-medium">{d.title}</p>
                        <p className="text-xs text-muted">{d.file_name}</p>
                      </td>
                      <td className={td}>{d.personnelName ?? "—"}</td>
                      <td className={td}>{formatPeriod(d.period_year, d.period_month)}</td>
                      <td className={td}>{formatBytes(d.size_bytes)}</td>
                      <td className={td}>{formatDate(d.created_at)}</td>
                      {manage && (
                        <td className={td}>
                          <form action={setDocumentVisibility} className="inline">
                            <input type="hidden" name="id" value={d.id} />
                            <input type="hidden" name="project_id" value={id} />
                            <input type="hidden" name="visible" value={d.customer_visible ? "0" : "1"} />
                            <button className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-fg" title="Müşteri görünürlüğünü değiştir">
                              {d.customer_visible ? <Eye className="size-4 text-success" aria-hidden /> : <EyeOff className="size-4" aria-hidden />}
                              {d.customer_visible ? "Yayında" : "Gizli"}
                            </button>
                          </form>
                        </td>
                      )}
                      <td className={cn(td, "whitespace-nowrap text-right")}>
                        <a href={`/api/documents/${d.id}`} className="inline-flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-sm hover:bg-surface-2">
                          <Download className="size-4" aria-hidden /> İndir
                        </a>
                        <ViewButton src={`/api/documents/${d.id}/view`} title={d.title} downloadHref={`/api/documents/${d.id}`} className="ml-2" />
                        {manage && (
                          <form action={deleteDocument} className="ml-2 inline">
                            <input type="hidden" name="id" value={d.id} />
                            <input type="hidden" name="project_id" value={id} />
                            <button className="rounded-lg p-1.5 text-muted hover:bg-danger-soft hover:text-danger" aria-label={`${d.title} belgesini sil`}>
                              <Trash2 className="size-4" aria-hidden />
                            </button>
                          </form>
                        )}
                      </td>
                    </tr>
                  ))}
                </Table>
              )}
              {active ? (
                <Pagination path={base} searchParams={sp} total={count} />
              ) : (
                count > rows.length && (
                  <div className="border-t border-border px-5 py-3 text-sm">
                    <Link href={c.href} className="inline-flex items-center gap-1.5 font-medium text-brand hover:underline">
                      Tümünü gör ({count}) <ArrowRight className="size-4" aria-hidden />
                    </Link>
                  </div>
                )
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
}

const chip = (on: boolean) =>
  cn("rounded-full border px-3 py-1 text-sm", on ? "border-brand bg-brand-soft text-brand" : "border-border text-muted hover:text-fg");
