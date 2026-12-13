"use server";

import { randomInt } from "node:crypto";
import { revalidatePath } from "next/cache";
import { getCurrentUser, hasPermission, type CurrentUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { usernameToEmail } from "@/lib/supabase/env";
import { slugify } from "@/lib/format";
import { isUuid } from "@/lib/lookups";
import { PANEL_BASE_PERMISSION, PANEL_ROLE, grantablePermissions, panelAccountOf } from "@/lib/panel-accounts";

/**
 * Personel hesapları (Görevlerim ekranına giriş). Hesabı açabilen:
 *   * merkez: "personnel.accounts" ya da "users.manage" yetkisi
 *   * müşteri (site müdürü): personelin AKTİF görevli olduğu projede "personnel.accounts" yetkisi
 * Kullanıcı adı addan üretilir (mehmet.kaya). Geçici parolayı hesabı açan yazabilir; boşsa okunması kolay bir parola
 * üretilir. Her iki durumda personel ilk girişte kendi parolasını belirler.
 */

export type AccountResult = { ok: true; username: string; password?: string; message: string } | { ok: false; error: string };

const CONSONANTS = "bcdfghjkmnprstvyz";
const VOWELS = "aeiou";

/** "kalu4827" gibi: 4 harf (sessiz-sesli) + 4 rakam; telefonda söylemesi ve yazması kolay. */
function tempPassword() {
  const letters = Array.from({ length: 4 }, (_, i) => (i % 2 === 0 ? CONSONANTS : VOWELS)[randomInt(i % 2 === 0 ? CONSONANTS.length : VOWELS.length)]).join("");
  const digits = String(randomInt(1000, 10000));
  return letters + digits;
}

/** Elle yazılan geçici parola (boşsa üretilir). Mobil uygulamadan da gelir: tür denetlenir. */
function chosenPassword(input: unknown): { ok: true; password: string } | { ok: false; error: string } {
  const v = typeof input === "string" ? input.trim() : "";
  if (!v) return { ok: true, password: tempPassword() };
  if (v.length < 8) return { ok: false, error: "Geçici parola en az 8 karakter olmalı." };
  if (v.length > 72) return { ok: false, error: "Geçici parola en çok 72 karakter olabilir." };
  if (/\s/.test(v)) return { ok: false, error: "Geçici parolada boşluk olmamalı." };
  return { ok: true, password: v };
}

type Target = { personnelId: string; fullName: string; status: string; projectId: string | null };

/** Personel kartı + aktif projesi (servis anahtarıyla; yetki ardından denetlenir). */
async function loadTarget(personnelId: string): Promise<Target | null> {
  const admin = createAdminClient();
  const [{ data: p }, { data: a }] = await Promise.all([
    admin.from("personnel").select("id, full_name, status").eq("id", personnelId).maybeSingle(),
    admin.from("personnel_assignments").select("project_id").eq("personnel_id", personnelId).is("end_date", null).maybeSingle(),
  ]);
  if (!p) return null;
  return { personnelId: p.id, fullName: p.full_name, status: p.status, projectId: (a?.project_id as string | undefined) ?? null };
}

/** Bu kişi bu personelin hesabını yönetebilir mi? Müşteri için yetki, personelin şu anki projesinde aranır. */
async function mayManage(user: CurrentUser | null, target: Target): Promise<boolean> {
  if (!user) return false;
  if (user.kind === "staff") return hasPermission(user, "personnel.accounts") || hasPermission(user, "users.manage");
  if (user.kind !== "customer" || !target.projectId) return false;
  const supabase = await createClient();
  const { data } = await supabase.rpc("my_project_permissions", { p_project_id: target.projectId });
  return ((data as string[] | null) ?? []).includes("personnel.accounts");
}

function revalidate(personnelId: string) {
  revalidatePath(`/merkez/personel/${personnelId}`);
  revalidatePath(`/personel/${personnelId}`);
  revalidatePath("/is-planlama");
}

async function uniqueUsername(fullName: string): Promise<string> {
  const base = slugify(fullName).replace(/-+/g, ".").replace(/\.+/g, ".").replace(/^[._-]+|[._-]+$/g, "").slice(0, 28) || "personel";
  const admin = createAdminClient();
  const { data } = await admin.from("profiles").select("username").ilike("username", `${base}%`).limit(200);
  const taken = new Set(((data ?? []) as { username: string }[]).map((r) => r.username.toLowerCase()));
  const safe = base.length >= 3 ? base : `${base}.prs`;
  if (!taken.has(safe)) return safe;
  for (let i = 2; i < 500; i++) if (!taken.has(`${safe}${i}`)) return `${safe}${i}`;
  return `${safe}${randomInt(1000, 9999)}`;
}

export async function createPersonnelAccount(personnelId: string, opts?: { password?: string }): Promise<AccountResult> {
  try {
    if (!isUuid(personnelId)) return { ok: false, error: "Geçersiz istek." };
    const chosen = chosenPassword(opts?.password);
    if (!chosen.ok) return chosen;
    const [user, target] = await Promise.all([getCurrentUser(), loadTarget(personnelId)]);
    if (!target) return { ok: false, error: "Personel bulunamadı." };
    if (!(await mayManage(user, target))) return { ok: false, error: "Bu personel için hesap açma yetkiniz yok." };
    if (target.status === "terminated") return { ok: false, error: "Ayrılmış personele hesap açılamaz." };

    const admin = createAdminClient(user!.id);
    const { data: existing } = await admin.from("profiles").select("id").eq("personnel_id", personnelId).maybeSingle();
    if (existing) return { ok: false, error: "Bu personelin zaten bir hesabı var." };

    const username = await uniqueUsername(target.fullName);
    const password = chosen.password;
    const { data: created, error: authErr } = await admin.auth.admin.createUser({
      email: usernameToEmail(username),
      password,
      email_confirm: true,
      user_metadata: { username, full_name: target.fullName },
    });
    if (authErr || !created.user) return { ok: false, error: authErr?.message ?? "Hesap oluşturulamadı." };

    const { error: pErr } = await admin.from("profiles").insert({
      id: created.user.id,
      username,
      full_name: target.fullName,
      kind: "personnel",
      personnel_id: personnelId,
      must_change_password: true,
    });
    if (pErr) {
      await admin.auth.admin.deleteUser(created.user.id);
      return { ok: false, error: pErr.code === "23505" ? "Bu personelin zaten bir hesabı var." : (pErr.message ?? "Hesap oluşturulamadı.") };
    }
    revalidate(personnelId);
    return { ok: true, username, password, message: "Hesap açıldı. Bilgileri personele iletin; ilk girişte kendi parolasını belirleyecek." };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Hesap oluşturulamadı." };
  }
}

async function accountOf(personnelId: string) {
  const { data } = await createAdminClient()
    .from("profiles")
    .select("id, username, is_active")
    .eq("personnel_id", personnelId)
    .eq("kind", "personnel")
    .maybeSingle();
  return data as { id: string; username: string; is_active: boolean } | null;
}

export async function resetPersonnelPassword(personnelId: string, password?: string): Promise<AccountResult> {
  try {
    if (!isUuid(personnelId)) return { ok: false, error: "Geçersiz istek." };
    const chosen = chosenPassword(password);
    if (!chosen.ok) return chosen;
    const [user, target] = await Promise.all([getCurrentUser(), loadTarget(personnelId)]);
    if (!target) return { ok: false, error: "Personel bulunamadı." };
    if (!(await mayManage(user, target))) return { ok: false, error: "Bu personelin parolasını sıfırlama yetkiniz yok." };
    const account = await accountOf(personnelId);
    if (!account) return { ok: false, error: "Bu personelin hesabı yok." };

    const admin = createAdminClient(user!.id);
    const { error } = await admin.auth.admin.updateUserById(account.id, { password: chosen.password });
    if (error) return { ok: false, error: error.message };
    await admin.from("profiles").update({ must_change_password: true }).eq("id", account.id);
    revalidate(personnelId);
    return { ok: true, username: account.username, password: chosen.password, message: "Yeni geçici parola kaydedildi. Personel girişte kendi parolasını belirleyecek." };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Parola sıfırlanamadı." };
  }
}

export async function setPersonnelAccountActive(personnelId: string, active: boolean): Promise<AccountResult> {
  try {
    if (!isUuid(personnelId)) return { ok: false, error: "Geçersiz istek." };
    const [user, target] = await Promise.all([getCurrentUser(), loadTarget(personnelId)]);
    if (!target) return { ok: false, error: "Personel bulunamadı." };
    if (!(await mayManage(user, target))) return { ok: false, error: "Bu personelin hesabını değiştirme yetkiniz yok." };
    if (active && target.status === "terminated") return { ok: false, error: "Ayrılmış personelin hesabı açılamaz." };
    const account = await accountOf(personnelId);
    if (!account) return { ok: false, error: "Bu personelin hesabı yok." };

    const admin = createAdminClient(user!.id);
    const { error } = await admin.from("profiles").update({ is_active: active }).eq("id", account.id);
    if (error) return { ok: false, error: error.message };
    // Auth tarafında da kapatılır: açık oturumlar yenilenemez
    await admin.auth.admin.updateUserById(account.id, { ban_duration: active ? "none" : "876000h" });
    revalidate(personnelId);
    return { ok: true, username: account.username, message: active ? "Hesap yeniden açıldı." : "Hesap kapatıldı; personel artık giriş yapamaz." };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "İşlem yapılamadı." };
  }
}


