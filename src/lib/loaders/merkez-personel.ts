import "server-only";
import { notFound, redirect } from "next/navigation";
import type { FilterField } from "@/components/filter-bar";
import type { TabItem } from "@/components/tabs";
import type { DocCategory, DocPerson } from "@/app/(app)/merkez/personel/(sekme)/evrak-ekle/personnel-doc-form";
import { hasPermission, requireStaff } from "@/lib/auth";
import { formatDate, formatPeriod, isoDayInTurkey } from "@/lib/format";
import { accruedAnnualLeave, ageOf, legalAnnualLeaveDays, tenureLabel } from "@/lib/leave-law";
import { getServiceLines } from "@/lib/lines";
import { isUuid, str1 } from "@/lib/lookups";
import { pageHref, pagingFrom } from "@/lib/paging";
import { PERSONNEL_LOGIN_URL, loadPersonnelAccount } from "@/lib/personnel-account";
import { EMPTY_CARDS, EMPTY_PERSONAL, PERSONNEL_BASE_COLUMNS, PERSONNEL_CARD_COLUMNS, PERSONNEL_PERSONAL_COLUMNS } from "@/lib/personnel-columns";
import { createClient } from "@/lib/supabase/server";
import { matches } from "@/lib/text";
import type { Personnel } from "@/lib/types";
import { spRecord, type Ctx } from "./merkez-ortak";

const PATH = "/merkez/personel";
const UUID = /^[0-9a-f-]{36}$/i;

/* ───────────────────────── Sekme grubu: liste · personel ekle · evrak ekle ───────────────────────── */

/** Merkez › Personel (sekme grubu layout'u): erişim denetimi + sekmeler. */
export async function loadPersonelSekme() {
  const user = await requireStaff("personnel.read");
  const tabs: TabItem[] = [{ href: "/merkez/personel", label: "Personel listesi", exact: true }];
  if (hasPermission(user, "personnel.manage")) tabs.push({ href: "/merkez/personel/ekle", label: "Personel ekle" });
  if (hasPermission(user, "documents.manage")) tabs.push({ href: "/merkez/personel/evrak-ekle", label: "Evrak ekle" });
  return { tabs };
}
export type PersonelSekme = Awaited<ReturnType<typeof loadPersonelSekme>>;

/** Durum filtresi (URL'de Türkçe anahtar). Varsayılan "aktif": pasif/ayrılan personel varsayılan listede görünmez. */
const STATUS = [
  { value: "tumu", label: "Tümü", db: null },
  { value: "aktif", label: "Aktif", db: "active" },
  { value: "pasif", label: "Pasif", db: "passive" },
  { value: "ayrildi", label: "Ayrıldı", db: "terminated" },
] as const;

type PersonnelRow = Pick<Personnel, "id" | "full_name" | "title" | "service_line" | "organization_id" | "hire_date" | "status">;

/** ilike deseni: joker karakterler aranmaz. */
const like = (v: string) => `%${v.replace(/[%_\\]/g, "")}%`;

