import "server-only";
import { redirect } from "next/navigation";
import type { FilterField } from "@/components/filter-bar";
import { getCurrentUser, hasPermission, requireStaff } from "@/lib/auth";
import { istanbulNow } from "@/lib/format";
import { isUuid, str1 } from "@/lib/lookups";
import { sectionPages } from "@/lib/menu";
import { getEnabledModules, requireAccess } from "@/lib/modules";
import { pagingFrom, totalOf } from "@/lib/paging";
import type { LedgerKind } from "@/lib/schemas-ledger";
import { createClient } from "@/lib/supabase/server";
import type { Loader } from "./types";
import { spRecord, type SpRecord } from "./finans-ortak";

type Ctx = Parameters<Loader>[0];

const PATH = "/cari-hesap";
const ISO = /^\d{4}-\d{2}-\d{2}$/;

export type LedgerBalance = {
  organization_id: string; organization_name: string | null;
  total_invoiced: number; total_collected: number; balance: number;
  entry_count: number; first_entry_date: string | null; last_entry_date: string | null;
};
export type LedgerMovement = {
  id: string; kind: LedgerKind; entry_date: string; entry_time: string; description: string | null; amount: number; running_balance: number;
  file_name: string | null;
};

const BALANCE_COLS = "organization_id, organization_name, total_invoiced, total_collected, balance, entry_count, first_entry_date, last_entry_date";

/** Cari Hesap bölümü: sekmeler (merkez: Cari Hesap / Fatura girişi / Tahsilat girişi · müşteri: Cari Hesap). Eski panel: cari-hesap/layout.tsx */
export async function loadCariHesapKabuk() {
  const [user, on] = await Promise.all([getCurrentUser(), getEnabledModules()]);
  return { tabs: user ? sectionPages("cari", user, on) : [] };
}
export type CariHesapKabukData = Awaited<ReturnType<typeof loadCariHesapKabuk>>;

/**
 * Cari Hesap (firma bazlı): bakiye = tüm faturalar − tüm tahsilatlar. Görünümler:
 *  - "bagsiz": firmaya bağlı olmayan müşteri hesabı
 *  - "firma": tek firmanın hareketleri (müşteri: kendi firması; merkez: ?firma=<id>)
 *  - "ozet": merkez, firma başına özet
 * Eski panel: cari-hesap/page.tsx
 */
