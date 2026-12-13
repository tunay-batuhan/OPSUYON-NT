import "server-only";
import { notFound, redirect } from "next/navigation";
import { after } from "next/server";
import { yearOptions, type FilterField } from "@/components/filter-bar";
import type { TabItem } from "@/components/tabs";
import { canAnywhere, hasPermission, requireStaff, requireSuperAdmin } from "@/lib/auth";
import { BRAND } from "@/lib/brand";
import { MONTHS, formatDate, formatDateTime, isoDayFromNow } from "@/lib/format";
import { getAllServiceLines, getServiceLines } from "@/lib/lines";
import { isUuid, str1 } from "@/lib/lookups";
import { isRangeError, pageCount, pageHref, pagingFrom, totalOf } from "@/lib/paging";
import { CONTACT_STATUS, CONTACT_TOPICS, isContactStatus, isContactTopic } from "@/lib/schemas-contact";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { fold } from "@/lib/text";
import type { AuditLog, Organization, Project } from "@/lib/types";
import type { ContactMessage } from "@/app/(app)/merkez/iletisim-talepleri/shared";
import { likeTerm, spRecord, type Ctx } from "./merkez-ortak";

/* ───────────────────────── Ana sayfa (/merkez) ───────────────────────── */

/** Merkez ana sayfası: başlangıç adımları ve "Müşteriler nasıl giriş yapar?" kartı. Pano (Dashboard) kendi verisini çeker. */
export async function loadMerkezAna({ searchParams }: Ctx) {
  const user = await requireStaff();
  const sp = spRecord(searchParams);
  const supabase = await createClient();
  const head = { count: "exact", head: true } as const;

  const [orgs, projects, customers, personnel] = await Promise.all([
    supabase.from("organizations").select("id", head),
    supabase.from("projects").select("id", head),
    supabase.from("profiles").select("id", head).eq("kind", "customer"),
    supabase.from("personnel").select("id", head),
  ]);

  const steps = [
    { n: 1, title: "Firma ekle", text: "Hizmet verdiğiniz müşteri firmayı tanımlayın.", href: "/merkez/firmalar/ekle", done: (orgs.count ?? 0) > 0, perm: "organizations.manage" },
    { n: 2, title: "Proje oluştur", text: "Firmaya bağlı proje açın, hizmet alanını seçin.", href: "/merkez/projeler/ekle", done: (projects.count ?? 0) > 0, perm: "projects.manage" },
    { n: 3, title: "Müşteri hesabı aç", text: "Kullanıcı adı ve parola üretip müşteriye iletin.", href: "/merkez/kullanicilar/musteri-ekle", done: (customers.count ?? 0) > 0, perm: "users.manage" },
    { n: 4, title: "Personel ekle", text: "Personeli havuza ekleyip projelere atayın.", href: "/merkez/personel/ekle", done: (personnel.count ?? 0) > 0, perm: "personnel.manage" },
  ].filter((s) => hasPermission(user, s.perm));
  const allDone = steps.every((s) => s.done);

  return {
    /** Pano bileşeni (Dashboard) için oturumdaki kullanıcı. */
    user,
    noAccess: sp.yetki === "yok",
    steps,
    allDone,
    canManageUsers: canAnywhere(user, "users.manage"),
  };
}
export type MerkezAna = Awaited<ReturnType<typeof loadMerkezAna>>;

/* ───────────────────────── Eski adres: /merkez/moduller ───────────────────────── */

/** Eski adres: Müşteri modülleri artık Roller ve yetkiler › Müşteri ekranları sekmesinde. */
export async function loadModuller(): Promise<never> {
  redirect("/merkez/yetkiler/musteri-ekranlari");
}

/* ───────────────────────── İletişim talepleri ───────────────────────── */