/** Personel listesi: filtreli, sayfalı; firma ve hizmet alanı adları için listeler. */
export async function loadPersonelListesi({ searchParams }: Ctx) {
  const user = await requireStaff("personnel.read");
  const sp = spRecord(searchParams);
  const ad = (str1(sp.ad) ?? "").trim();
  const unvan = (str1(sp.unvan) ?? "").trim();
  const firma = isUuid(str1(sp.firma)) ? str1(sp.firma) : undefined;
  const hat = str1(sp.hat);
  const yil = /^\d{4}$/.test(str1(sp.yil) ?? "") ? str1(sp.yil) : undefined;
  const durum = STATUS.find((s) => s.value === sp.durum) ?? STATUS[1];
  const paging = pagingFrom(sp);
  const supabase = await createClient();

  let query = supabase
    .from("personnel")
    .select("id, full_name, title, service_line, organization_id, hire_date, status", { count: "exact" });
  if (ad) query = query.ilike("full_name", like(ad));
  if (unvan) query = query.ilike("title", like(unvan));
  if (firma) query = query.eq("organization_id", firma);
  if (hat) query = query.eq("service_line", hat);
  if (yil) query = query.gte("hire_date", `${yil}-01-01`).lte("hire_date", `${yil}-12-31`);
  if (durum.db) query = query.eq("status", durum.db);

  const [{ data, count }, lines, { data: orgRows }, { data: oldest }] = await Promise.all([
    query.order("full_name").order("id").range(paging.from, paging.to),
    getServiceLines(),
    supabase.from("organizations").select("id, name").order("name"),
    supabase.from("personnel").select("hire_date").not("hire_date", "is", null).order("hire_date").limit(1).maybeSingle(),
  ]);
  const list = (data ?? []) as PersonnelRow[];
  // filtre değişince sayfa numarası boşa düşerse ilk sayfaya dön
  if (paging.page > 1 && list.length === 0) redirect(pageHref(PATH, sp, 1));

  const orgs = (orgRows ?? []) as { id: string; name: string }[];
  const total = count ?? 0;
  const manage = hasPermission(user, "personnel.manage");

  const thisYear = new Date().getFullYear();
  const firstYear = Math.max(1970, Math.min(thisYear, Number(String(oldest?.hire_date ?? thisYear).slice(0, 4)) || thisYear));
  const years = Array.from({ length: thisYear - firstYear + 1 }, (_, i) => String(thisYear - i)).map((y) => ({ value: y, label: y }));

  // filtreler tablodaki sütunlarla aynı sırada
  const fields: FilterField[] = [
    { name: "ad", label: "Ad soyad", kind: "text", value: ad, placeholder: "Birkaç harf yazın…" },
    { name: "firma", label: "Çalıştığı firma", value: firma, all: "Tümü", options: orgs.map((o) => ({ value: o.id, label: o.name })) },
    { name: "unvan", label: "Ünvan", kind: "text", value: unvan, placeholder: "Örn. güvenlik" },
    { name: "hat", label: "Hizmet alanı", value: hat, all: "Tümü", options: lines.map((l) => ({ value: l.code, label: l.name })) },
    { name: "yil", label: "İşe giriş yılı", value: yil, all: "Tümü", options: years },
    { name: "durum", label: "Durum", value: durum.value, options: STATUS.map((s) => ({ value: s.value, label: s.label })) },
  ];

  return {
    list: list.map((p) => ({
      ...p,
      organizationName: orgs.find((o) => o.id === p.organization_id)?.name ?? null,
      lineName: lines.find((l) => l.code === p.service_line)?.name ?? null,
    })),
    total,
    manage,
    fields,
    durum: { value: durum.value, label: durum.label, db: durum.db },
  };
}
export type PersonelListesi = Awaited<ReturnType<typeof loadPersonelListesi>>;

/** Personel ekle formu: hizmet alanları, firmalar, yetkiye bağlı alanlar. */
export async function loadPersonelEkle() {
  const user = await requireStaff("personnel.manage");
  const supabase = await createClient();
  const [lines, { data: orgRows }] = await Promise.all([getServiceLines(), supabase.from("organizations").select("id, name").order("name")]);
  const orgs = (orgRows ?? []) as { id: string; name: string }[];
  return {
    /** İşe giriş tarihi girilince yıllık izin hakkı yazılır (açıklama metni yalnız izin yöneticisine). */
    leavesManage: hasPermission(user, "leaves.manage"),
    lines: lines.map((l) => ({ value: l.code, label: l.name })),
    orgs: orgs.map((o) => ({ value: o.id, label: o.name })),
    canSensitive: hasPermission(user, "personnel.sensitive.read"),
  };
}
export type PersonelEkle = Awaited<ReturnType<typeof loadPersonelEkle>>;

type ActiveAssignment = { personnel_id: string; project_id: string; personnel: { full_name: string } | null; projects: { name: string } | null };

