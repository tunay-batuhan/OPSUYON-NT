import "server-only";
import { notFound } from "next/navigation";
import { yearOptions } from "@/components/filter-bar";
import type { RatesRowData } from "@/components/payroll/rates-row";
import { getCurrentUser, hasPermission, requireStaff } from "@/lib/auth";
import { requireAccess } from "@/lib/modules";
import { getAccessibleProjects, isUuid, str1 } from "@/lib/lookups";
import { payrollPages } from "@/lib/menu";
import { pagingFrom } from "@/lib/paging";
import { currentPeriod, loadPayrollRun, loadTemplate, monthBounds, projectsWith, requirePayrollAccess } from "@/lib/payroll";
import { netColumn } from "@/lib/payroll-engine";
import { periodLabel } from "@/lib/payroll-shared";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { isoDayInTurkey } from "@/lib/format";
import type { Loader } from "./types";
import { projectOptions, spRecord, type Option } from "./finans-ortak";
import { loadServiceDocuments } from "./finans-belgeler";

type Ctx = Parameters<Loader>[0];
/** Eski panel sayfası müşteri görünümünde belgeleri ServiceDocuments bileşenine çektirir; o zaman loader belge sorgusunu atlar. */
export type BelgeSecenegi = { belgeler?: boolean };

/** Bordrolar bölümü: başlık açıklaması ve sekmeler (yetkiye göre). Eski panel: bordrolar/layout.tsx */
export async function loadBordrolarKabuk() {
  const user = await getCurrentUser();
  return { customer: user?.kind === "customer", tabs: user ? payrollPages(user) : [] };
}
export type BordrolarKabukData = Awaited<ReturnType<typeof loadBordrolarKabuk>>;

type DocRow = {
  id: string; title: string; file_name: string; period_year: number | null; period_month: number | null;
  created_at: string; customer_visible: boolean;
  projects: { name: string; organizations: { name: string } | null } | null;
  personnel: { full_name: string } | null;
};

/**
 * Bordrolar: müşteri → hizmet bazlı toplu bordrolar (ServiceDocuments); merkez → tüm projelerin bordroları.
 * Eski panel: bordrolar/page.tsx
 */
export async function loadBordrolar({ searchParams }: Ctx, { belgeler = true }: BelgeSecenegi = {}) {
  const user = await requireAccess("personel_bordro", "payroll.read");
  const sp = spRecord(searchParams);
  if (user.kind === "customer") {
    return {
      view: "musteri" as const,
      documents: belgeler
        ? await loadServiceDocuments({ category: "bordro", path: "/bordrolar", searchParams: sp, filters: { hat: true, period: true }, preview: true })
        : null,
    };
  }

  // Merkez: tüm projelerin bordroları; ekleme "Bordro ekle" sekmesinde, silme satırda
  const projectId = str1(sp.proje);
  const orgId = str1(sp.firma);
  const month = str1(sp.ay);
  const year = str1(sp.yil);
  const title = str1(sp.baslik)?.replace(/[%_*,()]/g, "").trim() || undefined;
  const visibility = str1(sp.durum);
  const manage = hasPermission(user, "documents.manage");
  const { from, to } = pagingFrom(sp);

  const supabase = await createClient();
  let q = supabase
    .from("documents")
    .select("id, title, file_name, period_year, period_month, created_at, customer_visible, projects!inner(name, organization_id, organizations(name)), personnel(full_name)", { count: "exact" })
    .eq("category_code", "bordro");
  if (isUuid(projectId)) q = q.eq("project_id", projectId);
  if (isUuid(orgId)) q = q.eq("projects.organization_id", orgId);
  if (month && /^\d{1,2}$/.test(month)) q = q.eq("period_month", Number(month));
  if (year && /^\d{4}$/.test(year)) q = q.eq("period_year", Number(year));
  if (title) q = q.ilike("title", `%${title}%`);
  if (visibility === "yayinda") q = q.eq("customer_visible", true);
  if (visibility === "gizli") q = q.eq("customer_visible", false);

  const [{ data, count }, projects, { data: orgs }] = await Promise.all([
    q
      .order("period_year", { ascending: false, nullsFirst: false })
      .order("period_month", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false })
      .range(from, to),
    getAccessibleProjects(),
    supabase.from("organizations").select("id, name").order("name"),
  ]);
  return {
    view: "merkez" as const,
    filters: { projectId, orgId, month, year, title, visibility },
    projects: projectOptions(projects),
    orgs: ((orgs ?? []) as { id: string; name: string }[]).map((o) => ({ value: o.id, label: o.name })),
    years: yearOptions(),
    manage,
    rows: (data ?? []) as unknown as DocRow[],
    total: count ?? 0,
    filtered: Boolean(projectId || orgId || month || year || title || visibility),
  };
}
export type BordrolarData = Awaited<ReturnType<typeof loadBordrolar>>;

