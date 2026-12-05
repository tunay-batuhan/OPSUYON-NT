import "server-only";
import { notFound, redirect } from "next/navigation";
import { hasPermission, requireStaff, type CurrentUser } from "@/lib/auth";
import { menuFor } from "@/lib/menu";
import { getEnabledModules, getModules } from "@/lib/modules";
import { SCOPE_PATH, type PermissionRow, type RoleScope } from "@/lib/permissions";
import { createClient } from "@/lib/supabase/server";

/** Roller ve yetkiler bölümünü kim görür: Süper Yönetici ve "rol tanımlarını görüntüle" (access.manage) yetkisi olanlar. */
export async function requireRolesAccess(): Promise<{ user: CurrentUser; isSuper: boolean }> {
  const user = await requireStaff();
  const isSuper = user.roleCode === "super_admin";
  if (!isSuper && !hasPermission(user, "access.manage")) redirect("/merkez?yetki=yok");
  return { user, isSuper };
}

type OverviewRole = { id: string; code: string; name: string; scope: RoleScope };

/**
 * Genel bakış: her rolün menüde gördüğü ekranlar (kayıtlı yetkilerden hesaplanır).
 * seen: rol kimliği → gördüğü ekran adları; screens: satır sırası.
 */
export async function loadYetkilerGenel() {
  await requireRolesAccess();
  const supabase = await createClient();
  const [{ data: roleRows }, { data: rp }, on] = await Promise.all([
    supabase.from("roles").select("id, code, name, scope").order("is_system", { ascending: false }).order("name"),
    supabase.from("role_permissions").select("role_id, permission_code"),
    getEnabledModules(),
  ]);
  const roles = ((roleRows ?? []) as OverviewRole[]).filter((r) => !/kullanılmıyor/i.test(r.name));
  const perms = new Map<string, string[]>();
  (rp ?? []).forEach((r) => perms.set(r.role_id as string, [...(perms.get(r.role_id as string) ?? []), r.permission_code as string]));

  const build = (scope: RoleScope) => {
    const list = roles.filter((r) => r.scope === scope);
    const seen: Record<string, string[]> = {};
    const order: string[] = [];
    for (const r of list) {
      const own = perms.get(r.id) ?? [];
      const fake = { kind: scope, roleCode: r.code, permissions: scope === "staff" ? own : [], allPermissions: own } as unknown as CurrentUser;
      const labels = menuFor(fake, on).filter((m) => !["/merkez", "/panel"].includes(m.href)).map((m) => (m.group ? `${m.group} › ${m.label}` : m.label));
      seen[r.id] = [...new Set(labels)];
      labels.forEach((l) => !order.includes(l) && order.push(l));
    }
    return { list, seen, screens: order };
  };
  return { customer: build("customer"), staff: build("staff") };
}
export type YetkilerGenel = Awaited<ReturnType<typeof loadYetkilerGenel>>;

export type RoleRow = { id: string; code: string; name: string; description: string | null; scope: RoleScope; is_system: boolean };

/** Rol listesi (bir kapsam): roller, yetki sayısı ve kaç hesapta / proje erişiminde kullanıldığı (rol kimliği → sayı). */
export async function loadRolListesi(scope: RoleScope) {
  const { isSuper } = await requireRolesAccess();
  const supabase = await createClient();
  const [{ data: roles }, { data: rp }, { data: staff }, { data: members }] = await Promise.all([
    supabase.from("roles").select("id, code, name, description, scope, is_system").eq("scope", scope).order("is_system", { ascending: false }).order("name"),
    supabase.from("role_permissions").select("role_id"),
    scope === "staff" ? supabase.from("profiles").select("staff_role_id").eq("kind", "staff") : Promise.resolve({ data: [] }),
    scope === "customer" ? supabase.from("project_members").select("role_id") : Promise.resolve({ data: [] }),
  ]);
  const list = (roles ?? []) as RoleRow[];
  const count = (rows: { [k: string]: unknown }[] | null, key: string) => {
    const m: Record<string, number> = {};
    (rows ?? []).forEach((r) => r[key] && (m[r[key] as string] = (m[r[key] as string] ?? 0) + 1));
    return m;
  };
  const permCount = count(rp as { role_id: string }[] | null, "role_id");
  const usedCount = scope === "staff" ? count(staff as { staff_role_id: string }[] | null, "staff_role_id") : count(members as { role_id: string }[] | null, "role_id");
  return { scope, isSuper, list, permCount, usedCount };
}
export type RolListesi = Awaited<ReturnType<typeof loadRolListesi>>;

