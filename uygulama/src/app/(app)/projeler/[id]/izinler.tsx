/** Proje › Yıllık izin (eski panel src/app/(app)/projeler/[id]/izinler/page.tsx). Veri: "projeler/:id/izinler". */
import { View } from "react-native";
import type { ProjectLeavesData } from "@/lib/loaders/projeler";
import { formatNumber } from "@/lib/format";
import { Cell, Row } from "~/components/table";
import { Card, CardHeader, EmptyState, Table, cn, td, tdNum } from "~/components/ui";
import { DonemFormu } from "~/components/projeler/donem-formu";
import { LeaveForm } from "~/components/projeler/formlar";
import { Ekran, useAramaParametreleri, useParca, useEkranVerisi } from "~/components/projeler/ortak";

const num = "text-right text-sm tabular-nums text-fg";

export default function ProjeIzinler() {
  const id = useParca("id");
  const sp = useAramaParametreleri(["id"]);
  const v = useEkranVerisi<ProjectLeavesData>(`projeler/${id}/izinler`, sp);
  return (
    <Ekran v={v}>
      {({ year, years, rows, manage, people }) => (
        <View className="gap-6">
          <Card>
            <CardHeader title={`${year} yıllık izin durumu`} action={<DonemFormu year={year} years={years} />} />
            {rows.length === 0 ? (
              <EmptyState title="Bu yıl için izin bilgisi girilmemiş" />
            ) : (
              <Table numeric={[1, 2, 3, 4]} head={["Personel", "Hak edilen", "Devreden", "Kullanılan", "Kalan"]}>
                {rows.map((r) => (
                  <Row key={r.id}>
                    <Cell className={cn(td, "font-medium")} textClassName="text-sm font-medium text-fg">{r.personnel?.full_name ?? ""}</Cell>
                    <Cell className={tdNum} textClassName={num}>{formatNumber(r.entitled_days)}</Cell>
                    <Cell className={tdNum} textClassName={num}>{formatNumber(r.carried_days)}</Cell>
                    <Cell className={tdNum} textClassName={num}>{formatNumber(r.used_days)}</Cell>
                    <Cell
                      className={cn(tdNum, "font-semibold", Number(r.remaining_days) < 0 && "text-danger")}
                      textClassName={cn(num, "font-semibold", Number(r.remaining_days) < 0 && "text-danger")}
                    >
                      {formatNumber(r.remaining_days)}
                    </Cell>
                  </Row>
                ))}
              </Table>
            )}
          </Card>

          {manage && (
            <Card>
              <CardHeader title="İzin bakiyesi gir / güncelle" />
              <LeaveForm key={year} projectId={id} year={year} people={people} onSaved={v.reload} />
            </Card>
          )}
        </View>
      )}
    </Ekran>
  );
}