/** Bordro ekle (merkez, documents.manage): proje listesi ve varsayılan dönem. Eski panel: bordrolar/ekle/page.tsx */
export async function loadBordroEkle() {
  await requireStaff("documents.manage");
  const projects = await getAccessibleProjects();
  const now = new Date();
  return { projects: projectOptions(projects), years: yearOptions(), month: now.getMonth() + 1, year: now.getFullYear() };
}
export type BordroEkleData = Awaited<ReturnType<typeof loadBordroEkle>>;

/**
 * Ay sonu maaş bordrosu (proje + ay). Ekran durumları: proje yok / onay bekliyor (müşteri) / başlatılmamış / bordro.
 * Eski panel: bordrolar/maas/page.tsx
 */
export async function loadMaasBordrosu({ searchParams }: Ctx) {
  const user = await requirePayrollAccess(["payroll.run", "payroll.read"]);
  const sp = spRecord(searchParams);
  const projects = await getAccessibleProjects();
  const now = currentPeriod();
  const y = Number(str1(sp.yil));
  const m = Number(str1(sp.ay));
  const year = Number.isInteger(y) && y >= 2020 && y <= 2100 ? y : now.year;
  const month = Number.isInteger(m) && m >= 1 && m <= 12 ? m : now.month;
  const asked = str1(sp.proje);
  const projectId = isUuid(asked) && projects.some((p) => p.id === asked) ? asked : projects[0]?.id;
  const staff = user.kind === "staff";

  const base = {
    staff,
    projectId,
    year,
    month,
    projects: projects.map((p) => ({ value: p.id, label: staff && p.organizations ? `${p.name} · ${p.organizations.name}` : p.name })),
    years: yearOptions(),
    period: periodLabel(year, month),
  };
  if (!projectId) return { ...base, state: "proje-yok" as const };

  const db = await createClient();
  const { data: runRow } = await db.from("payroll_runs").select("id, status").eq("project_id", projectId).eq("period_year", year).eq("period_month", month).maybeSingle();
  const canRun = staff && hasPermission(user, "payroll.run");
  const canManage = staff && hasPermission(user, "payroll.manage");
  const project = projects.find((p) => p.id === projectId)!;
  const title = `${project.name} · ${periodLabel(year, month)}`;
  const known = { ...base, projectId, title, canRun, canManage };

  // site yönetimi: yalnızca onaylanmış (kilitli) bordro
  if (!staff && (!runRow || runRow.status !== "approved")) return { ...known, state: "onay-bekliyor" as const };
  if (!runRow) return { ...known, state: "baslatilmadi" as const };

  const run = await loadPayrollRun(db, runRow.id);
  if (!run) return { ...known, state: "yok" as const };
  const net = netColumn(run.columns) ?? null;
  return {
    ...known,
    state: "bordro" as const,
    run,
    locked: run.status === "approved",
    net,
    missingRates: run.lines.filter((l) => !l.has_rates).length,
    negative: net ? run.lines.filter((l) => (l.values[net.code] ?? 0) < 0).length : 0,
    overridden: run.lines.filter((l) => l.overridden.length > 0).length,
  };
}
export type MaasBordrosuData = Awaited<ReturnType<typeof loadMaasBordrosu>>;

type Asg = { personnel_id: string; project_id: string; personnel: { full_name: string; title: string | null } | null };

