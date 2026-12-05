import Link from "next/link";
import { Card, CardHeader, EmptyState, Table, cn, inputCls, td, tdNum } from "@/components/ui";
import { TimesheetForm } from "@/components/forms/ops-forms";
import { MONTHS, formatNumber } from "@/lib/format";
import { NavForm } from "@/components/nav-progress";
import { loadProjectTimesheets } from "@/lib/loaders/projeler";
import { toSearchParams } from "@/lib/loaders/types";

export default async function TimesheetsPage({ params, searchParams }: PageProps<"/projeler/[id]/puantaj">) {
  const { id } = await params;
  const { year, month, years, rows, total, manage, people } = await loadProjectTimesheets({
    params: [id],
    searchParams: toSearchParams(await searchParams),
  });

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader
          title={`${MONTHS[month - 1]} ${year} puantajı`}
          action={
            <NavForm key={`${month}-${year}`} className="flex items-center gap-2">
              <select name="ay" defaultValue={month} className={cn(inputCls, "h-9 w-auto")} aria-label="Ay">
                {MONTHS.map((m, i) => (
                  <option key={m} value={i + 1}>{m}</option>
                ))}
              </select>
              <select name="yil" defaultValue={year} className={cn(inputCls, "h-9 w-auto")} aria-label="Yıl">
                {years.map((y) => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
              <button className="h-9 rounded-lg border border-border px-3 text-sm hover:bg-surface-2">Göster</button>
            </NavForm>
          }
        />
        {rows.length === 0 ? (
          <EmptyState
            title="Bu dönem için puantaj girilmemiş"
            description="Puantaj dosyalarını Belgeler sekmesinden de indirebilirsiniz."
            action={<Link href={`/projeler/${id}/belgeler?kategori=puantaj`} className="text-sm font-medium text-brand">Puantaj belgelerine git</Link>}
          />
        ) : (
          <Table numeric={[1, 2, 3, 4]} head={["Personel", "Çalışılan gün", "İzin", "Devamsızlık", "Fazla mesai (sa)", "Not"]}>
            {rows.map((r) => (
              <tr key={r.id}>
                <td className={cn(td, "font-medium")}>{r.personnel?.full_name}</td>
                <td className={tdNum}>{formatNumber(r.worked_days)}</td>
                <td className={tdNum}>{formatNumber(r.leave_days)}</td>
                <td className={tdNum}>{formatNumber(r.absence_days)}</td>
                <td className={tdNum}>{formatNumber(r.overtime_hours)}</td>
                <td className={cn(td, "text-muted")}>{r.note ?? ""}</td>
              </tr>
            ))}
            <tr className="bg-surface-2 font-medium">
              <td className={td}>Toplam</td>
              <td className={tdNum}>{formatNumber(total.worked)}</td>
              <td className={tdNum}>{formatNumber(total.leave)}</td>
              <td className={tdNum}>{formatNumber(total.absence)}</td>
              <td className={tdNum}>{formatNumber(total.ot)}</td>
              <td className={td} />
            </tr>
          </Table>
        )}
      </Card>

      {manage && (
        <Card>
          <CardHeader title="Puantaj gir / güncelle" description="Aynı personel ve dönem için kayıt varsa güncellenir." />
          <TimesheetForm
            key={`${year}-${month}`}
            projectId={id}
            year={year}
            month={month}
            people={people}
          />
        </Card>
      )}
    </div>
  );
}
