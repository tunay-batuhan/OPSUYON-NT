import "server-only";
import { redirect } from "next/navigation";
import { getCurrentUser, hasPermission, requireStaff, requireUser } from "@/lib/auth";
import { getEnabledModules } from "@/lib/modules";
import { getAccessibleProjects, isUuid, str1 } from "@/lib/lookups";
import { pagingFrom } from "@/lib/paging";
import { createClient } from "@/lib/supabase/server";
import { LEAVE_TYPE_INFO, accruedAnnualLeave, legalAnnualLeaveDays } from "@/lib/leave-law";
import { syncLeaveBalances } from "@/lib/leave-balance";
import type { Loader } from "./types";
import { spRecord } from "./projeler-ortak";

/*
 * İzin Yönetimi (/izinler, /izinler/ekle, /izinler/tatiller). Eski panel: src/app/(app)/izinler/**.
 */

type Ctx = Parameters<Loader>[0];

/** Personelin bu yılki yıllık izin durumu (src/components/forms/leave-forms.tsx LeaveBalanceInfo ile aynı). */
export type LeaveBalanceInfo =
  | { year: number; total: number; used: number; left: number }
  | { year: number; legal: { days: number; reason: string }; accrued: { total: number; detail: string }; hasHireDate: boolean };

/** İzin Yönetimi bölümü: sabit başlık + sekmeler (yalnızca merkez + leaves.manage). Eski panel: izinler/layout.tsx */
export async function loadIzinlerKabuk() {
  const user = await getCurrentUser();
  const manage = Boolean(user && user.kind === "staff" && hasPermission(user, "leaves.manage"));
  return {
    tabs: manage ? [{ href: "/izinler", label: "İzin kayıtları", exact: true }, { href: "/izinler/ekle", label: "İzin evrakı ekle" }] : [],
  };
}
export type IzinlerKabukData = Awaited<ReturnType<typeof loadIzinlerKabuk>>;

export type LeaveRecordRow = {
  id: string; personnel_id: string; project_id: string | null; leave_type: string; start_date: string; end_date: string;
  return_date: string | null; days: number; note: string | null; document_id: string | null;
  personnel: { full_name: string } | null; projects: { name: string } | null;
};
export type LeaveBalanceRow = {
  id: string; personnel_id: string; entitled_days: number; carried_days: number; used_days: number; remaining_days: number;
  /** otomatik bakiyede devreden dökümü (önceki yıllarda hak edilen / kullanılan) */
  metadata: { prev?: { earned: number; used: number }; manual?: boolean } | null;
  personnel: { id: string; full_name: string; hire_date: string | null; personnel_assignments: { project_id: string; end_date: string | null; projects: { name: string } | null }[] } | null;
};

const DEDUCTING = LEAVE_TYPE_INFO.filter((t) => t.deducts).map((t) => t.code);
/** Bakiye listesinde sayfa başına personel */
export const B_SIZE = 20;

