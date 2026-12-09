import "server-only";
import { notFound } from "next/navigation";
import { yearOptions, type FilterField } from "@/components/filter-bar";
import type { FormItem } from "@/components/forms-library";
import { canAnywhere, getCurrentUser, hasPermission, requireStaff } from "@/lib/auth";
import { MONTHS } from "@/lib/format";
import { getAccessibleProjects, isUuid, str1 } from "@/lib/lookups";
import { requireAccess } from "@/lib/modules";
import { pagingFrom } from "@/lib/paging";
import { createClient } from "@/lib/supabase/server";
import type { Loader } from "./types";
import { spRecord } from "./finans-ortak";
import type { ServiceDocumentsData } from "./finans-belgeler";
import { getServiceLines } from "@/lib/lines";

/*
 * Operasyon › Formlar, Denetimler, Risk Analizi. Eski panel sayfaları (src/app/(app)/{formlar,denetimler,risk-analizi})
 * bu fonksiyonları çağırır; /api/v1/veri aynılarını JSON döner.
 */

type Ctx = Parameters<Loader>[0];

/* ------------------------------------------------------------------ */
/* Formlar                                                             */
/* ------------------------------------------------------------------ */
/** Formlar bölümü: sekmeler yalnız belge yöneticisi merkez kullanıcısına. Eski panel: formlar/layout.tsx */
export async function loadFormlarKabuk() {
  const user = await getCurrentUser();
  const manage = Boolean(user && user.kind === "staff" && canAnywhere(user, "documents.manage"));
  return { manage };
}
export type FormlarKabukData = Awaited<ReturnType<typeof loadFormlarKabuk>>;

/** Form şablonları (izin talep, kıyafet teslim, savunma…): merkez ekler, müşteriler indirir. Eski panel: formlar/page.tsx */
export async function loadFormlar() {
  const user = await requireAccess("formlar", "forms.read");
  const supabase = await createClient();
  const { data } = await supabase
    .from("form_templates")
    .select("id, title, description, file_name, size_bytes")
    .eq("is_active", true)
    .order("sort_order")
    .order("title");
  const items = (data ?? []) as FormItem[];
  const manage = user.kind === "staff" && canAnywhere(user, "documents.manage");
  return { items, manage };
}
export type FormlarData = Awaited<ReturnType<typeof loadFormlar>>;

/** Form ekle: yalnız belge yöneticisi merkez (diğerleri 404). Eski panel: formlar/ekle/page.tsx */
export async function loadFormEkle() {
  const user = await requireAccess("formlar", "forms.read");
  const manage = user.kind === "staff" && canAnywhere(user, "documents.manage");
  if (!manage) notFound();
  return { manage };
}

/* ------------------------------------------------------------------ */
/* Denetimler                                                          */
/* ------------------------------------------------------------------ */
/** Denetimler bölümü: sekmeler. Eski panel: denetimler/layout.tsx */
export async function loadDenetimlerKabuk() {
  const user = await getCurrentUser();
  const manage = Boolean(user && user.kind === "staff" && hasPermission(user, "documents.manage"));
  return { manage };
}
export type DenetimlerKabukData = Awaited<ReturnType<typeof loadDenetimlerKabuk>>;

type InspectionRow = {
  id: string; title: string; created_at: string; period_year: number | null; period_month: number | null;
  metadata: { inspection_date?: string; inspection_shift?: string } | null;
  projects: { name: string } | null;
};

const SHIFT: Record<string, string> = { gece: "Gece", gunduz: "Gündüz" };

/** Yapılan denetimler: tarih, gece/gündüz, denetim raporu (PDF). Eski panel: denetimler/page.tsx */
export async function loadDenetimler({ searchParams }: Ctx) {
  const user = await requireAccess("denetimler", "inspections.read");
  const sp = spRecord(searchParams);
  const now = new Date();
  const projectId = str1(sp.proje);
  const month = str1(sp.ay) ?? String(now.getMonth() + 1);
  const year = str1(sp.yil) ?? String(now.getFullYear());
  const shift = str1(sp.vardiya);
  const projects = await getAccessibleProjects();
  const manage = user.kind === "staff" && hasPermission(user, "documents.manage");
  const { from, to } = pagingFrom(sp);

  const supabase = await createClient();
  const query = (byInspectionDate: boolean) => {
    let q = supabase
      .from("documents")
      .select("id, title, created_at, period_year, period_month, metadata, projects(name)", { count: "exact" })
      .eq("category_code", "denetim")
      .eq("period_year", Number(year))
      .eq("period_month", Number(month));
    if (byInspectionDate) q = q.order("metadata->>inspection_date", { ascending: false, nullsFirst: false });
    q = q.order("created_at", { ascending: false }).range(from, to);
    if (isUuid(projectId)) q = q.eq("project_id", projectId);
    if (shift && SHIFT[shift]) q = q.eq("metadata->>inspection_shift", shift);
    return q;
  };
  // Denetim gününe göre sıralama (JSON alanı); desteklenmezse yükleme tarihine düşer
  let res = await query(true);
  if (res.error) res = await query(false);
  const rows = (res.data ?? []) as unknown as InspectionRow[];
  const total = res.count ?? 0;

  return {
    projectId: projectId ?? null,
    month,
    year,
    shift: shift ?? null,
    projectOptions: projects.map((p) => ({ value: p.id, label: p.name })),
    monthOptions: MONTHS.map((m, i) => ({ value: String(i + 1), label: m })),
    yearOptions: yearOptions(),
    manage,
    rows,
    total,
    /** vardiya kodu → etiket */
    shiftLabels: SHIFT,
  };
}
export type DenetimlerData = Awaited<ReturnType<typeof loadDenetimler>>;

