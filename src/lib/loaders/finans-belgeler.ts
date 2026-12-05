import "server-only";
import { yearOptions, type FilterField } from "@/components/filter-bar";
import { canAnywhere, getCurrentUser, hasPermission, requireUser } from "@/lib/auth";
import { MONTHS } from "@/lib/format";
import { getAccessibleProjects, getHatOptions, isUuid, str1 } from "@/lib/lookups";
import { pagingFrom } from "@/lib/paging";
import { createClient } from "@/lib/supabase/server";
import type { SpRecord } from "./finans-ortak";

/*
 * Ortak belge ekranlarının verisi. Eski panelde bu veriyi bileşenin kendisi çekiyor
 * (src/components/service-documents.tsx → ServiceDocuments, src/components/category-documents.tsx → CategoryDocuments).
 * Buradaki fonksiyonlar o bileşenlerin sorgu ve türetme kısmının birebir kopyasıdır; yeni panel (/api/v1/veri) bunları kullanır.
 * Bileşenler veriyi dışarıdan alacak şekilde bölündüğünde eski panel de bunları kullanmalı (çift kod kalkar).
 */

type ServiceDocRow = {
  id: string; title: string; file_name: string; mime_type: string | null; size_bytes: number | null;
  period_year: number | null; period_month: number | null; created_at: string;
  projects: { name: string; service_line: string } | null;
};

/** ServiceDocuments (bordro / puantaj müşteri görünümü) verisi. */
export async function loadServiceDocuments({
  category, path, searchParams, filters = { hat: true, period: true }, preview = false, deletable = false,
}: {
  category: string;
  path: string;
  searchParams: SpRecord;
  filters?: { hat?: boolean; project?: boolean; period?: boolean };
  preview?: boolean;
  deletable?: boolean;
}) {
  const user = deletable ? await getCurrentUser() : null;
  const canDelete = Boolean(user && hasPermission(user, "documents.manage"));
  const hat = str1(searchParams.hat);
  const projectId = str1(searchParams.proje);
  const month = str1(searchParams.ay);
  const year = str1(searchParams.yil);
  const selected = str1(searchParams.belge);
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
  const { data, count } = await q;
  const rows = (data ?? []) as unknown as ServiceDocRow[];
  const total = count ?? 0;

  // "Görüntüle": mevcut filtre ve sayfa korunur, yalnızca seçili belge değişir
  const viewHref = (id: string) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries(searchParams)) if (typeof v === "string" && v !== "" && k !== "belge") p.set(k, v);
    p.set("belge", id);
    return `${path}?${p.toString()}`;
  };

  const fields: FilterField[] = [];
  if (filters.hat) fields.push({ name: "hat", label: "Hizmet", value: hat, all: "Tümü", options: await getHatOptions() });
  if (filters.project) fields.push({ name: "proje", label: "Proje", value: projectId, all: "Tüm projeler", options: (await getAccessibleProjects()).map((p) => ({ value: p.id, label: p.name })) });
  if (filters.period) {
    fields.push(
      { name: "ay", label: "Ay", value: month, all: "Tümü", options: MONTHS.map((m, i) => ({ value: String(i + 1), label: m })) },
      { name: "yil", label: "Yıl", value: year, all: "Tümü", options: yearOptions() },
    );
  }

  // Önizleme: seçili belge bu sayfadaysa o, değilse sayfadaki ilk belge
  const shown = preview ? (rows.find((r) => r.id === selected) ?? rows[0]) : undefined;

  return {
    fields,
    total,
    rows: rows.map((r) => ({ ...r, viewHref: viewHref(r.id) })),
    shownId: shown?.id ?? null,
    preview,
    canDelete,
  };
}
export type ServiceDocumentsData = Awaited<ReturnType<typeof loadServiceDocuments>>;

type CategoryDocRow = {
  id: string; project_id: string; title: string; file_name: string; size_bytes: number | null; period_year: number | null;
  period_month: number | null; created_at: string; customer_visible: boolean;
  projects: { name: string } | null; personnel: { full_name: string } | null;
};

/** CategoryDocuments (Sözleşmeler) verisi. */
export async function loadCategoryDocuments({
  category, searchParams, periodic = false,
}: { category: string; searchParams: SpRecord; periodic?: boolean }) {
  const user = await requireUser();
  const projectId = str1(searchParams.proje);
  const year = str1(searchParams.yil);
  const month = str1(searchParams.ay);
  const projects = await getAccessibleProjects();
  const { from, to } = pagingFrom(searchParams);

  const supabase = await createClient();
  let q = supabase
    .from("documents")
    .select("id, project_id, title, file_name, size_bytes, period_year, period_month, created_at, customer_visible, projects(name), personnel(full_name)", { count: "exact" })
    .eq("category_code", category)
    .order("period_year", { ascending: false, nullsFirst: false })
    .order("period_month", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false })
    .range(from, to);
  if (isUuid(projectId)) q = q.eq("project_id", projectId);
  if (year) q = q.eq("period_year", Number(year));
  if (month) q = q.eq("period_month", Number(month));
  const { data, count } = await q;
  const rows = (data ?? []) as unknown as CategoryDocRow[];
  const total = count ?? 0;
  const manage = canAnywhere(user, "documents.manage");

  const fields: FilterField[] = [{ name: "proje", label: "Proje", value: projectId, all: "Tüm projeler", options: projects.map((p) => ({ value: p.id, label: p.name })) }];
  if (periodic) {
    fields.push(
      { name: "ay", label: "Ay", value: month, all: "Tümü", options: MONTHS.map((m, i) => ({ value: String(i + 1), label: m })) },
      { name: "yil", label: "Yıl", value: year, all: "Tümü", options: yearOptions() },
    );
  }

  return {
    fields,
    total,
    rows,
    periodic,
    manage,
    /** satırda "Sil": belge yöneticisi merkez hesabı */
    canDelete: manage && user.kind === "staff",
    /** "Belge yükle" bağlantısı: proje seçiliyse o projenin belgeler sekmesi */
    uploadHref: manage && isUuid(projectId) ? `/projeler/${projectId}/belgeler?kategori=${category}` : null,
  };
}
export type CategoryDocumentsData = Awaited<ReturnType<typeof loadCategoryDocuments>>;