/* ------------------------------------------------------------------ */
/* Panel hesabı (proje kullanıcısı, özel yetkiler)                     */
/* ------------------------------------------------------------------ */

/** Müşteri için: bu projede personel hesabı yetkisi var mı (merkez: personnel.accounts / users.manage). */
async function mayManageOn(user: CurrentUser | null, projectId: string | null): Promise<boolean> {
  if (!user) return false;
  if (user.kind === "staff") return hasPermission(user, "personnel.accounts") || hasPermission(user, "users.manage");
  if (user.kind !== "customer" || !projectId) return false;
  const supabase = await createClient();
  const { data } = await supabase.rpc("my_project_permissions", { p_project_id: projectId });
  return ((data as string[] | null) ?? []).includes("personnel.accounts");
}

/** İstenen yetkiler: dizi değilse / tanınmayan kod varsa hata; verilemeyen (kendinde olmayan) varsa hata. */
async function checkPermissions(user: CurrentUser, projectId: string, input: unknown): Promise<{ ok: true; codes: string[]; grantable: Set<string> } | { ok: false; error: string }> {
  if (input !== undefined && !Array.isArray(input)) return { ok: false, error: "Geçersiz yetki listesi." };
  const asked = [...new Set(((input ?? []) as unknown[]).filter((c): c is string => typeof c === "string"))];
  const grantable = new Set((await grantablePermissions(user, projectId)).map((p) => p.code));
  const denied = asked.filter((c) => !grantable.has(c) && c !== PANEL_BASE_PERMISSION);
  if (denied.length) return { ok: false, error: `Bu yetkileri veremezsiniz: ${denied.join(", ")}` };
  return { ok: true, codes: [...new Set([PANEL_BASE_PERMISSION, ...asked])], grantable };
}

