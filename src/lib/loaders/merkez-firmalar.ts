import "server-only";
import { notFound, redirect } from "next/navigation";
import type { FilterField } from "@/components/filter-bar";
import type { TabItem } from "@/components/tabs";
import { hasPermission, requireStaff } from "@/lib/auth";
import { getAllServiceLines } from "@/lib/lines";
import { str1 } from "@/lib/lookups";
import { pageCount, pageHref, pagingFrom, totalOf } from "@/lib/paging";
import { createClient } from "@/lib/supabase/server";
import type { Organization, Profile, Project } from "@/lib/types";
import { likeTerm, spRecord, type Ctx } from "./merkez-ortak";

const PATH = "/merkez/firmalar";
const UUID = /^[0-9a-f-]{36}$/i;

/** Durum filtresi: varsayılan "Aktif"; "Tümü" de URL'de kalsın diye boş değer yerine "tumu" kullanılır. */
const DURUM = [
  { value: "tumu", label: "Tümü" },
  { value: "aktif", label: "Aktif" },
  { value: "askida", label: "Askıda" },
  { value: "arsiv", label: "Arşiv" },
];
const statusOf: Record<string, Organization["status"]> = { aktif: "active", askida: "suspended", arsiv: "archived" };

/** Firmalar (sekme grubu layout'u): erişim denetimi + sekmeler (Firma listesi · Yeni firma ekle). */
export async function loadFirmalarSekme() {
  const user = await requireStaff("organizations.read");
  const tabs: TabItem[] = [{ href: "/merkez/firmalar", label: "Firma listesi", exact: true }];
  if (hasPermission(user, "organizations.manage")) tabs.push({ href: "/merkez/firmalar/ekle", label: "Yeni firma ekle" });
  return { tabs };
}
export type FirmalarSekme = Awaited<ReturnType<typeof loadFirmalarSekme>>;

/** Firma listesi: filtreli, sayfalı; her firmanın proje ve hesap sayısı (firma kimliği → sayı). */
export async function loadFirmalar({ searchParams }: Ctx) {
  const user = await requireStaff("organizations.read");
  const sp = spRecord(searchParams);
  const ad = (str1(sp.ad) ?? "").trim();
  const term = likeTerm(ad);
  const durum = DURUM.find((d) => d.value === sp.durum)?.value ?? "aktif";
  const paging = pagingFrom(sp);
  const supabase = await createClient();

  let q = supabase.from("organizations").select("*", { count: "exact" }).order("name").order("id").range(paging.from, paging.to);
  if (durum !== "tumu") q = q.eq("status", statusOf[durum]);
  if (term) q = q.or(`name.ilike.%${term}%,legal_name.ilike.%${term}%,contact_name.ilike.%${term}%,email.ilike.%${term}%,phone.ilike.%${term}%`);
  const res = await q;
  const { data } = res;
  const orgs = (data ?? []) as Organization[];
  const total = totalOf(res);
  // Silme/durum değişikliği sonrası boş kalan sayfadan son sayfaya dön
  if (paging.page > 1 && orgs.length === 0) redirect(pageHref(PATH, sp, total ? pageCount(total) : 1));

  // Proje ve hesap sayıları yalnızca bu sayfadaki firmalar için sayılır
  const ids = orgs.map((o) => o.id);
  const [{ data: userRows }, { data: projectRows }] = ids.length
    ? await Promise.all([
        supabase.from("profiles").select("organization_id").eq("kind", "customer").in("organization_id", ids),
        supabase.from("projects").select("organization_id").in("organization_id", ids),
      ])
    : [{ data: [] }, { data: [] }];
  const countBy = (rows: { organization_id: string | null }[] | null) => {
    const m: Record<string, number> = {};
    (rows ?? []).forEach((r) => r.organization_id && (m[r.organization_id] = (m[r.organization_id] ?? 0) + 1));
    return m;
  };
  const manage = hasPermission(user, "organizations.manage");

  const fields: FilterField[] = [
    { name: "ad", label: "Firma adı", kind: "text", value: ad, placeholder: "Ad, ünvan, yetkili, e-posta, telefon…" },
    { name: "durum", label: "Durum", value: durum, options: DURUM },
  ];
  const filtered = Boolean(term) || durum !== "aktif";

  return { orgs, total, userCount: countBy(userRows), projectCount: countBy(projectRows), manage, fields, filtered, durum };
}
export type Firmalar = Awaited<ReturnType<typeof loadFirmalar>>;

