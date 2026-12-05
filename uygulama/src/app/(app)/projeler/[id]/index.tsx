/** Proje › Genel (eski panel src/app/(app)/projeler/[id]/page.tsx). Veri: "projeler/:id/genel" loader'ı. */
import { Platform, Text, View } from "react-native";
import { CalendarDays, FileText, Users, Wallet } from "lucide-react-native";
import type { ProjectOverviewData } from "@/lib/loaders/projeler";
import { formatDate, formatMoney, formatPeriod } from "@/lib/format";
import { Card, CardHeader, Notice, Stat, cn } from "~/components/ui";
import { ProjectEditForm } from "~/components/projeler/formlar";
import { Ekran, useAramaParametreleri, useParca, useProjeYenile, useEkranVerisi } from "~/components/projeler/ortak";

const web = Platform.OS === "web";

export default function ProjeGenel() {
  const id = useParca("id");
  const sp = useAramaParametreleri(["id"]);
  const v = useEkranVerisi<ProjectOverviewData>(`projeler/${id}/genel`, sp);
  const yenileBaslik = useProjeYenile();
  return (
    <Ekran v={v} stats>
      {({ granted, project, activePersonnel, lastSheet, docCount, balance, canEdit }) => (
        <View className="gap-6">
          {granted > 0 && (
            <Notice tone="success">
              <Text className="text-sm text-success">
                Proje oluşturuldu. Firmanın {granted} “Firma Yöneticisi” hesabına bu projeye erişim otomatik verildi; diğer hesaplara Kullanıcılar sayfasından erişim verebilirsiniz.
              </Text>
            </Notice>
          )}
          <View className={cn("gap-4", web ? "grid sm:grid-cols-2 xl:grid-cols-4" : "")}>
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
          </View>

          <Card>
            <CardHeader title="Proje bilgileri" />
            <View className={cn("gap-x-6 gap-y-4 p-5", web ? "grid sm:grid-cols-2" : "")}>
              <Info label="Firma" value={project.organizations?.name} />
              <Info label="Proje kodu" value={project.code} />
              <Info label="Başlangıç" value={formatDate(project.start_date)} />
              <Info label="Bitiş" value={formatDate(project.end_date)} />
              <Info label="Adres" value={project.address} className="sm:col-span-2" />
              {project.notes && <Info label="Notlar" value={project.notes} className="sm:col-span-2" />}
            </View>
          </Card>

          {canEdit && (
            <Card>
              <CardHeader title="Projeyi düzenle" description="Yalnızca merkez yetkilileri görür." />
              <ProjectEditForm
                project={project}
                onSaved={async () => {
                  yenileBaslik();
                  await v.reload();
                }}
              />
            </Card>
          )}
        </View>
      )}
    </Ekran>
  );
}

function Info({ label, value, className }: { label: string; value?: string | null; className?: string }) {
  return (
    <View className={className}>
      <Text className="text-sm text-muted">{label}</Text>
      <Text className="mt-0.5 text-sm font-medium text-fg">{value || "—"}</Text>
    </View>
  );
}
