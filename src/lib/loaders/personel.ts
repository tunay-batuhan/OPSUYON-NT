import "server-only";
import { notFound, redirect } from "next/navigation";
import type { Loader } from "./types";
import { spRecord, type SP } from "./projeler-ortak";
import { loadPersonnelFileDetail, loadPersonnelFileList } from "./personel-dosya";
import { loadPersonnelDocs } from "./personel-belgeler";
import type { FilterField } from "@/components/filter-bar";
import { OZLUK_SCREEN, allowedCodes, nameRegex } from "@/components/personnel-file";
import { canAnywhere, getCurrentUser, requireUser } from "@/lib/auth";
import { getEnabledModules, requireAccess, requireModule } from "@/lib/modules";
import { getAccessibleProjects, getHatOptions, isUuid, str1 } from "@/lib/lookups";
import { getLineNames } from "@/lib/lines";
import { sectionPages } from "@/lib/menu";
import { createClient } from "@/lib/supabase/server";
import { LEAVE_TYPE_LABELS, formatDate } from "@/lib/format";
import { syncLeaveBalances } from "@/lib/leave-balance";
import { leaveDeducts, leaveSummary, tenureLabel, type LeaveBalanceLike } from "@/lib/leave-law";
import { pageHref, pagingFrom } from "@/lib/paging";
import { fold } from "@/lib/text";
import { FILE_SECTIONS, requiredCodes, sectionCodes, type FileSection } from "@/lib/personnel-file";
import { PERSONNEL_LOGIN_URL, loadPersonnelAccount } from "@/lib/personnel-account";

type Ctx = { params: string[]; searchParams: URLSearchParams };

/** Personel listesinin filtreleri ve sayfası detaya taşınır; "geri" bağlantısı aynı listeye döner. */
function personnelListQuery(sp: SP): string {
  const q = new URLSearchParams();
  for (const k of ["hat", "proje", "ad", "sayfa"]) {
    const v = str1(sp[k]);
    if (v) q.set(k, v);
  }
  const s = q.toString();
  return s ? `?${s}` : "";
}

/* ------------------------------------------------------------------ */
/* personel/(sekme) layout — başlık + sekmeler                          */
/* ------------------------------------------------------------------ */
/**
 * Müşteri › Personel: sabit başlık + sekmeler (Tüm Personel · Özlük Evrakları · Yıllık İzinler · Kıyafet ve Ekipman).
 * Kişi detay sayfaları bu grubun dışında (sekmesiz).
 */
export async function loadPersonnelSection() {
  const [user, on] = await Promise.all([getCurrentUser(), getEnabledModules()]);
  return {
    title: "Personel",
    tabs: user ? sectionPages("personel", user, on) : [],
    /** sekme adresi → açıklama (en uzun eşleşen adres seçilir) */
    descriptions: {
      "/personel": "Projelerinizde görevli tüm personel. Kişiye tıklayınca özlük evrakları, eğitimleri, izinleri, kıyafet ve savunmaları tek sayfada açılır.",
      "/personel/ozluk": OZLUK_SCREEN.description,
      "/personel/izinler": "İşe giriş, hak edilen, kullanılan ve kalan izin. Personel adına tıklayınca izin formları açılır.",
      "/personel/kiyafet": "Personel adına tıklayınca kıyafet ve ekipman teslim tutanakları açılır.",
    } as Record<string, string>,
  };
}
export type PersonnelSectionData = Awaited<ReturnType<typeof loadPersonnelSection>>;

/* ------------------------------------------------------------------ */
/* /personel — Tüm Personel                                             */
/* ------------------------------------------------------------------ */
type ListRow = {
  id: string;
  full_name: string;
  title: string | null;
  hire_date: string | null;
  personnel_assignments: { position: string | null; projects: { name: string; service_line: string } | null }[];
};

/**
 * Müşteri: Personel menüsüne tıklayınca projelerindeki tüm aktif personel listelenir.
 * Kişiye tıklayınca özlük, eğitim, izin, kıyafet ve savunma bilgileri tek sayfada açılır (/personel/[id]).
 */
