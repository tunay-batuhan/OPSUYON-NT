/**
 * Ortak belge listeleri (eski panel src/components/service-documents.tsx ve category-documents.tsx): veri loader'dan
 * gelir (src/lib/loaders/finans-belgeler.ts), görünüm ve metinler eski bileşenlerle aynı.
 */
import { Text, View } from "react-native";
import { Download, Upload } from "lucide-react-native";
import type { CategoryDocumentsData, ServiceDocumentsData } from "@/lib/loaders/finans-belgeler";
import { formatBytes, formatDate, formatPeriod } from "@/lib/format";
import { DisLink } from "~/components/dis-link";
import { FilterBar } from "~/components/filter-bar";
import { Ikon } from "~/components/icon";
import { Pagination } from "~/components/pagination";
import { Cell, Row } from "~/components/table";
import { Badge, Card, CardHeader, EmptyState, PageHeader, Table, btn, btnText, cn, td } from "~/components/ui";
import { TeklifBag } from "./teklif-ortak";
import { ViewButton } from "~/components/doc-viewer";
import { DeleteDocButton, DocPreview, DownloadLink } from "./belge";

type SP = Record<string, string | string[] | undefined>;

/** Hizmet / dönem süzgeçli belgeler (müşterinin Bordrolar ve Puantaj ekranı). */
export function ServisBelgeleri({
  data, path, searchParams, emptyText, onChanged,
}: { data: ServiceDocumentsData; path: string; searchParams: SP; emptyText?: string; onChanged?: () => void | Promise<void> }) {
  const { fields, total, rows, shownId, preview, canDelete } = data;
  const shown = rows.find((r) => r.id === shownId);
  return (
    <>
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
                    <Text className="block font-medium text-fg">{d.title}</Text>
                    <Text className="block text-xs text-muted">{d.file_name}</Text>
                  </Cell>
                  <Cell className={td} textClassName="text-sm text-fg">{d.projects?.name ?? ""}</Cell>
                  <Cell className={td} textClassName="text-sm text-fg">{formatPeriod(d.period_year, d.period_month)}</Cell>
                  <Cell className={td} textClassName="text-sm text-fg">{formatBytes(d.size_bytes)}</Cell>
                  <Cell className={td} textClassName="text-sm text-fg">{formatDate(d.created_at)}</Cell>
                  <Cell className={cn(td, "whitespace-nowrap text-right")}>
                    <View className="flex flex-row items-center justify-end">
                      {preview && shownId !== d.id && (
                        <TeklifBag href={d.viewHref} className="mr-2" textClassName="text-sm font-medium text-brand hover:underline">
                          Görüntüle
                        </TeklifBag>
                      )}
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

      {shown && (
        <View className="mt-6">
          <DocPreview id={shown.id} title={shown.title} fileName={shown.file_name} mime={shown.mime_type} />
        </View>
      )}
    </>
  );
}

/** Tek kategorinin (Sözleşmeler) tüm projelerdeki belgeleri. */
export function KategoriBelgeleri({
  data, title, description, path, searchParams, onChanged,
}: { data: CategoryDocumentsData; title: string; description: string; path: string; searchParams: SP; onChanged?: () => void | Promise<void> }) {
  const { fields, total, rows, periodic, manage, canDelete, uploadHref } = data;
  return (
    <>
      <PageHeader
        title={title}
        description={description}
        actions={
          manage &&
          (uploadHref ? (
            <TeklifBag href={uploadHref} className={btn("primary", "md")}>
              <Ikon icon={Upload} className="size-4 text-brand-fg" />
              <Text className={btnText("primary", "md")}>Belge yükle</Text>
            </TeklifBag>
          ) : (
            <Text className="text-sm text-muted">Belge yüklemek için bir proje seçin</Text>
          ))
        }
      />
      <FilterBar action={path} fields={fields} />
      <Card>
        <CardHeader title={`${total} belge`} />
        {rows.length === 0 ? (
          <EmptyState title="Belge bulunamadı" description={manage ? "Proje seçip belge yükleyebilirsiniz." : "Merkez belge paylaştığında burada görünür."} />
        ) : (
          <>
            <Table head={["Belge", "Proje", "Personel", periodic ? "Dönem" : "Tarih", "Boyut", ...(manage ? ["Görünürlük"] : []), ""]}>
              {rows.map((d) => (
                <Row key={d.id}>
                  <Cell className={td}>
                    <Text className="block font-medium text-fg">{d.title}</Text>
                    <Text className="block text-xs text-muted">{d.file_name}</Text>
                  </Cell>
                  <Cell className={td} textClassName="text-sm text-fg">{d.projects?.name ?? ""}</Cell>
                  <Cell className={td} textClassName="text-sm text-fg">{d.personnel?.full_name ?? "—"}</Cell>
                  <Cell className={td} textClassName="text-sm text-fg">{periodic ? formatPeriod(d.period_year, d.period_month) : formatDate(d.created_at)}</Cell>
                  <Cell className={td} textClassName="text-sm text-fg">{formatBytes(d.size_bytes)}</Cell>
                  {manage && (
                    <Cell className={td}>
                      <Badge tone={d.customer_visible ? "success" : "neutral"}>{d.customer_visible ? "Yayında" : "Gizli"}</Badge>
                    </Cell>
                  )}
                  <Cell className={`${td} whitespace-nowrap text-right`}>
                    <View className="flex flex-row items-center justify-end">
                      <DisLink
                        href={`/api/documents/${d.id}`}
                        className="inline-flex flex-row items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-sm hover:bg-surface-2"
                      >
                        <Ikon icon={Download} className="size-4 text-fg" />
                        <Text className="text-sm text-fg">İndir</Text>
                      </DisLink>
                      <ViewButton src={`/api/documents/${d.id}/view`} title={d.title} downloadHref={`/api/documents/${d.id}`} className="ml-2" />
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
