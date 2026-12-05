import type { Metadata } from "next";
import { Card, CardHeader, EmptyState, Table, cn, td } from "@/components/ui";
import { FilterBar } from "@/components/filter-bar";
import { PdfIcon } from "@/components/doc-ui";
import { DeleteDocButton } from "@/components/delete-doc-button";
import { Pagination } from "@/components/pagination";
import { MONTHS, formatDate } from "@/lib/format";
import { loadDenetimler } from "@/lib/loaders/operasyon-belgeler";
import { toSearchParams } from "@/lib/loaders/types";

export const metadata: Metadata = { title: "Denetimler" };

/** Yapılan denetimler: tarih, gece/gündüz, denetim raporu (PDF). */
export default async function InspectionsPage({ searchParams }: PageProps<"/denetimler">) {
  const sp = await searchParams;
  const {
    projectId, month, year, shift, projectOptions, monthOptions, yearOptions, manage, rows, total, shiftLabels: SHIFT,
  } = await loadDenetimler({ params: [], searchParams: toSearchParams(sp) });

  return (
    <>
      <FilterBar
        action="/denetimler"
        fields={[
          { name: "proje", label: "Proje", value: projectId ?? undefined, all: "Tüm projeler", options: projectOptions },
          { name: "vardiya", label: "Gece / Gündüz", value: shift ?? undefined, all: "Tümü", options: [{ value: "gece", label: "Gece" }, { value: "gunduz", label: "Gündüz" }] },
          { name: "ay", label: "Ay", value: month, options: monthOptions },
          { name: "yil", label: "Yıl", value: year, options: yearOptions },
        ]}
      />
      <Card>
        <CardHeader title={`${MONTHS[Number(month) - 1] ?? ""} ${year}`} description={`${total} kayıt`} />
        {rows.length === 0 ? (
          <EmptyState
            title="Bu dönemde denetim kaydı yok"
            description={manage ? "“Yeni denetim ekle” sekmesinden denetim raporu yükleyebilirsiniz." : undefined}
          />
        ) : (
          <>
            <Table head={["Tarih", "Gece / Gündüz", "Proje", "Denetim raporu", manage ? "" : null].filter((h) => h !== null)}>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className={cn(td, "font-medium")}>{formatDate(r.metadata?.inspection_date ?? r.created_at)}</td>
                  <td className={td}>{SHIFT[r.metadata?.inspection_shift ?? ""] ?? "—"}</td>
                  <td className={cn(td, "text-muted")}>{r.projects?.name}</td>
                  <td className={td}><PdfIcon id={r.id} title={r.title} /></td>
                  {manage && (
                    <td className={cn(td, "text-right")}>
                      <DeleteDocButton id={r.id} title={r.title} back="/denetimler" />
                    </td>
                  )}
                </tr>
              ))}
            </Table>
            <Pagination path="/denetimler" searchParams={sp} total={total} />
          </>
        )}
      </Card>
    </>
  );
}