/** Kayıtlı izinler (tek satır, kalan süre, evrak) ve yıllık izin bakiyeleri. Eski panel: izinler/page.tsx */
export async function loadIzinler({ searchParams }: Ctx) {
  const user = await requireUser();
  if (user.kind === "customer" && !(await getEnabledModules()).has("izin_yonetimi")) redirect("/personel/izinler");
  // otomatik bakiyeler bugünkü kıdem / yaşa göre güncel olsun (yıldönümü, 50 yaş kuralı); elle düzeltilenlere dokunmaz
  await syncLeaveBalances();
  const sp = spRecord(searchParams);
  // Yıl aralığı (yil1–yil2; eski adreslerde tek "yil"). Kayıtlar aralıktaki tüm izinler; bakiye ve kalan izin
  // aralığın SON yılına göre gösterilir (devreden, önceki yılların kullanımını içerir).
  const thisYear = new Date().getFullYear();
  const yearOf = (v: string | undefined) => {
    const n = Number(v);
    return Number.isInteger(n) && n >= 2000 && n <= 2100 ? n : null;
  };
  const single = yearOf(str1(sp.yil));
  let fromYear = yearOf(str1(sp.yil1)) ?? single ?? thisYear;
  let year = yearOf(str1(sp.yil2)) ?? single ?? thisYear;
  if (fromYear > year) [fromYear, year] = [year, fromYear];
  const projectId = str1(sp.proje);
  const name = str1(sp.ad)?.replace(/[%_*,()]/g, "").trim() || undefined;
  const type = LEAVE_TYPE_INFO.some((t) => t.code === str1(sp.tur)) ? str1(sp.tur) : undefined;
  const evrak = str1(sp.evrak);
  // bakiye satırındaki "İzin kayıtları" bağlantısı: tek personelin kayıtları (ad yerine kimlikle)
  const personId = isUuid(str1(sp.personel)) ? str1(sp.personel) : undefined;
  const projects = await getAccessibleProjects();
  const manage = user.kind === "staff" && hasPermission(user, "leaves.manage");
  const { from, to } = pagingFrom(sp);
  // Bakiye listesi (personel listesi): kendi araması ve sayfalaması; üstteki filtreler de uygulanır
  const bSearch = str1(sp.bkisi)?.replace(/[%_*,()]/g, "").trim() || undefined;
  const bPage = pagingFrom(sp, B_SIZE, "bsayfa");

  const supabase = await createClient();
  // Ad filtresi yalnızca personel adına göre süzer; !inner olmadan ilişki boş kalır ama satır gelirdi.
  let rq = supabase
    .from("leave_records")
    .select(
      `id, personnel_id, project_id, leave_type, start_date, end_date, return_date, days, note, document_id, ${name ? "personnel!inner(full_name)" : "personnel(full_name)"}, projects(name)`,
      { count: "exact" },
    )
    .gte("start_date", `${fromYear}-01-01`).lte("start_date", `${year}-12-31`)
    .order("start_date", { ascending: false })
    .order("created_at", { ascending: false })
    .range(from, to);
  if (isUuid(projectId)) rq = rq.eq("project_id", projectId);
  if (personId) rq = rq.eq("personnel_id", personId);
  if (name) rq = rq.ilike("personnel.full_name", `%${name}%`);
  if (type) rq = rq.eq("leave_type", type);
  if (evrak === "var") rq = rq.not("document_id", "is", null);
  if (evrak === "yok") rq = rq.is("document_id", null);

  // Bakiyeler: ad (üst filtre + liste araması) ve proje veritabanında süzülür, ada göre sıralı, sayfalı
  let bq = supabase
    .from("leave_balances")
    .select(
      `id, personnel_id, entitled_days, carried_days, used_days, remaining_days, metadata, personnel!inner(id, full_name, hire_date, ${isUuid(projectId) ? "personnel_assignments!inner" : "personnel_assignments"}(project_id, end_date, projects(name)))`,
      { count: "exact" },
    )
    .eq("year", year)
    .order("personnel(full_name)", { ascending: true })
    .range(bPage.from, bPage.to);
  if (personId) bq = bq.eq("personnel_id", personId);
  if (name) bq = bq.ilike("personnel.full_name", `%${name}%`);
  if (bSearch) bq = bq.ilike("personnel.full_name", `%${bSearch}%`);
  if (isUuid(projectId)) bq = bq.eq("personnel.personnel_assignments.project_id", projectId);

  const [{ data: recs, count }, { data: bals, count: bCount }] = await Promise.all([rq, bq]);
  const records = (recs ?? []) as unknown as LeaveRecordRow[];
  const total = count ?? 0;
  const balances = (bals ?? []) as unknown as LeaveBalanceRow[];
  const bTotal = bCount ?? 0;

  // Kalan izin, kişinin o yılki TÜM bakiyeden düşen izinleriyle hesaplanır (filtre ve sayfadan bağımsız);
  // yalnızca ekrandaki kişiler (kayıt satırları + bakiye sayfası) için okunur
  const ids = [...new Set([...records.map((r) => r.personnel_id), ...balances.map((b) => b.personnel_id)])];
  const [{ data: used }, { data: recBals }] = ids.length
    ? await Promise.all([
        supabase
          .from("leave_records")
          .select("personnel_id, days")
          .in("leave_type", DEDUCTING)
          .in("personnel_id", ids)
          .gte("start_date", `${year}-01-01`).lte("start_date", `${year}-12-31`)
          .limit(5000),
        supabase.from("leave_balances").select("personnel_id, remaining_days").eq("year", year).in("personnel_id", ids),
      ])
    : [{ data: [] }, { data: [] }];

  // Kalan yıllık izin = bakiye (hak + devreden − önceden kullanılan) − bu yıl kaydedilmiş, bakiyeden düşen izin günleri
  const usedByRecords: Record<string, number> = {};
  ((used ?? []) as { personnel_id: string; days: number }[]).forEach((r) => (usedByRecords[r.personnel_id] = (usedByRecords[r.personnel_id] ?? 0) + Number(r.days)));
  const remainingOf = new Map(((recBals ?? []) as { personnel_id: string; remaining_days: number }[]).map((b) => [b.personnel_id, Number(b.remaining_days)]));
  /** kişi → kalan yıllık izin (bakiye yoksa null) */
  const remaining: Record<string, number | null> = {};
  for (const id of ids) {
    const r = remainingOf.get(id);
    remaining[id] = r === undefined ? null : r - (usedByRecords[id] ?? 0);
  }

  // Bakiye tablosu toplamları: işe girişten (ya da elle girilen ilk bakiyeden) bu yana hak edilen ve kullanılan
  //   toplam hak = önceki yıllarda hak edilen + bu yılın hakkı; kullanılan = önceki yıllarda + bu yıl kullanılan;
  //   kalan = toplam hak − kullanılan (= hak edilen + devreden − bu yıl kullanılan)
  const totals: Record<string, { earned: number; earnedThis: number; earnedPrev: number; used: number; usedThis: number; usedPrev: number; fromYear: number }> = {};
  for (const b of balances) {
    const prev = b.metadata?.prev;
    const earnedThis = Number(b.entitled_days);
    const usedThis = Number(b.used_days) + (usedByRecords[b.personnel_id] ?? 0);
    // otomatik bakiyede döküm metadata.prev'de; elle girilende devreden "önceki yıllardan kalan" sayılır
    const earnedPrev = prev ? prev.earned : Number(b.carried_days);
    const usedPrev = prev ? prev.used : 0;
    const hire = b.personnel?.hire_date ? Number(b.personnel.hire_date.slice(0, 4)) : year;
    totals[b.id] = {
      earned: Math.round((earnedPrev + earnedThis) * 10) / 10,
      earnedThis,
      earnedPrev,
      used: Math.round((usedPrev + usedThis) * 10) / 10,
      usedThis,
      usedPrev,
      fromYear: Math.min(hire, year),
    };
  }

  // Bakiye aramasının formu, adresteki diğer seçimleri (üst filtreler, kayıt sayfası) korur
  const keep = Object.entries(sp).filter(([k, v]) => typeof v === "string" && v !== "" && k !== "bkisi" && k !== "bsayfa") as [string, string][];

  return {
    year,
    /** aralığın ilk yılı (tek yıl seçiliyse year ile aynı) */
    fromYear,
    projectId: projectId ?? null,
    name: name ?? null,
    type: type ?? null,
    evrak: evrak ?? null,
    /** tek personele süzüldüyse adı (başlıkta "… — tümünü göster") */
    personName: personId ? (records[0]?.personnel?.full_name ?? balances[0]?.personnel?.full_name ?? "Seçili personel") : null,
    projects: projects.map((p) => ({ value: p.id, label: p.name })),
    manage,
    records,
    total,
    balances,
    bTotal,
    bSearch: bSearch ?? null,
    usedByRecords,
    remaining,
    /** bakiye satırı (id) → toplam hak / kullanılan dökümü ve izin kayıtları bağlantısının ilk yılı */
    totals,
    keep,
  };
}
export type IzinlerData = Awaited<ReturnType<typeof loadIzinler>>;

