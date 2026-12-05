import "server-only";
import { canAnywhere, requireStaff, type CurrentUser } from "@/lib/auth";
import { formatDateTime, isoDayFromNow } from "@/lib/format";
import { getServiceLines, lineTitle } from "@/lib/lines";
import { getEnabledModules } from "@/lib/modules";
import { getNotificationCounts } from "@/lib/notifications";
import { createClient } from "@/lib/supabase/server";

type MsgRow = {
  id: string; body: string; sender_name: string; sender_kind: string; created_at: string; thread_id: string;
  threads: { subject: string; projects: { name: string } | null } | null;
};

/**
 * Ana sayfa panosunun verisi (eski panel src/components/dashboard.tsx'teki veri adımıyla AYNI sorgu ve hesaplar).
 * Eski panelde Dashboard bileşeni bu veriyi kendisi okur (merkez ve müşteri ortak bileşeni; dokunulmadı).
 * Yeni panel: GET /api/v1/veri/merkez/_pano.
 * TODO (ortak dosya): dashboard.tsx bu fonksiyonu kullanacak şekilde ayrılınca tek kaynak olur.
 */
export async function loadPano(user: CurrentUser) {
  const supabase = await createClient();
  const head = { count: "exact", head: true } as const;
  const soon = isoDayFromNow(60);
  const today = isoDayFromNow(0);
  const staff = user.kind === "staff";

  const enabled = await getEnabledModules();
  const showExpiring = staff || enabled.has("yaklasan_sozlesme");
  const [lines, projects, assignments, orgs, messages, counts] = await Promise.all([
    getServiceLines(),
    supabase.from("projects").select("id, name, service_line, status, end_date"),
    supabase.from("personnel_assignments").select("personnel_id, project_id").is("end_date", null),
    staff && canAnywhere(user, "organizations.read") ? supabase.from("organizations").select("id", head).eq("status", "active") : null,
    canAnywhere(user, "messages.use") || canAnywhere(user, "messages.manage")
      ? supabase.from("messages").select("id, body, sender_name, sender_kind, created_at, thread_id, threads(subject, projects(name))").order("created_at", { ascending: false }).limit(4)
      : null,
    getNotificationCounts(),
  ]);

  type Prj = { id: string; name: string; service_line: string; status: string; end_date: string | null };
  const activeCodes = new Set(lines.map((l) => l.code));
  const allProjects = (projects.data ?? []) as Prj[];
  const lineOf = new Map(allProjects.map((p) => [p.id, p.service_line]));
  const live = allProjects.filter((p) => p.status === "active" && activeCodes.has(p.service_line));
  const liveIds = new Set(live.map((p) => p.id));
  const assigned = ((assignments.data ?? []) as { personnel_id: string; project_id: string }[]).filter((a) => activeCodes.has(lineOf.get(a.project_id) ?? ""));
  const expiring = live.filter((p) => p.end_date && p.end_date >= today && p.end_date <= soon).length;

  const perLine = lines.map((l) => {
    const linePrj = live.filter((p) => p.service_line === l.code);
    const people = new Set(assigned.filter((a) => liveIds.has(a.project_id) && lineOf.get(a.project_id) === l.code).map((a) => a.personnel_id)).size;
    return { code: l.code, name: l.name, icon: l.icon, title: lineTitle(l.name), projects: linePrj.length, people, names: linePrj.map((p) => p.name) };
  });
  const visibleLines = staff ? perLine : perLine.filter((x) => x.projects > 0);
  const totalPeople = new Set(assigned.map((a) => a.personnel_id)).size;
  const recent = ((messages?.data ?? []) as unknown as MsgRow[]).map((m) => ({
    id: m.id,
    thread_id: m.thread_id,
    initials: m.sender_name.split(" ").map((p) => p[0]).slice(0, 2).join("").toLocaleUpperCase("tr"),
    staffSender: m.sender_kind === "staff",
    from: m.sender_kind === "staff" ? "Merkez" : (m.threads?.projects?.name ?? m.sender_name),
    at: formatDateTime(m.created_at),
    text: `${m.threads?.subject}: ${m.body}`,
  }));

  return {
    staff,
    lines: visibleLines,
    /** Toplam Müşteri (null: kutu yok) */
    orgCount: staff && orgs ? (orgs.count ?? 0) : null,
    liveProjects: live.length,
    totalPeople,
    /** Yaklaşan Sözleşme (null: kutu yok) */
    expiring: showExpiring ? expiring : null,
    /** Okunmamış Mesaj (yalnız müşteri) */
    unreadThreads: staff ? null : counts.unread_threads,
    slices: perLine.filter((x) => x.people > 0).map((x) => ({ code: x.code, label: x.name, value: x.people })),
    recent,
  };
}
export type Pano = Awaited<ReturnType<typeof loadPano>>;

/** GET /api/v1/veri/merkez/_pano — merkez ana sayfasının panosu. */
export async function loadMerkezPano() {
  const user = await requireStaff();
  return loadPano(user);
}