/** Ücret tanımları (projede görevli aktif personel). Eski panel: bordrolar/ucretler/page.tsx */
export async function loadUcretTanimlari({ searchParams }: Ctx) {
  const user = await requirePayrollAccess(["payroll.manage", "payroll.read"]);
  const sp = spRecord(searchParams);
  const editable = user.kind === "staff" && hasPermission(user, "payroll.manage");
  const all = await getAccessibleProjects();
  // müşteri: yalnızca bordro görme yetkisi olduğu projeler
  const readable = await projectsWith(user, "payroll.read", all.map((p) => p.id));
  const projects = all.filter((p) => readable === null || readable.has(p.id) || editable);

  const projectId = isUuid(str1(sp.proje)) && projects.some((p) => p.id === str1(sp.proje)) ? str1(sp.proje) : undefined;
  const orgName = user.kind === "staff" ? str1(sp.firma) : undefined;
  const name = str1(sp.ad)?.replace(/[%_*,()]/g, "").trim() || undefined;
  const missingOnly = str1(sp.durum) === "eksik";

  const scope = projects.filter((p) => (!projectId || p.id === projectId) && (!orgName || p.organizations?.name === orgName));
  const admin = createAdminClient();
  const { data } = scope.length
    ? await (() => {
        let q = admin
          .from("personnel_assignments")
          .select(`personnel_id, project_id, ${name ? "personnel!inner" : "personnel"}(full_name, title)`)
          .in("project_id", scope.map((p) => p.id))
          .is("end_date", null)
          .limit(3000);
        if (name) q = q.ilike("personnel.full_name", `%${name}%`);
        return q;
      })()
    : { data: [] };
  const asg = (data ?? []) as unknown as Asg[];
  const ids = [...new Set(asg.map((a) => a.personnel_id))];

  // ücretler kullanıcı oturumuyla (RLS: payroll.read / payroll.manage)
  const db = await createClient();
  const { data: rateRows } = ids.length
    ? await db.from("pay_rates").select("personnel_id, net_salary, transport_monthly, support_monthly, overtime_monthly, meal_monthly, bes_monthly, extra_monthly, extra_label, updated_at").in("personnel_id", ids)
    : { data: [] };
  const rateOf = new Map(((rateRows ?? []) as (NonNullable<RatesRowData["rates"]> & { personnel_id: string })[]).map((r) => [r.personnel_id, r]));
  const projectName = new Map(projects.map((p) => [p.id, p.name]));

  const rows: RatesRowData[] = asg
    .map((a) => {
      const r = rateOf.get(a.personnel_id);
      return {
        personnel_id: a.personnel_id,
        full_name: a.personnel?.full_name ?? "—",
        title: a.personnel?.title ?? null,
        project: projectName.get(a.project_id) ?? "",
        rates: r
          ? {
              net_salary: Number(r.net_salary), transport_monthly: Number(r.transport_monthly), support_monthly: Number(r.support_monthly),
              overtime_monthly: Number(r.overtime_monthly), meal_monthly: Number(r.meal_monthly), bes_monthly: Number(r.bes_monthly), extra_monthly: Number(r.extra_monthly),
              extra_label: r.extra_label, updated_at: r.updated_at,
            }
          : null,
      };
    })
    .filter((r) => !missingOnly || !r.rates)
    .sort((a, b) => a.full_name.localeCompare(b.full_name, "tr"));
  const orgs = ([...new Set(projects.map((p) => p.organizations?.name).filter(Boolean))] as string[]).sort((a, b) => a.localeCompare(b, "tr"));

  return {
    staff: user.kind === "staff",
    editable,
    projects: projectOptions(projects),
    orgs: orgs.map((o) => ({ value: o, label: o })),
    filters: { projectId, orgName, name, missingOnly },
    rows,
    missing: rows.filter((r) => !r.rates).length,
  };
}
export type UcretTanimlariData = Awaited<ReturnType<typeof loadUcretTanimlari>>;

/** Bordro şablonu (yalnızca merkez, payroll.manage). Eski panel: bordrolar/sablon/page.tsx */
export async function loadBordroSablonu({ searchParams }: Ctx) {
  const user = await requirePayrollAccess(["payroll.manage"]);
  if (user.kind !== "staff" || !hasPermission(user, "payroll.manage")) notFound();
  const sp = spRecord(searchParams);
  const projects = await getAccessibleProjects();
  const asked = str1(sp.proje);
  const project = isUuid(asked) ? projects.find((p) => p.id === asked) : undefined;
  const { columns, source } = await loadTemplate(project?.id ?? null);
  return {
    projects: projects.map((p) => ({ value: p.id, label: p.organizations ? `${p.name} · ${p.organizations.name}` : p.name })),
    searchable: projects.length > 8,
    project: project ? { id: project.id, name: project.name } : null,
    columns,
    source,
  };
}
export type BordroSablonuData = Awaited<ReturnType<typeof loadBordroSablonu>>;

type AdvanceRow = { id: string; personnel_id: string; project_id: string; paid_on: string; period_year: number; period_month: number; amount: number; note: string | null };