const CONTACT_PATH = "/merkez/iletisim-talepleri";
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Web sitesindeki iletişim formundan gelen mesajlar (contact_messages). Tabloya anonim/oturumlu erişim yoktur;
 * okuma servis anahtarıyla, YALNIZCA Süper Yönetici olduğu doğrulandıktan sonra yapılır.
 */
export async function loadIletisimTalepleri({ searchParams }: Ctx) {
  await requireSuperAdmin();
  // pg_cron yoksa yedek: saklama süresi dolanları yanıt gittikten sonra temizle
  after(async () => {
    await createAdminClient().rpc("purge_old_contact_messages");
  });

  const sp = spRecord(searchParams);
  const durumRaw = str1(sp.durum);
  const durum = isContactStatus(durumRaw) ? durumRaw : undefined;
  const konuRaw = str1(sp.konu);
  const konu = isContactTopic(konuRaw) ? konuRaw : undefined;
  const ara = (str1(sp.ara) ?? "").trim().slice(0, 60);
  const term = likeTerm(ara);
  const paging = pagingFrom(sp);

  const admin = createAdminClient();
  let q = admin
    .from("contact_messages")
    .select("id, full_name, company, email, phone, topic, message, status, created_at, updated_at, handled_at", { count: "exact" })
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(paging.from, paging.to);
  if (durum) q = q.eq("status", durum);
  if (konu) q = q.eq("topic", konu);
  if (term) q = q.or([`full_name.ilike.%${term}%`, `email.ilike.%${term}%`, `company.ilike.%${term}%`].join(","));
  const res = await q;
  const { data } = res;
  const rows = (data ?? []) as ContactMessage[];
  const total = totalOf(res);
  if (paging.page > 1 && rows.length === 0) redirect(pageHref(CONTACT_PATH, sp, total ? pageCount(total) : 1));

  const { count: newCount } = await admin.from("contact_messages").select("id", { count: "exact", head: true }).eq("status", "yeni");

  const fields: FilterField[] = [
    { name: "durum", label: "Durum", value: durum, all: "Tümü", options: Object.entries(CONTACT_STATUS).map(([value, label]) => ({ value, label })) },
    { name: "konu", label: "Konu", value: konu, all: "Tümü", options: Object.entries(CONTACT_TOPICS).map(([value, label]) => ({ value, label })) },
    { name: "ara", label: "Gönderen", kind: "text", value: ara, placeholder: "Ad, e-posta veya firma…" },
  ];
  const filtered = Boolean(durum || konu || term);

  return { rows, total, newCount: newCount ?? 0, fields, filtered };
}
export type IletisimTalepleri = Awaited<ReturnType<typeof loadIletisimTalepleri>>;

/** Tek iletişim mesajı: gönderen, durum değiştiren kişi, e-posta ile yanıt (mailto) ve arama (tel) bağlantıları. */
export async function loadIletisimTalebi({ params }: Ctx) {
  await requireSuperAdmin();
  const [id] = params;
  if (!UUID_RE.test(id)) notFound();

  const admin = createAdminClient();
  const { data } = await admin
    .from("contact_messages")
    .select("id, full_name, company, email, phone, topic, message, status, created_at, updated_at, handled_at, handled_by")
    .eq("id", id)
    .maybeSingle();
  if (!data) notFound();
  const m = data as ContactMessage;
  const { data: handler } = m.handled_by
    ? await admin.from("profiles").select("full_name").eq("id", m.handled_by).maybeSingle()
    : { data: null };

  const topic = CONTACT_TOPICS[m.topic] ?? m.topic;
  const quoted = m.message.split("\n").map((l) => `> ${l}`).join("\n");
  const reply = `mailto:${m.email}?subject=${encodeURIComponent(`${BRAND} — ${topic} talebiniz`)}&body=${encodeURIComponent(
    `Merhaba ${m.full_name},\n\n\n\n---\n${formatDateTime(m.created_at)} tarihli mesajınız:\n${quoted}`,
  )}`;
  const tel = m.phone ? `tel:${m.phone.replace(/[^\d+]/g, "")}` : null;

  return { m, handlerName: (handler?.full_name as string | null | undefined) ?? null, topic, reply, tel };
}
export type IletisimTalebi = Awaited<ReturnType<typeof loadIletisimTalebi>>;

