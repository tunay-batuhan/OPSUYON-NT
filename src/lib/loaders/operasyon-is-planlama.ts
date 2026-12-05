import "server-only";
import { notFound } from "next/navigation";
import type { Loader } from "./types";
import { spRecord } from "./projeler-ortak";
import { requireTaskAccess } from "@/lib/tasks";
import { hasPermission } from "@/lib/auth";
import { getAccessibleProjects, isUuid, str1 } from "@/lib/lookups";
import { pagingFrom } from "@/lib/paging";
import { createClient } from "@/lib/supabase/server";
import { formatDate, formatDateTime } from "@/lib/format";
import { stageInfo, taskStage } from "@/lib/task-status";
import {
  assignablePersonnel, assignableProjects, assignableStaff, filterQuery, loadTaskCounts, loadTasks, myPendingTaskCount, taskFiltersFrom, taskJobOptions,
  withAssigneeNames, TASK_SCOPE_LABELS, type TaskScope,
} from "@/lib/task-data";
import { isStaffTask, loadTaskDetail, taskPersonName } from "@/lib/task-detail";

type Ctx = Parameters<Loader>[0];

/** Sayaçların durum kodları (sırasıyla: Onay Bekleyen, Planlanan, Sorun Bildirilen, Tamamlanan). */
const COUNTER_STAGES = ["bekleyen", "planlanan", "sorun", "tamam"] as const;

/**
 * İş Planlama listesi: atama formu seçenekleri, sekmeler, sayaçlar, süzgeçler ve sayfalı görev listesi.
 * Eski panel: src/app/(app)/is-planlama/page.tsx
 */
export async function loadIsPlanlama({ searchParams }: Ctx) {
  const user = await requireTaskAccess();
  const sp = spRecord(searchParams);
  const f = taskFiltersFrom(sp, user);
  const { from, to } = pagingFrom(sp);
  const isStaff = user.kind === "staff";
  const staffView = f.scope === "merkez" || f.scope === "bana";

  const [projects, assignable, staffOptions, jobs, counts, { rows, total }, myPending] = await Promise.all([
    getAccessibleProjects(),
    assignableProjects(user),
    assignableStaff(user),
    taskJobOptions(),
    loadTaskCounts(f),
    loadTasks(f, { from, to }),
    isStaff ? myPendingTaskCount(user.id) : Promise.resolve(0),
  ]);
  const people = await assignablePersonnel(assignable.map((p) => p.id));
  const multiProject = projects.length > 1 && !staffView;
  const filtered = Boolean(f.projectId || f.name || f.job || f.from || f.stage);
  const who = staffView ? "Görevli" : "Personel";
  // sekmeler: saha görevlerini göremeyen merkez kullanıcısında (tasks.read yok) yalnızca kendisine atananlar
  const scopes: TaskScope[] = !isStaff ? [] : hasPermission(user, "tasks.read") ? ["saha", "merkez", "bana"] : ["bana"];

  return {
    userId: user.id,
    isStaff,
    f,
    from,
    staffView,
    projects,
    assignable,
    staffOptions,
    jobs,
    counts,
    rows,
    total,
    myPending,
    people,
    multiProject,
    filtered,
    who,
    scopes,
    deleted: Boolean(str1(sp.silindi)),
    /** Bağlantılar (yeni panel; task-data sunucuya özel): sekme, sayaç (açık sayaçta süzgeci kaldırır), PDF, temizle. */
    links: {
      scopes: scopes.map((sc) => ({ scope: sc, label: TASK_SCOPE_LABELS[sc], href: `/is-planlama${filterQuery({ scope: sc })}` })),
      counters: Object.fromEntries(
        COUNTER_STAGES.map((st) => [st, `/is-planlama${filterQuery({ ...f, stage: f.stage === st ? undefined : st })}`]),
      ) as Record<(typeof COUNTER_STAGES)[number], string>,
      pdf: `/api/is-planlama/rapor${filterQuery(f)}`,
      clear: `/is-planlama${filterQuery({ scope: f.scope })}`,
      listTitle: f.scope && isStaff ? TASK_SCOPE_LABELS[f.scope] : "Görevler",
    },
  };
}
export type IsPlanlamaData = Awaited<ReturnType<typeof loadIsPlanlama>>;

/**
 * Görev sayfası: bilgiler, sorun / bitirdi bildirimi, tarih-saat, durum düğmeleri, dosyalar, geçmiş; ?duzenle=1 düzenleme.
 * Eski panel: src/app/(app)/is-planlama/[id]/page.tsx
 */
export async function loadGorev({ params: [id], searchParams }: Ctx) {
  const sp = spRecord(searchParams);
  if (!isUuid(id)) notFound();
  const user = await requireTaskAccess();
  const supabase = await createClient();
  const [detail, assignable] = await Promise.all([loadTaskDetail(supabase, id), assignableProjects(user)]);
  if (!detail) notFound();
  const { events, files } = detail;
  const [t] = await withAssigneeNames([detail.task]);

  // merkez görevi: bir merkez kullanıcısına atanmış (proje ve personel yok); görevi merkezde tasks.assign yetkisi olan yönetir
  const staffTask = isStaffTask(t);
  const canManage = staffTask ? hasPermission(user, "tasks.assign") : assignable.some((p) => p.id === t.project_id);
  // görevin atandığı merkez kullanıcısı: kabul eder / sorun bildirir / bitirdim der
  const isAssignee = staffTask && user.kind === "staff" && t.assignee_id === user.id;
  const open = ["pending", "issue", "accepted"].includes(t.status);
  const editing = canManage && open && str1(sp.duzenle) === "1";
  const stage = taskStage(t);
  const s = stageInfo(stage, staffTask);
  const who = staffTask ? "Görevli" : "Personel";
  const personName = taskPersonName(t);
  const assigner = events.find((e) => e.kind === "created")?.actor_name ?? null;
  const people = editing && t.project_id ? await assignablePersonnel([t.project_id]) : [];
  const staffOptions = editing && staffTask ? await assignableStaff(user) : [];

  const facts: [string, string][] = [
    ...(staffTask
      ? ([[who, personName], ["Tür", "Merkez görevi"]] as [string, string][])
      : ([
          ["Personel", personName],
          ["Görevi", t.job ?? "—"],
          ["Proje", [t.projects?.name, t.projects?.organizations?.name].filter(Boolean).join(" · ") || "—"],
        ] as [string, string][])),
    ["Görev yeri", t.location ?? "—"],
    ["Görev tarihi", t.planned_date ? `${formatDate(t.planned_date)}${t.planned_time ? ` · ${t.planned_time.slice(0, 5)}` : ""}` : "Henüz verilmedi"],
    ["Atayan", assigner ? `${assigner} · ${formatDateTime(t.created_at)}` : formatDateTime(t.created_at)],
    ...(t.accepted_at ? ([["Kabul", formatDateTime(t.accepted_at)]] as [string, string][]) : []),
    ...(t.completed_at ? ([["Tamamlandı", formatDateTime(t.completed_at)]] as [string, string][]) : []),
  ];

  return { t, events, files, staffTask, canManage, isAssignee, open, editing, stage, s, who, personName, people, staffOptions, facts };
}
export type GorevData = Awaited<ReturnType<typeof loadGorev>>;

/** operasyon › iş planlama loader'ları. */
export const LOADERS: Record<string, Loader> = {
  "is-planlama": (ctx) => loadIsPlanlama(ctx),
  "is-planlama/:id": (ctx) => loadGorev(ctx),
};