/** Avanslar: avans formu (yazılabilir projeler) ve süzülen liste. Eski panel: bordrolar/avans/page.tsx */
export async function loadAvanslar({ searchParams }: Ctx) {
  const user = await requirePayrollAccess(["payroll.advances", "payroll.read"]);
  const sp = spRecord(searchParams);
  const projects = await getAccessibleProjects();
  const now = currentPeriod();
  const projectId = isUuid(str1(sp.proje)) && projects.some((p) => p.id === str1(sp.proje)) ? str1(sp.proje) : undefined;
  // ilk açılış: bu ay; filtre gönderildiyse "Tümü" (boş) da seçilebilir
  const rawY = typeof sp.yil === "string" ? sp.yil : undefined;
  const rawM = typeof sp.ay === "string" ? sp.ay : undefined;
  const first = rawY === undefined && rawM === undefined;
  const month = first ? now.month : /^\d{1,2}$/.test(rawM ?? "") && Number(rawM) >= 1 && Number(rawM) <= 12 ? Number(rawM) : undefined;
  const year = first ? now.year : /^\d{4}$/.test(rawY ?? "") ? Number(rawY) : month ? now.year : undefined;
  const name = str1(sp.ad)?.replace(/[%_*,()]/g, "").trim() || undefined;

  // Avans girebildiği projeler (müşteride proje bazında yetki)
  const writable = await projectsWith(user, "payroll.advances", projects.map((p) => p.id));
  const writeProjects = projects.filter((p) => writable === null || writable.has(p.id));

  const admin = createAdminClient();
  const db = await createClient();

  // Form için: avans girilebilen projelerde görevli (aktif) personel
  const { data: asg } = writeProjects.length
    ? await admin
        .from("personnel_assignments")
        .select("personnel_id, project_id, personnel(full_name)")
        .in("project_id", writeProjects.map((p) => p.id))
        .is("end_date", null)
        .limit(5000)
    : { data: [] };
  const people = ((asg ?? []) as unknown as { personnel_id: string; project_id: string; personnel: { full_name: string } | null }[])
    .map((a) => ({ value: a.personnel_id, label: a.personnel?.full_name ?? "—", project_id: a.project_id }))
    .sort((a, b) => a.label.localeCompare(b.label, "tr"));

  // Ad filtresi: eşleşen personelin kimlikleri (servis anahtarıyla; avans satırlarını RLS süzer)
  let nameIds: string[] | null = null;
  if (name) {
    const { data } = await admin.from("personnel").select("id").ilike("full_name", `%${name}%`).limit(500);
    nameIds = ((data ?? []) as { id: string }[]).map((p) => p.id);
  }

  let q = db.from("pay_advances").select("id, personnel_id, project_id, paid_on, period_year, period_month, amount, note").order("paid_on", { ascending: false }).order("created_at", { ascending: false }).limit(1000);
  if (projectId) q = q.eq("project_id", projectId);
  if (year && month) {
    const b = monthBounds(year, month);
    q = q.gte("paid_on", b.start).lte("paid_on", b.end);
  } else if (year) q = q.gte("paid_on", `${year}-01-01`).lte("paid_on", `${year}-12-31`);
  if (nameIds) q = nameIds.length ? q.in("personnel_id", nameIds) : q.eq("personnel_id", "00000000-0000-0000-0000-000000000000");
  const { data } = await q;
  const rows = (data ?? []) as AdvanceRow[];

  // adlar ve kilitli aylar
  const ids = [...new Set(rows.map((r) => r.personnel_id))];
  const [{ data: names }, { data: locked }] = await Promise.all([
    ids.length ? admin.from("personnel").select("id, full_name").in("id", ids) : Promise.resolve({ data: [] }),
    rows.length
      ? db.from("payroll_runs").select("project_id, period_year, period_month").eq("status", "approved").in("project_id", [...new Set(rows.map((r) => r.project_id))])
      : Promise.resolve({ data: [] }),
  ]);
  const nameOf = new Map(((names ?? []) as { id: string; full_name: string }[]).map((p) => [p.id, p.full_name]));
  const lockedSet = new Set(((locked ?? []) as { project_id: string; period_year: number; period_month: number }[]).map((r) => `${r.project_id}:${r.period_year}:${r.period_month}`));
  const projectName = new Map(projects.map((p) => [p.id, p.name]));

  return {
    projects: projectOptions(projects),
    writeProjects: projectOptions(writeProjects) as Option[],
    people,
    today: isoDayInTurkey(),
    defaultProject: projectId && writeProjects.some((p) => p.id === projectId) ? projectId : undefined,
    filters: { projectId, month, year, name },
    years: yearOptions(),
    rows: rows.map((r) => {
      const isLocked = lockedSet.has(`${r.project_id}:${r.period_year}:${r.period_month}`);
      return {
        ...r,
        /** personelin adı (bulunamazsa null) */
        full_name: nameOf.get(r.personnel_id) ?? null,
        project_name: projectName.get(r.project_id) ?? null,
        /** o ayın bordrosu onaylı: avans değiştirilemez */
        locked: isLocked,
        can_delete: !isLocked && (writable === null || writable.has(r.project_id)),
      };
    }),
    total: rows.reduce((s, r) => s + Number(r.amount), 0),
    canWrite: writeProjects.length > 0,
  };
}
export type AvanslarData = Awaited<ReturnType<typeof loadAvanslar>>;
