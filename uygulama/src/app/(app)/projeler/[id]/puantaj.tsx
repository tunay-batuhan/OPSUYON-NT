/** Proje › Puantaj (eski panel src/app/(app)/projeler/[id]/puantaj/page.tsx). Veri: "projeler/:id/puantaj". */
import { Text, View } from "react-native";
import type { ProjectTimesheetsData } from "@/lib/loaders/projeler";
import { MONTHS, formatNumber } from "@/lib/format";
import { Cell, Row } from "~/components/table";
import { Card, CardHeader, EmptyState, Table, cn, td, tdNum } from "~/components/ui";
import { DonemFormu } from "~/components/projeler/donem-formu";
import { TimesheetForm } from "~/components/projeler/formlar";
import { Bag, Ekran, useAramaParametreleri, useParca, useEkranVerisi } from "~/components/projeler/ortak";

const num = "text-right text-sm tabular-nums text-fg";

export default function ProjePuantaj() {
  const id = useParca("id");
  const sp = useAramaParametreleri(["id"]);
  const v = useEkranVerisi<ProjectTimesheetsData>(`projeler/${id}/puantaj`, sp);
  return (
    <Ekran v={v}>
      {({ year, month, years, rows, total, manage, people }) => (
        <View className="gap-6">
          <Card>
            <CardHeader title={`${MONTHS[month - 1]} ${year} puantajı`} action={<DonemFormu month={month} year={year} years={years} />} />
            {rows.length === 0 ? (
              <EmptyState
                title="Bu dönem için puantaj girilmemiş"
                description="Puantaj dosyalarını Belgeler sekmesinden de indirebilirsiniz."
                action={<Bag href={`/projeler/${id}/belgeler?kategori=puantaj`} textClassName="text-sm font-medium text-brand">Puantaj belgelerine git</Bag>}
              />
            ) : (
              <Table numeric={[1, 2, 3, 4]} head={["Personel", "Çalışılan gün", "İzin", "Devamsızlık", "Fazla mesai (sa)", "Not"]}>
                {rows.map((r) => (
                  <Row key={r.id}>
                    <Cell className={cn(td, "font-medium")} textClassName="text-sm font-medium text-fg">{r.personnel?.full_name ?? ""}</Cell>
                    <Cell className={tdNum} textClassName={num}>{formatNumber(r.worked_days)}</Cell>
                    <Cell className={tdNum} textClassName={num}>{formatNumber(r.leave_days)}</Cell>
                    <Cell className={tdNum} textClassName={num}>{formatNumber(r.absence_days)}</Cell>
                    <Cell className={tdNum} textClassName={num}>{formatNumber(r.overtime_hours)}</Cell>
                    <Cell className={cn(td, "text-muted")} textClassName="text-sm text-muted">{r.note ?? ""}</Cell>
                  </Row>
                ))}
                <Row className="bg-surface-2 font-medium">
                  <Cell className={td} textClassName="text-sm font-medium text-fg">Toplam</Cell>
                  <Cell className={tdNum} textClassName={cn(num, "font-medium")}>{formatNumber(total.worked)}</Cell>
                  <Cell className={tdNum} textClassName={cn(num, "font-medium")}>{formatNumber(total.leave)}</Cell>
                  <Cell className={tdNum} textClassName={cn(num, "font-medium")}>{formatNumber(total.absence)}</Cell>
                  <Cell className={tdNum} textClassName={cn(num, "font-medium")}>{formatNumber(total.ot)}</Cell>
                  <Cell className={td}><Text> </Text></Cell>
                </Row>
              </Table>
            )}
          </Card>

          {manage && (
            <Card>
              <CardHeader title="Puantaj gir / güncelle" description="Aynı personel ve dönem için kayıt varsa güncellenir." />
              <TimesheetForm key={`${year}-${month}`} projectId={id} year={year} month={month} people={people} onSaved={v.reload} />
            </Card>
          )}
        </View>
      )}
    </Ekran>
  );
}
