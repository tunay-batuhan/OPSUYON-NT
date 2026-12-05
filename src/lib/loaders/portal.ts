import "server-only";
import { redirect } from "next/navigation";
import type { Loader } from "./types";
import { homePathFor, requirePersonnel, requireUser } from "@/lib/auth";
import { isoDayFromNow } from "@/lib/format";
import { str1 } from "@/lib/lookups";
import { createAdminClient } from "@/lib/supabase/admin";
import type { TaskFile } from "@/lib/task-detail";
import { ownDeleteSince } from "@/lib/visitor-shared";
import { guardProjects, loadDesk } from "@/lib/visitors";
import { spRecord } from "./finans-ortak";

type Ctx = Parameters<Loader>[0];

/**
 * Personel portalı kabuğu (üst çubuk, alt sekmeler). Merkez ve müşteri hesapları buraya girmez; kendi ana sayfalarına döner.
 * Eski panel: src/app/(portal)/layout.tsx · Yeni panel: GET /api/v1/veri/portal-kabuk
 */
export async function loadPortalShell() {
  const user = await requireUser();
  if (user.kind !== "personnel") redirect(homePathFor(user));
  const visitorTab = (await guardProjects(user.personnel_id)).length > 0;
  return { fullName: user.full_name, locked: user.must_change_password, visitorTab };
}

export type PortalShellData = Awaited<ReturnType<typeof loadPortalShell>>;

/* ------------------------------------------------------------------ */
/* Görevlerim                                                          */
/* ------------------------------------------------------------------ */

/** Görev kartının verisi (eski panel PersonnelTaskCard'ın `task` özelliği). */
export type PortalTaskRow = {
  id: string;
  title: string;
  job: string | null;
  description: string | null;
  location: string | null;
  planned_date: string | null;
  planned_time: string | null;
  status: string;
  issue_note: string | null;
  finished_by_personnel_at: string | null;
  finish_note: string | null;
  completed_at: string | null;
  projects: { name: string } | null;
};

/**
 * Personelin görevleri. Yalnızca kendi görevleri okunur: servis istemcisi, oturumdaki personelin kimliğiyle süzer
 * (personel proje / personel tablolarını göremez; görev adı ve proje adı buradan gelir).
 * Eski panel: src/app/(portal)/gorevlerim/page.tsx · Yeni panel: GET /api/v1/veri/gorevlerim
 */
export async function loadGorevlerim() {
  const me = await requirePersonnel();
  const admin = createAdminClient();
  const since = isoDayFromNow(-30);
  const cols = "id, title, job, description, location, planned_date, planned_time, status, issue_note, finished_by_personnel_at, finish_note, completed_at, projects(name)";
  const [{ data: open }, { data: done }] = await Promise.all([
    admin.from("work_tasks").select(cols).eq("personnel_id", me.personnel_id).in("status", ["pending", "issue", "accepted"]).order("planned_date", { ascending: true, nullsFirst: false }).order("created_at", { ascending: false }).limit(100),
    admin.from("work_tasks").select(cols).eq("personnel_id", me.personnel_id).eq("status", "done").gte("completed_at", since).order("completed_at", { ascending: false }).limit(20),
  ]);
  const rows = [...((open ?? []) as unknown as PortalTaskRow[]), ...((done ?? []) as unknown as PortalTaskRow[])];
  const ids = rows.map((r) => r.id);
  const { data: fileRows } = ids.length
    ? await admin.from("work_task_files").select("id, task_id, stage, file_name, mime_type, size_bytes, created_at").in("task_id", ids).order("created_at")
    : { data: [] };
  /** görev kimliği → dosyaları (oluşturma sırasıyla) */
  const filesOf: Record<string, TaskFile[]> = {};
  for (const f of (fileRows ?? []) as (TaskFile & { task_id: string })[]) filesOf[f.task_id] = [...(filesOf[f.task_id] ?? []), f];

  const groups: { title: string; hint: string; items: PortalTaskRow[] }[] = [
    { title: "Yanıtınızı bekleyen", hint: "Kabul edin ya da sorun varsa yazın", items: rows.filter((r) => r.status === "pending") },
    { title: "Yapılacak işlerim", hint: "Kabul ettiğiniz görevler", items: rows.filter((r) => r.status === "accepted") },
    { title: "Sorun bildirdiklerim", hint: "Müdürünüz inceliyor", items: rows.filter((r) => r.status === "issue") },
    { title: "Son tamamlananlar", hint: "Son 30 gün", items: rows.filter((r) => r.status === "done") },
  ];
  return { firstName: me.full_name.split(" ")[0], total: rows.length, groups, filesOf };
}
export type GorevlerimData = Awaited<ReturnType<typeof loadGorevlerim>>;

