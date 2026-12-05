/** Yapılan denetimler: tarih, gece/gündüz, denetim raporu (PDF). Eski panel src/app/(app)/denetimler/page.tsx. Veri: "denetimler". */
import type { DenetimlerData } from "@/lib/loaders/operasyon-belgeler";
import { MONTHS, formatDate } from "@/lib/format";
import { FilterBar } from "~/components/filter-bar";
import { Pagination } from "~/components/pagination";
import { Cell, Row } from "~/components/table";
import { Card, CardHeader, EmptyState, Table, cn, td } from "~/components/ui";
import { DeleteDocButton, Ekran, PdfIcon, useArama, useBaslik } from "~/components/operasyon/ortak";
import { useVeri } from "~/lib/use-veri";

export default function DenetimlerSayfasi() {
  useBaslik("Denetimler");
  const sp = useArama();
  const v = useVeri<DenetimlerData>("denetimler", sp);
  return (
    <Ekran v={v}>
      {({ projectId, month, year, shift, projectOptions, monthOptions, yearOptions, manage, rows, total, shiftLabels: SHIFT }) => (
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
                    <Row key={r.id}>
                      <Cell className={cn(td, "font-medium")} textClassName="text-sm font-medium text-fg">
                        {formatDate(r.metadata?.inspection_date ?? r.created_at)}
                      </Cell>
                      <Cell className={td} textClassName="text-sm text-fg">{SHIFT[r.metadata?.inspection_shift ?? ""] ?? "—"}</Cell>
                      <Cell className={cn(td, "text-muted")} textClassName="text-sm text-muted">{r.projects?.name ?? ""}</Cell>
                      <Cell className={td}><PdfIcon id={r.id} title={r.title} /></Cell>
                      {manage && (
                        <Cell className={cn(td, "text-right")}>
                          <DeleteDocButton id={r.id} title={r.title} back="/denetimler" onDone={() => void v.reload()} />
                        </Cell>
                      )}
                    </Row>
                  ))}
                </Table>
                <Pagination path="/denetimler" searchParams={sp} total={total} />
              </>
            )}
          </Card>
        </>
      )}
    </Ekran>
  );
}
