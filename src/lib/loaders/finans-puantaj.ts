import "server-only";
import { redirect } from "next/navigation";
import { yearOptions } from "@/components/filter-bar";
import { getCurrentUser, hasPermission, requireStaff } from "@/lib/auth";
import { requireAccess } from "@/lib/modules";
import { getAccessibleProjects, isUuid, str1 } from "@/lib/lookups";
import { pagingFrom, totalOf } from "@/lib/paging";
import { createClient } from "@/lib/supabase/server";
import type { Loader } from "./types";
import { projectOptions, spRecord } from "./finans-ortak";
import { loadCategoryDocuments, loadServiceDocuments } from "./finans-belgeler";
import type { BelgeSecenegi } from "./finans-bordrolar";

type Ctx = Parameters<Loader>[0];

/** Puantaj bölümü: başlık açıklaması ve sekmeler (Puantajlar / Puantaj ekle). Eski panel: puantaj/layout.tsx */
export async function loadPuantajKabuk() {
  const user = await getCurrentUser();
  const manage = Boolean(user && user.kind === "staff" && hasPermission(user, "documents.manage"));
  return {
    customer: user?.kind === "customer",
    tabs: manage ? [{ href: "/puantaj", label: "Puantajlar", exact: true }, { href: "/puantaj/ekle", label: "Puantaj ekle" }] : [],
  };
}
export type PuantajKabukData = Awaited<ReturnType<typeof loadPuantajKabuk>>;

type DocRow = {
  id: string; title: string; file_name: string; period_year: number | null; period_month: number | null;
  created_at: string; customer_visible: boolean;
  projects: { name: string; organizations: { name: string } | null } | null;
};

/** Puantaj: müşteri → hizmet bazlı puantajlar (ServiceDocuments); merkez → tüm projelerin puantajları. Eski panel: puantaj/page.tsx */
export async function loadPuantaj({ searchParams }: Ctx, { belgeler = true }: BelgeSecenegi = {}) {
  const user = await requireAccess("puantaj", "timesheets.read");
  const sp = spRecord(searchParams);
  if (user.kind === "customer") {
    return {
      view: "musteri" as const,
      documents: belgeler
        ? await loadServiceDocuments({ category: "puantaj", path: "/puantaj", searchParams: sp, filters: { hat: true, period: true }, preview: true })
        : null,
    };
  }

  // Merkez: tüm projelerin puantaj dosyaları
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
    .select("id, title, file_name, period_year, period_month, created_at, customer_visible, projects!inner(name, organization_id, organizations(name))", { count: "exact" })
    .eq("category_code", "puantaj")
    .order("period_year", { ascending: false, nullsFirst: false })
    .order("period_month", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false })
    .range(from, to);
  if (isUuid(projectId)) q = q.eq("project_id", projectId);
  if (isUuid(orgId)) q = q.eq("projects.organization_id", orgId);
  if (month && /^\d{1,2}$/.test(month)) q = q.eq("period_month", Number(month));
  if (year && /^\d{4}$/.test(year)) q = q.eq("period_year", Number(year));
  if (title) q = q.ilike("title", `%${title}%`);
  if (visibility === "yayinda") q = q.eq("customer_visible", true);
  if (visibility === "gizli") q = q.eq("customer_visible", false);

  const [res, projects, { data: orgs }] = await Promise.all([
    q,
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
    rows: (res.data ?? []) as unknown as DocRow[],
    total: totalOf(res),
    filtered: Boolean(projectId || orgId || month || year || title || visibility),
  };
}
export type PuantajData = Awaited<ReturnType<typeof loadPuantaj>>;

/** Puantaj ekle (merkez, documents.manage): proje listesi ve varsayılan dönem. Eski panel: puantaj/ekle/page.tsx */
export async function loadPuantajEkle() {
  await requireStaff("documents.manage");
  const projects = await getAccessibleProjects();
  const now = new Date();
  return { projects: projectOptions(projects), years: yearOptions(), month: now.getMonth() + 1, year: now.getFullYear() };
}
export type PuantajEkleData = Awaited<ReturnType<typeof loadPuantajEkle>>;

/** Sözleşmeler (merkez): personel sözleşmeleri; müşteri kendi ekranına yönlenir. Eski panel: sozlesmeler/page.tsx */
export async function loadSozlesmeler({ searchParams }: Ctx, { belgeler = true }: BelgeSecenegi = {}) {
  if ((await getCurrentUser())?.kind === "customer") redirect("/personel/sozlesmeler");
  return {
    documents: belgeler ? await loadCategoryDocuments({ category: "sozlesme", searchParams: spRecord(searchParams) }) : null,
  };
}
export type SozlesmelerData = Awaited<ReturnType<typeof loadSozlesmeler>>;
