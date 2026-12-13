import "server-only";
import { notFound, redirect } from "next/navigation";
import type { Loader } from "./types";
import { projectGate, spRecord } from "./projeler-ortak";
import type { TabItem } from "@/components/tabs";
import { yearOptions, type FilterField } from "@/components/filter-bar";
import { getCurrentUser, requireUser } from "@/lib/auth";
import { requireModule } from "@/lib/modules";
import { getAllServiceLines, getServiceLines } from "@/lib/lines";
import { can, getProjectContext } from "@/lib/project";
import { createClient } from "@/lib/supabase/server";
import { MONTHS, isoDayInTurkey } from "@/lib/format";
import { str1 } from "@/lib/lookups";
import { PAGE_SIZE, pageCount, pageHref, pagingFrom } from "@/lib/paging";
import { IMPORT_DEFS } from "@/lib/import/defs";
import { syncLeaveBalances } from "@/lib/leave-balance";
import type { DocumentCategory, DocumentRow, Project, StatementRow } from "@/lib/types";

type Ctx = { params: string[]; searchParams: URLSearchParams };

/* ------------------------------------------------------------------ */
/* /projeler — müşterinin proje kartları                                */
/* ------------------------------------------------------------------ */
export async function loadProjectList({ searchParams }: Ctx) {
  const user = await requireUser();
  await requireModule("projeler");
  const { hat } = spRecord(searchParams);
  const activeLine = typeof hat === "string" ? hat : undefined;
  if (user.kind === "staff") redirect(activeLine ? `/merkez/projeler?hat=${encodeURIComponent(activeLine)}` : "/merkez/projeler");

  const supabase = await createClient();
  const [allLines, { data: projects }, { data: org }] = await Promise.all([
    getAllServiceLines(),
    supabase.from("projects").select("*").order("name"),
    user.organization_id ? supabase.from("organizations").select("name").eq("id", user.organization_id).maybeSingle() : Promise.resolve({ data: null }),
  ]);

  const all = (projects ?? []) as Project[];
  // Hat filtresi yalnızca aktif hatlar; pasif hattaki eski projeler "Tümü"nde adıyla görünür
  const available = allLines.filter((l) => l.is_active && all.some((p) => p.service_line === l.code));
  const lineFilter = available.some((l) => l.code === activeLine) ? activeLine : undefined;
  const visible = lineFilter ? all.filter((p) => p.service_line === lineFilter) : all;

  return {
    orgName: (org as { name: string } | null)?.name ?? null,
    lines: available.map((l) => ({ code: l.code, name: l.name })),
    lineFilter: lineFilter ?? null,
    projects: visible.map((p) => {
      const line = allLines.find((l) => l.code === p.service_line);
      return {
        id: p.id,
        name: p.name,
        address: p.address,
        status: p.status,
        service_line: p.service_line,
        lineName: line?.name ?? null,
        lineIcon: line?.icon ?? null,
      };
    }),
  };
}
export type ProjectListData = Awaited<ReturnType<typeof loadProjectList>>;

/* ------------------------------------------------------------------ */
/* /projeler/[id] layout — başlık, durum, sekmeler                     */
/* ------------------------------------------------------------------ */
export async function loadProjectShell({ params: [id] }: Ctx) {
  await requireModule("projeler");
  const [ctx, user, lines] = await Promise.all([getProjectContext(id), getCurrentUser(), getServiceLines()]);
  const { project } = ctx;
  const line = lines.find((l) => l.code === project.service_line);
  const base = `/projeler/${id}`;

  const hasAnyDocs = ["personnel.files.read", "contracts.read", "payroll.read", "timesheets.read", "leaves.read", "invoices.read", "payments.read", "documents.read", "documents.manage"].some((p) => can(ctx, p));
  const hasFinance = ["ledger.read", "finance.manage"].some((p) => can(ctx, p));

  const tabs: TabItem[] = [{ href: base, label: "Genel", exact: true }];
  if (can(ctx, "personnel.read")) tabs.push({ href: `${base}/personel`, label: "Personel" });
  if (can(ctx, "timesheets.read")) tabs.push({ href: `${base}/puantaj`, label: "Puantaj" });
  if (can(ctx, "leaves.read")) tabs.push({ href: `${base}/izinler`, label: "Yıllık izin" });
  if (hasAnyDocs) tabs.push({ href: `${base}/belgeler`, label: "Belgeler" });
  if (hasFinance) tabs.push({ href: `${base}/finans`, label: "Cari hesap" });
  if (can(ctx, "imports.manage")) tabs.push({ href: `${base}/aktar`, label: "Excel aktar" });
  if (can(ctx, "messages.use") || can(ctx, "messages.manage")) tabs.push({ href: `${base}/mesajlar`, label: "Yazışma" });

  const staff = user?.kind === "staff";
  return {
    project: {
      id: project.id,
      name: project.name,
      address: project.address,
      status: project.status,
      organizationName: project.organizations?.name ?? null,
    },
    line: line ? { code: line.code, name: line.name } : null,
    tabs,
    backHref: staff ? "/merkez/projeler" : "/panel",
    backLabel: staff ? "Projeler" : "Projelerim",
  };
}
export type ProjectShellData = Awaited<ReturnType<typeof loadProjectShell>>;