/** Personel evrakı yükleme: belge, personelin AKTİF atamasının projesine bağlanır (bir personel aynı anda tek projede). */
export async function loadPersonelEvrakEkle({ searchParams }: Ctx) {
  await requireStaff("documents.manage");
  const sp = spRecord(searchParams);
  const wanted = isUuid(str1(sp.personel)) ? str1(sp.personel) : undefined;
  const supabase = await createClient();

  const [{ data: rows }, { data: cats }, wantedRow] = await Promise.all([
    supabase.from("personnel_assignments").select("personnel_id, project_id, personnel(full_name), projects(name)").is("end_date", null).limit(5000),
    supabase.from("document_categories").select("code, name, requires_period").eq("scope", "personnel").eq("is_active", true).order("sort_order"),
    wanted ? supabase.from("personnel").select("id, full_name").eq("id", wanted).maybeSingle() : null,
  ]);
  const people: DocPerson[] = ((rows ?? []) as unknown as ActiveAssignment[])
    .filter((a) => a.personnel)
    .map((a) => ({ id: a.personnel_id, label: `${a.personnel!.full_name} — ${a.projects?.name ?? "Proje"}`, projectId: a.project_id }))
    .sort((a, b) => a.label.localeCompare(b.label, "tr"));
  const categories = (cats ?? []) as DocCategory[];
  // ?kategori=egitim (Eğitimler > Eğitim ekle): kategori seçili gelir
  const wantedCategory = categories.find((c) => c.code === str1(sp.kategori))?.code ?? null;
  const wantedPerson = (wantedRow?.data as { id: string; full_name: string } | null | undefined) ?? null;
  const wantedUnassigned = Boolean(wantedPerson && !people.some((p) => p.id === wantedPerson.id));

  return { people, categories, wantedCategory, wantedPerson, wantedUnassigned };
}
export type PersonelEvrakEkle = Awaited<ReturnType<typeof loadPersonelEvrakEkle>>;

/* ───────────────────────── Personel detayı (/merkez/personel/[id]/…) ───────────────────────── */

type Head = {
  id: string; full_name: string; title: string | null; status: string;
  birth_date: string | null; hire_date: string | null; organizations: { name: string } | null;
};

/**
 * Personel detayı (layout): başlık, kısa özet (yaş, çalışma süresi, yasal yıllık izin) ve sekmeler
 *   Personel kartı · Proje görevlendirmeleri · Evraklar
 */
export async function loadPersonelDuzen({ params }: Ctx) {
  const [id] = params;
  if (!UUID.test(id)) notFound();
  const user = await requireStaff("personnel.read");
  const supabase = await createClient();
  const [{ data }, { data: personal }, { count: nAssign }, { count: nDocs }] = await Promise.all([
    supabase.from("personnel").select("id, full_name, title, status, hire_date, organizations(name)").eq("id", id).maybeSingle(),
    supabase.from("personnel_personal").select("birth_date").eq("personnel_id", id).maybeSingle(),
    supabase.from("personnel_assignments").select("id", { count: "exact", head: true }).eq("personnel_id", id),
    supabase.from("documents").select("id", { count: "exact", head: true }).eq("personnel_id", id),
  ]);
  if (!data) notFound();
  const p = { ...(data as unknown as Omit<Head, "birth_date">), birth_date: (personal?.birth_date as string | null | undefined) ?? null } as Head;
  const canUpload = hasPermission(user, "documents.manage");

  // başlıktaki kısa bilgi: yaş, çalışma süresi, yasal yıllık izin hakkı (İş K. md. 53)
  const age = ageOf(p.birth_date);
  const tenure = tenureLabel(p.hire_date);
  const leave = legalAnnualLeaveDays(p.hire_date, p.birth_date);
  const acc = accruedAnnualLeave(p.hire_date, p.birth_date);
  const summary = [
    p.title,
    p.organizations?.name,
    age !== null ? `${age} yaş` : null,
    tenure ? `Çalışma süresi: ${tenure}` : null,
    p.hire_date ? `Yasal yıllık izin: ${leave.days} gün/yıl${acc.years > 1 ? ` (işe girişten bu yana ${acc.total} gün)` : ""}` : null,
  ].filter(Boolean).join(" · ");
  const base = `/merkez/personel/${p.id}`;
  const tabs: TabItem[] = [
    { href: base, label: "Personel kartı", exact: true },
    { href: `${base}/gorevler`, label: `Proje görevlendirmeleri (${nAssign ?? 0})` },
    { href: `${base}/evraklar`, label: `Evraklar (${nDocs ?? 0})` },
  ];

  return { person: { id: p.id, full_name: p.full_name, status: p.status }, summary, canUpload, tabs };
}
export type PersonelDuzen = Awaited<ReturnType<typeof loadPersonelDuzen>>;

