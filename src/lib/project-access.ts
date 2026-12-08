import "server-only";
import { cache } from "@/lib/request-cache";
import { canAnywhere, hasPermission, type CurrentUser } from "@/lib/auth";
import { getAccessibleProjects, isUuid } from "@/lib/lookups";
import { getEnabledModules } from "@/lib/modules";
import { createClient } from "@/lib/supabase/server";

export type ProjectOption = { id: string; name: string };

/**
 * Kullanıcının bir izinle KAYIT GİREBİLECEĞİ açık projeler (Kayıp ve Buluntu, Demirbaş…): merkezde izin varsa tümü;
 * müşteride modül açık ve projede izin (my_project_permissions) varsa o projeler. Veritabanı kuralı (RLS) asıl kapıdır.
 */
export const projectsWith = cache(async (user: CurrentUser, permission: string, moduleCode: string): Promise<ProjectOption[]> => {
  if (user.kind === "personnel") return [];
  const projects = (await getAccessibleProjects()).filter((p) => p.status !== "closed");
  if (user.kind === "staff") return hasPermission(user, permission) ? projects.map((p) => ({ id: p.id, name: p.name })) : [];
  if (!canAnywhere(user, permission) || !(await getEnabledModules()).has(moduleCode)) return [];
  const supabase = await createClient();
  const checks = await Promise.all(
    projects.map(async (p) => {
      const { data } = await supabase.rpc("my_project_permissions", { p_project_id: p.id });
      return ((data as string[] | null) ?? []).includes(permission) ? { id: p.id, name: p.name } : null;
    }),
  );
  return checks.filter((p): p is ProjectOption => p !== null);
});

/** Bu projede bu izinle kayıt girebilir mi? */
export async function canOnProject(user: CurrentUser | null, projectId: string, permission: string, moduleCode: string): Promise<boolean> {
  if (!user || !isUuid(projectId)) return false;
  return (await projectsWith(user, permission, moduleCode)).some((p) => p.id === projectId);
}
