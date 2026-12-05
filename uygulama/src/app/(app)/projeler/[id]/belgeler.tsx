/**
 * Proje › Belgeler (eski panel src/app/(app)/projeler/[id]/belgeler/page.tsx). Veri: "projeler/:id/belgeler".
 * Belgeler türüne göre gruplanır; "Tümü"nde her türden en yeni 10 belge + "Tümünü gör", tek türde 10'ar sayfa.
 */
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { ArrowRight, Download, Eye, EyeOff, Trash2 } from "lucide-react-native";
import type { ProjectDocumentsData } from "@/lib/loaders/projeler";
import { formatBytes, formatDate, formatPeriod } from "@/lib/format";
import { DisLink } from "~/components/dis-link";
import { ViewButton } from "~/components/doc-viewer";
import { FilterBar } from "~/components/filter-bar";
import { Ikon } from "~/components/icon";
import { Pagination } from "~/components/pagination";
import { Cell, Row } from "~/components/table";
import { Card, CardHeader, EmptyState, Table, cn, td } from "~/components/ui";
import { UploadForm } from "~/components/projeler/belge-yukle";
import { GizliAlan } from "~/components/projeler/gizli-alan";
import { Bag, Ekran, useAramaParametreleri, useParca, useProjeYenile, useEkranVerisi } from "~/components/projeler/ortak";
import { eylem, form } from "~/lib/api";

const chip = (on: boolean) =>
  cn("rounded-full border px-3 py-1 text-sm", on ? "border-brand bg-brand-soft text-brand" : "border-border text-muted hover:text-fg");
const chipText = (on: boolean) => cn("text-sm", on ? "text-brand" : "text-muted");

type DocRow = ProjectDocumentsData["sections"][number]["rows"][number];

export default function ProjeBelgeler() {
  const id = useParca("id");
  const sp = useAramaParametreleri(["id"]);
  const v = useEkranVerisi<ProjectDocumentsData>(`projeler/${id}/belgeler`, sp);
  const yenileBaslik = useProjeYenile();
  const reload = async () => {
    yenileBaslik();
    await v.reload();
  };
  return (
    <Ekran v={v}>
      {({ base, manage, categories, people, active, filtered, allChip, chips, fields, sections }) => (
        <View className="gap-6">
          {manage && (
            <Card>
              <CardHeader title="Belge yükle" description="Yüklenen belge, 'Müşteri görebilsin' işaretlenmedikçe yalnızca merkezde görünür." />
              <UploadForm projectId={id} categories={categories} people={people} defaultCategory={active ?? undefined} onSaved={reload} />
            </Card>
          )}

          <View nativeID="liste" className="scroll-mt-6 gap-6">
            <View className="flex flex-row flex-wrap gap-2" role="group" aria-label="Belge türü">
              <Bag href={allChip.href} className={chip(!active)} textClassName={chipText(!active)}>{`Tümü (${allChip.total})`}</Bag>
              {chips.map((c) => (
                <Bag key={c.code} href={c.href} className={chip(active === c.code)} textClassName={chipText(active === c.code)}>
                  {`${c.name} (${c.count})`}
                </Bag>
              ))}
            </View>

            <View>
              <FilterBar action={base} fields={fields}>
                {active && <GizliAlan name="kategori" value={active} />}
              </FilterBar>
            </View>

            {sections.length === 0 && (
              <Card>
                <EmptyState
                  title={filtered ? "Filtrelere uyan belge yok" : "Henüz belge yok"}
                  description={filtered ? "Farklı harfler deneyin veya filtreleri temizleyin." : "Merkez belge paylaştığında burada görünür."}
                />
              </Card>
            )}

            {sections.map((c) => (
              <Card key={c.code} id={c.code}>
                <CardHeader title={c.name} description={`${c.count} belge`} />
                {c.rows.length === 0 ? (
                  <EmptyState
                    title={filtered ? "Filtrelere uyan belge yok" : "Bu belge türünde belge yok"}
                    description={manage && !filtered ? "Yukarıdaki formdan yükleyebilirsiniz." : undefined}
                  />
                ) : (
                  <Table head={["Belge", "Personel", "Dönem", "Boyut", "Tarih", manage ? "Görünürlük" : null, ""].filter((h) => h !== null)}>
                    {c.rows.map((d) => (
                      <BelgeSatiri key={d.id} d={d} projectId={id} manage={manage} onChanged={reload} />
                    ))}
                  </Table>
                )}
                {active ? (
                  <Pagination path={base} searchParams={sp} total={c.count} />
                ) : (
                  c.count > c.rows.length && (
                    <View className="border-t border-border px-5 py-3">
                      <Bag href={c.href} className="flex-row items-center gap-1.5 self-start hover:underline">
                        <Text className="text-sm font-medium text-brand">{`Tümünü gör (${c.count})`}</Text>
                        <Ikon icon={ArrowRight} className="size-4 text-brand" />
                      </Bag>
                    </View>
                  )
                )}
              </Card>
            ))}
          </View>
        </View>
      )}
    </Ekran>
  );
}

