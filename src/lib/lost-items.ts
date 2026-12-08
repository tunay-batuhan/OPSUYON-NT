import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { isUuid, str1 } from "@/lib/lookups";
import { LOST_STATUS } from "@/lib/schemas-kayip";

/** Bulunan eşya fotoğrafları belge kovasında, projenin klasöründe: <proje>/kayip_buluntu/<uuid>-<ad>.<uzantı> */
export const LOST_BUCKET = "documents";
export const LOST_FOLDER = "kayip_buluntu";

export type LostItem = {
  id: string;
  project_id: string;
  found_at: string;
  item: string;
  location: string;
  found_by: string | null;
  photo_path: string | null;
  status: "bekliyor" | "teslim_edildi" | "elden_cikarildi";
  owner_name: string | null;
  receiver_name: string | null;
  receiver_phone: string | null;
  delivered_at: string | null;
  delivered_by: string | null;
  note: string | null;
  created_at: string;
  projects: { name: string; organization_id: string } | null;
};

export const LOST_COLUMNS =
  "id, project_id, found_at, item, location, found_by, photo_path, status, owner_name, receiver_name, receiver_phone, delivered_at, delivered_by, note, created_at, projects(name, organization_id)";

export type LostFilters = { projectId?: string; status?: string; q?: string };

export function lostFiltersFrom(sp: Record<string, string | string[] | undefined>): LostFilters {
  const status = str1(sp.durum);
  return {
    projectId: isUuid(str1(sp.proje)) ? str1(sp.proje) : undefined,
    status: LOST_STATUS.some((s) => s.value === status) ? status : undefined,
    q: str1(sp.ara)?.slice(0, 60),
  };
}

/** Arama metni PostgREST `or` süzgecine güvenle girsin: virgül, parantez, yıldız ve yüzde atılır. */
const safe = (q: string) => q.replace(/[,()*%\\]/g, " ").trim();

/** Kayıtlar (RLS: lostfound.read olan projeler), en yeni bulunan üstte. */
export async function loadLostItems(f: LostFilters, range: { from: number; to: number }) {
  const supabase = await createClient();
  let q = supabase.from("lost_items").select(LOST_COLUMNS, { count: "exact" }).order("found_at", { ascending: false }).range(range.from, range.to);
  if (f.projectId) q = q.eq("project_id", f.projectId);
  if (f.status) q = q.eq("status", f.status);
  const term = f.q ? safe(f.q) : "";
  if (term) q = q.or(`item.ilike.*${term}*,location.ilike.*${term}*,owner_name.ilike.*${term}*,receiver_name.ilike.*${term}*`);
  const { data, count } = await q;
  return { rows: (data ?? []) as unknown as LostItem[], total: count ?? 0 };
}

/** Sayaçlar (süzgeçteki proje için): teslim bekleyen / teslim edilen / elden çıkarılan. */
export async function loadLostCounts(projectId?: string) {
  const supabase = await createClient();
  const count = async (status: string) => {
    let q = supabase.from("lost_items").select("id", { count: "exact", head: true }).eq("status", status);
    if (projectId) q = q.eq("project_id", projectId);
    return (await q).count ?? 0;
  };
  const [waiting, delivered, disposed] = await Promise.all([count("bekliyor"), count("teslim_edildi"), count("elden_cikarildi")]);
  return { waiting, delivered, disposed };
}

export async function getLostItem(id: string): Promise<LostItem | null> {
  if (!isUuid(id)) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("lost_items").select(LOST_COLUMNS).eq("id", id).maybeSingle();
  return (data as unknown as LostItem | null) ?? null;
}

/** Fotoğrafın kısa ömürlü imzalı adresi (kaydı okuyabilen kullanıcıya; kayıt RLS ile okunduktan sonra çağrılır). */
export async function lostPhotoUrl(path: string): Promise<string | null> {
  const { data } = await createAdminClient().storage.from(LOST_BUCKET).createSignedUrl(path, 3600);
  return data?.signedUrl ?? null;
}