export async function loadCariHesap({ searchParams }: Ctx) {
  const user = await requireAccess("cari_hesap", "ledger.read");
  const sp = spRecord(searchParams);
  const supabase = await createClient();

  if (user.kind === "customer") {
    if (!user.organization_id) return { view: "bagsiz" as const };
    const { data } = await supabase.from("firm_ledger_balances").select(BALANCE_COLS).eq("organization_id", user.organization_id).maybeSingle();
    return { view: "firma" as const, ...(await loadFirmLedger({ orgId: user.organization_id, summary: data as LedgerBalance | null, sp, manage: false })) };
  }

  const manage = hasPermission(user, "finance.manage");
  const firma = str1(sp.firma);
  const [{ data: bals }, { data: orgs }] = await Promise.all([
    supabase.from("firm_ledger_balances").select(BALANCE_COLS).order("organization_name").limit(2000),
    supabase.from("organizations").select("id, name, status").order("name").limit(2000),
  ]);
  const balances = (bals ?? []) as LedgerBalance[];
  // filtre seçenekleri: aktif firmalar + hareketi olan (arşivlenmiş olsa da) firmalar
  const withEntries = new Set(balances.map((b) => b.organization_id));
  const names = new Map<string, string>();
  for (const o of (orgs ?? []) as { id: string; name: string; status: string }[]) if (o.status === "active" || withEntries.has(o.id)) names.set(o.id, o.name);
  for (const b of balances) if (!names.has(b.organization_id)) names.set(b.organization_id, b.organization_name ?? "—");
  const firmOptions = [...names].map(([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label, "tr"));
  const firmField: FilterField = { name: "firma", label: "Firma", value: firma, all: "Tüm firmalar", options: firmOptions, searchable: true, placeholder: "Firma adı yazın…" };

  if (isUuid(firma)) {
    const summary = balances.find((b) => b.organization_id === firma) ?? null;
    return { view: "firma" as const, ...(await loadFirmLedger({ orgId: firma, orgName: names.get(firma), summary, sp, manage, firmField })) };
  }

  const sum = (k: "total_invoiced" | "total_collected" | "balance") => balances.reduce((a, b) => a + Number(b[k]), 0);
  return {
    view: "ozet" as const,
    manage,
    firmField,
    /** listede gösterilecek firma adı (filtre seçenekleriyle aynı) */
    balances: balances.map((b) => ({ ...b, name: names.get(b.organization_id) ?? b.organization_name ?? "—" })),
    totals: { inv: sum("total_invoiced"), col: sum("total_collected"), bal: sum("balance"), entries: balances.reduce((a, b) => a + b.entry_count, 0) },
  };
}
export type CariHesapData = Awaited<ReturnType<typeof loadCariHesap>>;

/** Tek firmanın cari hesabı: üç toplam + hareketler (tür, tarih aralığı, 10'ar kayıt, yürüyen bakiye). */
async function loadFirmLedger({
  orgId, orgName, summary, sp, manage, firmField,
}: { orgId: string; orgName?: string; summary: LedgerBalance | null; sp: SpRecord; manage: boolean; firmField?: FilterField }) {
  const supabase = await createClient();
  const tur = str1(sp.tur);
  const kind = tur === "fatura" || tur === "tahsilat" ? tur : undefined;
  const bas = str1(sp.bas);
  const bit = str1(sp.bit);
  const start = bas && ISO.test(bas) ? bas : undefined;
  const end = bit && ISO.test(bit) ? bit : undefined;
  // Tarih sütunu başlığı sıralamayı değiştirir: varsayılan en yeni üstte, ?sira=eski → en eski üstte.
  // Yürüyen bakiye görünümde kronolojik hesaplandığı için sıralamadan etkilenmez.
  const oldFirst = str1(sp.sira) === "eski";
  const ascending = oldFirst;
  const { from, to } = pagingFrom(sp);

  let q = supabase
    .from("firm_ledger_movements")
    .select("id, kind, entry_date, entry_time, description, amount, running_balance, file_name", { count: "exact" })
    .eq("organization_id", orgId)
    .order("entry_date", { ascending })
    .order("entry_time", { ascending })
    .order("created_at", { ascending })
    .order("id", { ascending })
    .range(from, to);
  if (kind) q = q.eq("kind", kind);
  if (start) q = q.gte("entry_date", start);
  if (end) q = q.lte("entry_date", end);
  const res = await q;
  const rows = (res.data ?? []) as LedgerMovement[];
  const total = totalOf(res);

  // tarih aralığı kutusu boşken firmanın ilk ve son hareketini gösterir (süzgeç uygulanmaz)
  const today = istanbulNow().date;
  const last = summary?.last_entry_date && summary.last_entry_date > today ? summary.last_entry_date : today;
  const fields: FilterField[] = [
    ...(firmField ? [firmField] : []),
    { name: "tur", label: "Tür", value: kind, all: "Tümü", options: [{ value: "fatura", label: "Fatura" }, { value: "tahsilat", label: "Tahsilat" }] },
    { name: "bas", nameTo: "bit", label: "Tarih aralığı", kind: "daterange", value: start ?? summary?.first_entry_date ?? today, valueTo: end ?? last, max: last },
  ];

  // sıralama bağlantısı: süzgeçler korunur, ilk sayfaya dönülür
  const sortHref = (() => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries(sp)) if (typeof v === "string" && v !== "" && k !== "sayfa" && k !== "sira") p.set(k, v);
    if (!oldFirst) p.set("sira", "eski");
    const s = p.toString();
    return s ? `${PATH}?${s}` : PATH;
  })();
  const clearHref = `${PATH}?${new URLSearchParams({ ...(firmField ? { firma: orgId } : {}), ...(oldFirst ? { sira: "eski" } : {}) }).toString()}`.replace(/\?$/, "");
  // Rapor al: ekrandaki firma, tarih aralığı ve tür süzgeciyle ekstre PDF'i
  const reportHref = (inline = false) =>
    `/api/ledger/statement?${new URLSearchParams({
      firma: orgId,
      ...(start ? { bas: start } : {}),
      ...(end ? { bit: end } : {}),
      ...(kind ? { tur: kind } : {}),
      ...(inline ? { goster: "1" } : {}),
    }).toString()}`;

  return {
    orgId,
    manage,
    /** merkez görünümü: firma süzgeci ve "Tüm firmalar" bağlantısı var */
    withFirm: Boolean(firmField),
    name: orgName ?? summary?.organization_name ?? "Firma",
    inv: Number(summary?.total_invoiced ?? 0),
    col: Number(summary?.total_collected ?? 0),
    bal: Number(summary?.balance ?? 0),
    entryCount: summary?.entry_count ?? 0,
    fields,
    oldFirst,
    filtered: Boolean(kind || start || end),
    sortHref,
    clearHref,
    reportHref: reportHref(),
    reportViewHref: reportHref(true),
    rows,
    total,
  };
}
export type FirmLedgerData = Awaited<ReturnType<typeof loadFirmLedger>>;

/** Fatura girişi / Tahsilat girişi (yalnızca merkez, finance.manage): aktif firmalar ve şimdiki tarih/saat. Eski panel: cari-hesap/entry-page.tsx */
export async function loadCariGiris() {
  await requireStaff("finance.manage");
  const supabase = await createClient();
  const { data } = await supabase.from("organizations").select("id, name").eq("status", "active").order("name").limit(2000);
  const firms = ((data ?? []) as { id: string; name: string }[])
    .map((o) => ({ value: o.id, label: o.name }))
    .sort((a, b) => a.label.localeCompare(b.label, "tr"));
  const { date, time } = istanbulNow();
  return { firms, today: date, now: time };
}
export type CariGirisData = Awaited<ReturnType<typeof loadCariGiris>>;

/** Faturalar sekmesi kaldırıldı (18 Kasım); fatura ve dosyası Cari Hesap hareketlerinde. Eski panel: cari-hesap/faturalar/page.tsx */
export async function loadCariFaturalar(): Promise<never> {
  redirect("/cari-hesap");
}

/** Faturalar menüsü kaldırıldı (18 Kasım); eski bağlantılar Cari Hesap'a döner. Eski panel: faturalar/page.tsx */
export async function loadFaturalar(): Promise<never> {
  redirect("/cari-hesap");
}