/** Personel detayı › Personel kartı sekmesi: bilgiler (salt okunur ya da düzenleme formu) ve personel hesabı kutusu. */
export async function loadPersonelKarti({ params }: Ctx) {
  const [id] = params;
  if (!UUID.test(id)) notFound();
  const user = await requireStaff("personnel.read");
  const supabase = await createClient();

  const sensitive = hasPermission(user, "personnel.sensitive.read");
  const manage = hasPermission(user, "personnel.manage");
  const [lines, { data: person }, priv, { data: orgRows }, { data: asg }, { data: personal }, acc, { data: cards }, { data: term }] = await Promise.all([
    getServiceLines(),
    supabase.from("personnel").select(PERSONNEL_BASE_COLUMNS).eq("id", id).maybeSingle(),
    sensitive ? supabase.from("personnel_private").select("national_id, iban").eq("personnel_id", id).maybeSingle() : null,
    supabase.from("organizations").select("id, name").order("name"),
    supabase.from("personnel_assignments").select("end_date").eq("personnel_id", id),
    // kişisel bilgiler ayrı okunur (yetki yoksa boş gelir)
    supabase.from("personnel_personal").select(PERSONNEL_PERSONAL_COLUMNS).eq("personnel_id", id).maybeSingle(),
    loadPersonnelAccount(user, id),
    // yemek kartı ve süreli belgeler (migration 20261127000100 uygulanmadıysa boş gelir, sayfa yine açılır)
    supabase.from("personnel").select(PERSONNEL_CARD_COLUMNS).eq("id", id).maybeSingle(),
    // ayrılış açıklaması (migration 20261208000100; uygulanmadıysa boş gelir)
    supabase.from("personnel_personal").select("termination_note").eq("personnel_id", id).maybeSingle(),
  ]);
  if (!person) notFound();
  const p = {
    ...EMPTY_PERSONAL, ...EMPTY_CARDS, ...(personal ?? {}), ...(cards ?? {}), ...person,
    termination_note: (term as { termination_note?: string | null } | null)?.termination_note ?? null,
  } as unknown as Personnel;
  const orgs = (orgRows ?? []) as { id: string; name: string }[];
  // Firmalar arası geçiş: aktif görev varken olmaz; geçmiş görevi olan personeli yalnızca Süper Yönetici geçirir
  const assignments = (asg ?? []) as { end_date: string | null }[];
  const orgChange = assignments.some((a) => !a.end_date) ? "active" : assignments.length === 0 ? "free" : user.roleCode === "super_admin" ? "super" : "locked";

  const sizes = [
    p.pants_size && `Pantolon ${p.pants_size}`,
    p.shirt_size && `Gömlek ${p.shirt_size}`,
    p.coat_size && `Mont ${p.coat_size}`,
    p.shoe_size && `Ayakkabı ${p.shoe_size}`,
  ].filter(Boolean).join(" · ");

  const privData = (priv?.data as { national_id: string | null; iban: string | null } | null | undefined) ?? null;

  return {
    p,
    /** TC kimlik / IBAN (yalnızca personnel.sensitive.read yetkisiyle okunur) */
    priv: privData,
    sensitive,
    manage,
    orgChange: orgChange as "active" | "free" | "super" | "locked",
    sizes,
    lines: lines.map((l) => ({ value: l.code, label: l.name })),
    orgs: orgs.map((o) => ({ value: o.id, label: o.name })),
    account: acc.account,
    canManageAccount: acc.canManage,
    /** panel hesabı (özel yetkili proje kullanıcısı) ve verilebilecek yetkiler */
    panel: acc.panel,
    grantable: acc.grantable,
    loginUrl: PERSONNEL_LOGIN_URL,
  };
}
export type PersonelKarti = Awaited<ReturnType<typeof loadPersonelKarti>>;

type PersonnelDoc = {
  id: string;
  title: string;
  file_name: string;
  created_at: string;
  category_code: string;
  period_year: number | null;
  period_month: number | null;
  customer_visible: boolean;
  projects: { name: string } | null;
};
type PersonnelDocCategory = { code: string; name: string; scope: "personnel" | "project"; permission_code: string; is_active: boolean };

/**
 * Personel detayı › Evraklar sekmesi: personelin belgeleri kategoriye göre gruplu (belge varsa grup açık),
 * kategori filtresi (?kategori=) ve başlık arama (?ara=). Kullanıcının yetkisi olmayan tür gösterilmez.
 */
