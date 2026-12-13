import "server-only";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import QRCode from "qrcode";
import type { FilterField } from "@/components/filter-bar";
import { getCurrentUser, requireStaff } from "@/lib/auth";
import { getEnabledModules, requireAccess, requireModule } from "@/lib/modules";
import { getAccessibleProjects, isUuid, str1 } from "@/lib/lookups";
import { sectionPages } from "@/lib/menu";
import { isRangeError, pageCount, pageHref, pagingFrom, totalOf } from "@/lib/paging";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { assembleTour, asTours, fetchAll, scannerNames, scansOfTours, toursQuery, type TourFilter, type TourScanRaw } from "@/lib/patrol-report";
import {
  PATROL_KEEP_DAYS, TOUR_COLUMNS, TOUR_STATUS, checkpointStats, dayRange, fmtDay, fmtDayLong, istanbulDay, isTourStatus,
  patrolScanUrl, tourStatus, type TourReportTour, type TourStatus,
} from "@/lib/patrol";
import { PATROL_LINES } from "@/app/(app)/devriye/(sekme)/noktalar/lines";
import type { Loader } from "./types";
import { spRecord } from "./projeler-ortak";

type Ctx = Parameters<Loader>[0];

/*
 * Devriye Sistemi: Devriye Kayıtları (rapor), Noktalar ve PIN (proje listesi + proje ekranı), QR etiketleri (yazdır).
 * Eski panel: src/app/(app)/devriye/**. Bölüm layout'u "devriye-kabuk".
 */

/* ------------------------------------------------------------------ */
/* (sekme) layout — başlık + sekmeler                                  */
/* ------------------------------------------------------------------ */
/** Devriye Sistemi sekmeleri (Devriye Kayıtları / Noktalar ve PIN). Eski panel: devriye/(sekme)/layout.tsx */
export async function loadDevriyeKabuk() {
  const [user, on] = await Promise.all([getCurrentUser(), getEnabledModules()]);
  return { tabs: user ? sectionPages("devriye", user, on) : [] };
}
export type DevriyeKabukData = Awaited<ReturnType<typeof loadDevriyeKabuk>>;

/* ------------------------------------------------------------------ */
/* /devriye/rapor                                                      */
/* ------------------------------------------------------------------ */
const RAPOR_PATH = "/devriye/rapor";
const RAPOR_PAGE = 10;
/** Tur dışı (eski sistem) okutmalardan en fazla bu kadarı listelenir. */
const LEGACY_LIMIT = 300;

export type PatrolScan = {
  id: string; project_id: string; point_id: string; scanned_at: string; personnel_id: string | null; scanned_by: string | null;
  lat: number | null; lng: number | null; distance_m: number | null; accuracy_m: number | null;
};
type PointRow = { id: string; project_id: string; name: string; is_active: boolean; kind: "nokta" | "tur" };
type SummaryRow = { id: string; project_id: string; end_kind: TourReportTour["end_kind"]; missed: unknown };

const DAY = /^\d{4}-\d{2}-\d{2}$/;
/** Bugünden `n` gün önce (Türkiye saatiyle, YYYY-AA-GG). */
const daysAgo = (n: number) => istanbulDay(new Date(Date.now() - n * 86400000));
/** Filtredeki durum seçenekleri (liste sırası) */
const STATUS_ORDER: TourStatus[] = ["tamam", "eksik", "zaman_asimi", "devam", "yeni_tur"];

export type TourTally = { tours: number; done: number; partial: number; late: number; open: number; missed: number };

/**
 * Devriye kayıtları (tur tabanlı). Okumadan önce zaman aşımına uğramış açık turlar kapanır, 1 aydan eskiler silinir.
 * Eski panel: devriye/(sekme)/rapor/page.tsx
 */
