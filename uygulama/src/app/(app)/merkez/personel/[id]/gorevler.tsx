/** Personel detayı › Proje görevlendirmeleri (eski panel src/app/(app)/merkez/personel/[id]/gorevler/page.tsx). Veri: merkez/personel/:id/gorevler. */
import type { PersonelGorevler } from "@/lib/loaders/merkez";
import { formatDate } from "@/lib/format";
import { Cell, Row } from "~/components/table";
import { Badge, Card, CardHeader, EmptyState, Table, td } from "~/components/ui";
import { EndAssignmentButton } from "~/components/projeler/formlar";
import { Ekran, Lnk, useBaslik, useMerkezVeri, useParca, yenile } from "~/components/merkez/ortak";

export default function PersonnelAssignmentsPage() {
  useBaslik("Proje görevlendirmeleri");
  const id = useParca("id");
  const v = useMerkezVeri<PersonelGorevler>(`merkez/personel/${id}/gorevler`);
  return (
    <Ekran v={v}>
      {({ rows, manage, today }) => (
        <Card>
          <CardHeader
            title="Proje görevlendirmeleri"
            description={
              manage
                ? "Bir personel aynı anda yalnızca 1 projede görevli olabilir. Başka projeye atamak için önce aktif görevden alın; atama proje sayfasının Personel sekmesinden yapılır (yalnızca personelin kendi firmasının projelerine). Başka firmaya geçiş: görevden aldıktan sonra Süper Yönetici, Personel kartı sekmesinden firmayı değiştirir."
                : "Bir personel aynı anda yalnızca 1 projede görevli olabilir. Atama ve görevden alma proje sayfasının Personel sekmesinden yapılır."
            }
          />
          {rows.length === 0 ? (
            <EmptyState title="Henüz bir projeye atanmamış" />
          ) : (
            <Table head={["Proje", "Firma", "Görev", "Başlangıç", "Bitiş", ...(manage ? [""] : [])]}>
              {rows.map((a) => (
                <Row key={a.id}>
                  <Cell className={td}>
                    {a.projects && (
                      <Lnk href={`/projeler/${a.projects.id}/personel`} className="font-medium hover:text-brand" textClassName="font-medium text-fg hover:text-brand">
                        {a.projects.name}
                      </Lnk>
                    )}
                  </Cell>
                  <Cell className={td} textClassName="text-sm text-fg">{a.projects?.organizations?.name ?? ""}</Cell>
                  <Cell className={td} textClassName="text-sm text-fg">{a.position ?? "—"}</Cell>
                  <Cell className={td} textClassName="text-sm text-fg">{formatDate(a.start_date)}</Cell>
                  <Cell className={td} textClassName="text-sm text-fg">{a.end_date ? formatDate(a.end_date) : <Badge tone="success">Devam ediyor</Badge>}</Cell>
                  {manage && (
                    <Cell className={td}>
                      <EndAssignmentButton
                        id={a.id}
                        name={a.personnel?.full_name ?? "Bu personel"}
                        project={a.projects?.name}
                        ended={Boolean(a.end_date)}
                        upcoming={a.start_date > today}
                        startLabel={formatDate(a.start_date)}
                        onDone={yenile}
                      />
                    </Cell>
                  )}
                </Row>
              ))}
            </Table>
          )}
        </Card>
      )}
    </Ekran>
  );
}
