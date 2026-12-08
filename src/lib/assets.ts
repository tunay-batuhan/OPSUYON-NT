import "server-only";
import { createClient } from "@/lib/supabase/server";
import { isUuid, str1 } from "@/lib/lookups";
import { isoDayInTurkey } from "@/lib/format";
import { ASSET_CATEGORIES, ASSET_STATUS } from "@/lib/schemas-demirbas";

export type Asset = {
  id: string;
  project_id: string;
  name: string;
  category: string;
  asset_code: string | null;
  location: string | null;
  personnel_id: string | null;
  assigned_at: string | null;
  purchase_date: string | null;
  useful_life_years: number | null;
  last_maintenance_date: string | null;
  next_maintenance_date: string | null;
  status: string;
  note: string | null;
  created_at: string;
  projects: { name: string; organization_id: string } | null;
  personnel: { full_name: string; title: string | null } | null;
};

export const ASSET_COLUMNS =
  "id, project_id, name, category, asset_code, location, personnel_id, assigned_at, purchase_date, useful_life_years, last_maintenance_date, next_maintenance_date, status, note, created_at, projects(name, organization_id), personnel(full_name, title)";

/** "Bakımı yaklaşan": sonraki bakım bugünden en geç bu kadar gün sonra (geçmişler dahil). */
export const MAINTENANCE_SOON_DAYS = 30;

export type AssetFilters = { projectId?: string; category?: string; status?: string; zimmet?: string; bakim?: string; q?: string };

export function assetFiltersFrom(sp: Record<string, string | string[] | undefined>): AssetFilters {
  const category = str1(sp.tur);
  const status = str1(sp.durum);
  const zimmet = str1(sp.zimmet);
  return {
    projectId: isUuid(str1(sp.proje)) ? str1(sp.proje) : undefined,
    category: ASSET_CATEGORIES.some((c) => c.value === category) ? category : undefined,
    status: ASSET_STATUS.some((s) => s.value === status) ? status : undefined,
    zimmet: zimmet === "var" || zimmet === "yok" ? zimmet : undefined,
    bakim: str1(sp.bakim) === "yaklasan" ? "yaklasan" : undefined,
    q: str1(sp.ara)?.slice(0, 60),
  };
}

const safe = (q: string) => q.replace(/[,()*%\\]/g, " ").trim();

/** Demirbaşlar (RLS: assets.read olan projeler), ada göre. */
export async function loadAssets(f: AssetFilters, range: { from: number; to: number }) {
  const supabase = await createClient();
  let q = supabase.from("assets").select(ASSET_COLUMNS, { count: "exact" }).order("name").range(range.from, range.to);
  if (f.projectId) q = q.eq("project_id", f.projectId);
  if (f.category) q = q.eq("category", f.category);
  if (f.status) q = q.eq("status", f.status);
  if (f.zimmet === "var") q = q.not("personnel_id", "is", null);
  if (f.zimmet === "yok") q = q.is("personnel_id", null);
  if (f.bakim) q = q.lte("next_maintenance_date", isoDayInTurkey(MAINTENANCE_SOON_DAYS)).neq("status", "hurda");
  const term = f.q ? safe(f.q) : "";
  if (term) q = q.or(`name.ilike.*${term}*,asset_code.ilike.*${term}*,location.ilike.*${term}*`);
  const { data, count } = await q;
  return { rows: (data ?? []) as unknown as Asset[], total: count ?? 0 };
}

/** Sayaçlar (süzgeçteki proje için): toplam, zimmetli, bakımı yaklaşan / geçen, arızalı. Hurdalar sayılmaz. */
export async function loadAssetCounts(projectId?: string) {
  const supabase = await createClient();
  const base = () => {
    let q = supabase.from("assets").select("id", { count: "exact", head: true }).neq("status", "hurda");
    if (projectId) q = q.eq("project_id", projectId);
    return q;
  };
  const [all, assigned, maintenance, broken] = await Promise.all([
    base(),
    base().not("personnel_id", "is", null),
    base().lte("next_maintenance_date", isoDayInTurkey(MAINTENANCE_SOON_DAYS)),
    base().eq("status", "arizali"),
  ]);
  return { all: all.count ?? 0, assigned: assigned.count ?? 0, maintenance: maintenance.count ?? 0, broken: broken.count ?? 0 };
}

export async function getAsset(id: string): Promise<Asset | null> {
  if (!isUuid(id)) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("assets").select(ASSET_COLUMNS).eq("id", id).maybeSingle();
  return (data as unknown as Asset | null) ?? null;
}

/** Zimmet için: projelerde aktif görevli personel (proje → personel listesi). Görebildiği kadarı (RLS). */
export async function personnelByProject(projectIds: string[]): Promise<Record<string, { value: string; label: string }[]>> {
  const out: Record<string, { value: string; label: string }[]> = {};
  if (!projectIds.length) return out;
  const supabase = await createClient();
  const { data } = await supabase
    .from("personnel_assignments")
    .select("project_id, personnel(id, full_name)")
    .is("end_date", null)
    .in("project_id", projectIds)
    .limit(5000);
  for (const r of (data ?? []) as unknown as { project_id: string; personnel: { id: string; full_name: string } | null }[]) {
    if (!r.personnel) continue;
    (out[r.project_id] ??= []).push({ value: r.personnel.id, label: r.personnel.full_name });
  }
  for (const list of Object.values(out)) list.sort((a, b) => a.label.localeCompare(b.label, "tr"));
  return out;
}
