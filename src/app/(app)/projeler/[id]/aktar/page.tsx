import { Badge, Card, CardHeader, EmptyState, Table, td, tdNum } from "@/components/ui";
import { formatDateTime } from "@/lib/format";
import { loadProjectImports } from "@/lib/loaders/projeler";
import { toSearchParams } from "@/lib/loaders/types";
import { ImportWizard } from "./import-wizard";

export default async function ImportPage({ params, searchParams }: PageProps<"/projeler/[id]/aktar">) {
  const { id } = await params;
  const { defs, defaultType, history } = await loadProjectImports({ params: [id], searchParams: toSearchParams(await searchParams) });

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader
          title="Excel ile toplu aktarım"
          description="Dosyayı yükleyin, önizlemede hataları görün, onaylayınca projeye işlensin. Hatalı satırlar atlanır; diğerleri aktarılır."
        />
        <ImportWizard projectId={id} defs={defs} defaultType={defaultType ?? undefined} />
      </Card>

      <Card>
        <CardHeader title="Son aktarımlar" />
        {history.length === 0 ? (
          <EmptyState title="Henüz aktarım yapılmadı" />
        ) : (
          <Table numeric={[2, 3, 4]} head={["Dosya", "Tür", "Satır", "Aktarılan", "Hatalı", "Durum", "Tarih"]}>
            {history.map((h) => (
              <tr key={h.id}>
                <td className={td + " font-medium"}>{h.file_name}</td>
                <td className={td}>{h.kindTitle}</td>
                <td className={tdNum}>{h.total_rows ?? "—"}</td>
                <td className={tdNum}>{h.success_rows ?? "—"}</td>
                <td className={tdNum}>{h.error_rows ?? "—"}</td>
                <td className={td}>
                  <Badge tone={h.status === "completed" ? "success" : h.status === "failed" ? "danger" : "warning"}>
                    {h.status === "completed" ? "Tamamlandı" : h.status === "failed" ? "Başarısız" : "İşleniyor"}
                  </Badge>
                </td>
                <td className={td}>{formatDateTime(h.created_at)}</td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
    </div>
  );
}