export async function createPanelAccount(personnelId: string, opts?: { password?: string; permissions?: string[] }): Promise<AccountResult> {
  try {
    if (!isUuid(personnelId)) return { ok: false, error: "Geçersiz istek." };
    const chosen = chosenPassword(opts?.password);
    if (!chosen.ok) return chosen;
    const [user, target] = await Promise.all([getCurrentUser(), loadTarget(personnelId)]);
    if (!target) return { ok: false, error: "Personel bulunamadı." };
    if (!(await mayManage(user, target))) return { ok: false, error: "Bu personel için hesap açma yetkiniz yok." };
    if (target.status === "terminated") return { ok: false, error: "Ayrılmış personele hesap açılamaz." };
    if (!target.projectId) return { ok: false, error: "Personelin aktif bir proje görevi yok; panel hesabı projeye bağlı açılır." };
    if (await panelAccountOf(personnelId)) return { ok: false, error: "Bu personelin zaten bir panel hesabı var." };
    const perms = await checkPermissions(user!, target.projectId, opts?.permissions);
    if (!perms.ok) return perms;

    const admin = createAdminClient(user!.id);
    const [{ data: project }, { data: role }] = await Promise.all([
      admin.from("projects").select("organization_id").eq("id", target.projectId).maybeSingle(),
      admin.from("roles").select("id").eq("code", PANEL_ROLE).maybeSingle(),
    ]);
    if (!project?.organization_id) return { ok: false, error: "Projenin firması bulunamadı." };
    if (!role) return { ok: false, error: "Panel hesabı için veritabanı güncellemesi bekleniyor (Proje Kullanıcısı rolü). Merkeze bildirin." };

    const username = await uniqueUsername(target.fullName);
    const { data: created, error: authErr } = await admin.auth.admin.createUser({
      email: usernameToEmail(username),
      password: chosen.password,
      email_confirm: true,
      user_metadata: { username, full_name: target.fullName },
    });
    if (authErr || !created.user) return { ok: false, error: authErr?.message ?? "Hesap oluşturulamadı." };
    const fail = async (msg: string): Promise<AccountResult> => {
      await admin.auth.admin.deleteUser(created.user.id); // profil, üyelik ve yetkiler de silinir (cascade)
      return { ok: false, error: msg };
    };

    const { error: pErr } = await admin.from("profiles").insert({
      id: created.user.id,
      username,
      full_name: target.fullName,
      kind: "customer",
      organization_id: project.organization_id,
      must_change_password: true,
      metadata: { panel_personnel_id: personnelId },
    });
    if (pErr) return fail(pErr.message ?? "Hesap oluşturulamadı.");
    const { data: member, error: mErr } = await admin
      .from("project_members")
      .insert({ project_id: target.projectId, user_id: created.user.id, role_id: role.id })
      .select("id")
      .single();
    if (mErr || !member) return fail(mErr?.message ?? "Projeye eklenemedi.");
    const { error: oErr } = await admin
      .from("member_permission_overrides")
      .insert(perms.codes.map((code) => ({ member_id: member.id, permission_code: code, is_allowed: true })));
    if (oErr) return fail(oErr.message);

    revalidate(personnelId);
    return { ok: true, username, password: chosen.password, message: "Panel hesabı açıldı. Bilgileri iletin; ilk girişte parolasını değiştirmesi istenir." };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Hesap oluşturulamadı." };
  }
}