/* ───────────────────────── İşlem geçmişi ───────────────────────── */

const AUDIT_PATH = "/merkez/islem-gecmisi";

/** İşlem geçmişi tutulan tablolar (app.audit_row tetikleyicisi bağlı olanlar). */
const tableNames: Record<string, string> = {
  organizations: "Firma",
  projects: "Proje",
  profiles: "Kullanıcı",
  project_members: "Proje erişimi",
  member_permission_overrides: "İzin istisnası (müşteri)",
  staff_permission_overrides: "İzin istisnası (merkez)",
  personnel: "Personel",
  personnel_assignments: "Personel ataması",
  documents: "Belge",
  leave_records: "İzin kaydı",
  ledger_statements: "Cari hesap ekstresi",
  firm_ledger_entries: "Cari hareket (fatura / tahsilat)",
  invoices: "Fatura",
  payments: "Ödeme",
  app_modules: "Müşteri modülü",
  patrol_points: "Devriye noktası",
  form_templates: "Form şablonu",
  work_tasks: "Görev (İş Planlama)",
  visitor_logs: "Ziyaretçi / kargo kaydı",
  pay_rates: "Ücret tanımı",
  pay_advances: "Avans",
  payroll_runs: "Maaş dönemi (bordro)",
  offers: "Teklif",
};
export const auditActionLabel = { INSERT: "Eklendi", UPDATE: "Güncellendi", DELETE: "Silindi" } as const;

type AuditRow = AuditLog & { old_data: Record<string, unknown> | null; new_data: Record<string, unknown> | null; actor_note?: string | null };
type Actor = { id: string; full_name: string; username: string; kind: "staff" | "customer" | "personnel"; organizations: { name: string } | null };

/** Kaydın okunur adı: ad / başlık / ad soyad… (silinen kayıtta eski veriden). */
function recordLabel(l: AuditRow): string | null {
  const d = l.new_data ?? l.old_data;
  if (!d) return null;
  for (const k of ["name", "title", "full_name", "invoice_no", "file_name", "username", "code"]) {
    const v = d[k];
    if (typeof v === "string" && v.trim()) return v;
  }
  return null;
}

const pad = (n: number) => String(n).padStart(2, "0");

/** Alan adlarının okunur karşılığı; listede olmayanlar alt çizgisiz gösterilir. */
const fieldLabels: Record<string, string> = {
  name: "Ad", title: "Başlık", full_name: "Ad soyad", first_name: "Ad", last_name: "Soyad", username: "Kullanıcı adı", email: "E-posta", phone: "Telefon",
  status: "Durum", is_active: "Aktif", customer_visible: "Müşteri görebilir", enabled: "Açık", description: "Açıklama", address: "Adres", code: "Kod",
  category_code: "Kategori", file_name: "Dosya", period_year: "Yıl", period_month: "Ay", start_date: "Başlangıç", end_date: "Bitiş", hire_date: "İşe giriş",
  termination_date: "İşten çıkış", service_line: "Hizmet alanı", role_id: "Rol", project_id: "Proje", organization_id: "Firma", personnel_id: "Personel",
  leave_type: "İzin türü", days: "Gün", amount: "Tutar", due_date: "Vade", paid_at: "Ödeme tarihi", invoice_no: "Fatura no", note: "Not", notes: "Not",
  sort_order: "Sıra", lat: "Enlem", lng: "Boylam", national_id: "TC kimlik", iban: "IBAN", birth_date: "Doğum tarihi", metadata: "Ek bilgi",
  last_login_at: "Son giriş", restricted: "Kısıtlı", kind: "Tür", staff_role_id: "Merkez rolü", must_change_password: "Parola değiştirmeli",
};
/** Gösterilmeyen alanlar: kimlikler, zaman damgaları, depolama yolu gibi okuyucuya bir şey söylemeyenler. */
const hiddenFields = new Set(["id", "created_at", "updated_at", "uploaded_by", "created_by", "storage_path", "storage_bucket", "size_bytes", "mime_type", "search", "password_hash"]);
const statusLabels: Record<string, string> = { active: "Aktif", passive: "Pasif", paused: "Duraklatıldı", closed: "Pasif", terminated: "Ayrıldı", suspended: "Askıda", archived: "Arşiv", restricted: "Kısıtlı" };