export async function loadDevriyeRapor({ searchParams }: Ctx) {
  const user = await requireAccess("devriye", "patrol.read");
  // Okumadan önce: zaman aşımına uğramış açık turlar kapansın (durumlar doğru görünsün), 1 aydan eskiler silinsin
  await createAdminClient().rpc("purge_old_patrol_data");

  const sp = spRecord(searchParams);
  const today = daysAgo(0);
  const oldest = daysAgo(PATROL_KEEP_DAYS - 1);
  // Tarih aralığı: boş/geçersizse bugün; saklama süresinin dışına taşmaz; ters girilirse yer değiştirir
  const pick = (v: string | undefined, fallback: string) => (v && DAY.test(v) ? (v < oldest ? oldest : v > today ? today : v) : fallback);
  let start = pick(str1(sp.bas), today);
  let end = pick(str1(sp.bit), str1(sp.bas) && DAY.test(str1(sp.bas)!) ? start : today);
  if (start > end) [start, end] = [end, start];
  const oneDay = start === end;
  const durum = str1(sp.durum);
  const status = isTourStatus(durum) ? durum : null;
  const person = str1(sp.personel)?.trim().slice(0, 60) || null;

  const supabase = await createClient();
  const [projects, { data: pointRows }] = await Promise.all([
    getAccessibleProjects(),
    supabase.from("patrol_points").select("id, project_id, name, is_active, kind").order("sort_order").order("name"),
  ]);
  const points = (pointRows ?? []) as PointRow[];
  const checkpoints = points.filter((p) => p.kind !== "tur"); // başlat/bitir etiketi kontrol noktası sayılmaz
  const tourPointIds = new Set(points.filter((p) => p.kind === "tur").map((p) => p.id));
  const withPoints = new Set(checkpoints.map((p) => p.project_id));
  const patrolProjects = projects.filter((p) => withPoints.has(p.id));
  // Müşterinin devriye yapılan tek projesi varsa seçtirmeye gerek yok: o proje kendiliğinden seçilir, filtre gizlenir
  const single = user.kind === "customer" && patrolProjects.length === 1 ? patrolProjects[0].id : null;
  const projectId = single ?? str1(sp.proje);
  const hasProject = isUuid(projectId);

  const projectName = Object.fromEntries(projects.map((p) => [p.id, p.name])) as Record<string, string>;
  const pointName = Object.fromEntries(points.map((p) => [p.id, p.name])) as Record<string, string>;
  const activeByProject = new Map<string, PointRow[]>();
  for (const p of checkpoints) if (p.is_active) activeByProject.set(p.project_id, [...(activeByProject.get(p.project_id) ?? []), p]);
  // izlenen projeler: seçili proje ya da aktif noktası olan tüm erişilebilir projeler
  const shownProjects = (hasProject ? patrolProjects.filter((p) => p.id === projectId) : patrolProjects)
    .filter((p) => (activeByProject.get(p.id)?.length ?? 0) > 0)
    .map((p) => ({ id: p.id, name: p.name }));

  const range = { from: dayRange(start).from, to: dayRange(end).to };
  const filter: TourFilter = { projectId: hasProject ? projectId : null, from: range.from, to: range.to, status, person };
  const paging = pagingFrom(sp, RAPOR_PAGE);
  // aralığın son gününde başlayıp gece yarısını geçen turların okutmaları da sayılsın
  const scanTo = new Date(Date.parse(range.to) + 86400000).toISOString();

  let legacyQ = supabase
    .from("patrol_scans")
    .select("id, project_id, point_id, scanned_at, personnel_id, scanned_by, lat, lng, distance_m, accuracy_m", { count: "exact" })
    .is("tour_id", null)
    .gte("scanned_at", range.from)
    .lt("scanned_at", range.to);
  if (hasProject) legacyQ = legacyQ.eq("project_id", projectId);

  const [list, summaryRows, pairs, legacyRes] = await Promise.all([
    toursQuery(supabase, TOUR_COLUMNS, filter, true).range(paging.from, paging.to),
    // özet: durum filtresinden bağımsız (tarih, proje, personel)
    fetchAll<SummaryRow>((a, b) => toursQuery(supabase, "id, project_id, end_kind, missed", { ...filter, status: null }).range(a, b)),
    // nokta durumu: seçili projede turlara bağlı okutmaların (tur, nokta) çiftleri
    hasProject
      ? fetchAll<Pick<TourScanRaw, "tour_id" | "point_id">>((a, b) =>
          supabase.from("patrol_scans").select("tour_id, point_id").eq("project_id", projectId).not("tour_id", "is", null)
            .gte("scanned_at", range.from).lt("scanned_at", scanTo).order("id").range(a, b))
      : Promise.resolve([]),
    legacyQ.order("scanned_at", { ascending: false }).limit(LEGACY_LIMIT),
  ]);
  if (list.error && !isRangeError(list.error)) throw list.error;

  const total = totalOf(list);
  const pageTours = asTours(list.data);
  if (paging.page > 1 && pageTours.length === 0) redirect(pageHref(RAPOR_PATH, sp, total ? pageCount(total, RAPOR_PAGE) : 1));
  const tourScans = await scansOfTours(supabase, pageTours.map((t) => t.id));
  const byTour = new Map<string, TourScanRaw[]>();
  for (const s of tourScans) byTour.set(s.tour_id, [...(byTour.get(s.tour_id) ?? []), s]);
  const tours = pageTours.map((t) => assembleTour(t, byTour.get(t.id) ?? [], activeByProject.get(t.project_id) ?? [], tourPointIds));

  /* ---------- aralık özeti ---------- */
  const summary = summaryRows.map((r) => {
    const missed = Array.isArray(r.missed) ? (r.missed as string[]) : [];
    return { id: r.id, project_id: r.project_id, missed, status: tourStatus({ end_kind: r.end_kind, missed }) };
  });
  const tally = (rows: typeof summary): TourTally => {
    const n = (s: TourStatus) => rows.filter((r) => r.status === s).length;
    return {
      tours: rows.length, done: n("tamam"), partial: n("eksik"), late: n("zaman_asimi"), open: n("devam"),
      missed: rows.reduce((a, r) => a + (r.status === "devam" ? 0 : r.missed.length), 0),
    };
  };
  const all = tally(summary);
  /** proje bazında özet (yalnızca listelenen projeler) */
  const byProject = Object.fromEntries(shownProjects.map((p) => [p.id, tally(summary.filter((t) => t.project_id === p.id))])) as Record<string, TourTally>;

  // nokta durumu: her aktif nokta kaç turda okutuldu / atlandı (en çok atlanan üstte)
  const scannedBy = new Map<string, Set<string>>();
  const inSummary = new Set(summary.map((t) => t.id));
  for (const p of pairs) if (inSummary.has(p.tour_id)) scannedBy.set(p.tour_id, (scannedBy.get(p.tour_id) ?? new Set()).add(p.point_id));
  const pointStats = hasProject
    ? checkpointStats(activeByProject.get(projectId) ?? [], summary.map((t) => ({ closed: t.status !== "devam", missed: t.missed, scanned: scannedBy.get(t.id) ?? new Set<string>() })))
        .map((p, i) => ({ ...p, i }))
        .sort((a, b) => b.missed - a.missed || a.i - b.i)
    : [];
  const skippedPoints = pointStats.filter((p) => p.missed > 0).length;
  const closedTours = summary.filter((t) => t.status !== "devam").length;

  /* ---------- eski sistem okutmaları ---------- */
  const legacy = (legacyRes.data ?? []) as PatrolScan[];
  const legacyTotal = legacyRes.count ?? legacy.length;
  const nameOf = legacy.length ? await scannerNames(legacy) : () => "—";
  /** okutma kimliği → okutan kişinin adı */
  const legacyNames = Object.fromEntries(legacy.map((s) => [s.id, nameOf(s)])) as Record<string, string>;

  /* ---------- bağlantılar ve filtreler ---------- */
  const pdfBase = (pid: string) =>
    `/api/patrol/report?${new URLSearchParams({
      proje: pid,
      ...(oneDay ? { tarih: start } : { bas: start, bit: end }),
      ...(status ? { durum: status } : {}),
      ...(person ? { personel: person } : {}),
    }).toString()}`;
  /** proje kimliği → PDF raporu adresi ("Görüntüle": sonuna &goster=1) */
  const pdfHrefs = Object.fromEntries(
    [...shownProjects.map((p) => p.id), ...(hasProject ? [projectId] : [])].map((id) => [id, pdfBase(id)]),
  ) as Record<string, string>;

  const fields: FilterField[] = [
    ...(single ? [] : [{ name: "proje", label: "Proje", value: projectId, all: "Tüm projeler", options: patrolProjects.map((p) => ({ value: p.id, label: p.name })) }]),
    { name: "bas", nameTo: "bit", label: "Tarih aralığı", kind: "daterange", value: start, valueTo: end, min: oldest, max: today },
    { name: "durum", label: "Durum", value: status ?? "", all: "Tümü", options: STATUS_ORDER.map((s) => ({ value: s, label: TOUR_STATUS[s].label })) },
    { name: "personel", label: "Personel", kind: "text", value: person ?? "", placeholder: "Ad ile ara" },
  ];

  const rangeLabel = oneDay ? (start === today ? `Bugün · ${fmtDayLong(start)}` : fmtDayLong(start)) : `${fmtDay(start)} – ${fmtDay(end)}`;

  return {
    fields,
    oneDay,
    status,
    person,
    hasProject,
    projectId: hasProject ? projectId : null,
    shownProjects,
    projectName,
    pointName,
    tours,
    total,
    pageSize: RAPOR_PAGE,
    keepDays: PATROL_KEEP_DAYS,
    all,
    byProject,
    pointStats,
    skippedPoints,
    closedTours,
    legacy,
    legacyTotal,
    legacyNames,
    pdfHrefs,
    rangeLabel,
  };
}
export type DevriyeRaporData = Awaited<ReturnType<typeof loadDevriyeRapor>>;