export async function loadPersonnelList({ searchParams }: Ctx) {
  const user = await requireUser();
  if (user.kind === "staff") redirect("/merkez/personel");
  const sp = spRecord(searchParams);
  const hat = str1(sp.hat);
  if (!canAnywhere(user, "personnel.read")) {
    // Personel listesini görme yetkisi yoksa açık olan ilk alt ekrana git (hizmet filtresi korunur)
    const on = await getEnabledModules();
    const first = (
      [["personel_ozluk", "/personel/ozluk"], ["personel_izin", "/personel/izinler"], ["personel_kiyafet", "/personel/kiyafet"]] as const
    ).find(([m]) => on.has(m));
    if (first) redirect(hat ? `${first[1]}?hat=${encodeURIComponent(hat)}` : first[1]);
    notFound();
  }
  const proje = str1(sp.proje);
  const ad = (str1(sp.ad) ?? "").trim();
  const paging = pagingFrom(sp);
  const [projects, lineNames, hatOptions, supabase] = await Promise.all([getAccessibleProjects(), getLineNames(), getHatOptions(), createClient()]);

  // Bir personelin aynı anda tek aktif ataması olur (veritabanı kuralı); RLS yalnızca müşterinin projelerindekileri döndürür.
  let q = supabase
    .from("personnel")
    .select("id, full_name, title, hire_date, personnel_assignments!inner(position, end_date, project_id, projects!inner(name, service_line))", { count: "exact" })
    .is("personnel_assignments.end_date", null);
  if (hat) q = q.eq("personnel_assignments.projects.service_line", hat);
  if (isUuid(proje)) q = q.eq("personnel_assignments.project_id", proje);
  for (const w of fold(ad).split(" ").filter(Boolean).slice(0, 5)) q = q.filter("full_name", "imatch", nameRegex(w));
  const { data, count } = await q.order("full_name").order("id").range(paging.from, paging.to);
  const people = (data ?? []) as unknown as ListRow[];
  if (people.length === 0 && paging.page > 1) redirect(pageHref("/personel", sp, 1));
  const total = count ?? people.length;

  const fields: FilterField[] = [{ name: "hat", label: "Hizmet", value: hat, all: "Tümü", options: hatOptions }];
  if (projects.length > 1) fields.push({ name: "proje", label: "Proje", value: proje, all: "Tüm projeler", options: projects.map((p) => ({ value: p.id, label: p.name })) });
  fields.push({ name: "ad", label: "Ad soyad", kind: "text", value: ad, placeholder: "Birkaç harf yazın…" });
  const back = personnelListQuery(sp);

  return {
    fields,
    total,
    /** boş liste açıklaması için */
    ad,
    filteredByLineOrProject: Boolean(hat || proje),
    rows: people.map((p) => {
      const a = p.personnel_assignments[0];
      return {
        id: p.id,
        full_name: p.full_name,
        href: `/personel/${p.id}${back}`,
        position: a?.position ?? p.title ?? null,
        line: a?.projects ? lineNames[a.projects.service_line] ?? a.projects.service_line : null,
        projectName: a?.projects?.name ?? null,
        hire_date: p.hire_date,
        tenure: tenureLabel(p.hire_date) ?? null,
      };
    }),
  };
}
export type PersonnelListData = Awaited<ReturnType<typeof loadPersonnelList>>;

/* ------------------------------------------------------------------ */
/* /personel/[id] — kişinin her şeyi tek sayfada                        */
/* ------------------------------------------------------------------ */
type Person = {
  id: string;
  full_name: string;
  title: string | null;
  hire_date: string | null;
  personnel_assignments: { position: string | null; start_date: string; end_date: string | null; projects: { name: string; service_line: string } | null }[];
};
export type PersonnelDoc = { id: string; title: string; file_name: string; created_at: string; category_code: string };
type LeaveRecord = { id: string; leave_type: string; start_date: string; end_date: string | null; days: number };

const flatSections = (s: FileSection[]): FileSection[] => s.flatMap((x) => [...(x.code ? [x] : []), ...flatSections(x.children ?? [])]);

/**
 * Müşteri: bir personelin her şeyi tek sayfada — özlük evrak durumu, yıllık izin, eğitimler,
 * kıyafet ve ekipman, savunma ve ihtarlar. Her bölüm yalnızca modülü açıksa ve hesap yetkiliyse görünür.
 * Doğum tarihi, adres, telefon gibi kişisel bilgiler müşteriye gösterilmez.
 */