function BelgeSatiri({ d, projectId, manage, onChanged }: { d: DocRow; projectId: string; manage: boolean; onChanged: () => unknown }) {
  const [busy, setBusy] = useState(false);
  const run = async (ad: string, extra: Record<string, string> = {}) => {
    setBusy(true);
    try {
      await eylem(`documents.${ad}`, form({ id: d.id, project_id: projectId, ...extra }));
      await onChanged();
    } finally {
      setBusy(false);
    }
  };
  return (
    <Row>
      <Cell className={td}>
        <Text className="block text-sm font-medium text-fg">{d.title}</Text>
        <Text className="block text-xs text-muted">{d.file_name}</Text>
      </Cell>
      <Cell className={td} textClassName="text-sm text-fg">{d.personnelName ?? "—"}</Cell>
      <Cell className={td} textClassName="text-sm text-fg">{formatPeriod(d.period_year, d.period_month)}</Cell>
      <Cell className={td} textClassName="text-sm text-fg">{formatBytes(d.size_bytes)}</Cell>
      <Cell className={td} textClassName="text-sm text-fg">{formatDate(d.created_at)}</Cell>
      {manage && (
        <Cell className={td}>
          <Pressable
            role="button"
            disabled={busy}
            onPress={() => void run("setDocumentVisibility", { visible: d.customer_visible ? "0" : "1" })}
            className="inline-flex flex-row items-center gap-1.5 self-start text-sm text-muted hover:text-fg"
          >
            <Ikon icon={d.customer_visible ? Eye : EyeOff} className={cn("size-4", d.customer_visible ? "text-success" : "text-muted")} />
            <Text className="text-sm text-muted">{d.customer_visible ? "Yayında" : "Gizli"}</Text>
          </Pressable>
        </Cell>
      )}
      <Cell className={cn(td, "whitespace-nowrap text-right")}>
        <View className="flex flex-row items-center justify-end">
          <DisLink href={`/api/documents/${d.id}`} className="inline-flex flex-row items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-sm hover:bg-surface-2">
            <Ikon icon={Download} className="size-4 text-fg" />
            <Text className="text-sm text-fg">İndir</Text>
          </DisLink>
          <ViewButton src={`/api/documents/${d.id}/view`} title={d.title} downloadHref={`/api/documents/${d.id}`} className="ml-2" />
          {manage && (
            <Pressable
              role="button"
              disabled={busy}
              aria-label={`${d.title} belgesini sil`}
              onPress={() => void run("deleteDocument")}
              className="ml-2 rounded-lg p-1.5 text-muted hover:bg-danger-soft hover:text-danger"
            >
              <Ikon icon={Trash2} className="size-4 text-muted" />
            </Pressable>
          )}
        </View>
      </Cell>
    </Row>
  );
}
