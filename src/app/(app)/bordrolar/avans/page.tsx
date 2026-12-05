import type { Metadata } from "next";
import { Lock } from "lucide-react";
import { Card, CardHeader, EmptyState, Table, cn, td, tdNum } from "@/components/ui";
import { FilterBar } from "@/components/filter-bar";
import { AdvanceForm, DeleteAdvanceButton } from "@/components/payroll/advance-form";
import { periodLabel, tl } from "@/lib/payroll-shared";
import { MONTHS, formatDate } from "@/lib/format";
import { loadAvanslar } from "@/lib/loaders/finans";
import { toSearchParams } from "@/lib/loaders/types";

export const metadata: Metadata = { title: "Avanslar" };

/**
 * Avanslar: ay içinde personele verilen avans girilir (proje → personel, tarih, tutar); ödeme tarihinin ayındaki
 * maaştan otomatik düşülür. Liste proje / ay / personel adına göre süzülür. Onaylı (kilitli) ayın avansı silinemez.
 */
export default async function AdvancesPage({ searchParams }: PageProps<"/bordrolar/avans">) {
  const {
    projects, writeProjects, people, today, defaultProject, filters: { projectId, month, year, name }, years, rows, total, canWrite,
  } = await loadAvanslar({ params: [], searchParams: toSearchParams(await searchParams) });

  return (
    <div className="space-y-6">
      {canWrite && (
        <Card>
          <CardHeader title="Avans gir" description="Ödeme tarihinin ayındaki maaştan otomatik düşülür. O ayın bordrosu onaylandıysa (kilitli) avans girilemez." />
          <AdvanceForm
            projects={writeProjects}
            people={people}
            today={today}
            defaultProject={defaultProject}
          />
        </Card>
      )}

      <div>
        <FilterBar
          action="/bordrolar/avans"
          fields={[
            { name: "proje", label: "Proje", value: projectId, all: "Tüm projeler", options: projects },
            { name: "ay", label: "Ay", value: month ? String(month) : "", all: "Tümü", options: MONTHS.map((n, i) => ({ value: String(i + 1), label: n })) },
            { name: "yil", label: "Yıl", value: year ? String(year) : "", all: "Tümü", options: years },
            { name: "ad", label: "Personel", kind: "text", value: name, placeholder: "Ad soyad…" },
          ]}
        />
        <Card>
          <CardHeader
            title={year && month ? `${periodLabel(year, month)} avansları` : year ? `${year} avansları` : "Avanslar"}
            description={`${rows.length} kayıt · Toplam ${tl(total)} ₺`}
          />
          {rows.length === 0 ? (
            <EmptyState title="Avans kaydı yok" description={canWrite ? "Yukarıdaki formdan avans girebilirsiniz." : undefined} />
          ) : (
            <Table numeric={[3]} head={["Personel", "Proje", "Ödeme tarihi", "Tutar", "Bordro ayı", "Açıklama", ""]}>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className={cn(td, "font-medium")}>{r.full_name ?? "—"}</td>
                  <td className={cn(td, "text-muted")}>{r.project_name ?? "—"}</td>
                  <td className={td}>{formatDate(r.paid_on)}</td>
                  <td className={cn(tdNum, "font-semibold")}>{tl(r.amount)} ₺</td>
                  <td className={td}>{periodLabel(r.period_year, r.period_month)}</td>
                  <td className={cn(td, "max-w-xs text-muted")}>{r.note ?? "—"}</td>
                  <td className={cn(td, "text-right")}>
                    {r.locked ? (
                      <span className="inline-flex items-center gap-1 text-xs text-muted" title="Bu ayın bordrosu onaylandı; avans değiştirilemez.">
                        <Lock className="size-3.5" aria-hidden /> Kilitli
                      </span>
                    ) : r.can_delete ? (
                      <DeleteAdvanceButton id={r.id} label={`${r.full_name ?? "Personel"} · ${formatDate(r.paid_on)} · ${tl(r.amount)} ₺`} />
                    ) : null}
                  </td>
                </tr>
              ))}
            </Table>
          )}
        </Card>
      </div>
    </div>
  );
}
