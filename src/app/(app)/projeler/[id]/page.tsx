import { CalendarDays, FileText, Users, Wallet } from "lucide-react";
import { Card, CardHeader, Notice, Stat } from "@/components/ui";
import { ProjectEditForm } from "@/components/forms/admin-forms";
import { formatDate, formatMoney, formatPeriod } from "@/lib/format";
import { loadProjectOverview } from "@/lib/loaders/projeler";
import { toSearchParams } from "@/lib/loaders/types";

export default async function ProjectOverview({ params, searchParams }: PageProps<"/projeler/[id]">) {
  const { id } = await params;
  const { granted, project, activePersonnel, lastSheet, docCount, balance, canEdit } = await loadProjectOverview({
    params: [id],
    searchParams: toSearchParams(await searchParams),
  });

  return (
    <div className="space-y-6">
      {granted > 0 && (
        <Notice tone="success">
          Proje oluşturuldu. Firmanın {granted} “Firma Yöneticisi” hesabına bu projeye erişim otomatik verildi; diğer hesaplara Kullanıcılar sayfasından erişim verebilirsiniz.
        </Notice>
      )}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {activePersonnel !== null && <Stat label="Aktif personel" value={activePersonnel} icon={Users} />}
        {lastSheet && (
          <Stat
            label="Son puantaj dönemi"
            value={lastSheet.period ? formatPeriod(lastSheet.period.year, lastSheet.period.month) : "—"}
            icon={CalendarDays}
          />
        )}
        <Stat label="Erişilebilir belge" value={docCount} icon={FileText} />
        {balance !== null && (
          <Stat
            label="Cari bakiye"
            value={formatMoney(balance)}
            hint={balance > 0 ? "Ödenecek tutar" : balance < 0 ? "Alacak" : "Bakiye yok"}
            icon={Wallet}
          />
        )}
      </div>

      <Card>
        <CardHeader title="Proje bilgileri" />
        <dl className="grid gap-x-6 gap-y-4 p-5 text-sm sm:grid-cols-2">
          <Info label="Firma" value={project.organizations?.name} />
          <Info label="Proje kodu" value={project.code} />
          <Info label="Başlangıç" value={formatDate(project.start_date)} />
          <Info label="Bitiş" value={formatDate(project.end_date)} />
          <Info label="Adres" value={project.address} className="sm:col-span-2" />
          {project.notes && <Info label="Notlar" value={project.notes} className="sm:col-span-2" />}
        </dl>
      </Card>

      {canEdit && (
        <Card>
          <CardHeader title="Projeyi düzenle" description="Yalnızca merkez yetkilileri görür." />
          <ProjectEditForm project={project} />
        </Card>
      )}
    </div>
  );
}

function Info({ label, value, className }: { label: string; value?: string | null; className?: string }) {
  return (
    <div className={className}>
      <dt className="text-muted">{label}</dt>
      <dd className="mt-0.5 font-medium">{value || "—"}</dd>
    </div>
  );
}