export async function loadPersonnelDetail({ params: [id], searchParams }: Ctx) {
  const user = await requireUser();
  const sp = spRecord(searchParams);
  if (user.kind === "staff") redirect(isUuid(id) ? `/merkez/personel/${id}` : "/merkez/personel");
  if (!isUuid(id) || !canAnywhere(user, "personnel.read")) notFound();

  const supabase = await createClient();
  const [{ data }, on, lineNames, acc] = await Promise.all([
    supabase
      .from("personnel")
      .select("id, full_name, title, hire_date, personnel_assignments(position, start_date, end_date, projects(name, service_line))")
      .eq("id", id)
      .maybeSingle(),
    getEnabledModules(),
    getLineNames(),
    loadPersonnelAccount(user, id),
  ]);
  if (!data) notFound(); // RLS ile görünmeyen personel
  const person = data as unknown as Person;
  const active = person.personnel_assignments.find((a) => !a.end_date && a.projects);
  const lastAssignment = active ?? [...person.personnel_assignments].sort((a, b) => b.start_date.localeCompare(a.start_date))[0];
  const project = lastAssignment?.projects ?? null;
  const line = project ? lineNames[project.service_line] ?? project.service_line : null;

  const can = (perm: string) => canAnywhere(user, perm);
  const show = {
    ozluk: on.has("personel_ozluk") && (can("personnel.files.read") || can("contracts.read")),
    izin: on.has("personel_izin") && can("leaves.read"),
    egitim: on.has("personel_egitim") && can("trainings.read"),
    kiyafet: on.has("personel_kiyafet") && can("uniform.read"),
    savunma: on.has("personel_savunma") && can("defenses.read"),
  };
  const codes = [
    ...(show.ozluk ? sectionCodes(FILE_SECTIONS) : []),
    ...(show.izin ? ["yillik_izin"] : []),
    ...(show.egitim ? ["egitim"] : []),
    ...(show.kiyafet ? ["kiyafet_ekipman"] : []),
    ...(show.savunma ? ["savunma", "ihtar"] : []),
  ];
  const year = new Date().getFullYear();
  const [docsRes, ozlukAllowed, balRes, recRes] = await Promise.all([
    codes.length
      ? supabase.from("documents").select("id, title, file_name, created_at, category_code").eq("personnel_id", id).in("category_code", codes).order("created_at", { ascending: false }).limit(500)
      : Promise.resolve({ data: [] }),
    show.ozluk ? allowedCodes(requiredCodes(FILE_SECTIONS)) : Promise.resolve(new Set<string>()),
    show.izin
      ? syncLeaveBalances({ personnelIds: [id] }).catch(() => {}).then(() => supabase.from("leave_balances").select("entitled_days, carried_days, used_days, remaining_days, metadata").eq("personnel_id", id).eq("year", year).maybeSingle())
      : Promise.resolve({ data: null }),
    show.izin
      ? supabase.from("leave_records").select("id, leave_type, start_date, end_date, days").eq("personnel_id", id).gte("start_date", `${year}-01-01`).lte("start_date", `${year}-12-31`).order("start_date", { ascending: false })
      : Promise.resolve({ data: [] }),
  ]);
  const docs = (docsRes.data ?? []) as PersonnelDoc[];
  const byCat = (...cats: string[]) => docs.filter((d) => cats.includes(d.category_code));

  // Özlük: hangi evrak türleri yüklü, hangileri eksik
  const ozluk = (() => {
    if (!show.ozluk) return null;
    const have = new Set(docs.map((d) => d.category_code));
    const items = flatSections(FILE_SECTIONS)
      .filter((s) => s.code && !s.optional && ozlukAllowed.has(s.code))
      .map((s) => ({ code: s.code!, label: s.label, ok: have.has(s.code!) }));
    return { items, done: items.filter((s) => s.ok).length };
  })();

  // Yıllık izin: işe girişten bu yana hak edilen / kullanılan / kalan (İzin Yönetimi ile aynı hesap) ve bu yılın kayıtları
  const leave = (() => {
    if (!show.izin) return null;
    const balance = balRes.data as LeaveBalanceLike | null;
    const records = (recRes.data ?? []) as LeaveRecord[];
    const deducted = records.filter((r) => leaveDeducts(r.leave_type)).reduce((s, r) => s + Number(r.days), 0);
    const numbers = balance
      ? leaveSummary(balance, deducted)
      : null;
    return {
      year,
      numbers,
      records: records.map((r) => ({ ...r, label: LEAVE_TYPE_LABELS[r.leave_type] ?? r.leave_type, deducts: leaveDeducts(r.leave_type) })),
      docs: byCat("yillik_izin"),
    };
  })();

  const back = personnelListQuery(sp);
  const facts: [string, string][] = [
    ["Görev", lastAssignment?.position ?? person.title ?? "—"],
    ["Hizmet", line ?? "—"],
    ["Proje", project?.name ?? "—"],
    ["Durum", active ? "Aktif" : "Ayrıldı"],
    ["İşe giriş", formatDate(person.hire_date)],
    ["Çalışma süresi", tenureLabel(person.hire_date) ?? "—"],
  ];

  return {
    id,
    backHref: `/personel${back}`,
    fullName: person.full_name,
    description: [lastAssignment?.position ?? person.title, line, project?.name].filter(Boolean).join(" · ") || null,
    facts,
    active: Boolean(active),
    account: acc.account,
    canManageAccount: acc.canManage,
    /** panel hesabı (özel yetkili proje kullanıcısı) ve verilebilecek yetkiler */
    panel: acc.panel,
    grantable: acc.grantable,
    loginUrl: PERSONNEL_LOGIN_URL,
    ozluk,
    leave,
    egitim: show.egitim ? byCat("egitim") : null,
    kiyafet: show.kiyafet ? byCat("kiyafet_ekipman") : null,
    savunma: show.savunma ? byCat("savunma", "ihtar") : null,
  };
}
export type PersonnelDetailData = Awaited<ReturnType<typeof loadPersonnelDetail>>;