/* ------------------------------------------------------------------ */
/* Hesabım                                                             */
/* ------------------------------------------------------------------ */

/**
 * Personel: parola değiştirme (ilk girişte zorunlu), hesap bilgisi. `ilk`: boş olmayan her değer "ilk giriş".
 * Eski panel: src/app/(portal)/hesabim/page.tsx · Yeni panel: GET /api/v1/veri/hesabim?ilk=1
 */
export async function loadHesabim({ searchParams }: Ctx) {
  const me = await requirePersonnel({ passwordPage: true });
  const first = me.must_change_password || Boolean(str1(spRecord(searchParams).ilk));
  return {
    me: { full_name: me.full_name, username: me.username, must_change_password: me.must_change_password },
    first,
  };
}
export type HesabimData = Awaited<ReturnType<typeof loadHesabim>>;

/* ------------------------------------------------------------------ */
/* Ziyaretçi defteri                                                   */
/* ------------------------------------------------------------------ */

/**
 * Güvenlik / danışma personelinin ziyaretçi ve kargo defteri. Personel, aktif görevli olduğu Güvenlik / Danışma
 * projelerinde kayıt girer; birden çok proje varsa üstte seçer (`proje`; listede yoksa ilk proje).
 * Proje yoksa `project: null` (boş durum).
 * Eski panel: src/app/(portal)/ziyaretci-defteri/page.tsx · Yeni panel: GET /api/v1/veri/ziyaretci-defteri?proje=<id>
 */
export async function loadZiyaretciDefteri({ searchParams }: Ctx) {
  const me = await requirePersonnel();
  const projects = await guardProjects(me.personnel_id);
  const sp = spRecord(searchParams);
  const asked = typeof sp.proje === "string" ? sp.proje : undefined;
  const project = projects.find((p) => p.id === asked) ?? projects[0];
  if (!project) return { project: null, projects, desk: null, myPersonnelId: me.personnel_id, ownDeleteSince: ownDeleteSince() };
  const desk = await loadDesk(project.id);
  return { project, projects, desk, myPersonnelId: me.personnel_id, ownDeleteSince: ownDeleteSince() };
}
export type ZiyaretciDefteriData = Awaited<ReturnType<typeof loadZiyaretciDefteri>>;

/* ------------------------------------------------------------------ */
/* Bordrolarım                                                         */
/* ------------------------------------------------------------------ */

/** Personel bordrosunu görmez (18 Kasım, müşteri isteği). Eski bağlantı Görevlerim'e döner. */
export async function loadBordrolarim(): Promise<never> {
  redirect("/gorevlerim");
}

/** portal ekranlarının loader'ları: anahtar = /api/v1/veri/<anahtar> (ör. "merkez/kullanicilar"). */
export const LOADERS: Record<string, Loader> = {
  "portal-kabuk": () => loadPortalShell(),
  gorevlerim: () => loadGorevlerim(),
  hesabim: (ctx) => loadHesabim(ctx),
  "ziyaretci-defteri": (ctx) => loadZiyaretciDefteri(ctx),
  bordrolarim: () => loadBordrolarim(),
};