/** Panel hesabının yetkileri. Müşteri yalnızca kendinde olan yetkileri açıp kapatır; diğerleri olduğu gibi kalır. */
export async function updatePanelPermissions(personnelId: string, permissions: string[]): Promise<AccountResult> {
  try {
    if (!isUuid(personnelId)) return { ok: false, error: "Geçersiz istek." };
    const user = await getCurrentUser();
    const account = await panelAccountOf(personnelId);
    if (!account || !account.memberId || !account.projectId) return { ok: false, error: "Bu personelin panel hesabı yok." };
    if (!(await mayManageOn(user, account.projectId))) return { ok: false, error: "Bu hesabın yetkilerini değiştirme yetkiniz yok." };
    const perms = await checkPermissions(user!, account.projectId, permissions);
    if (!perms.ok) return perms;

    const admin = createAdminClient(user!.id);
    const managed = [...perms.grantable, PANEL_BASE_PERMISSION];
    const { error: dErr } = await admin.from("member_permission_overrides").delete().eq("member_id", account.memberId).in("permission_code", managed);
    if (dErr) return { ok: false, error: dErr.message };
    const { error: iErr } = await admin
      .from("member_permission_overrides")
      .insert(perms.codes.map((code) => ({ member_id: account.memberId!, permission_code: code, is_allowed: true })));
    if (iErr) return { ok: false, error: iErr.message };
    revalidate(personnelId);
    return { ok: true, username: account.username, message: "Yetkiler kaydedildi. Kişi bir sonraki sayfa açılışında yeni menüyü görür." };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Yetkiler kaydedilemedi." };
  }
}

export async function resetPanelPassword(personnelId: string, password?: string): Promise<AccountResult> {
  try {
    if (!isUuid(personnelId)) return { ok: false, error: "Geçersiz istek." };
    const chosen = chosenPassword(password);
    if (!chosen.ok) return chosen;
    const user = await getCurrentUser();
    const account = await panelAccountOf(personnelId);
    if (!account) return { ok: false, error: "Bu personelin panel hesabı yok." };
    if (!(await mayManageOn(user, account.projectId))) return { ok: false, error: "Bu hesabın parolasını sıfırlama yetkiniz yok." };
    const admin = createAdminClient(user!.id);
    const { error } = await admin.auth.admin.updateUserById(account.id, { password: chosen.password });
    if (error) return { ok: false, error: error.message };
    await admin.from("profiles").update({ must_change_password: true }).eq("id", account.id);
    revalidate(personnelId);
    return { ok: true, username: account.username, password: chosen.password, message: "Yeni geçici parola kaydedildi; ilk girişte değiştirmesi istenir." };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Parola sıfırlanamadı." };
  }
}

export async function setPanelAccountActive(personnelId: string, active: boolean): Promise<AccountResult> {
  try {
    if (!isUuid(personnelId) || typeof active !== "boolean") return { ok: false, error: "Geçersiz istek." };
    const user = await getCurrentUser();
    const account = await panelAccountOf(personnelId);
    if (!account) return { ok: false, error: "Bu personelin panel hesabı yok." };
    if (!(await mayManageOn(user, account.projectId))) return { ok: false, error: "Bu hesabı değiştirme yetkiniz yok." };
    const admin = createAdminClient(user!.id);
    const { error } = await admin.from("profiles").update({ is_active: active }).eq("id", account.id);
    if (error) return { ok: false, error: error.message };
    await admin.auth.admin.updateUserById(account.id, { ban_duration: active ? "none" : "876000h" });
    revalidate(personnelId);
    return { ok: true, username: account.username, message: active ? "Panel hesabı yeniden açıldı." : "Panel hesabı kapatıldı; artık giriş yapamaz." };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "İşlem yapılamadı." };
  }
}
