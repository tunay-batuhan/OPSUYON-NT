import "server-only";
import { cache } from "@/lib/request-cache";
import { notFound, redirect } from "next/navigation";
import type { FilterField } from "@/components/filter-bar";
import type { TabItem } from "@/components/tabs";
import { hasPermission, requireStaff } from "@/lib/auth";
import { isUuid, str1 } from "@/lib/lookups";
import { pageCount, pageHref, pagingFrom, totalOf } from "@/lib/paging";
import { createClient } from "@/lib/supabase/server";
import type { Organization, Permission, Profile, Role } from "@/lib/types";
import { likeTerm, spRecord, type Ctx } from "./merkez-ortak";

const PATH = "/merkez/kullanicilar";

/* ───────────────────────── Sekme grubu: liste · müşteri hesabı aç · merkez personeli ekle ───────────────────────── */

/** Kullanıcılar & hesaplar (sekme grubu layout'u): erişim denetimi + sekmeler. */
export async function loadKullanicilarSekme() {
  const user = await requireStaff("users.read");
  const tabs: TabItem[] = [{ href: "/merkez/kullanicilar", label: "Hesaplar", exact: true }];
  if (hasPermission(user, "users.manage")) {
    tabs.push({ href: "/merkez/kullanicilar/musteri-ekle", label: "Müşteri hesabı aç" });
    if (user.roleCode === "super_admin") tabs.push({ href: "/merkez/kullanicilar/merkez-ekle", label: "Merkez personeli ekle" });
  }
  return { tabs };
}
export type KullanicilarSekme = Awaited<ReturnType<typeof loadKullanicilarSekme>>;

type UserRow = Profile & { organizations: { name: string } | null; roles: { name: string } | null };

/** Durum filtresi: varsayılan "Aktif"; "Tümü" de URL'de kalsın diye boş değer yerine "tumu" kullanılır. */
const DURUM = [
  { value: "tumu", label: "Tümü" },
  { value: "aktif", label: "Aktif" },
  { value: "kisitli", label: "Kısıtlı" },
];
const TUR = [
  { value: "merkez", label: "Merkez" },
  { value: "musteri", label: "Müşteri" },
  // personel hesapları personel kartından yönetilir; listede yalnızca bu seçimle görünür
  { value: "personel", label: "Personel hesapları" },
];
const KIND = { merkez: "staff", musteri: "customer", personel: "personnel" } as const;

/** Hesap listesi: filtreli, sayfalı. */
export async function loadKullanicilar({ searchParams }: Ctx) {
  await requireStaff("users.read");
  const sp = spRecord(searchParams);
  const ad = (str1(sp.ad) ?? "").trim();
  const term = likeTerm(ad);
  const tur = TUR.find((t) => t.value === sp.tur)?.value;
  const firma = isUuid(str1(sp.firma)) ? str1(sp.firma) : undefined;
  const rol = isUuid(str1(sp.rol)) ? str1(sp.rol) : undefined;
  const durum = DURUM.find((d) => d.value === sp.durum)?.value ?? "aktif";
  const paging = pagingFrom(sp);
  const supabase = await createClient();

  let q = supabase
    .from("profiles")
    .select("*, organizations(name), roles:staff_role_id(name)", { count: "exact" })
    .order("created_at", { ascending: false })
    .order("id")
    .range(paging.from, paging.to);
  if (term) q = q.or(`full_name.ilike.%${term}%,username.ilike.%${term}%`);
  q = tur ? q.eq("kind", KIND[tur as keyof typeof KIND]) : q.in("kind", ["staff", "customer"]);
  if (firma) q = q.eq("organization_id", firma);
  if (rol) q = q.eq("staff_role_id", rol);
  if (durum !== "tumu") q = q.eq("is_active", durum === "aktif");

  const [res, { data: orgs }, { data: roles }] = await Promise.all([
    q,
    supabase.from("organizations").select("id, name, status").order("name"),
    supabase.from("roles").select("id, code, name, scope").order("name"),
  ]);
  const rows = (res.data ?? []) as unknown as UserRow[];
  const total = totalOf(res);
  if (paging.page > 1 && rows.length === 0) redirect(pageHref(PATH, sp, total ? pageCount(total) : 1));

  const allRoles = (roles ?? []) as Pick<Role, "id" | "code" | "name" | "scope">[];
  const allOrgs = (orgs ?? []) as Pick<Organization, "id" | "name" | "status">[];

  const fields: FilterField[] = [
    { name: "ad", label: "Ad / kullanıcı adı", kind: "text", value: ad, placeholder: "Birkaç harf yazın…" },
    { name: "tur", label: "Tür", value: tur, all: "Merkez ve müşteri", options: TUR },
    { name: "firma", label: "Firma", value: firma, all: "Tümü", options: allOrgs.map((o) => ({ value: o.id, label: o.name })) },
    { name: "rol", label: "Merkez rolü", value: rol, all: "Tümü", options: allRoles.filter((r) => r.scope === "staff").map((r) => ({ value: r.id, label: r.name })) },
    { name: "durum", label: "Durum", value: durum, options: DURUM },
  ];
  const filtered = Boolean(term || tur || firma || rol) || durum !== "aktif";

  return { rows, total, fields, filtered };
}
export type Kullanicilar = Awaited<ReturnType<typeof loadKullanicilar>>;