function fmtValue(k: string, v: unknown): string {
  if (v === null || v === undefined || v === "") return "—";
  if (typeof v === "boolean") return v ? "Evet" : "Hayır";
  if (k === "status" && typeof v === "string") return statusLabels[v] ?? v;
  if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v)) return formatDate(v);
  if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}T/.test(v)) return formatDateTime(v);
  if (typeof v === "string" && /^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(v)) return v.slice(0, 8);
  if (typeof v === "object") return JSON.stringify(v).slice(0, 80);
  const s = String(v);
  return s.length > 80 ? s.slice(0, 79) + "…" : s;
}
const fieldLabel = (k: string) => fieldLabels[k] ?? k.replace(/_/g, " ");

export type AuditChange = { label: string; from?: string; to: string };

/**
 * Kaydın ne olduğunu / nesinin değiştiğini özetler:
 *   Eklendi → kaydın anlamlı alanları; Güncellendi → yalnızca değişen alanlar (eski → yeni); Silindi → silinen kaydın alanları.
 */
function describe(l: AuditRow): AuditChange[] {
  const o = l.old_data ?? {};
  const n = l.new_data ?? {};
  if (l.action === "UPDATE") {
    return Object.keys({ ...o, ...n })
      .filter((k) => !hiddenFields.has(k) && JSON.stringify(o[k]) !== JSON.stringify(n[k]))
      .map((k) => ({ label: fieldLabel(k), from: fmtValue(k, o[k]), to: fmtValue(k, n[k]) }));
  }
  const d = l.action === "INSERT" ? n : o;
  return Object.keys(d)
    .filter((k) => !hiddenFields.has(k) && d[k] !== null && d[k] !== "" && !(typeof d[k] === "object" && d[k] !== null && Object.keys(d[k] as object).length === 0))
    .map((k) => ({ label: fieldLabel(k), to: fmtValue(k, d[k]) }));
}

