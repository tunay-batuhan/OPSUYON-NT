/**
 * Yıllık ücretli izin hak edişi — 4857 sayılı İş Kanunu md. 53:
 *  - 1 yıldan az kıdem: hak yok (ilk yıl dolunca hak edilir)
 *  - 1–5 yıl (5 dahil): 14 gün
 *  - 5 yıldan fazla, 15 yıldan az: 20 gün
 *  - 15 yıl ve üzeri: 26 gün
 *  - 18 yaş ve altı ile 50 yaş ve üstü için en az 20 gün
 * Yalnızca hesap yardımcısı; sözleşmeyle daha yüksek süre verilmişse merkez bakiyeyi elle düzeltir.
 */
export function yearsBetween(from: string | Date, to: Date = new Date()): number {
  const a = new Date(from);
  let years = to.getFullYear() - a.getFullYear();
  const m = to.getMonth() - a.getMonth();
  if (m < 0 || (m === 0 && to.getDate() < a.getDate())) years--;
  return Math.max(0, years);
}

export function ageOf(birthDate: string | null | undefined, at: Date = new Date()): number | null {
  return birthDate ? yearsBetween(birthDate, at) : null;
}

/** Çalışma süresi, "3 yıl 4 ay" biçiminde. */
export function tenureLabel(hireDate: string | null | undefined, at: Date = new Date()): string | null {
  if (!hireDate) return null;
  const h = new Date(hireDate);
  let months = (at.getFullYear() - h.getFullYear()) * 12 + (at.getMonth() - h.getMonth());
  if (at.getDate() < h.getDate()) months--;
  if (months < 0) return "henüz başlamadı";
  const y = Math.floor(months / 12), mo = months % 12;
  return [y ? `${y} yıl` : "", mo ? `${mo} ay` : ""].filter(Boolean).join(" ") || "1 aydan az";
}

/**
 * `at` tarihindeki kıdeme göre yıllık izin günü. 18 yaş altı / 50 yaş üstü kuralında yaş, hakkın DOĞDUĞU gündeki
 * (kıdem yıldönümündeki) yaştır: yıl dolmadan hak doğmaz, yıl dolduğunda 50 yaşındaysa 20 gün (merkez kararı,
 * 13 Aralık). Örn. 01.09.2023 girişli, 10.05.1974 doğumlu: 01.09.2024'te 50 yaşında → ilk yıldan itibaren 20 gün.
 */
export function legalAnnualLeaveDays(
  hireDate: string | null | undefined, birthDate: string | null | undefined, at: Date = new Date(),
): { days: number; reason: string } {
  if (!hireDate) return { days: 0, reason: "İşe giriş tarihi girilmedi" };
  const tenure = yearsBetween(hireDate, at);
  if (tenure < 1) return { days: 0, reason: "1 yıl dolmadan yıllık izin hak edilmez (İş K. md. 53)" };
  let days = tenure > 15 || tenure === 15 ? 26 : tenure > 5 ? 20 : 14;
  let reason = tenure >= 15 ? "15 yıl ve üzeri kıdem: 26 gün" : tenure > 5 ? "5–15 yıl kıdem: 20 gün" : "1–5 yıl kıdem: 14 gün";
  const age = ageOf(birthDate, at);
  if (age !== null && (age <= 18 || age >= 50) && days < 20) {
    days = 20;
    reason = `${age <= 18 ? "18 yaş ve altı" : "50 yaş ve üstü"}: en az 20 gün`;
  }
  return { days, reason };
}

/**
 * İşe girişten `at` tarihine kadar BİRİKEN yasal yıllık izin: her kıdem yıldönümünde, o günkü kıdem ve yaşa göre hak
 * eklenir (İş K. md. 53; kullanılmayan yıllık izin yanmaz, sonraki yıla devreder). 2022'de işe giren biri 2026'da
 * 4 yıldönümü × 14 = 56 gün hak etmiştir. Yaş kuralında yıldönümündeki yaş esas: yıl dolduğunda 50 yaşındaysa
 * o yılın hakkı 20 gün.
 *  - grants: her yıldönümünün takvim yılı ve o gün kazanılan gün
 *  - total: toplam biriken hak
 * Personelin geçmişte kullandığı izin sistemde yoksa düşülmez; merkez bakiyeyi elle düzeltir.
 */
