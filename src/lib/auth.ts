import "server-only";
import { cache } from "@/lib/request-cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/types";

export type CurrentUser = Profile & {
  email: string | undefined;
  roleCode: string | null;
  roleName: string | null;
  /** Global (merkez) permissions — empty for customers. */
  permissions: string[];
  /** Everything the user may do on ANY project (menu gating). */
  allPermissions: string[];
};

/**
 * Data-access-layer entry point: validates the session with Supabase Auth,
 * loads the profile (RLS lets a user read their own row) and permissions.
 * Memoised per request.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("*, roles:staff_role_id(code, name)")
    .eq("id", auth.user.id)
    .maybeSingle();
  if (!profile || !profile.is_active) return null;

  let permissions: string[] = [];
  const [globalRes, unionRes] = await Promise.all([
    profile.kind === "staff" ? supabase.rpc("my_global_permissions") : Promise.resolve({ data: [] as string[] }),
    supabase.rpc("my_permission_union"),
  ]);
  permissions = (globalRes.data as string[] | null) ?? [];
  const allPermissions = (unionRes.data as string[] | null) ?? [];

  const { roles, ...rest } = profile as Profile & { roles: { code: string; name: string } | null };
  return {
    ...rest,
    email: auth.user.email,
    roleCode: roles?.code ?? null,
    roleName: roles?.name ?? null,
    permissions,
    allPermissions,
  };
});

export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/");
  return user;
}

/** Staff-only gate; optionally requires a global permission. */
export async function requireStaff(permission?: string): Promise<CurrentUser> {
  const user = await requireUser();
  if (user.kind !== "staff") redirect(homePathFor(user));
  if (permission && !hasPermission(user, permission)) redirect("/merkez?yetki=yok");
  return user;
}

export async function requireCustomer(): Promise<CurrentUser> {
  const user = await requireUser();
  if (user.kind !== "customer") redirect(homePathFor(user));
  return user;
}

export type PersonnelUser = CurrentUser & { kind: "personnel"; personnel_id: string };

/**
 * Personel hesabı (Görevlerim / Hesabım). Merkez ve müşteri hesapları kendi ana sayfasına döner.
 * Parolası sıfırlanmış ya da ilk kez giren personel önce parolasını değiştirir (`passwordPage`: o sayfanın kendisi).
 */
export async function requirePersonnel(opts?: { passwordPage?: boolean }): Promise<PersonnelUser> {
  const user = await requireUser();
  if (user.kind !== "personnel" || !user.personnel_id) redirect(homePathFor(user));
  if (user.must_change_password && !opts?.passwordPage) redirect("/hesabim?ilk=1");
  return user as PersonnelUser;
}

export function hasPermission(
  user: Pick<CurrentUser, "kind" | "permissions" | "roleCode">,
  permission: string,
): boolean {
  if (user.kind !== "staff") return false;
  return user.roleCode === "super_admin" || user.permissions.includes(permission);
}

/** For server actions: throws instead of redirecting. */
export async function assertStaff(permission: string): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user || user.kind !== "staff" || !hasPermission(user, permission)) {
    throw new Error("Bu işlem için yetkiniz yok.");
  }
  return user;
}

/**
 * Belge silme yetkisi: belge yöneten (documents.manage) merkez kullanıcısı. Sunucudaki deleteDocument de aynı
 * kuralla (assertStaff) denetler; listelerdeki "Sil" düğmesi bununla gösterilir.
 */
export async function canDeleteDocuments(): Promise<boolean> {
  const user = await getCurrentUser();
  return Boolean(user && user.kind === "staff" && hasPermission(user, "documents.manage"));
}

export const isSuperAdmin = (user: Pick<CurrentUser, "kind" | "roleCode"> | null | undefined) =>
  Boolean(user && user.kind === "staff" && user.roleCode === "super_admin");

/** Yalnızca Süper Yönetici (ör. İletişim talepleri). Diğer merkez hesapları merkez ana sayfasına döner. */
export async function requireSuperAdmin(): Promise<CurrentUser> {
  const user = await requireStaff();
  if (!isSuperAdmin(user)) redirect("/merkez?yetki=yok");
  return user;
}

/** Server action'lar için: Süper Yönetici değilse hata fırlatır. */
export async function assertSuperAdmin(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!isSuperAdmin(user)) throw new Error("Bu işlem için yetkiniz yok.");
  return user!;
}

export const homePathFor = (user: Pick<Profile, "kind">) =>
  user.kind === "staff" ? "/merkez" : user.kind === "personnel" ? "/gorevlerim" : "/panel";

/** Menu-level check: may the user do this on at least one project (or globally, for staff)? */
export function canAnywhere(user: Pick<CurrentUser, "kind" | "permissions" | "roleCode" | "allPermissions">, permission: string): boolean {
  if (user.kind === "staff" && hasPermission(user, permission)) return true;
  return user.allPermissions.includes(permission);
}