/* ------------------------------------------------------------------ */
/* /devriye/pinler, /devriye/noktalar/ekle — taşınan adresler           */
/* ------------------------------------------------------------------ */
/** Proje PIN'leri artık her projenin "Noktalar ve PIN" ekranında. Eski panel: devriye/(sekme)/pinler/page.tsx */
export async function loadDevriyePinler(): Promise<never> {
  redirect("/devriye/noktalar");
}

/** Nokta ekleme artık projenin kendi ekranında. Eski panel: devriye/(sekme)/noktalar/ekle/page.tsx */
export async function loadDevriyeNoktaEkle({ searchParams }: Ctx): Promise<never> {
  const proje = str1(spRecord(searchParams).proje);
  redirect(isUuid(proje) ? `/devriye/noktalar/${proje}` : "/devriye/noktalar");
}

/* ------------------------------------------------------------------ */
/* /devriye/noktalar — devriye yapılabilen projeler                     */
/* ------------------------------------------------------------------ */
const NOKTALAR_PATH = "/devriye/noktalar";
/** Saklama süresinin başı (bu tarihten eski okutmalar silinmiştir). */
const keepSince = () => new Date(Date.now() - PATROL_KEEP_DAYS * 86400000).toISOString();

/** Merkez: devriye yapılabilen projeler (nokta sayısı, PIN, son okutma). Eski panel: devriye/(sekme)/noktalar/page.tsx */
export async function loadDevriyeNoktalar({ searchParams }: Ctx) {
  await requireStaff("patrol.manage");
  await requireModule("devriye");
  const sp = spRecord(searchParams);
  // eski bağlantılar (?proje=…) projenin ekranına gider
  const old = str1(sp.proje);
  if (isUuid(old)) redirect(`${NOKTALAR_PATH}/${old}`);
  const ara = (str1(sp.ara) ?? "").trim().toLocaleLowerCase("tr");

  // yalnızca aktif (ve duraklatılmış) projeler; pasif projede devriye yönetilmez
  const projects = (await getAccessibleProjects()).filter((p) => PATROL_LINES.includes(p.service_line) && p.status !== "closed");
  const ids = projects.map((p) => p.id);
  const since = keepSince();
  const supabase = await createClient();
  const [{ data: points }, { data: pins }, { data: scans }] = ids.length
    ? await Promise.all([
        // yalnızca kontrol noktaları sayılır; "Devriye başlat / bitir" etiketi (kind 'tur') nokta değildir
        supabase.from("patrol_points").select("project_id, is_active").in("project_id", ids).eq("kind", "nokta"),
        supabase.from("patrol_pins").select("project_id, pin").in("project_id", ids),
        supabase.from("patrol_scans").select("project_id, scanned_at").in("project_id", ids).gte("scanned_at", since).order("scanned_at", { ascending: false }).limit(5000),
      ])
    : [{ data: [] }, { data: [] }, { data: [] }];

  const active = new Map<string, number>();
  const passive = new Map<string, number>();
  for (const p of points ?? []) {
    const m = p.is_active ? active : passive;
    m.set(p.project_id as string, (m.get(p.project_id as string) ?? 0) + 1);
  }
  const pinOf = new Map((pins ?? []).map((p) => [p.project_id as string, p.pin as string]));
  const lastScan = new Map<string, string>();
  for (const s of scans ?? []) if (!lastScan.has(s.project_id as string)) lastScan.set(s.project_id as string, s.scanned_at as string);

  const total = (id: string) => (active.get(id) ?? 0) + (passive.get(id) ?? 0);
  const rows = projects
    .filter((p) => !ara || p.name.toLocaleLowerCase("tr").includes(ara) || (p.organizations?.name ?? "").toLocaleLowerCase("tr").includes(ara))
    // noktası olan projeler üstte
    .sort((a, b) => Number(total(b.id) > 0) - Number(total(a.id) > 0) || a.name.localeCompare(b.name, "tr"))
    .map((p) => ({
      id: p.id,
      name: p.name,
      status: p.status,
      orgName: p.organizations?.name ?? null,
      /** aktif / pasif kontrol noktası sayısı */
      active: active.get(p.id) ?? 0,
      passive: passive.get(p.id) ?? 0,
      pin: pinOf.get(p.id) ?? null,
      last: lastScan.get(p.id) ?? null,
      href: `${NOKTALAR_PATH}/${p.id}`,
    }));

  return {
    /** 8'den çok proje varsa arama çubuğu çizilir */
    showFilter: projects.length > 8,
    araValue: str1(sp.ara) ?? "",
    ara,
    rows,
  };
}
export type DevriyeNoktalarData = Awaited<ReturnType<typeof loadDevriyeNoktalar>>;