type AssignmentRow = {
  project_id: string;
  personnel: { id: string; full_name: string; hire_date: string | null } | null;
  projects: { name: string } | null;
};
type BalanceRow = { personnel_id: string; entitled_days: number; carried_days: number; used_days: number; remaining_days: number };

/** İzin kaydı + imzalı izin evrakı formu: personel seçenekleri ve bu yılın kalan izinleri. Eski panel: izinler/ekle/page.tsx */
export async function loadIzinEkle() {
  await requireStaff("leaves.manage");
  await syncLeaveBalances(); // yıldönümü / yaş değişimiyle artan haklar güncel olsun
  const supabase = await createClient();
  const year = new Date().getFullYear();
  const [{ data }, { data: bal }, { data: births }, { data: recs }] = await Promise.all([
    supabase
      .from("personnel_assignments")
      .select("project_id, personnel(id, full_name, hire_date), projects(name)")
      .is("end_date", null)
      .limit(2000),
    supabase.from("leave_balances").select("personnel_id, entitled_days, carried_days, used_days, remaining_days").eq("year", year).limit(5000),
    supabase.from("personnel_personal").select("personnel_id, birth_date").not("birth_date", "is", null).limit(5000),
    supabase.from("leave_records").select("personnel_id, days").in("leave_type", DEDUCTING).gte("start_date", `${year}-01-01`).lte("start_date", `${year}-12-31`).limit(20000),
  ]);

  const rows = ((data ?? []) as unknown as AssignmentRow[]).filter((a) => a.personnel);
  const people = rows
    .map((a) => ({ value: `${a.personnel!.id}|${a.project_id}`, label: `${a.personnel!.full_name} — ${a.projects?.name ?? ""}` }))
    .sort((a, b) => a.label.localeCompare(b.label, "tr"));

  // Kalan yıllık izin: bakiye satırı (hak + devreden − kullanılan) − bu yıl kaydedilen yıllık izinler (diğer ekranlarla aynı hesap)
  const byId = new Map(((bal ?? []) as BalanceRow[]).map((b) => [b.personnel_id, b]));
  const usedByRecords = new Map<string, number>();
  for (const r of recs ?? []) usedByRecords.set(r.personnel_id as string, (usedByRecords.get(r.personnel_id as string) ?? 0) + Number(r.days));
  const birthOf = new Map(((births ?? []) as { personnel_id: string; birth_date: string }[]).map((b) => [b.personnel_id, b.birth_date]));
  const balances: Record<string, LeaveBalanceInfo> = {};
  for (const a of rows) {
    const p = a.personnel!;
    const b = byId.get(p.id);
    const rec = usedByRecords.get(p.id) ?? 0;
    balances[p.id] = b
      ? { year, total: Number(b.entitled_days) + Number(b.carried_days), used: Number(b.used_days) + rec, left: Number(b.remaining_days) - rec }
      : {
          year,
          legal: legalAnnualLeaveDays(p.hire_date, birthOf.get(p.id) ?? null),
          accrued: accruedAnnualLeave(p.hire_date, birthOf.get(p.id) ?? null),
          hasHireDate: Boolean(p.hire_date),
        };
  }
  return { people, balances };
}
export type IzinEkleData = Awaited<ReturnType<typeof loadIzinEkle>>;

/** Resmi tatiller ekranı kaldırıldı (19 Kasım, müşteri isteği). Eski bağlantı İzin Yönetimi'ne döner. Eski panel: izinler/tatiller/page.tsx */
export async function loadTatiller(): Promise<never> {
  redirect("/izinler");
}

/** operasyon › izinler loader'ları (operasyon.ts birleştirir). */
export const LOADERS: Record<string, Loader> = {
  "izinler-kabuk": () => loadIzinlerKabuk(),
  izinler: (ctx) => loadIzinler(ctx),
  "izinler/ekle": () => loadIzinEkle(),
  "izinler/tatiller": () => loadTatiller(),
};