/** Yeni denetim ekle (belge yöneticisi merkez). Eski panel: denetimler/ekle/page.tsx */
export async function loadDenetimEkle() {
  await requireStaff("documents.manage");
  const projects = await getAccessibleProjects();
  return { projects: projects.map((p) => ({ value: p.id, label: p.name })) };
}
export type DenetimEkleData = Awaited<ReturnType<typeof loadDenetimEkle>>;

/* ------------------------------------------------------------------ */
/* Risk Analizi                                                        */
/* ------------------------------------------------------------------ */
/** Risk Analizi bölümü: açıklama (müşteri / merkez) ve sekmeler. Eski panel: risk-analizi/layout.tsx */
export async function loadRiskAnaliziKabuk() {
  const user = await getCurrentUser();
  const manage = Boolean(user && hasPermission(user, "documents.manage"));
  return { customer: user?.kind === "customer", manage };
}
export type RiskAnaliziKabukData = Awaited<ReturnType<typeof loadRiskAnaliziKabuk>>;

const RISK_PATH = "/risk-analizi";
const riskEmpty = (staff: boolean) =>
  staff ? "Henüz risk analizi raporu yüklenmemiş. “Risk analizi ekle” sekmesinden ekleyebilirsiniz." : "Henüz risk analizi raporu yüklenmemiş.";
const riskFilters = (staff: boolean) => (staff ? { hat: true, project: true, period: true } : { hat: true });

/**
 * Risk analizi raporları: satır satır liste, PDF indirme; merkez satırda silebilir. Eski panel: risk-analizi/page.tsx
 * Eski panel sayfası belgeleri ServiceDocuments bileşenine çektirir (`belgeler: false` → belge sorgusu atlanır).
 */
export async function loadRiskAnalizi({ searchParams }: Ctx, { belgeler = true }: { belgeler?: boolean } = {}) {
  const user = await requireAccess("risk_analizi", "risk.read");
  const staff = user.kind === "staff";
  const options = { filters: riskFilters(staff), deletable: staff, emptyText: riskEmpty(staff) };
  const docs = belgeler ? await projeBelgeleri("risk_analizi", RISK_PATH, user, spRecord(searchParams), options.filters) : null;
  return { staff, path: RISK_PATH, ...options, docs };
}

/**
 * Risk analizi listesinin verisi: loadServiceDocuments (./finans-belgeler; eski panelde ServiceDocuments bileşeni) ile
 * aynı sorgu, süzgeçler ve çıktı; yalnız istek sayısı azaltılır. /api/v1/veri bir route handler'dır ve orada React
 * `cache()` hiçbir şeyi paylaşmaz: loadServiceDocuments'in getCurrentUser / getHatOptions / getAccessibleProjects
 * çağrıları her seferinde Supabase'e yeniden gider (sırayla ~9 gidiş-dönüş, uzak veritabanında saniyeler). Burada
 * kullanıcı requireAccess'ten gelir, belgeler + hizmet alanları + projeler aynı anda okunur. Silme: deletable (merkez)
 * ve documents.manage — loadServiceDocuments'teki `deletable ? getCurrentUser()` ile aynı kural.
 */