/* ------------------------------------------------------------------ */
/* /devriye/noktalar/[id] — bir projenin devriye yönetimi              */
/* ------------------------------------------------------------------ */
export type PatrolPointItem = { id: string; name: string; code: string; kind: "nokta" | "tur"; is_active: boolean; lat: number | null; lng: number | null };

/** Bir projenin noktaları, başlat/bitir etiketi, PIN'i ve son okutmalar. Eski panel: devriye/(sekme)/noktalar/[id]/page.tsx */
export async function loadDevriyeNokta({ params }: Ctx) {
  await requireStaff("patrol.manage");
  await requireModule("devriye");
  const [id] = params;
  const project = (await getAccessibleProjects()).find((p) => p.id === id && PATROL_LINES.includes(p.service_line));
  if (!project) notFound();

  const since = keepSince();
  const supabase = await createClient();
  const [{ data: pointRows }, { data: pinRow }, { data: scans }] = await Promise.all([
    supabase.from("patrol_points").select("id, name, code, kind, is_active, lat, lng").eq("project_id", id).order("sort_order").order("name").order("id"),
    supabase.from("patrol_pins").select("pin").eq("project_id", id).maybeSingle(),
    supabase.from("patrol_scans").select("point_id, scanned_at").eq("project_id", id).gte("scanned_at", since).order("scanned_at", { ascending: false }).limit(5000),
  ]);
  const all = (pointRows ?? []) as PatrolPointItem[];
  // başlat/bitir etiketi (kind 'tur') ayrı kartta; liste, sayı ve sıra yalnızca kontrol noktaları
  const tour = all.find((p) => p.kind === "tur") ?? null;
  const points = all.filter((p) => p.kind === "nokta");
  const pin = (pinRow?.pin as string | undefined) ?? null;
  const lastScan: Record<string, string> = {};
  for (const s of scans ?? []) {
    const pid = s.point_id as string;
    if (!(pid in lastScan)) lastScan[pid] = s.scanned_at as string;
  }
  const activeCount = points.filter((p) => p.is_active).length;
  const printCount = activeCount + (tour?.is_active ? 1 : 0);
  const tourLast = tour ? (lastScan[tour.id] ?? null) : null;

  return {
    id,
    project: { id: project.id, name: project.name, orgName: project.organizations?.name ?? null },
    tour,
    points,
    pin,
    /** nokta kimliği → son okutma zamanı */
    lastScan,
    printCount,
    tourLast,
  };
}
export type DevriyeNoktaData = Awaited<ReturnType<typeof loadDevriyeNokta>>;

