import Link from "next/link";
import type { Metadata } from "next";
import { ChevronDown, FilePlus2 } from "lucide-react";
import { Card, CardHeader, EmptyState, btn, cn } from "@/components/ui";
import { FilterBar } from "@/components/filter-bar";
import { DownloadLink } from "@/components/doc-ui";
import { DeleteDocButton } from "@/components/delete-doc-button";
import { loadPersonelEvraklar } from "@/lib/loaders/merkez";
import { toSearchParams } from "@/lib/loaders/types";

export const metadata: Metadata = { title: "Personel evrakları" };

/**
 * Personel detayı › Evraklar sekmesi: türe göre gruplu, filtreli. (Görünüm: eski src/components/personnel-documents.tsx;
 * veri adımı loadPersonelEvraklar'a taşındı.)
 */
export default async function PersonnelDocsPage({ params, searchParams }: PageProps<"/merkez/personel/[id]/evraklar">) {
  const { id } = await params;
  const { path, uploadHref, canDelete, visibleCount, fields, searching, groups } = await loadPersonelEvraklar({
    params: [id],
    searchParams: toSearchParams(await searchParams),
  });

  return (
    <Card id="evraklar">
      <CardHeader
        title="Evraklar"
        description={`${visibleCount} belge`}
        action={uploadHref ? <Link href={uploadHref} className={btn("secondary", "sm")}><FilePlus2 className="size-4" aria-hidden /> Evrak ekle</Link> : undefined}
      />
      <div className="px-5 pt-5">
        <FilterBar action={path} fields={fields} />
      </div>
      {groups.length === 0 ? (
        <EmptyState title="Belge bulunamadı" description={searching ? "Aramanıza uyan belge yok." : "Bu personel için görüntüleyebileceğiniz evrak türü yok."} />
      ) : (
        <div className="divide-y divide-border border-t border-border">
          {groups.map(({ cat, list }) => (
            <details key={cat.code} open={list.length > 0} className="group">
              <summary
                className={cn(
                  "flex cursor-pointer list-none items-center justify-between gap-3 border-l-4 px-5 py-3.5 hover:brightness-[0.98]",
                  list.length > 0 ? "border-success bg-success-soft/60" : "border-danger bg-danger-soft/60",
                )}
              >
                <span className="font-medium">{cat.name}</span>
                <span className={cn("flex items-center gap-3 text-sm", list.length > 0 ? "text-muted" : "font-medium text-danger")}>
                  {list.length > 0 ? `${list.length} belge` : "Yüklenmemiş"}
                  <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden />
                </span>
              </summary>
              <div className="border-t border-border bg-surface-2/40 px-5 py-2">
                {list.length === 0 ? (
                  <p className="py-2 text-sm text-muted">Bu türde yüklenmiş belge yok.</p>
                ) : (
                  <ul className="divide-y divide-border">
                    {list.map((d) => (
                      <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                        <span className="min-w-0">
                          <span className="block font-medium">{d.title}</span>
                          <span className="block text-xs text-muted">{d.meta}</span>
                        </span>
                        <span className="flex items-center gap-2">
                          <DownloadLink id={d.id} title={d.title} />
                          {canDelete && <DeleteDocButton id={d.id} title={d.title} back={path} />}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </details>
          ))}
        </div>
      )}
    </Card>
  );
}
