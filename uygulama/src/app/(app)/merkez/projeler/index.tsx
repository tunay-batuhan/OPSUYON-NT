/** Projeler › Proje listesi (eski panel …/merkez/projeler/page.tsx). Veri: merkez/projeler (?firma= → ekle sekmesine yönlenir). */
import { Text, View } from "react-native";
import type { Projeler } from "@/lib/loaders/merkez";
import { formatDate } from "@/lib/format";
import { FilterBar } from "~/components/filter-bar";
import { Pagination } from "~/components/pagination";
import { Cell, Row } from "~/components/table";
import { Badge, Card, EmptyState, Table, lineColor, td } from "~/components/ui";
import { Ekran, Lnk, useArama, useBaslik, useMerkezVeri } from "~/components/merkez/ortak";

const PATH = "/merkez/projeler";
const statusLabel = { active: "Aktif", paused: "Duraklatıldı", closed: "Pasif" } as const;
const statusTone = { active: "success", paused: "warning", closed: "neutral" } as const;

export default function ProjectsPage() {
  useBaslik("Projeler");
  const sp = useArama();
  const v = useMerkezVeri<Projeler>("merkez/projeler", sp);
  return (
    <Ekran v={v}>
      {({ list, total, fields, filtered }) => (
        <>
          <FilterBar action={PATH} fields={fields} />
          <Card>
            {list.length === 0 ? (
              <EmptyState
                title={filtered ? "Bu filtrelere uyan proje yok" : "Aktif proje yok"}
                description={filtered ? "Filtreleri değiştirerek tekrar deneyin." : "Pasif ve duraklatılmış projeler için Durum filtresinde “Tümü”nü seçin."}
              />
            ) : (
              <Table head={["Proje", "Firma", "Hizmet alanı", "Bitiş", "Durum"]}>
                {list.map((p) => {
                  const line = p.line;
                  return (
                    <Row key={p.id} className="hover:bg-surface-2">
                      <Cell className={td}>
                        <Lnk href={`/projeler/${p.id}`} className="self-start" textClassName="font-medium text-fg hover:text-brand">{p.name}</Lnk>
                        {p.code && <Text className="block text-xs text-muted">{p.code}</Text>}
                      </Cell>
                      <Cell className={td} textClassName="text-sm text-fg">{p.organizations?.name ?? "—"}</Cell>
                      <Cell className={td}>
                        <View className="inline-flex flex-row items-center gap-2">
                          <View className="size-2.5 rounded-full" style={{ backgroundColor: lineColor(p.service_line) }} aria-hidden />
                          <Text className="text-sm text-fg">{line?.name ?? p.service_line}</Text>
                          {line && !line.is_active && <Text className="text-xs text-muted">(pasif)</Text>}
                        </View>
                      </Cell>
                      <Cell className={td} textClassName="text-sm text-fg">{formatDate(p.end_date)}</Cell>
                      <Cell className={td}>
                        <Badge tone={statusTone[p.status]}>{statusLabel[p.status]}</Badge>
                      </Cell>
                    </Row>
                  );
                })}
              </Table>
            )}
            <Pagination path={PATH} searchParams={sp} total={total} />
          </Card>
        </>
      )}
    </Ekran>
  );
}
