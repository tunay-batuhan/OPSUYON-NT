import type { Metadata } from "next";
import { ClipboardList } from "lucide-react";
import { PersonnelTaskCard, type PortalTask } from "@/components/tasks/personnel-task-card";
import { TaskFiles } from "@/components/tasks/task-parts";
import { loadGorevlerim, type PortalTaskRow } from "@/lib/loaders/portal";

export const metadata: Metadata = { title: "Görevlerim" };

type Row = PortalTaskRow;

/**
 * Personelin görevleri. Yalnızca kendi görevleri okunur: servis istemcisi, oturumdaki personelin kimliğiyle süzer
 * (personel proje / personel tablolarını göremez; görev adı ve proje adı buradan gelir). Veri: loadGorevlerim.
 */
export default async function MyTasksPage() {
  const { firstName, total, groups, filesOf } = await loadGorevlerim();
  const toCard = (r: Row): PortalTask => ({ ...r, project: r.projects?.name ?? null });

  return (
    <>
      <h1 className="text-2xl font-bold tracking-tight">Görevlerim</h1>
      <p className="mt-1 text-sm text-muted">Merhaba {firstName}. Size atanan görevler aşağıda.</p>

      {total === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-border bg-surface p-8 text-center">
          <ClipboardList className="mx-auto size-10 text-muted" aria-hidden />
          <p className="mt-3 font-semibold">Şu an size atanmış görev yok</p>
          <p className="mt-1 text-sm text-muted">Yeni görev atandığında burada görünür.</p>
        </div>
      ) : (
        <div className="mt-6 space-y-8">
          {groups
            .filter((g) => g.items.length)
            .map((g) => (
              <section key={g.title} aria-label={g.title}>
                <h2 className="flex items-baseline justify-between gap-2 text-base font-bold">
                  {g.title} <span className="text-sm font-medium text-muted">{g.items.length}</span>
                </h2>
                <p className="mb-3 text-xs text-muted">{g.hint}</p>
                <div className="space-y-4">
                  {g.items.map((r) => (
                    <PersonnelTaskCard
                      key={r.id}
                      task={toCard(r)}
                      files={filesOf[r.id]?.length ? <TaskFiles files={filesOf[r.id]} /> : undefined}
                    />
                  ))}
                </div>
              </section>
            ))}
        </div>
      )}
    </>
  );
}