/* ------------------------------------------------------------------ */
/* /personel/ozluk ve /personel/ozluk/[id] — Özlük Evrakları            */
/* ------------------------------------------------------------------ */
async function requireOzluk() {
  await requireModule("personel_ozluk");
  const user = await getCurrentUser();
  if (!user || !(canAnywhere(user, "personnel.files.read") || canAnywhere(user, "contracts.read"))) notFound();
}

/** Aktif personel listesi (Hizmet + Ad soyad filtresi); personele tıklayınca evrakları sırayla açılır (/personel/ozluk/[id]). */
export async function loadPersonnelFiles({ searchParams }: Ctx) {
  await requireOzluk();
  return loadPersonnelFileList(OZLUK_SCREEN, spRecord(searchParams), await getLineNames());
}

/** Bir personelin özlük evrakları, müşterinin istediği sırayla (iş sözleşmesi, İSG, kimlik, ikametgah, adli sicil, sağlık raporu, onam formları). */
export async function loadPersonnelFile({ params: [id], searchParams }: Ctx) {
  await requireOzluk();
  return loadPersonnelFileDetail(OZLUK_SCREEN, id, spRecord(searchParams), await getLineNames());
}

/* ------------------------------------------------------------------ */
/* /personel/izinler ve /personel/kiyafet                               */
/* ------------------------------------------------------------------ */
/** Yıllık İzinler: önce izin bakiyeleri güncellenir (syncLeaveBalances), sonra liste. */
export async function loadAnnualLeave({ searchParams }: Ctx) {
  await requireAccess("personel_izin", "leaves.read");
  return loadPersonnelDocs({ categories: ["yillik_izin"], leave: true, nameFilter: true, lineNames: await getLineNames(), searchParams: spRecord(searchParams) });
}

export async function loadUniform({ searchParams }: Ctx) {
  await requireAccess("personel_kiyafet", "uniform.read");
  return loadPersonnelDocs({ categories: ["kiyafet_ekipman"], nameFilter: true, lineNames: await getLineNames(), searchParams: spRecord(searchParams) });
}

/* ------------------------------------------------------------------ */
/* Taşınan eski adresler (yalnızca yönlendirme)                         */
/* ------------------------------------------------------------------ */
/** Sekme kalktı: tüm sözleşmeler Özlük Evrakları altında (1. sırada Personel İş Sözleşmesi). */
export async function loadContractsMoved({ searchParams }: Ctx): Promise<never> {
  const sp = spRecord(searchParams);
  redirect(typeof sp.hat === "string" && sp.hat ? `/personel/ozluk?hat=${encodeURIComponent(sp.hat)}` : "/personel/ozluk");
}

/** Bordrolar artık Personel altında değil, üst menüde ayrı sekme (Puantaj gibi). */
export async function loadPayrollMoved(): Promise<never> {
  redirect("/bordrolar");
}

/** Savunmalar ve İhtarlar artık üst menüde ayrı sekme. */
export async function loadDefensesMoved(): Promise<never> {
  redirect("/savunmalar");
}

/** personel ekranlarının loader'ları: anahtar = /api/v1/veri/<anahtar> (ör. "merkez/kullanicilar"). */
export const LOADERS: Record<string, Loader> = {
  // (sekme) grubunun layout'u: başlık + sekmeler (adreste karşılığı yok; Tüm Personel / Özlük / İzin / Kıyafet ekranlarının üstü)
  "personel/sekme": loadPersonnelSection,
  personel: loadPersonnelList,
  "personel/:id": loadPersonnelDetail,
  "personel/ozluk": loadPersonnelFiles,
  "personel/ozluk/:id": loadPersonnelFile,
  "personel/izinler": loadAnnualLeave,
  "personel/kiyafet": loadUniform,
  "personel/sozlesmeler": loadContractsMoved,
  "personel/bordrolar": loadPayrollMoved,
  "personel/savunmalar": loadDefensesMoved,
};