/* ------------------------------------------------------------------ */
/* /devriye/noktalar/yazdir — QR etiketleri                            */
/* ------------------------------------------------------------------ */
/** QR'ın açacağı adresin kökü: SITE_URL (önerilen, ör. https://portal.opsuyon.com) yoksa bu isteğin adresi. */
async function siteOrigin(): Promise<string> {
  if (process.env.SITE_URL) return process.env.SITE_URL;
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

/** Bir A4 yatay sayfaya sığan etiket sayısı: 4 sütun × 2 satır. */
const PER_SHEET = 8;

type LabelRow = { id: string; name: string; code: string; kind: "nokta" | "tur"; is_active: boolean; projects: { name: string } | null };
export type PatrolLabel = LabelRow & { no: number | null; svg: string };

/**
 * QR etiketleri (A7, A4 yatay sayfada 8 tane): önce başlat / bitir etiketi, sonra aktif noktalar sırayla; `?nokta=<id>`
 * ile tek etiket. Eski panel: devriye/noktalar/yazdir/page.tsx
 */
export async function loadDevriyeYazdir({ searchParams }: Ctx) {
  await requireStaff("patrol.manage");
  await requireModule("devriye");
  const sp = spRecord(searchParams);
  const projectId = str1(sp.proje);
  const pointId = str1(sp.nokta);
  if (!isUuid(projectId)) notFound();

  const supabase = await createClient();
  const { data } = await supabase
    .from("patrol_points")
    .select("id, name, code, kind, is_active, projects(name)")
    .eq("project_id", projectId)
    .order("sort_order")
    .order("name")
    .order("id");
  const rows = (data ?? []) as unknown as LabelRow[];
  // etiketteki sıra numarası, yönetim ekranındaki "Sıra" ile aynı (pasif noktalar da sayılır)
  const noOf = new Map(rows.filter((r) => r.kind === "nokta").map((r, i) => [r.id, i + 1]));
  const tour = rows.filter((r) => r.kind === "tur" && r.is_active);
  const checkpoints = rows.filter((r) => r.kind === "nokta" && r.is_active);
  let points = [...tour, ...checkpoints];
  if (isUuid(pointId)) points = points.filter((p) => p.id === pointId);
  if (points.length === 0) notFound();

  const origin = await siteOrigin();
  const local = /\/\/(localhost|127\.|0\.0\.0\.0|192\.168\.|10\.)/.test(origin);
  // QR kutusu 54 mm: içinde 3 modüllük sessiz bölge (quiet zone), çevresindeki beyaz etiket alanıyla en az 4 modül.
  // Q düzeyi (%25 onarım): kirlenen/çizilen etikette de okunur
  const labels: PatrolLabel[] = await Promise.all(
    points.map(async (p) => ({
      ...p,
      no: noOf.get(p.id) ?? null,
      svg: await QRCode.toString(patrolScanUrl(origin, p.code), { type: "svg", margin: 3, errorCorrectionLevel: "Q" }),
    })),
  );
  const sheets: PatrolLabel[][] = [];
  for (let i = 0; i < labels.length; i += PER_SHEET) sheets.push(labels.slice(i, i + PER_SHEET));

  const summary =
    labels.length === 1
      ? "1 etiket · A7 (74 × 105 mm) · sayfanın sol üstüne basılır"
      : `${labels.length} etiket · A7 (74 × 105 mm) · A4 yatay sayfada 8 etiket · ${sheets.length} sayfa`;

  return { projectId, origin, local, sheets, summary };
}
export type DevriyeYazdirData = Awaited<ReturnType<typeof loadDevriyeYazdir>>;

/** devriye ekranlarının loader'ları (operasyon.ts birleştirir). */
export const LOADERS: Record<string, Loader> = {
  "devriye-kabuk": () => loadDevriyeKabuk(),
  "devriye/rapor": (ctx) => loadDevriyeRapor(ctx),
  "devriye/pinler": () => loadDevriyePinler(),
  "devriye/noktalar": (ctx) => loadDevriyeNoktalar(ctx),
  "devriye/noktalar/ekle": (ctx) => loadDevriyeNoktaEkle(ctx),
  "devriye/noktalar/yazdir": (ctx) => loadDevriyeYazdir(ctx),
  "devriye/noktalar/:id": (ctx) => loadDevriyeNokta(ctx),
};