/** Rol düzenleme / yeni rol (id = "yeni"): form verisi ve bu rolle görünen menülerin önizlemesi. */
export async function loadRolDuzenle(scope: RoleScope, id: string) {
  const { isSuper } = await requireRolesAccess();
  const isNew = id === "yeni";
  if (isNew && !isSuper) redirect(SCOPE_PATH[scope]);
  if (!isNew && !/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();

  const [{ data: permRows }, { data: roleRows }, { data: rpRows }, on] = await Promise.all([
    supabase.from("permissions").select("code, module, description, sort_order, customer_grantable").order("sort_order"),
    supabase.from("roles").select("id, code, name, description, scope, is_system").eq("scope", scope).order("name"),
    supabase.from("role_permissions").select("role_id, permission_code"),
    getEnabledModules(),
  ]);
  const all = (permRows ?? []) as PermissionRow[];
  const permissions = scope === "customer" ? all.filter((p) => p.customer_grantable) : all;
  const roles = (roleRows ?? []) as RoleRow[];
  const byRole = new Map<string, string[]>();
  (rpRows ?? []).forEach((r) => byRole.set(r.role_id as string, [...(byRole.get(r.role_id as string) ?? []), r.permission_code as string]));

  const role = isNew ? null : (roles.find((r) => r.id === id) ?? null);
  if (!isNew && !role) notFound();
  const locked = role?.code === "super_admin";
  const own = role ? (byRole.get(role.id) ?? []) : [];

  let used = 0;
  if (role) {
    const { count } =
      scope === "staff"
        ? await supabase.from("profiles").select("id", { count: "exact", head: true }).eq("staff_role_id", role.id)
        : await supabase.from("project_members").select("id", { count: "exact", head: true }).eq("role_id", role.id);
    used = count ?? 0;
  }

  // Önizleme: bu rolle (kayıtlı haliyle) sol menüde hangi ekranlar görünür?
  const fake = {
    kind: scope === "staff" ? "staff" : "customer",
    roleCode: role?.code ?? null,
    permissions: scope === "staff" ? own : [],
    allPermissions: own,
  } as unknown as CurrentUser;
  const menu = role
    ? menuFor(fake, on).filter((m) => !["/merkez", "/panel"].includes(m.href)).map((m) => ({ href: m.href, label: m.label, group: m.group ?? null }))
    : [];

  return {
    scope,
    isSuper,
    isNew,
    role,
    locked,
    own,
    used,
    permissions,
    templates: isNew ? roles.filter((r) => r.code !== "super_admin").map((r) => ({ id: r.id, name: r.name, permissions: byRole.get(r.id) ?? [] })) : [],
    menu,
  };
}
export type RolDuzenle = Awaited<ReturnType<typeof loadRolDuzenle>>;

/**
 * Müşteri ekranları (eski "Müşteri modülleri"): müşteri panelinde hangi ekranların BULUNDUĞUNU belirler; tüm müşteriler
 * için tek açma/kapama. Gruplar sırayla: istenen · kapalı · test araçları · planlanan.
 */
export async function loadMusteriEkranlari() {
  await requireStaff("access.manage");
  const modules = await getModules();
  const groups = [
    { title: "Müşterinin istediği ekranlar", hint: "Müşteri panelinde açık olanlar", list: modules.filter((m) => m.implemented && m.sort_order < 200) },
    { title: "Kapalı ekranlar", hint: "Kod hazır, müşteri paneline kapalı. İstenirse açın.", list: modules.filter((m) => m.implemented && m.sort_order >= 200 && m.sort_order < 400) },
    { title: "Test aşaması araçları", hint: "Müşterinin istemediği, yalnızca geliştirme sürecinde yardımcı olan özellikler. Canlıya çıkarken kapatın.", list: modules.filter((m) => m.implemented && m.sort_order >= 400) },
    { title: "Planlandı", hint: "Henüz kodlanmadı (yol haritası Faz 3)", list: modules.filter((m) => !m.implemented) },
  ];
  return { groups };
}
export type MusteriEkranlari = Awaited<ReturnType<typeof loadMusteriEkranlari>>;