/* ------------------------------------------------------------------ */
/* /projeler/[id] — Genel                                               */
/* ------------------------------------------------------------------ */
export async function loadProjectOverview({ params: [id], searchParams }: Ctx) {
  const granted = Number(spRecord(searchParams).erisim) || 0;
  const ctx = await projectGate(id);
  const { project } = ctx;
  const supabase = await createClient();

  const [personnel, lastSheet, docs, ledger] = await Promise.all([
    can(ctx, "personnel.read")
      ? supabase.from("personnel_assignments").select("id", { count: "exact", head: true }).eq("project_id", id).is("end_date", null)
      : null,
    can(ctx, "timesheets.read")
      ? supabase.from("timesheets").select("period_year, period_month").eq("project_id", id)
          .order("period_year", { ascending: false }).order("period_month", { ascending: false }).limit(1).maybeSingle()
      : null,
    supabase.from("documents").select("id", { count: "exact", head: true }).eq("project_id", id),
    can(ctx, "ledger.read") ? supabase.rpc("account_statement", { p_project_id: id }) : null,
  ]);

  const statement = (ledger?.data as StatementRow[] | null) ?? [];
  const balance = statement.at(-1)?.balance ?? 0;

  return {
    granted,
    project,
    /** null: personel görme yetkisi yok (kutu gösterilmez) */
    activePersonnel: personnel ? (personnel.count ?? 0) : null,
    /** null: puantaj görme yetkisi yok; { period: null }: henüz puantaj yok */
    lastSheet: lastSheet
      ? { period: lastSheet.data ? { year: lastSheet.data.period_year as number, month: lastSheet.data.period_month as number } : null }
      : null,
    docCount: docs.count ?? 0,
    /** null: cari görme yetkisi yok */
    balance: ledger ? balance : null,
    canEdit: can(ctx, "projects.manage"),
  };
}
export type ProjectOverviewData = Awaited<ReturnType<typeof loadProjectOverview>>;

/* ------------------------------------------------------------------ */
/* /projeler/[id]/puantaj                                               */
/* ------------------------------------------------------------------ */
type TimesheetRow = {
  id: string;
  personnel_id: string;
  worked_days: number;
  leave_days: number;
  absence_days: number;
  overtime_hours: number;
  note: string | null;
  personnel: { full_name: string } | null;
};

export async function loadProjectTimesheets({ params: [id], searchParams }: Ctx) {
  const sp = spRecord(searchParams);
  const ctx = await projectGate(id);
  if (!can(ctx, "timesheets.read")) notFound();

  const supabase = await createClient();
  const now = new Date();
  const year = Number(typeof sp.yil === "string" ? sp.yil : now.getFullYear());
  const month = Number(typeof sp.ay === "string" ? sp.ay : now.getMonth() + 1);

  const { data } = await supabase
    .from("timesheets")
    .select("id, personnel_id, worked_days, leave_days, absence_days, overtime_hours, note, personnel(full_name)")
    .eq("project_id", id)
    .eq("period_year", year)
    .eq("period_month", month);
  const rows = ((data ?? []) as unknown as TimesheetRow[]).sort((a, b) =>
    (a.personnel?.full_name ?? "").localeCompare(b.personnel?.full_name ?? "", "tr"),
  );

  const manage = can(ctx, "timesheets.manage");
  const people = manage
    ? ((
        await supabase
          .from("personnel_assignments")
          .select("personnel(id, full_name)")
          .eq("project_id", id)
          .is("end_date", null)
      ).data ?? []) as unknown as { personnel: { id: string; full_name: string } | null }[]
    : [];

  const total = rows.reduce(
    (a, r) => ({
      worked: a.worked + Number(r.worked_days),
      leave: a.leave + Number(r.leave_days),
      absence: a.absence + Number(r.absence_days),
      ot: a.ot + Number(r.overtime_hours),
    }),
    { worked: 0, leave: 0, absence: 0, ot: 0 },
  );

  return {
    year,
    month,
    years: [now.getFullYear() + 1, now.getFullYear(), now.getFullYear() - 1, now.getFullYear() - 2],
    rows,
    total,
    manage,
    people: people.flatMap((p) => (p.personnel ? [{ value: p.personnel.id, label: p.personnel.full_name }] : [])),
  };
}
export type ProjectTimesheetsData = Awaited<ReturnType<typeof loadProjectTimesheets>>;