/** Merkez personeli ekle formu: merkez rolleri. Merkez kullanıcısını yalnızca süper yönetici açar. */
export async function loadMerkezKullaniciEkle() {
  const user = await requireStaff("users.manage");
  if (user.roleCode !== "super_admin") notFound();
  const supabase = await createClient();
  const { data: roles } = await supabase.from("roles").select("id, code, name, scope").eq("scope", "staff").order("name");
  const staffRoles = (roles ?? []) as Pick<Role, "id" | "code" | "name" | "scope">[];
  return { staffRoles: staffRoles.map((r) => ({ value: r.id, label: r.name })) };
}
export type MerkezKullaniciEkle = Awaited<ReturnType<typeof loadMerkezKullaniciEkle>>;

/** Müşteri hesabı aç formu: arşivlenmemiş firmalar, açık projeler, müşteri rolleri, varsayılanlar (?firma=). */
export async function loadMusteriKullaniciEkle({ searchParams }: Ctx) {
  await requireStaff("users.manage");
  const sp = spRecord(searchParams);
  const defaultOrgId = isUuid(str1(sp.firma)) ? str1(sp.firma) : undefined;
  const supabase = await createClient();
  const [{ data: orgs }, { data: roles }, { data: projects }] = await Promise.all([
    supabase.from("organizations").select("id, name, status").neq("status", "archived").order("name"),
    supabase.from("roles").select("id, code, name, scope").eq("scope", "customer").order("name"),
    supabase.from("projects").select("id, name, organization_id").neq("status", "closed").order("name"),
  ]);
  // Yeni hesap yalnızca arşivlenmemiş firmaya açılır
  const orgList = (orgs ?? []) as Pick<Organization, "id" | "name" | "status">[];
  const customerRoles = (roles ?? []) as Pick<Role, "id" | "code" | "name" | "scope">[];
  return {
    orgs: orgList.map((o) => ({ value: o.id, label: o.name })),
    projects: ((projects ?? []) as { id: string; name: string; organization_id: string }[]).map((p) => ({ value: p.id, label: p.name, organization_id: p.organization_id })),
    customerRoles: customerRoles.map((r) => ({ value: r.id, label: r.name })),
    defaultRoleId: customerRoles.find((r) => r.code === "customer_manager")?.id ?? null,
    defaultOrgId: defaultOrgId ?? null,
  };
}
export type MusteriKullaniciEkle = Awaited<ReturnType<typeof loadMusteriKullaniciEkle>>;

/* ───────────────────────── Kullanıcı detayı (/merkez/kullanicilar/[id]/…) ───────────────────────── */

export type Member = {
  id: string;
  role_id: string;
  projects: { id: string; name: string; service_line: string } | null;
};