export function accruedAnnualLeave(
  hireDate: string | null | undefined, birthDate: string | null | undefined, at: Date = new Date(),
): { total: number; grants: { year: number; days: number }[]; years: number; detail: string } {
  if (!hireDate) return { total: 0, grants: [], years: 0, detail: "İşe giriş tarihi girilmedi" };
  const years = yearsBetween(hireDate, at);
  const hire = new Date(hireDate);
  const grants: { year: number; days: number }[] = [];
  for (let k = 1; k <= years && k <= 80; k++) {
    const anniversary = new Date(hire);
    anniversary.setFullYear(hire.getFullYear() + k);
    // kıdem ve yaş, hakkın doğduğu yıldönümü gününe göre
    grants.push({ year: anniversary.getFullYear(), days: legalAnnualLeaveDays(hireDate, birthDate, anniversary).days });
  }
  const total = grants.reduce((s, g) => s + g.days, 0);
  // "4 yıl × 14 gün" ya da "5 yıl × 14 + 3 yıl × 20 gün"
  const groups: [number, number][] = [];
  for (const g of grants) {
    const last = groups.at(-1);
    if (last && last[1] === g.days) last[0]++;
    else groups.push([1, g.days]);
  }
  const detail = years < 1 ? "1 yıl dolmadan yıllık izin hak edilmez" : groups.map(([n, d]) => `${n} yıl × ${d}`).join(" + ") + " gün";
  return { total, grants, years, detail };
}

/**
 * Biriken hakkı bir takvim yılının bakiye satırına böler: "hak edilen" = o yıl içindeki yıldönümünde kazanılan,
 * "devreden" = önceki yıllarda kazanılanların toplamı. Yıldönümü henüz gelmediyse o yılın hakkı 0'dır; gelince eklenir.
 */
export function splitAccrual(acc: { grants: { year: number; days: number }[] }, year: number): { entitled: number; carried: number } {
  let entitled = 0, carried = 0;
  for (const g of acc.grants) {
    if (g.year === year) entitled += g.days;
    else if (g.year < year) carried += g.days;
  }
  return { entitled, carried };
}

const r1 = (n: number) => Math.round(n * 10) / 10;

/** Bir yılın bakiye satırı (veritabanındaki leave_balances satırı; manual = elle girildi / düzeltildi). */
export type LedgerInput = { entitled: number; carried: number; used: number; manual: boolean };
/** Defterin bir yılı: hak edilen, devreden, elle düşülen, kayıtlı yıllık izin ve yıl sonu kalanı. */
export type LedgerYear = { year: number; entitled: number; carried: number; used: number; recorded: number; end: number; manual: boolean };

/**
 * Yıllık izin defteri: işe giriş yılından `toYear`'a kadar her yıl
 *   hak edilen = o yıl içindeki kıdem yıldönümünde kazanılan yasal hak (yıldönümündeki kıdem ve yaşa göre; 50 yaş kuralı dahil),
 *   devreden   = önceki yılın yıl sonu kalanı (eksi olabilir: hak doğmadan kullanılan avans izin sonraki yıldan düşer),
 *   yıl sonu   = hak edilen + devreden − elle düşülen − o yıl kaydedilmiş yıllık izin günleri.
 * Elle girilmiş / düzeltilmiş (manual) yılın hak edilen / devreden / düşülen günleri olduğu gibi alınır; sonraki yıllar
 * o satırdan zincirlenir. Örn. 2023-09-01 girişli, 10.05.1974 doğumlu: 2024 (yıl dolunca 50) 20 + 2025 20 + 2026 20 = 60 gün.
 */
export function leaveLedger(
  hireDate: string | null | undefined, birthDate: string | null | undefined,
  rows: Map<number, LedgerInput>, recorded: Map<number, number>, toYear: number, at: Date = new Date(),
): LedgerYear[] {
  const grants = new Map<number, number>();
  for (const g of accruedAnnualLeave(hireDate, birthDate, at).grants) grants.set(g.year, (grants.get(g.year) ?? 0) + g.days);
  const years = [...rows.keys(), ...recorded.keys(), ...(hireDate ? [new Date(hireDate).getFullYear()] : [])].filter((y) => y <= toYear);
  if (!years.length) return [];
  const out: LedgerYear[] = [];
  let prevEnd = 0;
  for (let year = Math.min(...years); year <= toYear; year++) {
    const row = rows.get(year);
    const rec = r1(recorded.get(year) ?? 0);
    const manual = row?.manual === true;
    const entitled = manual ? row.entitled : (grants.get(year) ?? 0);
    const carried = manual ? row.carried : r1(prevEnd);
    const used = row?.used ?? 0;
    const end = r1(entitled + carried - used - rec);
    out.push({ year, entitled, carried, used, recorded: rec, end, manual });
    prevEnd = end;
  }
  return out;
}