async function projeBelgeleri(
  category: string,
  path: string,
  user: Awaited<ReturnType<typeof requireAccess>>,
  searchParams: ReturnType<typeof spRecord>,
  filters: { hat?: boolean; project?: boolean; period?: boolean },
): Promise<ServiceDocumentsData> {
  const deletable = user.kind === "staff";
  const canDelete = deletable && hasPermission(user, "documents.manage");
  const hat = str1(searchParams.hat);
  const projectId = str1(searchParams.proje);
  const month = str1(searchParams.ay);
  const year = str1(searchParams.yil);
  const { from, to } = pagingFrom(searchParams);

  const supabase = await createClient();
  let q = supabase
    .from("documents")
    .select("id, title, file_name, mime_type, size_bytes, period_year, period_month, created_at, projects!inner(name, service_line)", { count: "exact" })
    .eq("category_code", category)
    .order("period_year", { ascending: false, nullsFirst: false })
    .order("period_month", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false })
    .range(from, to);
  if (hat) q = q.eq("projects.service_line", hat);
  if (isUuid(projectId)) q = q.eq("project_id", projectId);
  if (month) q = q.eq("period_month", Number(month));
  if (year) q = q.eq("period_year", Number(year));
  const [{ data, count }, lines, projects] = await Promise.all([q, getServiceLines(), getAccessibleProjects()]);
  const rows = (data ?? []) as unknown as Omit<ServiceDocumentsData["rows"][number], "viewHref">[];
  const total = count ?? 0;

  // "Görüntüle": mevcut filtre ve sayfa korunur, yalnızca seçili belge değişir
  const viewHref = (id: string) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries(searchParams)) if (typeof v === "string" && v !== "" && k !== "belge") p.set(k, v);
    p.set("belge", id);
    return `${path}?${p.toString()}`;
  };

  // getHatOptions ile aynı: merkez tüm aktif hizmet alanlarını, müşteri yalnız projesi olanları görür
  const present = new Set(projects.map((p) => p.service_line));
  const hatOptions = lines.filter((l) => user.kind === "staff" || present.has(l.code)).map((l) => ({ value: l.code, label: l.name }));
  const fields: FilterField[] = [];
  if (filters.hat) fields.push({ name: "hat", label: "Hizmet", value: hat, all: "Tümü", options: hatOptions });
  if (filters.project) fields.push({ name: "proje", label: "Proje", value: projectId, all: "Tüm projeler", options: projects.map((p) => ({ value: p.id, label: p.name })) });
  if (filters.period) {
    fields.push(
      { name: "ay", label: "Ay", value: month, all: "Tümü", options: MONTHS.map((m, i) => ({ value: String(i + 1), label: m })) },
      { name: "yil", label: "Yıl", value: year, all: "Tümü", options: yearOptions() },
    );
  }

  return { fields, total, rows: rows.map((r) => ({ ...r, viewHref: viewHref(r.id) })), shownId: null, preview: false, canDelete };
}
export type RiskAnaliziData = Awaited<ReturnType<typeof loadRiskAnalizi>>;

/** Risk analizi ekle: proje + dönem; varsayılan bu ay / yıl. Eski panel: risk-analizi/ekle/page.tsx */
export async function loadRiskEkle() {
  await requireStaff("documents.manage");
  const projects = await getAccessibleProjects();
  const now = new Date();
  return {
    projects: projects.map((p) => ({ value: p.id, label: p.name })),
    years: yearOptions(),
    month: now.getMonth() + 1,
    year: now.getFullYear(),
  };
}
export type RiskEkleData = Awaited<ReturnType<typeof loadRiskEkle>>;

/* ------------------------------------------------------------------ */
/* Acil Durum ve Tahliye                                               */
/* ------------------------------------------------------------------ */
/** Acil Durum ve Tahliye bölümü: açıklama (müşteri / merkez) ve sekmeler. */
export async function loadAcilDurumKabuk() {
  const user = await getCurrentUser();
  const manage = Boolean(user && hasPermission(user, "documents.manage"));
  return { customer: user?.kind === "customer", manage };
}

const ACIL_PATH = "/acil-durum";

/** Acil durum / tahliye planları, tatbikat raporları: Risk Analizi ile aynı liste (proje belgesi, PDF). */
export async function loadAcilDurum({ searchParams }: Ctx, { belgeler = true }: { belgeler?: boolean } = {}) {
  const user = await requireAccess("acil_durum", "emergency.read");
  const staff = user.kind === "staff";
  const options = {
    filters: riskFilters(staff),
    deletable: staff,
    emptyText: staff
      ? "Henüz acil durum belgesi yüklenmemiş. “Belge ekle” sekmesinden ekleyebilirsiniz."
      : "Henüz acil durum belgesi yüklenmemiş.",
  };
  const docs = belgeler ? await projeBelgeleri("acil_durum", ACIL_PATH, user, spRecord(searchParams), options.filters) : null;
  return { staff, path: ACIL_PATH, ...options, docs };
}

/** Acil durum belgesi ekle: yalnız belge yöneticisi merkez kullanıcısı. */
export async function loadAcilDurumEkle() {
  await requireStaff("documents.manage");
  const projects = await getAccessibleProjects();
  return { projects: projects.map((p) => ({ value: p.id, label: p.name })) };
}

/** operasyon › belgeler ekranlarının loader'ları (operasyon.ts birleştirir). */
export const LOADERS: Record<string, Loader> = {
  "formlar-kabuk": () => loadFormlarKabuk(),
  formlar: () => loadFormlar(),
  "formlar/ekle": () => loadFormEkle(),
  "denetimler-kabuk": () => loadDenetimlerKabuk(),
  denetimler: (ctx) => loadDenetimler(ctx),
  "denetimler/ekle": () => loadDenetimEkle(),
  "risk-analizi-kabuk": () => loadRiskAnaliziKabuk(),
  "risk-analizi": (ctx) => loadRiskAnalizi(ctx),
  "risk-analizi/ekle": () => loadRiskEkle(),
  "acil-durum-kabuk": () => loadAcilDurumKabuk(),
  "acil-durum": (ctx) => loadAcilDurum(ctx),
  "acil-durum/ekle": () => loadAcilDurumEkle(),
};

export type AcilDurumKabukData = Awaited<ReturnType<typeof loadAcilDurumKabuk>>;
export type AcilDurumData = Awaited<ReturnType<typeof loadAcilDurum>>;
export type AcilDurumEkleData = Awaited<ReturnType<typeof loadAcilDurumEkle>>;