/**
 * Kullanıcı detayının tüm verisi; layout ve sekme sayfaları aynı istekte paylaşır (bir kez yüklenir).
 * JSON'a çevrilebilir: Map/Set yerine nesne/dizi —
 *   roleGrants: rol → izin kodları · overrides: üyelik → (izin → izin/engel) · staffOverrides: izin → izin/engel
 *   byModule: [modül, izinler][] (sıra korunur) · staffBase: kullanıcının merkez rolünün izinleri
 */
const userDetail = cache(async (id: string) => {
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const me = await requireStaff("users.read");
  const canManageUsers = hasPermission(me, "users.manage");
  const supabase = await createClient();

  const { data: profile } = await supabase
    .from("profiles")
    .select("*, organizations(name), roles:staff_role_id(id, name)")
    .eq("id", id)
    .maybeSingle();
  if (!profile) notFound();
  const u = profile as unknown as Profile & { organizations: { name: string } | null; roles: { id: string; name: string } | null };
  // personel hesabı personel kartından yönetilir (parola sıfırla, kapat)
  if (u.kind === "personnel" && u.personnel_id) redirect(`/merkez/personel/${u.personnel_id}`);

  const [{ data: allRoles }, { data: perms }, { data: rolePerms }] = await Promise.all([
    supabase.from("roles").select("*").order("name"),
    supabase.from("permissions").select("*").order("sort_order"),
    supabase.from("role_permissions").select("role_id, permission_code"),
  ]);
  const roles = (allRoles ?? []) as Role[];
  const allPermissions = (perms ?? []) as Permission[];
  // müşteriye verilebilir yetkiler veritabanında işaretlidir (görme yetkileri + site müdürü işlemleri)
  const permissions = allPermissions.filter((p) => (p as Permission & { customer_grantable?: boolean }).customer_grantable);
  // Merkez hesaplarını (parola, kısıtlama, rol) yalnızca Süper Yönetici yönetir
  const manage = canManageUsers && (u.kind !== "staff" || me.roleCode === "super_admin");
  const customerRoles = roles.filter((r) => r.scope === "customer");
  const staffRoles = roles.filter((r) => r.scope === "staff" && (r.code !== "super_admin" || me.roleCode === "super_admin"));
  const roleGrants: Record<string, string[]> = {};
  (rolePerms ?? []).forEach((rp) => {
    const list = (roleGrants[rp.role_id] ??= []);
    if (!list.includes(rp.permission_code)) list.push(rp.permission_code);
  });

  let members: Member[] = [];
  const overrides: Record<string, Record<string, boolean>> = {};
  let availableProjects: { id: string; name: string }[] = [];
  if (u.kind === "customer") {
    const [{ data: m }, { data: ov }, { data: pr }] = await Promise.all([
      supabase.from("project_members").select("id, role_id, projects(id, name, service_line)").eq("user_id", id),
      supabase.from("member_permission_overrides").select("member_id, permission_code, is_allowed"),
      supabase.from("projects").select("id, name").eq("organization_id", u.organization_id!).order("name"),
    ]);
    members = (m ?? []) as unknown as Member[];
    (ov ?? []).forEach((o) => {
      (overrides[o.member_id] ??= {})[o.permission_code] = o.is_allowed;
    });
    const taken = new Set(members.map((x) => x.projects?.id));
    availableProjects = ((pr ?? []) as { id: string; name: string }[]).filter((p) => !taken.has(p.id));
  }

  const staffOverrides: Record<string, boolean> = {};
  if (u.kind === "staff") {
    const { data: so } = await supabase.from("staff_permission_overrides").select("permission_code, is_allowed").eq("user_id", id);
    (so ?? []).forEach((o) => (staffOverrides[o.permission_code as string] = o.is_allowed as boolean));
  }
  const isTargetSuper = u.roles?.name === "Süper Yönetici";
  const byModule: [string, Permission[]][] = [];
  allPermissions.forEach((p) => {
    const entry = byModule.find(([mod]) => mod === p.module);
    if (entry) entry[1].push(p);
    else byModule.push([p.module, [p]]);
  });

  return {
    manage, u, permissions, customerRoles, staffRoles, roleGrants, members, overrides, availableProjects,
    staffOverrides, isTargetSuper, byModule,
    isSelf: me.id === u.id,
    canEditStaffPerms: me.roleCode === "super_admin" && u.kind === "staff" && !isTargetSuper,
    staffBase: roleGrants[u.staff_role_id ?? ""] ?? [],
  };
});