/** İşlem geçmişi: filtreli, sayfalı; her satırda işlemi yapan kişi, kayıt adı ve değişen alanlar hazır gelir. */
export async function loadIslemGecmisi({ searchParams }: Ctx) {
  await requireStaff("audit.read");
  // pg_cron yoksa yedek: 1 aydan eski kayıtları sayfa yanıtı gittikten sonra temizle
  after(async () => {
    await createAdminClient().rpc("purge_old_audit_logs");
  });
  const sp = spRecord(searchParams);
  const tabloRaw = str1(sp.tablo);
  const tablo = tabloRaw && Object.hasOwn(tableNames, tabloRaw) ? tabloRaw : undefined;
  const islemRaw = str1(sp.islem);
  const islem = islemRaw && Object.hasOwn(auditActionLabel, islemRaw) ? islemRaw : undefined;
  const kisi = (str1(sp.kisi) ?? "").trim();
  const kisiTerm = likeTerm(kisi);
  const monthNum = Number(str1(sp.ay));
  const month = Number.isInteger(monthNum) && monthNum >= 1 && monthNum <= 12 ? monthNum : undefined;
  const yearNum = Number(str1(sp.yil));
  // Yalnızca ay seçildiyse içinde bulunulan yıl esas alınır (Yıl kutusunda da o yıl görünür)
  const year = Number.isInteger(yearNum) && yearNum >= 2000 && yearNum <= 2100 ? yearNum : month ? new Date().getFullYear() : undefined;
  const paging = pagingFrom(sp);
  const supabase = await createClient();

  // Kişi araması: ad soyad, kullanıcı adı veya firma adına uyan hesaplar; "Sistem" yazılırsa otomatik işlemler,
  // "devriye" gibi bir not yazılırsa hesapsız işlemler (ör. devriye okutması: personel adı)
  let actorIdsFilter: string[] | null = null;
  const systemToo = Boolean(kisiTerm) && "sistem".startsWith(fold(kisiTerm));
  if (kisiTerm) {
    const { data: orgs } = await supabase.from("organizations").select("id").ilike("name", `%${kisiTerm}%`).limit(50);
    const orgIds = (orgs ?? []).map((o) => o.id as string);
    const { data: matched } = await supabase
      .from("profiles")
      .select("id")
      .or([`full_name.ilike.%${kisiTerm}%`, `username.ilike.%${kisiTerm}%`, ...(orgIds.length ? [`organization_id.in.(${orgIds.join(",")})`] : [])].join(","))
      .limit(500);
    actorIdsFilter = (matched ?? []).map((m) => m.id as string);
  }

  // actor_note sütunu 20261109000300 migration'ıyla gelir; henüz çalıştırılmadıysa sayfa onsuz da açılsın
  const query = (withNote: boolean) => {
    let q = supabase
      .from("audit_logs")
      .select(`id, at, actor_id, action, table_name, record_id, old_data, new_data${withNote ? ", actor_note" : ""}`, { count: "exact" })
      .order("at", { ascending: false })
      .order("id", { ascending: false })
      .range(paging.from, paging.to);
    if (tablo) q = q.eq("table_name", tablo);
    if (islem) q = q.eq("action", islem);
    if (actorIdsFilter) {
      const parts = [
        actorIdsFilter.length ? `actor_id.in.(${actorIdsFilter.join(",")})` : null,
        systemToo ? "actor_id.is.null" : null,
        withNote ? `actor_note.ilike.%${kisiTerm}%` : null,
      ].filter(Boolean);
      q = q.or(parts.join(","));
    }
    if (year) {
      // Türkiye saati (UTC+3) ile ay / yıl sınırları
      const start = month ? `${year}-${pad(month)}-01` : `${year}-01-01`;
      const end = month ? (month === 12 ? `${year + 1}-01-01` : `${year}-${pad(month + 1)}-01`) : `${year + 1}-01-01`;
      q = q.gte("at", `${start}T00:00:00+03:00`).lt("at", `${end}T00:00:00+03:00`);
    }
    return q;
  };
  let res = await query(true);
  if (res.error && !isRangeError(res.error)) res = await query(false);
  const logs = (res.data ?? []) as unknown as AuditRow[];
  const total = totalOf(res);
  if (paging.page > 1 && logs.length === 0) redirect(pageHref(AUDIT_PATH, sp, total ? pageCount(total) : 1));

  const actorIds = [...new Set(logs.map((l) => l.actor_id).filter(Boolean))] as string[];
  const { data: actors } = actorIds.length ? await supabase.from("profiles").select("id, full_name, username, kind, organizations(name)").in("id", actorIds) : { data: [] };
  const people = new Map(((actors ?? []) as unknown as Actor[]).map((a) => [a.id, a]));

  const fields: FilterField[] = [
    {
      name: "tablo", label: "Kayıt türü", value: tablo, all: "Tümü",
      options: Object.entries(tableNames).map(([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label, "tr")),
    },
    { name: "islem", label: "İşlem", value: islem, all: "Tümü", options: Object.entries(auditActionLabel).map(([value, label]) => ({ value, label })) },
    { name: "kisi", label: "Kişi", kind: "text", value: kisi, placeholder: "Ad, kullanıcı adı veya firma…" },
    { name: "ay", label: "Ay", value: month ? String(month) : undefined, all: "Tümü", options: MONTHS.map((m, i) => ({ value: String(i + 1), label: m })) },
    { name: "yil", label: "Yıl", value: year ? String(year) : undefined, all: "Tümü", options: yearOptions() },
  ];
  const filtered = Boolean(tablo || islem || kisiTerm || year);

  return {
    // satır: kayıt alanları + işlemi yapan hesap (who), kaydın okunur adı (name), kayıt türü adı, değişen alanlar
    logs: logs.map((l) => ({
      id: l.id,
      at: l.at,
      actor_id: l.actor_id,
      actor_note: l.actor_note ?? null,
      action: l.action,
      table_name: l.table_name,
      tableLabel: tableNames[l.table_name] ?? l.table_name,
      record_id: l.record_id,
      who: (l.actor_id ? people.get(l.actor_id) : undefined) ?? null,
      name: recordLabel(l),
      changes: describe(l),
    })),
    total,
    fields,
    filtered,
  };
}
export type IslemGecmisi = Awaited<ReturnType<typeof loadIslemGecmisi>>;

/* ───────────────────────── Projeler (merkez listesi) ───────────────────────── */

const PROJECTS_PATH = "/merkez/projeler";
/** URL'deki durum → veritabanı durumu ("tumu" = filtre yok; varsayılan "aktif": sayfa açılınca aktif projeler gelir). */
const PROJECT_STATUS = { aktif: "active", duraklatildi: "paused", pasif: "closed" } as const;
const PROJECT_DURUM = ["tumu", "aktif", "duraklatildi", "pasif"] as const;

type ProjectRow = Pick<Project, "id" | "name" | "code" | "service_line" | "status" | "end_date" | "organizations">;

/** Projeler bölümü (layout): erişim denetimi ve alt sekmeler (Proje listesi / Proje ekle). */
export async function loadProjelerDuzen() {
  const user = await requireStaff("projects.read");
  const tabs: TabItem[] = [{ href: "/merkez/projeler", label: "Proje listesi", exact: true }];
  if (hasPermission(user, "projects.manage")) tabs.push({ href: "/merkez/projeler/ekle", label: "Proje ekle" });
  return { tabs };
}
export type ProjelerDuzen = Awaited<ReturnType<typeof loadProjelerDuzen>>;

/** Proje listesi: filtreler, sayfalı liste (her satırda hizmet alanı bilgisi). */
export async function loadProjeler({ searchParams }: Ctx) {
  const sp = spRecord(searchParams);
  // Firmalar sayfasındaki "+ Proje" bağlantısı (?firma=ID) ekleme sekmesine gider
  const firma = str1(sp.firma);
  if (firma) redirect(`${PROJECTS_PATH}/ekle?firma=${encodeURIComponent(firma)}`);
  await requireStaff("projects.read");

  const musteri = str1(sp.musteri);
  const hat = str1(sp.hat); // dashboard kartları ?hat= ile gelir
  const durum = PROJECT_DURUM.find((d) => d === sp.durum) ?? "aktif";
  const bitis = str1(sp.bitis);
  const ad = (str1(sp.ad) ?? "").trim().slice(0, 60);
  const { from, to } = pagingFrom(sp);

  const supabase = await createClient();
  let q = supabase
    .from("projects")
    .select("id, name, code, service_line, status, end_date, organizations(id, name)", { count: "exact" });
  if (isUuid(musteri)) q = q.eq("organization_id", musteri);
  if (hat) q = q.eq("service_line", hat);
  if (durum !== "tumu") q = q.eq("status", PROJECT_STATUS[durum]);
  if (bitis === "yaklasan") q = q.gte("end_date", isoDayFromNow(0)).lte("end_date", isoDayFromNow(60));
  else if (bitis === "gecti") q = q.lt("end_date", isoDayFromNow(0));
  else if (bitis === "yok") q = q.is("end_date", null);
  if (ad) q = q.ilike("name", `%${ad.replace(/[%_*\\]/g, "")}%`);

  const [lines, { data: usage }, { data: orgs }, { data, count }] = await Promise.all([
    getAllServiceLines(),
    // filtre seçenekleri: projesi olan firmalar ve pasif hatlar
    supabase.from("projects").select("organization_id, service_line").limit(5000),
    supabase.from("organizations").select("id, name").order("name"),
    q.order("status").order("created_at", { ascending: false }).range(from, to),
  ]);
  const usedLines = new Set((usage ?? []).map((u) => u.service_line as string));
  const usedOrgs = new Set((usage ?? []).map((u) => u.organization_id as string));
  const lineByCode = new Map(lines.map((l) => [l.code, l]));
  const list = (data ?? []) as unknown as ProjectRow[];
  const filtered = Boolean(musteri || hat || bitis || ad) || durum !== "aktif";

  const fields: FilterField[] = [
    {
      name: "musteri", label: "Firma", value: musteri, all: "Tümü",
      options: (orgs ?? []).filter((o) => usedOrgs.has(o.id as string)).map((o) => ({ value: o.id as string, label: o.name as string })),
    },
    {
      name: "hat", label: "Hizmet alanı", value: hat, all: "Tümü",
      // aktif hatlar + projesi olan pasif hatlar (ör. eski Kurumsal Tedarik projeleri)
      options: lines
        .filter((l) => l.is_active || usedLines.has(l.code))
        .map((l) => ({ value: l.code, label: l.is_active ? l.name : `${l.name} (pasif)` })),
    },
    {
      name: "durum", label: "Durum", value: durum,
      options: [
        { value: "tumu", label: "Tümü" },
        { value: "aktif", label: "Aktif" },
        { value: "duraklatildi", label: "Duraklatıldı" },
        { value: "pasif", label: "Pasif" },
      ],
    },
    {
      name: "bitis", label: "Bitiş", value: bitis, all: "Tümü",
      options: [
        { value: "yaklasan", label: "60 gün içinde bitecek" },
        { value: "gecti", label: "Süresi dolmuş" },
        { value: "yok", label: "Bitiş tarihi yok" },
      ],
    },
    { name: "ad", label: "Proje adı", kind: "text", value: ad, placeholder: "Proje adı ara…" },
  ];

  return {
    list: list.map((p) => {
      const line = lineByCode.get(p.service_line);
      return { ...p, line: line ? { name: line.name, is_active: line.is_active } : null };
    }),
    total: count ?? 0,
    fields,
    filtered,
  };
}
export type Projeler = Awaited<ReturnType<typeof loadProjeler>>;

/** Proje ekle formu: aktif firmalar, aktif hizmet alanları, ?firma= ile seçili gelen firma. */
export async function loadProjeEkle({ searchParams }: Ctx) {
  await requireStaff("projects.manage");
  const defaultOrg = str1(spRecord(searchParams).firma) ?? "";
  const supabase = await createClient();
  // Yalnızca aktif hizmet alanları: pasif hatta (ör. Kurumsal Tedarik) yeni proje açılamaz
  const [lines, { data: orgs }] = await Promise.all([
    getServiceLines(),
    supabase.from("organizations").select("id, name").eq("status", "active").order("name"),
  ]);
  return {
    lineNames: lines.map((l) => l.name),
    orgs: ((orgs ?? []) as Pick<Organization, "id" | "name">[]).map((o) => ({ value: o.id, label: o.name })),
    lines: lines.map((l) => ({ value: l.code, label: l.name })),
    defaultOrg,
  };
}
export type ProjeEkle = Awaited<ReturnType<typeof loadProjeEkle>>;
