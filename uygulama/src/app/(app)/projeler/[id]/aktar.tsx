/** Proje › Excel aktar (eski panel src/app/(app)/projeler/[id]/aktar/page.tsx). Veri: "projeler/:id/aktar". */
import { View } from "react-native";
import type { ProjectImportsData } from "@/lib/loaders/projeler";
import { formatDateTime } from "@/lib/format";
import { Cell, Row } from "~/components/table";
import { Badge, Card, CardHeader, EmptyState, Table, td, tdNum } from "~/components/ui";
import { ImportWizard } from "~/components/projeler/aktar-sihirbazi";
import { Ekran, useAramaParametreleri, useParca, useProjeYenile, useEkranVerisi } from "~/components/projeler/ortak";

const num = "text-right text-sm tabular-nums text-fg";

export default function ProjeAktar() {
  const id = useParca("id");
  const sp = useAramaParametreleri(["id"]);
  const v = useEkranVerisi<ProjectImportsData>(`projeler/${id}/aktar`, sp);
  const yenileBaslik = useProjeYenile();
  return (
    <Ekran v={v}>
      {({ defs, defaultType, history }) => (
        <View className="gap-6">
          <Card>
            <CardHeader
              title="Excel ile toplu aktarım"
              description="Dosyayı yükleyin, önizlemede hataları görün, onaylayınca projeye işlensin. Hatalı satırlar atlanır; diğerleri aktarılır."
            />
            <ImportWizard
              key={defaultType ?? ""}
              projectId={id}
              defs={defs}
              defaultType={defaultType ?? undefined}
              onDone={async () => {
                yenileBaslik();
                await v.reload();
              }}
            />
          </Card>

          <Card>
            <CardHeader title="Son aktarımlar" />
            {history.length === 0 ? (
              <EmptyState title="Henüz aktarım yapılmadı" />
            ) : (
              <Table numeric={[2, 3, 4]} head={["Dosya", "Tür", "Satır", "Aktarılan", "Hatalı", "Durum", "Tarih"]}>
                {history.map((h) => (
                  <Row key={h.id}>
                    <Cell className={td + " font-medium"} textClassName="text-sm font-medium text-fg">{h.file_name}</Cell>
                    <Cell className={td} textClassName="text-sm text-fg">{h.kindTitle}</Cell>
                    <Cell className={tdNum} textClassName={num}>{h.total_rows ?? "—"}</Cell>
                    <Cell className={tdNum} textClassName={num}>{h.success_rows ?? "—"}</Cell>
                    <Cell className={tdNum} textClassName={num}>{h.error_rows ?? "—"}</Cell>
                    <Cell className={td}>
                      <Badge tone={h.status === "completed" ? "success" : h.status === "failed" ? "danger" : "warning"}>
                        {h.status === "completed" ? "Tamamlandı" : h.status === "failed" ? "Başarısız" : "İşleniyor"}
                      </Badge>
                    </Cell>
                    <Cell className={td} textClassName="text-sm text-fg">{formatDateTime(h.created_at)}</Cell>
                  </Row>
                ))}
              </Table>
            )}
          </Card>
        </View>
      )}
    </Ekran>
  );
}