/** Yeni firma formu: yalnızca erişim denetimi (form alanları sabit). */
export async function loadFirmaEkle() {
  await requireStaff("organizations.manage");
  return {};
}
export type FirmaEkle = Awaited<ReturnType<typeof loadFirmaEkle>>;

/** Firma detayı (layout): başlık bilgisi, yönetim yetkisi ve sekmeler (proje / hesap sayılarıyla). */
export async function loadFirmaDuzen({ params }: Ctx) {
  const [id] = params;
  if (!UUID.test(id)) notFound();
  const user = await requireStaff("organizations.read");
  const manage = hasPermission(user, "organizations.manage");
  const supabase = await createClient();
  const [{ data }, { count: nProjects }, { count: nUsers }] = await Promise.all([
    supabase.from("organizations").select("id, name, legal_name, status").eq("id", id).maybeSingle(),
    supabase.from("projects").select("id", { count: "exact", head: true }).eq("organization_id", id),
    supabase.from("profiles").select("id", { count: "exact", head: true }).eq("organization_id", id),
  ]);
  if (!data) notFound();
  const o = data as Pick<Organization, "id" | "name" | "legal_name" | "status">;
  const base = `/merkez/firmalar/${o.id}`;
  const tabs: TabItem[] = [
    { href: base, label: "Firma bilgileri", exact: true },
    { href: `${base}/projeler`, label: `Projeler (${nProjects ?? 0})` },
    { href: `${base}/hesaplar`, label: `Hesaplar (${nUsers ?? 0})` },
  ];
  return { org: o, manage, tabs };
}
export type FirmaDuzen = Awaited<ReturnType<typeof loadFirmaDuzen>>;

/** Firma detayı › Firma bilgileri sekmesi. */
export async function loadFirma({ params }: Ctx) {
  const [id] = params;
  if (!UUID.test(id)) notFound();
  const user = await requireStaff("organizations.read");
  const manage = hasPermission(user, "organizations.manage");
  const supabase = await createClient();
  const { data: org } = await supabase.from("organizations").select("*").eq("id", id).maybeSingle();
  if (!org) notFound();
  return { org: org as Organization, manage };
}
export type Firma = Awaited<ReturnType<typeof loadFirma>>;

/** Firma detayı › Hesaplar sekmesi. */
export async function loadFirmaHesaplar({ params }: Ctx) {
  const [id] = params;
  if (!UUID.test(id)) notFound();
  await requireStaff("organizations.read");
  const supabase = await createClient();
  const { data } = await supabase.from("profiles").select("id, username, full_name, is_active, last_login_at").eq("organization_id", id).order("full_name");
  return { users: (data ?? []) as Pick<Profile, "id" | "username" | "full_name" | "is_active" | "last_login_at">[] };
}
export type FirmaHesaplar = Awaited<ReturnType<typeof loadFirmaHesaplar>>;

/** Firma detayı › Projeler sekmesi (her projede hizmet alanının adı). */
export async function loadFirmaProjeler({ params }: Ctx) {
  const [id] = params;
  if (!UUID.test(id)) notFound();
  await requireStaff("organizations.read");
  const supabase = await createClient();
  const [{ data }, lines] = await Promise.all([
    supabase.from("projects").select("*").eq("organization_id", id).order("name"),
    getAllServiceLines(),
  ]);
  const prj = (data ?? []) as Project[];
  return { projects: prj.map((p) => ({ ...p, lineName: lines.find((l) => l.code === p.service_line)?.name ?? p.service_line })) };
}
export type FirmaProjeler = Awaited<ReturnType<typeof loadFirmaProjeler>>;
