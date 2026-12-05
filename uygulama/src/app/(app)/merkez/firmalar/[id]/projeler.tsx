/** Firma detayı › Projeler (eski panel …/firmalar/[id]/projeler/page.tsx). Veri: merkez/firmalar/:id/projeler. */
import type { FirmaProjeler } from "@/lib/loaders/merkez";
import { formatDate } from "@/lib/format";
import { Cell, Row } from "~/components/table";
import { Badge, Card, CardHeader, EmptyState, Table, td } from "~/components/ui";
import { Ekran, Lnk, useBaslik, useMerkezVeri, useParca } from "~/components/merkez/ortak";

export default function OrganizationProjectsPage() {
  useBaslik("Firma projeleri");
  const id = useParca("id");
  const v = useMerkezVeri<FirmaProjeler>(`merkez/firmalar/${id}/projeler`);
  return (
    <Ekran v={v}>
      {({ projects: prj }) => (
        <Card>
          <CardHeader title="Projeler" description={`${prj.length} proje`} />
          {prj.length === 0 ? (
            <EmptyState title="Bu firmanın projesi yok" />
          ) : (
            <Table head={["Proje", "Hizmet alanı", "Bitiş", "Durum"]}>
              {prj.map((p) => (
                <Row key={p.id}>
                  <Cell className={td}>
                    <Lnk href={`/projeler/${p.id}`} className="self-start" textClassName="font-medium text-fg hover:text-brand">{p.name}</Lnk>
                  </Cell>
                  <Cell className={td} textClassName="text-sm text-fg">{p.lineName}</Cell>
                  <Cell className={td} textClassName="text-sm text-fg">{formatDate(p.end_date)}</Cell>
                  <Cell className={td}>
                    <Badge tone={p.status === "active" ? "success" : p.status === "paused" ? "warning" : "neutral"}>
                      {p.status === "active" ? "Aktif" : p.status === "paused" ? "Duraklatıldı" : "Pasif"}
                    </Badge>
                  </Cell>
                </Row>
              ))}
            </Table>
          )}
        </Card>
      )}
    </Ekran>
  );
}