/* ------------------------------------------------------------------ */
/* /projeler/[id]/aktar                                                 */
/* ------------------------------------------------------------------ */
type ImportRec = { id: string; kind: string; file_name: string; status: string; total_rows: number | null; success_rows: number | null; error_rows: number | null; created_at: string };

export async function loadProjectImports({ params: [id], searchParams }: Ctx) {
  const sp = spRecord(searchParams);
  const ctx = await projectGate(id);
  if (!can(ctx, "imports.manage")) notFound();

  const supabase = await createClient();
  const { data } = await supabase
    .from("imports")
    .select("id, kind, file_name, status, total_rows, success_rows, error_rows, created_at")
    .eq("project_id", id)
    .order("created_at", { ascending: false })
    .limit(15);
  const history = (data ?? []) as ImportRec[];

  // Only offer the import types the caller may actually write.
  const defs = Object.values(IMPORT_DEFS)
    .filter((d) => can(ctx, d.permission))
    .map((d) => ({
      type: d.type, title: d.title, description: d.description, usesPeriod: d.usesPeriod,
      columns: d.columns.map((c) => ({ label: c.label, required: c.required, note: c.note })),
    }));
  if (defs.length === 0) notFound();

  return {
    defs,
    defaultType: typeof sp.tur === "string" ? sp.tur : null,
    history: history.map((h) => ({ ...h, kindTitle: IMPORT_DEFS[h.kind as keyof typeof IMPORT_DEFS]?.title ?? h.kind })),
  };
}
export type ProjectImportsData = Awaited<ReturnType<typeof loadProjectImports>>;

/* ------------------------------------------------------------------ */
/* /projeler/[id]/belgeler                                              */
/* ------------------------------------------------------------------ */
type DocRow = DocumentRow & { personnel: { full_name: string } | null };

