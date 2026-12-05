/**
 * Hizmet / proje bazlı belge listesi (eski panel src/components/service-documents.tsx → ServiceDocuments).
 * Veri: src/lib/loaders/finans-belgeler.ts → loadServiceDocuments (aynı sorgu). Risk Analizi bunu kullanır.
 * Not: sayfa içi önizleme (`preview`, DocPreview iframe) risk analizinde kapalı; burada çizilmez.
 */
import { Text, View } from "react-native";
import type { ServiceDocumentsData } from "@/lib/loaders/finans-belgeler";
import { formatBytes, formatDate, formatPeriod } from "@/lib/format";
import { FilterBar } from "~/components/filter-bar";
import { Pagination } from "~/components/pagination";
import { Cell, Row } from "~/components/table";
import { Card, CardHeader, EmptyState, PageHeader, Table, cn, td } from "~/components/ui";
import { DeleteDocButton, DownloadLink, type SP } from "~/components/operasyon/ortak";

export function ServiceDocuments({
  data, title, description, path, searchParams, emptyText, headless = false, onChanged,
}: {
  data: ServiceDocumentsData;
  title: string;
  description: string;
  path: string;
  searchParams: SP;
  emptyText?: string;
  headless?: boolean;
  /** silme sonrası (eski: revalidatePath) */
  onChanged?: () => void;
}) {
  const { fields, total, rows, shownId, preview, canDelete } = data;
  return (
    <>
      {!headless && <PageHeader title={title} description={description} />}
      {fields.length > 0 && <FilterBar action={path} fields={fields} />}

      <Card>
        <CardHeader title={`${total} belge`} />
        {rows.length === 0 ? (
          <EmptyState title="Belge bulunamadı" description={emptyText ?? "Seçtiğiniz filtreler için yüklenmiş belge yok."} />
        ) : (
          <>
            <Table head={["Belge", "Hizmet / proje", "Dönem", "Boyut", "Yükleme", ""]}>
              {rows.map((d) => (
                <Row key={d.id} className={cn(shownId === d.id && "bg-brand-soft/40")}>
                  <Cell className={td}>
                    <Text className="text-sm font-medium text-fg">{d.title}</Text>
                    <Text className="text-xs text-muted">{d.file_name}</Text>
                  </Cell>
                  <Cell className={td} textClassName="text-sm text-fg">{d.projects?.name ?? ""}</Cell>
                  <Cell className={td} textClassName="text-sm text-fg">{formatPeriod(d.period_year, d.period_month)}</Cell>
                  <Cell className={td} textClassName="text-sm text-fg">{formatBytes(d.size_bytes)}</Cell>
                  <Cell className={td} textClassName="text-sm text-fg">{formatDate(d.created_at)}</Cell>
                  <Cell className={cn(td, "whitespace-nowrap text-right")}>
                    <View className="flex flex-row items-center justify-end">
                      <DownloadLink id={d.id} title={d.title} view={!preview} />
                      {canDelete && <DeleteDocButton id={d.id} title={d.title} back={path} className="ml-2" onDone={onChanged} />}
                    </View>
                  </Cell>
                </Row>
              ))}
            </Table>
            <Pagination path={path} searchParams={searchParams} total={total} />
          </>
        )}
      </Card>
    </>
  );
}