/**
 * İzin türleri. `deducts` = yıllık izin bakiyesinden düşer mi? (İş K. md. 55: Ek Madde 2'deki mazeret
 * izinleri ve raporlu/analık süreleri yıllık izinden düşülmez.) `legalDays` = kanundaki ücretli süre (bilgi amaçlı).
 */
export const LEAVE_TYPE_INFO: { code: string; label: string; deducts: boolean; legalDays?: number; note: string }[] = [
  { code: "yillik",        label: "Yıllık İzin",                 deducts: true,  note: "Yıllık izin bakiyesinden düşer" },
  { code: "ucretsiz",      label: "Ücretsiz İzin",               deducts: false, note: "Ücretsiz; bakiyeden düşmez" },
  { code: "raporlu",       label: "Raporlu (İstirahat)",         deducts: false, note: "Sağlık raporu; bakiyeden düşmez" },
  { code: "mazeret",       label: "Mazeret İzni",                deducts: false, note: "İşverenin verdiği mazeret izni" },
  { code: "evlilik",       label: "Evlilik İzni",                deducts: false, legalDays: 3,  note: "Yasal hak: 3 gün ücretli" },
  { code: "babalik",       label: "Babalık İzni",                deducts: false, legalDays: 5,  note: "Yasal hak: eşin doğum yapması hâlinde 5 gün ücretli" },
  { code: "dogum",         label: "Doğum (Analık) İzni",         deducts: false, legalDays: 112, note: "Yasal hak: doğum öncesi 8 + sonrası 8 hafta" },
  { code: "olum",          label: "Ölüm İzni",                   deducts: false, legalDays: 3,  note: "Yasal hak: eş, anne, baba, kardeş, çocuk vefatında 3 gün" },
  { code: "evlat_edinme",  label: "Evlat Edinme İzni",           deducts: false, legalDays: 3,  note: "Yasal hak: 3 gün ücretli" },
  { code: "engelli_cocuk", label: "Engelli Çocuk Tedavi İzni",   deducts: false, legalDays: 10, note: "Yasal hak: yılda toplam 10 gün (%70+ engelli / süreğen hastalık)" },
  { code: "diger",         label: "Diğer",                       deducts: false, note: "Bakiyeden düşmez" },
];
export const LEAVE_TYPE_CODES = LEAVE_TYPE_INFO.map((t) => t.code);
export const leaveDeducts = (code: string) => LEAVE_TYPE_INFO.find((t) => t.code === code)?.deducts ?? false;

/** Yıllık izin bakiye satırı (leave_balances) — özet hesabı için gereken alanlar. */
export type LeaveBalanceLike = {
  entitled_days: number; carried_days: number; used_days: number; remaining_days: number;
  /** otomatik bakiyede önceki yılların dökümü (syncLeaveBalances yazar) */
  metadata?: { prev?: { earned: number; used: number } } | null;
};

/**
 * İşe girişten bu yana hak edilen / kullanılan / kalan yıllık izin (İzin Yönetimi, Yıllık İzinler, personel kartı aynı sayıyı gösterir).
 * `recorded` = o yıl izin kayıtlarından bakiyeden düşen günler. Otomatik bakiyede önceki yıllar metadata.prev'de;
 * elle girilende devreden "önceki yıllardan kalan" sayılır. Kalan = toplam hak − toplam kullanılan.
 */
export function leaveSummary(b: LeaveBalanceLike, recorded: number) {
  const r1 = (n: number) => Math.round(n * 10) / 10;
  const prev = b.metadata?.prev;
  const earnedThis = Number(b.entitled_days);
  const usedThis = Number(b.used_days) + recorded;
  const earnedPrev = prev ? Number(prev.earned) : Number(b.carried_days);
  const usedPrev = prev ? Number(prev.used) : 0;
  return {
    total: r1(earnedPrev + earnedThis),
    used: r1(usedPrev + usedThis),
    left: r1(Number(b.remaining_days) - recorded),
    earnedThis, earnedPrev, usedThis, usedPrev,
  };
}