/** PostgREST `ilike` içinde anlamı olan karakterleri temizler. */
const likeTerm = (s: string) => s.replace(/[%_*,()\\"]/g, "").trim();
const intIn = (v: string | undefined, min: number, max: number) => {
  const n = Number(v);
  return v && Number.isInteger(n) && n >= min && n <= max ? n : undefined;
};

/**
 * Belgeler, ait oldukları belge türünün altında gruplanarak listelenir.
 * "Tümü" görünümünde her türden en yeni 10 belge + "Tümünü gör"; tek tür seçiliyken 10'ar sayfalanır.
 */
export async function loadProjectDocuments({ params: [id], searchParams }: Ctx) {
  const sp = spRecord(searchParams);
  const ctx = await projectGate(id);
  const manage = can(ctx, "documents.manage");
  const base = `/projeler/${id}/belgeler`;

  const supabase = await createClient();
  const { data: cats } = await supabase.from("document_categories").select("*").eq("is_active", true).order("sort_order");
  const categories = ((cats ?? []) as DocumentCategory[]).filter((c) => manage || can(ctx, c.permission_code));
  if (categories.length === 0) notFound();

  const active = typeof sp.kategori === "string" && categories.some((c) => c.code === sp.kategori) ? sp.kategori : undefined;
  const shown = active ? categories.filter((c) => c.code === active) : categories;
  // Ay / Yıl yalnızca dönemli türlerde (bordro, puantaj…), Personel yalnızca personel belgelerinde anlamlıdır
  const periodic = shown.some((c) => c.requires_period);
  const personal = shown.some((c) => c.scope === "personnel");

  const belge = (str1(sp.belge) ?? "").trim();
  const personel = personal ? (str1(sp.personel) ?? "").trim() : "";
  const belgeTerm = likeTerm(belge);
  const personelTerm = likeTerm(personel);
  const month = periodic ? intIn(str1(sp.ay), 1, 12) : undefined;
  const year = periodic ? intIn(str1(sp.yil), 2000, 2100) : undefined;
  const gorunum = manage && (sp.gorunum === "yayinda" || sp.gorunum === "gizli") ? sp.gorunum : undefined;
  const filtered = Boolean(belgeTerm || personelTerm || month || year || gorunum);
  const paging = pagingFrom(sp);

  /** Bir belge türünün süzülmüş sorgusu — "page": seçili türün sayfası, "preview": Tümü görünümünde ilk 10, "count": yalnızca sayı. */
  const query = (code: string, mode: "page" | "preview" | "count") => {
    let q = supabase
      .from("documents")
      // Personel adıyla aranırken yalnızca o personele bağlı belgeler gelsin (inner join)
      .select(personelTerm ? "*, personnel!inner(full_name)" : "*, personnel(full_name)", { count: "exact", head: mode === "count" })
      .eq("project_id", id)
      .eq("category_code", code);
    if (belgeTerm) q = q.ilike("title", `%${belgeTerm}%`);
    if (personelTerm) q = q.ilike("personnel.full_name", `%${personelTerm}%`);
    if (year) q = q.eq("period_year", year);
    if (month) q = q.eq("period_month", month);
    if (gorunum) q = q.eq("customer_visible", gorunum === "yayinda");
    if (mode === "count") return q;
    return q
      .order("period_year", { ascending: false, nullsFirst: false })
      .order("period_month", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false })
      .order("id")
      .range(mode === "page" ? paging.from : 0, mode === "page" ? paging.to : PAGE_SIZE - 1);
  };

  const results = await Promise.all(categories.map((c) => query(c.code, !active ? "preview" : c.code === active ? "page" : "count")));
  const groups = new Map<string, { rows: DocRow[]; count: number }>(
    categories.map((c, i) => [c.code, { rows: (results[i].data ?? []) as unknown as DocRow[], count: results[i].count ?? 0 }]),
  );
  const countOf = (code: string) => groups.get(code)?.count ?? 0;
  const total = categories.reduce((n, c) => n + countOf(c.code), 0);

  if (active && paging.page > 1 && !groups.get(active)?.rows.length) {
    redirect(pageHref(base, sp, countOf(active) ? pageCount(countOf(active)) : 1));
  }

  const people = manage
    ? (((await supabase.from("personnel_assignments").select("personnel(id, full_name)").eq("project_id", id)).data ?? []) as unknown as {
        personnel: { id: string; full_name: string } | null;
      }[])
        .map((a) => a.personnel)
        .filter((p): p is { id: string; full_name: string } => Boolean(p))
        .filter((p, i, arr) => arr.findIndex((x) => x.id === p.id) === i)
    : [];

  /** Kategori bağlantısı: filtreler korunur, o türde anlamsız olanlar (dönem / personel) düşer. */
  const hrefFor = (c?: DocumentCategory) => {
    const next: Record<string, string | string[] | undefined> = { ...sp, kategori: c?.code };
    if (c && !c.requires_period) Object.assign(next, { ay: undefined, yil: undefined });
    if (c && c.scope !== "personnel") next.personel = undefined;
    return `${pageHref(base, next, 1)}#liste`;
  };

  const fields: FilterField[] = [{ name: "belge", label: "Belge adı", kind: "text", value: belge, placeholder: "Birkaç harf yazın…" }];
  if (personal) fields.push({ name: "personel", label: "Personel", kind: "text", value: personel, placeholder: "Ad soyad…" });
  if (periodic) {
    fields.push(
      { name: "ay", label: "Ay", value: month ? String(month) : undefined, all: "Tümü", options: MONTHS.map((m, i) => ({ value: String(i + 1), label: m })) },
      { name: "yil", label: "Yıl", value: year ? String(year) : undefined, all: "Tümü", options: yearOptions() },
    );
  }
  if (manage) {
    fields.push({ name: "gorunum", label: "Görünürlük", value: gorunum, all: "Tümü", options: [{ value: "yayinda", label: "Yayında" }, { value: "gizli", label: "Gizli" }] });
  }

  // Boş bölümler yalnızca belirli bir tür seçiliyse veya (filtresiz) yönetici için gösterilir
  const chipCats = categories.filter((c) => c.code === active || countOf(c.code) > 0 || (manage && !filtered));
  const visible = shown.filter((c) => active || countOf(c.code) > 0 || (manage && !filtered));

  return {
    base,
    manage,
    /** Yükleme formu için (yalnızca yöneticiye gösterilir) */
    categories,
    people,
    active: active ?? null,
    filtered,
    allChip: { href: hrefFor(), total },
    chips: chipCats.map((c) => ({ code: c.code, name: c.name, count: countOf(c.code), href: hrefFor(c) })),
    fields,
    sections: visible.map((c) => {
      const { rows, count } = groups.get(c.code) ?? { rows: [], count: 0 };
      return {
        code: c.code,
        name: c.name,
        count,
        href: hrefFor(c),
        rows: rows.map((d) => ({
          id: d.id,
          title: d.title,
          file_name: d.file_name,
          personnelName: d.personnel?.full_name ?? null,
          period_year: d.period_year,
          period_month: d.period_month,
          size_bytes: d.size_bytes,
          created_at: d.created_at,
          customer_visible: d.customer_visible,
        })),
      };
    }),
  };
}
export type ProjectDocumentsData = Awaited<ReturnType<typeof loadProjectDocuments>>;

/* ------------------------------------------------------------------ */
/* /projeler/[id]/personel                                              */
/* ------------------------------------------------------------------ */
type AssignmentRow = {
  id: string;
  position: string | null;
  start_date: string;
  end_date: string | null;
  personnel: { id: string; full_name: string; title: string | null; status: string } | null;
};

const PERSONNEL_FILTERS = [
  { key: "aktif", label: "Aktif" },
  { key: "ayrildi", label: "Ayrılan" },
  { key: "tumu", label: "Tümü" },
] as const;

export async function loadProjectPersonnel({ params: [id], searchParams }: Ctx) {
  const sp = spRecord(searchParams);
  const ctx = await projectGate(id);
  if (!can(ctx, "personnel.read")) notFound();
  const filter = PERSONNEL_FILTERS.find((f) => f.key === sp.durum)?.key ?? "aktif";
  const ad = (str1(sp.ad) ?? "").trim().slice(0, 60);
  const { from, to } = pagingFrom(sp);
  const path = `/projeler/${id}/personel`;

  const supabase = await createClient();
  const head = { count: "exact", head: true } as const;
  // Ad filtresinde personel eşleşmesi zorunlu (!inner); aksi halde eski davranış (gizli personel satırı da görünür)
  let q = supabase
    .from("personnel_assignments")
    .select(`id, position, start_date, end_date, personnel${ad ? "!inner" : ""}(id, full_name, title, status)`, { count: "exact" })
    .eq("project_id", id);
  if (filter === "aktif") q = q.is("end_date", null);
  else if (filter === "ayrildi") q = q.not("end_date", "is", null);
  if (ad) q = q.ilike("personnel.full_name", `%${ad.replace(/[%_*\\]/g, "")}%`);
  const [{ data, count }, { count: activeCount }, { count: leftCount }] = await Promise.all([
    q.order("end_date", { ascending: false, nullsFirst: true }).order("start_date", { ascending: false }).range(from, to),
    supabase.from("personnel_assignments").select("id", head).eq("project_id", id).is("end_date", null),
    supabase.from("personnel_assignments").select("id", head).eq("project_id", id).not("end_date", "is", null),
  ]);
  const rows = (data ?? []) as unknown as AssignmentRow[];

  const manage = can(ctx, "personnel.manage");
  // Bir personel aynı anda yalnızca 1 projede olabilir: başka projede görevli olanlar listelenmez (nedeni aşağıda gösterilir)
  const firmPeople = manage
    ? ((await supabase.from("personnel").select("id, full_name, title").neq("status", "terminated").or(`organization_id.is.null,organization_id.eq.${ctx.project.organization_id}`).order("full_name")).data ?? [])
    : [];
  const busy = new Map<string, { project: string; here: boolean }>();
  if (manage && firmPeople.length) {
    const { data: act } = await supabase
      .from("personnel_assignments")
      .select("personnel_id, project_id, projects(name)")
      .is("end_date", null)
      .in("personnel_id", firmPeople.map((p) => p.id));
    for (const a of (act ?? []) as unknown as { personnel_id: string; project_id: string; projects: { name: string } | null }[]) {
      busy.set(a.personnel_id, { project: a.projects?.name ?? "başka bir proje", here: a.project_id === id });
    }
  }
  const candidates = firmPeople.filter((p) => !busy.has(p.id));
  const today = isoDayInTurkey();
  const elsewhere = firmPeople.filter((p) => busy.get(p.id) && !busy.get(p.id)!.here);

  const filterHref = (key: string) => {
    const s = new URLSearchParams({ durum: key });
    if (ad) s.set("ad", ad);
    return `${path}?${s}`;
  };

  return {
    path,
    filter,
    ad,
    filters: PERSONNEL_FILTERS.map((f) => ({ key: f.key, label: f.label, href: filterHref(f.key) })),
    total: count ?? 0,
    activeCount: activeCount ?? 0,
    leftCount: leftCount ?? 0,
    rows: rows.map((r) => ({ ...r, upcoming: r.start_date > today })),
    manage,
    firmName: ctx.project.organizations?.name ?? null,
    candidates: candidates.map((p) => ({ value: p.id, label: p.title ? `${p.full_name} — ${p.title}` : p.full_name })),
    /** Başka bir projede görevli olduğu için atanamayan firma personeli */
    elsewhere: elsewhere.map((p) => ({ id: p.id, full_name: p.full_name, project: busy.get(p.id)!.project })),
  };
}
export type ProjectPersonnelData = Awaited<ReturnType<typeof loadProjectPersonnel>>;

/* ------------------------------------------------------------------ */
/* /projeler/[id]/finans — cari hesap ekstresi                          */
/* ------------------------------------------------------------------ */
type Stmt = { id: string; file_name: string; row_count: number; closing_balance: number; as_of_date: string | null; is_current: boolean; created_at: string };

/** Cari hesap: muhasebenin yüklediği Excel ekstresi. Son satırın bakiyesi güncel bakiyedir. */
export async function loadProjectLedger({ params: [id] }: Ctx) {
  const ctx = await projectGate(id);
  const manage = can(ctx, "finance.manage");
  if (!can(ctx, "ledger.read") && !manage) notFound();

  const supabase = await createClient();
  const [{ data: stmts }, { data: rows }] = await Promise.all([
    supabase.from("ledger_statements").select("id, file_name, row_count, closing_balance, as_of_date, is_current, created_at").eq("project_id", id).order("created_at", { ascending: false }).limit(10),
    can(ctx, "ledger.read") ? supabase.rpc("account_statement", { p_project_id: id }) : Promise.resolve({ data: [] }),
  ]);
  const statements = (stmts ?? []) as Stmt[];
  const current = statements.find((s) => s.is_current) ?? null;
  const statement = (rows ?? []) as StatementRow[];
  const balance = Number(current?.closing_balance ?? statement.at(-1)?.balance ?? 0);
  const totalDebit = statement.reduce((a, r) => a + Number(r.debit), 0);
  const totalCredit = statement.reduce((a, r) => a + Number(r.credit), 0);

  return {
    manage,
    current,
    /** Arşivdeki ekstreler (yalnızca yöneticiye, birden fazla ekstre varsa gösterilir) */
    statementCount: statements.length,
    previous: statements.filter((s) => !s.is_current),
    statement,
    balance,
    totalDebit,
    totalCredit,
  };
}
export type ProjectLedgerData = Awaited<ReturnType<typeof loadProjectLedger>>;

/* ------------------------------------------------------------------ */
/* /projeler/[id]/mesajlar — Yazışma ekranına yönlenir                  */
/* ------------------------------------------------------------------ */
export async function loadProjectMessages({ params: [id] }: Ctx): Promise<never> {
  redirect(`/mesajlar?proje=${id}`);
}

/* ------------------------------------------------------------------ */
/* /projeler/[id]/izinler — yıllık izin bakiyeleri                      */
/* ------------------------------------------------------------------ */
type LeaveRow = {
  id: string;
  year: number;
  entitled_days: number;
  carried_days: number;
  used_days: number;
  remaining_days: number;
  personnel: { full_name: string } | null;
};

export async function loadProjectLeaves({ params: [id], searchParams }: Ctx) {
  const sp = spRecord(searchParams);
  const ctx = await projectGate(id);
  if (!can(ctx, "leaves.read")) notFound();

  const year = Number(typeof sp.yil === "string" ? sp.yil : new Date().getFullYear());
  const supabase = await createClient();

  const { data: assigned } = await supabase
    .from("personnel_assignments")
    .select("personnel(id, full_name)")
    .eq("project_id", id)
    .is("end_date", null);
  const people = ((assigned ?? []) as unknown as { personnel: { id: string; full_name: string } | null }[])
    .map((a) => a.personnel)
    .filter((p): p is { id: string; full_name: string } => Boolean(p));

  const ids = people.map((p) => p.id);
  // bakiyeler güncel kıdem / yaş ve girilen (geçmiş yıllar dahil) izinlere göre yeniden hesaplanır
  if (ids.length) await syncLeaveBalances({ personnelIds: ids }).catch(() => 0);
  const [{ data }, { data: recs }] = ids.length
    ? await Promise.all([
        supabase
          .from("leave_balances")
          .select("id, personnel_id, year, entitled_days, carried_days, used_days, remaining_days, metadata, personnel(full_name)")
          .in("personnel_id", ids)
          .eq("year", year),
        supabase
          .from("leave_records")
          .select("personnel_id, days")
          .eq("leave_type", "yillik")
          .in("personnel_id", ids)
          .gte("start_date", `${year}-01-01`)
          .lte("start_date", `${year}-12-31`)
          .limit(5000),
      ])
    : [{ data: [] }, { data: [] }];
  // Kullanılan / kalan, o yıl kaydedilmiş yıllık izinleri de içerir (İzin Yönetimi ve Yıllık İzinler ile aynı hesap)
  const recorded = new Map<string, number>();
  for (const r of (recs ?? []) as { personnel_id: string; days: number }[]) recorded.set(r.personnel_id, (recorded.get(r.personnel_id) ?? 0) + Number(r.days));
  // Hak edilen toplam / kullanılan toplamı: işe girişten bu yana (otomatik bakiyede önceki yıllar metadata.prev'de;
  // elle girilende devreden önceki yıllardan kalan sayılır). Kalan = hak edilen toplam − kullanılan toplamı.
  const r1 = (n: number) => Math.round(n * 10) / 10;
  const rows = ((data ?? []) as unknown as (LeaveRow & { personnel_id: string; metadata: { prev?: { earned: number; used: number } } | null })[])
    .map(({ personnel_id, metadata, ...r }) => {
      const rec = recorded.get(personnel_id) ?? 0;
      const usedThis = Number(r.used_days) + rec;
      const prev = metadata?.prev;
      return {
        ...r,
        used_days: usedThis,
        remaining_days: Number(r.remaining_days) - rec,
        total_earned: r1(prev ? prev.earned + Number(r.entitled_days) : Number(r.entitled_days) + Number(r.carried_days)),
        total_used: r1(prev ? prev.used + usedThis : usedThis),
      };
    })
    .sort((a, b) => (a.personnel?.full_name ?? "").localeCompare(b.personnel?.full_name ?? "", "tr"));
  const thisYear = new Date().getFullYear();

  return {
    year,
    years: [thisYear + 1, thisYear, thisYear - 1, thisYear - 2],
    rows,
    manage: can(ctx, "leaves.manage"),
    people: people.map((p) => ({ value: p.id, label: p.full_name })),
  };
}
export type ProjectLeavesData = Awaited<ReturnType<typeof loadProjectLeaves>>;

/** projeler ekranlarının loader'ları: anahtar = /api/v1/veri/<anahtar> (ör. "merkez/kullanicilar"). */
export const LOADERS: Record<string, Loader> = {
  projeler: loadProjectList,
  "projeler/:id": loadProjectShell,
  "projeler/:id/genel": loadProjectOverview,
  "projeler/:id/puantaj": loadProjectTimesheets,
  "projeler/:id/aktar": loadProjectImports,
  "projeler/:id/belgeler": loadProjectDocuments,
  "projeler/:id/personel": loadProjectPersonnel,
  "projeler/:id/finans": loadProjectLedger,
  "projeler/:id/mesajlar": loadProjectMessages,
  "projeler/:id/izinler": loadProjectLeaves,
};