/**
 * Kullanıcı detayı (layout): başlık bilgisi + sekmeler.
 *   Merkez kullanıcısı: Hesap · Kişiye özel yetkiler
 *   Müşteri kullanıcısı: Hesap · Proje erişimleri · Projeye erişim ver
 */
export async function loadKullaniciDuzen({ params }: Ctx) {
  const { u, manage, members, staffOverrides } = await userDetail(params[0]);
  const base = `/merkez/kullanicilar/${u.id}`;
  const nOverrides = Object.keys(staffOverrides).length;
  const tabs: TabItem[] = [{ href: base, label: "Hesap", exact: true }];
  if (u.kind === "staff") tabs.push({ href: `${base}/yetkiler`, label: `Kişiye özel yetkiler${nOverrides ? ` (${nOverrides})` : ""}` });
  if (u.kind === "customer") {
    tabs.push({ href: `${base}/erisim`, label: `Proje erişimleri (${members.length})` });
    if (manage) tabs.push({ href: `${base}/erisim-ver`, label: "Projeye erişim ver" });
  }
  return {
    user: {
      id: u.id,
      full_name: u.full_name,
      username: u.username,
      kind: u.kind,
      is_active: u.is_active,
      roleName: u.roles?.name ?? null,
      organizationName: u.organizations?.name ?? null,
    },
    tabs,
  };
}
export type KullaniciDuzen = Awaited<ReturnType<typeof loadKullaniciDuzen>>;

/** Kullanıcı detayı › Hesap sekmesi: parola, erişim (kısıtla/aktifleştir), merkez rolü. */
export async function loadKullaniciHesap({ params }: Ctx) {
  const { u, manage, isSelf, staffRoles } = await userDetail(params[0]);
  return { u, manage, isSelf, staffRoles };
}
export type KullaniciHesap = Awaited<ReturnType<typeof loadKullaniciHesap>>;

/** Kullanıcı detayı › Projeye erişim ver (müşteri; yalnızca kendi firmasının projeleri). */
export async function loadKullaniciErisimVer({ params }: Ctx) {
  const { u, manage, availableProjects, customerRoles } = await userDetail(params[0]);
  if (u.kind !== "customer" || !manage) notFound();
  return { userId: u.id, availableProjects, customerRoles };
}
export type KullaniciErisimVer = Awaited<ReturnType<typeof loadKullaniciErisimVer>>;

/** Kullanıcı detayı › Proje erişimleri (müşteri): proje rolü, erişimi kaldır, izin istisnaları. */
export async function loadKullaniciErisim({ params }: Ctx) {
  const { u, manage, members, roleGrants, overrides, permissions, customerRoles } = await userDetail(params[0]);
  if (u.kind !== "customer") notFound();
  return { userId: u.id, manage, members, roleGrants, overrides, permissions, customerRoles };
}
export type KullaniciErisim = Awaited<ReturnType<typeof loadKullaniciErisim>>;

/** Kullanıcı detayı › Kişiye özel yetkiler (yalnızca merkez kullanıcıları). */
export async function loadKullaniciYetkiler({ params }: Ctx) {
  const { u, isTargetSuper, staffOverrides, byModule, canEditStaffPerms, staffBase } = await userDetail(params[0]);
  if (u.kind !== "staff") notFound();
  return { userId: u.id, isTargetSuper, staffOverrides, byModule, canEditStaffPerms, staffBase };
}
export type KullaniciYetkiler = Awaited<ReturnType<typeof loadKullaniciYetkiler>>;
