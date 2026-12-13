import "server-only";
import { accruedAnnualLeave, LEAVE_TYPE_INFO, leaveLedger, type LedgerInput } from "@/lib/leave-law";
import { createAdminClient } from "@/lib/supabase/admin";

const DEDUCTING = LEAVE_TYPE_INFO.filter((t) => t.deducts).map((t) => t.code);
const PAGE = 1000; // PostgREST tek yanıtta en fazla bu kadar satır döndürür

async function all<T>(page: (from: number, to: number) => PromiseLike<{ data: unknown[] | null; error: unknown }>): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; from < 200 * PAGE; from += PAGE) {
    const { data, error } = await page(from, from + PAGE - 1);
    if (error) throw error;
    out.push(...((data ?? []) as T[]));
    if (!data || data.length < PAGE) break;
  }
  return out;
}

const istanbulYear = (d: Date) => Number(new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul", year: "numeric" }).format(d));

/**
 * Otomatik yıllık izin bakiyelerini güncel tutar. İzin Yönetimi / Yıllık İzinler ekranları açılırken (herkes için) ve
 * izin kaydı eklenip silinince, gün sayısı ya da bakiye düzeltilince, personel kartı kaydedilince (o kişi için) çağrılır.
 * Her personel için işe girişten bu yıla kadar izin defteri (leaveLedger) kurulur:
 *  - elle düzeltilmemiş (metadata.manual ≠ true) her yıl satırının hak edilen / devreden günü defterdeki değere çekilir
 *    (yıldönümü gelince, 50 yaş kuralıyla hak artınca, geçmiş yıla izin girilince devreden değişir);
 *  - bu yılın satırı yoksa, ya da geçmiş bir yılda yıllık izin kaydı olup satırı yoksa satır açılır.
 * Elle girilen / düzeltilen ve Excel'den aktarılan yıllara dokunulmaz (sonraki yıllar onlardan zincirlenir).
 * Doğum tarihi personel tablosundan okunur: personnel_personal görünümü oturum kullanıcısına göre süzdüğü için
 * yönetici istemcisine boş döner (50 yaş kuralı bu yüzden uygulanmıyordu).
 */
export async function syncLeaveBalances(opts: { personnelIds?: string[]; now?: Date } = {}): Promise<number> {
  const now = opts.now ?? new Date();
  const ids = opts.personnelIds?.filter(Boolean);
  if (ids && !ids.length) return 0;
  const admin = createAdminClient();
  const year = istanbulYear(now);

  type Person = { id: string; hire_date: string; birth_date: string | null };
  type Row = { id: string; personnel_id: string; year: number; entitled_days: number; carried_days: number; used_days: number; metadata: Record<string, unknown> | null };
  type Rec = { personnel_id: string; start_date: string; days: number };
  const [people, rows, recs] = await Promise.all([
    all<Person>((f, t) => {
      let q = admin.from("personnel").select("id, hire_date, birth_date").not("hire_date", "is", null).neq("status", "terminated").order("id");
      if (ids) q = q.in("id", ids);
      return q.range(f, t);
    }),
    all<Row>((f, t) => {
      let q = admin.from("leave_balances").select("id, personnel_id, year, entitled_days, carried_days, used_days, metadata").lte("year", year).order("id");
      if (ids) q = q.in("personnel_id", ids);
      return q.range(f, t);
    }),
    all<Rec>((f, t) => {
      let q = admin.from("leave_records").select("personnel_id, start_date, days").in("leave_type", DEDUCTING).lte("start_date", `${year}-12-31`).order("id");
      if (ids) q = q.in("personnel_id", ids);
      return q.range(f, t);
    }),
  ]);
  if (!people.length) return 0;

  const rowsOf = new Map<string, Row[]>();
  for (const r of rows) rowsOf.set(r.personnel_id, [...(rowsOf.get(r.personnel_id) ?? []), r]);
  const recOf = new Map<string, Map<number, number>>();
  for (const r of recs) {
    const m = recOf.get(r.personnel_id) ?? new Map<number, number>();
    const y = Number(r.start_date.slice(0, 4));
    m.set(y, (m.get(y) ?? 0) + Number(r.days));
    recOf.set(r.personnel_id, m);
  }

  let changed = 0;
  for (const p of people) {
    const own = rowsOf.get(p.id) ?? [];
    const byYear = new Map(own.map((r) => [Number(r.year), r]));
    const input = new Map<number, LedgerInput>(
      own.map((r) => [Number(r.year), { entitled: Number(r.entitled_days), carried: Number(r.carried_days), used: Number(r.used_days), manual: r.metadata?.manual === true }]),
    );
    const recorded = recOf.get(p.id) ?? new Map<number, number>();
    const ledger = leaveLedger(p.hire_date, p.birth_date, input, recorded, year, now);
    const detail = accruedAnnualLeave(p.hire_date, p.birth_date, now).detail;
    // Devreden dökümü: önceki yıllarda hak edilen ve kullanılan (devreden = hak − kullanılan); elle girilen yıl, kendi
    // devredeniyle zinciri yeniden başlatır
    let earned = 0, spent = 0;
    for (const y of ledger) {
      if (y.manual) { earned = y.carried; spent = 0; }
      const prevSums = { earned: Math.round(earned * 10) / 10, used: Math.round(spent * 10) / 10 };
      earned += y.entitled;
      spent += y.used + y.recorded;
      if (y.manual) continue;
      const row = byYear.get(y.year);
      const metadata: Record<string, unknown> = { ...(row?.metadata ?? {}), auto: true, accrued: detail, prev: prevSums };
      delete metadata.carried_from;
      if (!row) {
        // bu yıl (hakkı varsa) ya da yıllık izin kaydı olan geçmiş yıl için satır açılır
        const need = y.year === year ? y.entitled !== 0 || y.carried !== 0 : recorded.has(y.year);
        if (!need) continue;
        const { error } = await admin.from("leave_balances").upsert(
          { personnel_id: p.id, year: y.year, entitled_days: y.entitled, carried_days: y.carried, used_days: 0, metadata },
          { onConflict: "personnel_id,year", ignoreDuplicates: true },
        );
        if (!error) changed++;
        continue;
      }
      const oldPrev = row.metadata?.prev as { earned?: number; used?: number } | undefined;
      const samePrev = oldPrev?.earned === prevSums.earned && oldPrev?.used === prevSums.used;
      if (Number(row.entitled_days) === y.entitled && Number(row.carried_days) === y.carried && samePrev) continue;
      const { error } = await admin.from("leave_balances").update({ entitled_days: y.entitled, carried_days: y.carried, metadata }).eq("id", row.id);
      if (!error) changed++;
    }
  }
  return changed;
}
