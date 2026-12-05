import { Card, CardHeader, EmptyState, Table, cn, inputCls, td, tdNum } from "@/components/ui";
import { LeaveForm } from "@/components/forms/ops-forms";
import { formatNumber } from "@/lib/format";
import { NavForm } from "@/components/nav-progress";
import { loadProjectLeaves } from "@/lib/loaders/projeler";
import { toSearchParams } from "@/lib/loaders/types";

export default async function LeavesPage({ params, searchParams }: PageProps<"/projeler/[id]/izinler">) {
  const { id } = await params;
  const { year, years, rows, manage, people } = await loadProjectLeaves({ params: [id], searchParams: toSearchParams(await searchParams) });

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader
          title={`${year} yıllık izin durumu`}
          action={
            <NavForm key={year} className="flex items-center gap-2">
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
          <EmptyState title="Bu yıl için izin bilgisi girilmemiş" />
        ) : (
          <Table numeric={[1, 2, 3, 4]} head={["Personel", "Hak edilen", "Devreden", "Kullanılan", "Kalan"]}>
            {rows.map((r) => (
              <tr key={r.id}>
                <td className={cn(td, "font-medium")}>{r.personnel?.full_name}</td>
                <td className={tdNum}>{formatNumber(r.entitled_days)}</td>
                <td className={tdNum}>{formatNumber(r.carried_days)}</td>
                <td className={tdNum}>{formatNumber(r.used_days)}</td>
                <td className={cn(tdNum, "font-semibold", Number(r.remaining_days) < 0 && "text-danger")}>{formatNumber(r.remaining_days)}</td>
              </tr>
            ))}
          </Table>
        )}
      </Card>

      {manage && (
        <Card>
          <CardHeader title="İzin bakiyesi gir / güncelle" />
          <LeaveForm key={year} projectId={id} year={year} people={people} />
        </Card>
      )}
    </div>
  );
}
