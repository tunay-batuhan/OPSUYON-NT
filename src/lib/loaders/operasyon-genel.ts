import "server-only";
import type { Loader } from "./types";
import { spRecord } from "./projeler-ortak";
import { loadPano } from "./merkez-pano";
import { canAnywhere, isSuperAdmin, requireCustomer, requireUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { ContactTopic } from "@/lib/schemas-contact";
import { getEnabledModules } from "@/lib/modules";
import { formatDateTime, isoDayFromNow, isoTimeFromNow } from "@/lib/format";
import { loadExpiryAlerts } from "@/lib/expiry-alerts";
import { withAssigneeNames } from "@/lib/task-data";
import { str1 } from "@/lib/lookups";

type Ctx = Parameters<Loader>[0];

/* ------------------------------------------------------------------ */
/* /panel — müşteri ana sayfası                                         */
/* ------------------------------------------------------------------ */
/**
 * Müşteri ana sayfasının başlığı (firma adı). Eski panel src/app/(app)/panel/page.tsx; pano verisini orada
 * Dashboard bileşeni kendisi okur (merkez ana sayfasıyla ortak).
 */
export async function loadPanelTemel() {
  const user = await requireCustomer();
  const supabase = await createClient();
  const { data: org } = user.organization_id
    ? await supabase.from("organizations").select("name").eq("id", user.organization_id).maybeSingle()
    : { data: null };
  return { user, orgName: (org?.name as string | undefined) ?? null };
}

/** Yeni panel: başlık + pano verisi (merkez-pano.ts → loadPano, Dashboard'un okuduğu verinin aynısı). */
export async function loadPanel() {
  const user = await requireCustomer();
  const supabase = await createClient();
  // firma adı ve pano paralel (yeni panelde başlık da bu yanıtı bekliyor)
  const [{ data: org }, pano] = await Promise.all([
    user.organization_id ? supabase.from("organizations").select("name").eq("id", user.organization_id).maybeSingle() : Promise.resolve({ data: null }),
    loadPano(user),
  ]);
  return { orgName: (org?.name as string | undefined) ?? null, pano };
}
export type PanelData = Awaited<ReturnType<typeof loadPanel>>;

/* ------------------------------------------------------------------ */
/* /profil                                                              */
/* ------------------------------------------------------------------ */
/** Hesap bilgileri satırları. Eski panel src/app/(app)/profil/page.tsx */
export async function loadProfil() {
  const user = await requireUser();
  const supabase = await createClient();
  const { data: org } = user.organization_id
    ? await supabase.from("organizations").select("name").eq("id", user.organization_id).maybeSingle()
    : { data: null };

  const rows: [string, string][] = [
    ["Ad soyad", user.full_name],
    ["Kullanıcı adı", `@${user.username}`],
    ["Hesap türü", user.kind === "staff" ? (user.roleName ?? "Merkez") : "Müşteri"],
    ...(org?.name ? ([["Firma", org.name]] as [string, string][]) : []),
    ["Telefon", user.phone ?? "—"],
    ["Son giriş", formatDateTime(user.last_login_at)],
  ];
  /** mustChange: geçici parolayla girdi (panel hesabı ilk giriş / sıfırlama) → önce parolasını değiştirir */
  return { user: { kind: user.kind }, rows, mustChange: user.must_change_password };
}
export type ProfilData = Awaited<ReturnType<typeof loadProfil>>;

/* ------------------------------------------------------------------ */
/* /ara                                                                 */
/* ------------------------------------------------------------------ */
/** Proje, personel ve belge araması (RLS). Eski panel src/app/(app)/ara/page.tsx */
export async function loadAra({ searchParams }: Ctx) {
  const user = await requireUser();
  const sp = spRecord(searchParams);
  const q = (str1(sp.q) ?? "").trim().slice(0, 60);
  const like = `%${q.replace(/[%_\\]/g, " ").trim()}%`;

  const supabase = await createClient();
  const [projects, personnel, docs] = q.length >= 2
    ? await Promise.all([
        supabase.from("projects").select("id, name, organizations(name)").ilike("name", like).limit(8),
        supabase.from("personnel").select("id, full_name, title").ilike("full_name", like).limit(8),
        supabase.from("documents").select("id, title, project_id, projects(name)").ilike("title", like).limit(8),
      ])
    : [null, null, null];

  const pr = (projects?.data ?? []) as unknown as { id: string; name: string; organizations: { name: string } | null }[];
  const pe = (personnel?.data ?? []) as { id: string; full_name: string; title: string | null }[];
  const dc = (docs?.data ?? []) as unknown as { id: string; title: string; project_id: string; projects: { name: string } | null }[];
  return { user: { kind: user.kind }, q, pr, pe, dc };
}
export type AraData = Awaited<ReturnType<typeof loadAra>>;

/* ------------------------------------------------------------------ */
/* /bildirimler                                                         */
/* ------------------------------------------------------------------ */
type Msg = { thread_id: string; body: string; sender_name: string; created_at: string; threads: { subject: string; projects: { name: string } | null } | null };
type TaskAlertRow = {
  id: string; title: string; status: string; issue_note: string | null; issue_at: string | null; finished_by_personnel_at: string | null;
  planned_date: string | null; created_at: string; assignee_id?: string | null; assignee_name?: string | null;
  personnel: { full_name: string } | null; projects: { name: string } | null;
};

/** Bildirim listeleri (süre uyarıları, iletişim talepleri, görevler, okunmamış mesajlar, sözleşmeler, belgeler). Eski panel src/app/(app)/bildirimler/page.tsx */
export async function loadBildirimler() {
  const user = await requireUser();
  const showContracts = user.kind === "staff" || (await getEnabledModules()).has("yaklasan_sozlesme");
  const supabase = await createClient();
  const today = isoDayFromNow(0);
  const soon = isoDayFromNow(60);
  const weekAgo = isoTimeFromNow(-7 * 86400000);

  const [{ data: msgs }, { data: reads }, { data: contracts }, { data: docs }] = await Promise.all([
    supabase.from("messages").select("thread_id, body, sender_name, created_at, threads(subject, projects(name))").neq("sender_id", user.id).order("created_at", { ascending: false }).limit(100),
    supabase.from("thread_reads").select("thread_id, last_read_at").eq("user_id", user.id),
    supabase.from("projects").select("id, name, end_date, organizations(name)").eq("status", "active").gte("end_date", today).lte("end_date", soon).order("end_date"),
    user.kind === "customer"
      ? supabase.from("documents").select("id, title, created_at, category_code, project_id, projects(name)").gte("created_at", weekAgo).order("created_at", { ascending: false }).limit(20)
      : Promise.resolve({ data: [] }),
  ]);

  // Web sitesi iletişim formundan gelen yeni mesajlar: yalnızca Süper Yönetici (tabloya oturumlu erişim yok, servis anahtarıyla)
  const { data: contactData } = isSuperAdmin(user)
    ? await createAdminClient().from("contact_messages").select("id, full_name, company, topic, created_at").eq("status", "yeni").order("created_at", { ascending: false }).limit(20)
    : { data: [] };
  const contactRows = (contactData ?? []) as { id: string; full_name: string; company: string | null; topic: ContactTopic; created_at: string }[];

  // İş Planlama: personelin sorun bildirdiği ve "İşi bitirdim" dediği görevler (RLS yalnızca görebildiklerini döndürür)
  const seesTasks = user.kind !== "personnel" && canAnywhere(user, "tasks.read") && (user.kind === "staff" || (await getEnabledModules()).has("is_planlama"));
  const { data: taskData } = seesTasks
    ? await supabase
        .from("work_tasks")
        .select("*, personnel(full_name), projects(name)")
        .or("status.eq.issue,and(status.eq.accepted,finished_by_personnel_at.not.is.null)")
        .order("updated_at", { ascending: false })
        .limit(30)
    : { data: [] };
  const taskRows = await withAssigneeNames((taskData ?? []) as unknown as TaskAlertRow[]);

  // Merkez kullanıcısına atanmış, yanıtını (kabul / sorun) bekleyen merkez görevleri. Sütun henüz yoksa boş döner.
  const { data: myTaskData } = user.kind === "staff"
    ? await supabase.from("work_tasks").select("*").eq("assignee_id", user.id).eq("status", "pending").order("created_at", { ascending: false }).limit(30)
    : { data: [] };
  const myTaskRows = (myTaskData ?? []) as unknown as TaskAlertRow[];

  // Sağlık raporu / güvenlik kimlik kartı: bitişe 6 ay kala her gün (merkez, personel kartını görebilen)
  const expiryRows = await loadExpiryAlerts(user);

  const readMap = new Map((reads ?? []).map((r) => [r.thread_id as string, new Date(r.last_read_at as string).getTime()]));
  const unread = new Map<string, Msg>();
  for (const m of (msgs ?? []) as unknown as Msg[]) {
    if (new Date(m.created_at).getTime() > (readMap.get(m.thread_id) ?? 0) && !unread.has(m.thread_id)) unread.set(m.thread_id, m);
  }
  const threads = [...unread.values()];
  const contractRows = !showContracts ? [] : (contracts ?? []) as unknown as { id: string; name: string; end_date: string; organizations: { name: string } | null }[];
  const docRows = (docs ?? []) as unknown as { id: string; title: string; created_at: string; project_id: string; projects: { name: string } | null }[];
  const nothing = threads.length + contractRows.length + docRows.length + contactRows.length + taskRows.length + myTaskRows.length + expiryRows.length === 0;

  return { expiryRows, contactRows, myTaskRows, taskRows, threads, contractRows, docRows, nothing };
}
export type BildirimlerData = Awaited<ReturnType<typeof loadBildirimler>>;

/** operasyon › genel ekranların loader'ları (panel, profil, ara, bildirimler). */
export const LOADERS: Record<string, Loader> = {
  panel: () => loadPanel(),
  profil: () => loadProfil(),
  ara: (ctx) => loadAra(ctx),
  bildirimler: () => loadBildirimler(),
};