export async function loadPersonelEvraklar({ params, searchParams }: Ctx) {
  const [id] = params;
  if (!UUID.test(id)) notFound();
  const user = await requireStaff("personnel.read");
  const uploadHref = hasPermission(user, "documents.manage") ? `/merkez/personel/evrak-ekle?personel=${id}` : null;

  const sp = spRecord(searchParams);
  const kategori = str1(sp.kategori);
  const ara = (str1(sp.ara) ?? "").trim();
  const supabase = await createClient();

  const [{ data: docRows }, { data: catRows }] = await Promise.all([
    supabase
      .from("documents")
      .select("id, title, file_name, created_at, category_code, period_year, period_month, customer_visible, projects(name)")
      .eq("personnel_id", id)
      .order("created_at", { ascending: false })
      .limit(1000),
    supabase.from("document_categories").select("code, name, scope, permission_code, is_active").order("sort_order"),
  ]);
  const docs = (docRows ?? []) as unknown as PersonnelDoc[];
  const byCat = new Map<string, PersonnelDoc[]>();
  for (const d of docs) byCat.set(d.category_code, [...(byCat.get(d.category_code) ?? []), d]);

  // aktif personel evrakı türleri + belgesi olan diğer türler; kullanıcının yetkisi olmayan tür gösterilmez
  const manage = hasPermission(user, "documents.manage");
  const categories = ((catRows ?? []) as PersonnelDocCategory[]).filter(
    (c) => ((c.scope === "personnel" && c.is_active) || byCat.has(c.code)) && (manage || hasPermission(user, c.permission_code)),
  );
  const active = categories.some((c) => c.code === kategori) ? kategori : undefined;
  const groups = categories
    .filter((c) => !active || c.code === active)
    .map((c) => ({ cat: { code: c.code, name: c.name }, list: (byCat.get(c.code) ?? []).filter((d) => !ara || matches(d.title, ara)) }))
    // aramada yalnızca eşleşen belgesi olan gruplar
    .filter((g) => !ara || g.list.length > 0);
  const visibleCount = categories.reduce((n, c) => n + (byCat.get(c.code)?.length ?? 0), 0);

  const fields: FilterField[] = [
    {
      name: "kategori", label: "Kategori", value: active, all: "Tümü",
      options: categories.map((c) => ({ value: c.code, label: `${c.name} (${byCat.get(c.code)?.length ?? 0})` })),
    },
    { name: "ara", label: "Başlık", kind: "text", value: ara, placeholder: "Belge başlığı ara…" },
  ];

  return {
    personnelId: id,
    path: `/merkez/personel/${id}/evraklar`,
    uploadHref,
    /** belge yöneten merkez kullanıcısı her belgeyi silebilir (requireStaff ile kullanıcı zaten merkez) */
    canDelete: manage,
    visibleCount,
    fields,
    searching: Boolean(ara),
    groups: groups.map((g) => ({
      ...g,
      list: g.list.map((d) => ({
        ...d,
        /** dosya adı · proje · dönem · yükleme tarihi · "Müşteriye gizli" */
        meta: [d.file_name, d.projects?.name, d.period_year ? formatPeriod(d.period_year, d.period_month) : null, formatDate(d.created_at), d.customer_visible ? null : "Müşteriye gizli"]
          .filter(Boolean)
          .join(" · "),
      })),
    })),
  };
}
export type PersonelEvraklar = Awaited<ReturnType<typeof loadPersonelEvraklar>>;

type Assignment = {
  id: string;
  position: string | null;
  start_date: string;
  end_date: string | null;
  projects: { id: string; name: string; organizations: { name: string } | null } | null;
  personnel: { full_name: string } | null;
};

/** Personel detayı › Proje görevlendirmeleri sekmesi (aynı anda en fazla 1 aktif proje). */
export async function loadPersonelGorevler({ params }: Ctx) {
  const [id] = params;
  if (!UUID.test(id)) notFound();
  const user = await requireStaff("personnel.read");
  const manage = hasPermission(user, "personnel.manage");
  const supabase = await createClient();
  const { data } = await supabase
    .from("personnel_assignments")
    .select("id, position, start_date, end_date, projects(id, name, organizations(name)), personnel(full_name)")
    .eq("personnel_id", id)
    .order("start_date", { ascending: false });
  const rows = (data ?? []) as unknown as Assignment[];
  return { rows, manage, today: isoDayInTurkey() };
}
export type PersonelGorevler = Awaited<ReturnType<typeof loadPersonelGorevler>>;
