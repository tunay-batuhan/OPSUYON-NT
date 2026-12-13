import "server-only";
import type { FilterField } from "@/components/filter-bar";
import { canDeleteDocuments } from "@/lib/auth";
import { getHatOptions, str1 } from "@/lib/lookups";
import { createClient } from "@/lib/supabase/server";
import { pageCount, pagingFrom } from "@/lib/paging";
import { matches } from "@/lib/text";
import { syncLeaveBalances } from "@/lib/leave-balance";
import { LEAVE_TYPE_INFO, leaveSummary, type LeaveBalanceLike } from "@/lib/leave-law";
import type { SP } from "./projeler-ortak";

/*
 * Personel listesi + hizmet filtresi + personele ait PDF belgeler (Yıllık İzinler, Kıyafet ve Ekipman):
 * @/components/personnel-docs içindeki PersonnelDocs sunucu bileşeninin veri kısmının birebir kopyası.
 * Görünümü: src/app/(app)/personel/_gorunum/belgeler.tsx
 */

type Person = { id: string; full_name: string; title: string | null; hire_date: string | null; lines: Set<string>; projects: Set<string> };
export type PersonDoc = { id: string; personnel_id: string; title: string; file_name: string; created_at: string };
type Balance = LeaveBalanceLike & { personnel_id: string };
/** yıllık izin bakiyesinden düşen izin türleri */
const DEDUCTING = LEAVE_TYPE_INFO.filter((t) => t.deducts).map((t) => t.code);

const chunk = <T,>(arr: T[], n: number) => Array.from({ length: Math.ceil(arr.length / n) }, (_, i) => arr.slice(i * n, i * n + n));

export async function loadPersonnelDocs({
  categories, searchParams, leave = false, nameFilter = false, lineNames,
}: {
  categories: string[];
  searchParams: SP;
  /** Yıllık izin: işe giriş, hak edilen, kullanılan, kalan sütunları (ve bakiyeler önce güncellenir) */
  leave?: boolean;
  /** Hizmet filtresinin yanına "Personel adı" arama kutusu (birkaç harf yeter) */
  nameFilter?: boolean;
  lineNames: Record<string, string>;
}) {
  const hat = str1(searchParams.hat);
  const ad = nameFilter ? (str1(searchParams.ad) ?? "").trim() : "";
  const year = new Date().getFullYear();
  const supabase = await createClient();

  let aq = supabase
    .from("personnel_assignments")
    .select("personnel(id, full_name, title, hire_date), projects!inner(name, service_line)")
    .is("end_date", null)
    .limit(2000);
  if (hat) aq = aq.eq("projects.service_line", hat);
  // Bakiye güncellemesi ve hizmet seçenekleri kişi listesine bağlı değil: onunla aynı anda başlar
  // (bakiyeler yine güncelleme bittikten sonra okunur).
  const synced = leave ? syncLeaveBalances() : Promise.resolve(); // müşterinin Yıllık İzinler sekmesi de güncel hakkı görsün
  const hatOptions = getHatOptions();
  // aşağıda beklenir; o zamana kadar reddedilirse "işlenmemiş ret" sayılmasın
  synced.catch(() => {});
  hatOptions.catch(() => {});
  const { data: assigned } = await aq;

  const people = new Map<string, Person>();
  for (const a of (assigned ?? []) as unknown as { personnel: Omit<Person, "lines" | "projects"> | null; projects: { name: string; service_line: string } | null }[]) {
    if (!a.personnel) continue;
    const p = people.get(a.personnel.id) ?? { ...a.personnel, lines: new Set<string>(), projects: new Set<string>() };
    if (a.projects) { p.lines.add(a.projects.service_line); p.projects.add(a.projects.name); }
    people.set(p.id, p);
  }
  const list = [...people.values()]
    .filter((p) => !ad || matches(p.full_name, ad))
    .sort((a, b) => a.full_name.localeCompare(b.full_name, "tr"));
  // Kişi listesi bellekte tekilleştirildiği için sayfalama burada (10'ar); belgeler yalnızca bu sayfadaki kişiler için çekilir.
  const paging = pagingFrom(searchParams);
  const page = Math.min(paging.page, pageCount(list.length, paging.size));
  const shown = list.slice((page - 1) * paging.size, page * paging.size);
  const ids = shown.map((p) => p.id);

  const docs = new Map<string, PersonDoc[]>();
  const balances = new Map<string, Balance>();
  const recordDays = new Map<string, number>();
  await Promise.all(
    chunk(ids, 100).flatMap((part) => [
      supabase.from("documents").select("id, personnel_id, title, file_name, created_at").in("category_code", categories).in("personnel_id", part).order("created_at", { ascending: false })
        .then(({ data }) => (data ?? []).forEach((d) => docs.set(d.personnel_id as string, [...(docs.get(d.personnel_id as string) ?? []), d as PersonDoc]))),
      ...(leave
        ? [
            synced.then(() => supabase.from("leave_balances").select("personnel_id, entitled_days, carried_days, used_days, remaining_days, metadata").eq("year", year).in("personnel_id", part))
              .then(({ data }) => (data ?? []).forEach((b) => balances.set(b.personnel_id as string, b as Balance))),
            supabase.from("leave_records").select("personnel_id, days").in("leave_type", DEDUCTING).gte("start_date", `${year}-01-01`).lte("start_date", `${year}-12-31`).in("personnel_id", part)
              .then(({ data }) => (data ?? []).forEach((r) => recordDays.set(r.personnel_id as string, (recordDays.get(r.personnel_id as string) ?? 0) + Number(r.days)))),
          ]
        : []),
    ]),
  );
  await synced;

  const fields: FilterField[] = [{ name: "hat", label: "Hizmet", value: hat, all: "Tümü", options: await hatOptions }];
  if (nameFilter) fields.push({ name: "ad", label: "Personel adı", kind: "text", value: ad, placeholder: "Birkaç harf yazın…" });
  const lineOf = (p: Person) => [...p.lines].map((c) => lineNames[c] ?? c).join(", ");

  const leaveNumbers = (p: Person) => {
    const b = balances.get(p.id);
    if (!b) return null;
    return leaveSummary(b, recordDays.get(p.id) ?? 0);
  };

  return {
    fields,
    /** filtreye uyan personel sayısı (sayfalama toplamı) */
    total: list.length,
    ad,
    leave,
    /** "Sil" düğmesi: belge yöneten merkez kullanıcısı */
    canDelete: await canDeleteDocuments(),
    people: shown.map((p) => ({
      id: p.id,
      full_name: p.full_name,
      title: p.title,
      hire_date: p.hire_date,
      /** hizmet adları, virgülle */
      line: lineOf(p),
      docs: docs.get(p.id) ?? [],
      /** yıllık izin: hak edilen / kullanılan / kalan (bakiye yoksa null) */
      leave: leave ? leaveNumbers(p) : null,
    })),
  };
}
export type PersonnelDocsData = Awaited<ReturnType<typeof loadPersonnelDocs>>;
