import "server-only";
import type { CurrentUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/**
 * Personel kartından açılan panel hesabı (proje kullanıcısı, özel yetkiler). Hesap kind = 'customer', projenin
 * firmasına bağlı, yalnızca o projeye üye; rolü (customer_custom) boştur, yetkiler member_permission_overrides'tadır.
 * Personele bağlantı profiles.metadata.panel_personnel_id ile (personnel_id yalnızca personel hesabı içindir).
 * Migration: supabase/migrations/20261213000100_project_custom_role.sql
 */
export const PANEL_ROLE = "customer_custom";
export { PANEL_BASE_PERMISSION } from "@/lib/permissions";

export type PanelPermission = { code: string; module: string; description: string };

export type PanelAccount = {
  id: string;
  username: string;
  is_active: boolean;
  last_login_at: string | null;
  must_change_password: boolean;
  memberId: string | null;
  projectId: string | null;
  projectName: string | null;
  /** açık yetkiler (temel yetki dahil) */
  permissions: string[];
};

/** Bu personele bağlı panel hesabı (yoksa null). Servis anahtarıyla okunur; çağıran yetkiyi önceden denetler. */
export async function panelAccountOf(personnelId: string): Promise<PanelAccount | null> {
  const admin = createAdminClient();
  const { data: p } = await admin
    .from("profiles")
    .select("id, username, is_active, last_login_at, must_change_password")
    .eq("kind", "customer")
    .eq("metadata->>panel_personnel_id", personnelId)
    .maybeSingle();
  if (!p) return null;
  const { data: m } = await admin.from("project_members").select("id, project_id, projects(name)").eq("user_id", p.id).limit(1).maybeSingle();
  const member = m as unknown as { id: string; project_id: string; projects: { name: string } | null } | null;
  const { data: ov } = member
    ? await admin.from("member_permission_overrides").select("permission_code").eq("member_id", member.id).eq("is_allowed", true)
    : { data: [] };
  return {
    id: p.id,
    username: p.username,
    is_active: p.is_active,
    last_login_at: p.last_login_at,
    must_change_password: p.must_change_password,
    memberId: member?.id ?? null,
    projectId: member?.project_id ?? null,
    projectName: member?.projects?.name ?? null,
    permissions: ((ov ?? []) as { permission_code: string }[]).map((r) => r.permission_code).sort(),
  };
}

/**
 * Bu kullanıcının bu projede panel hesabına verebileceği yetkiler: merkez → müşteriye verilebilen tümü;
 * müşteri → müşteriye verilebilenlerden o projede KENDİSİNDE olanlar (kendinde olmayanı veremez).
 */
export async function grantablePermissions(user: CurrentUser, projectId: string): Promise<PanelPermission[]> {
  const { data } = await createAdminClient()
    .from("permissions")
    .select("code, module, description, sort_order")
    .eq("customer_grantable", true)
    .order("sort_order");
  const all = (data ?? []) as (PanelPermission & { sort_order: number })[];
  if (user.kind === "staff") return all.map(({ code, module, description }) => ({ code, module, description }));
  const supabase = await createClient();
  const { data: mine } = await supabase.rpc("my_project_permissions", { p_project_id: projectId });
  const have = new Set((mine as string[] | null) ?? []);
  return all.filter((p) => have.has(p.code)).map(({ code, module, description }) => ({ code, module, description }));
}
