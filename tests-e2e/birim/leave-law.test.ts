/**
 * Yıllık izin hesabı birim testleri (İş K. md. 53 + merkez kararları). Sunucu / veritabanı gerekmez, saniyeler sürer.
 * Koşma: cd tests-e2e && npm run test:birim   (UTC ve Europe/Istanbul saat diliminde ayrı ayrı koşar)
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { accruedAnnualLeave, legalAnnualLeaveDays, leaveLedger, leaveSummary, type LedgerInput } from "../../src/lib/leave-law.ts";

const d = (s: string) => new Date(`${s}T12:00:00`);
const ledger = (hire: string, birth: string | null, recorded: Record<number, number>, toYear: number, at: string, rows: Record<number, LedgerInput> = {}) =>
  leaveLedger(hire, birth, new Map(Object.entries(rows).map(([y, r]) => [Number(y), r])), new Map(Object.entries(recorded).map(([y, n]) => [Number(y), n])), toYear, d(at));
const ends = (l: ReturnType<typeof leaveLedger>) => Object.fromEntries(l.map((y) => [y.year, y.end]));

test("İZN-B1 kıdeme göre yasal gün: 1 yıl dolmadan 0, 1–5 yıl 14, 5–15 yıl 20, 15+ yıl 26", () => {
  const genç = "2000-01-01";
  assert.equal(legalAnnualLeaveDays("2026-01-10", genç, d("2026-12-13")).days, 0);
  assert.equal(legalAnnualLeaveDays("2025-12-13", genç, d("2026-12-13")).days, 14); // yıl tam bugün doldu
  assert.equal(legalAnnualLeaveDays("2025-12-14", genç, d("2026-12-13")).days, 0); // yarın dolacak
  assert.equal(legalAnnualLeaveDays("2021-12-13", genç, d("2026-12-13")).days, 14); // tam 5 yıl: 14
  assert.equal(legalAnnualLeaveDays("2020-12-13", genç, d("2026-12-13")).days, 20); // 6 yıl
  assert.equal(legalAnnualLeaveDays("2011-12-13", genç, d("2026-12-13")).days, 26); // tam 15 yıl
  assert.equal(legalAnnualLeaveDays(null, genç, d("2026-12-13")).days, 0);
});

test("İZN-B2 50 yaş / 18 yaş kuralı: yaş, kıdem yıldönümündeki yaştır", () => {
  // Coşkunsu: 01.09.2023 giriş, 10.05.1974 doğum → 01.09.2024'te 50 yaşında: ilk yıldan 20 gün
  assert.equal(legalAnnualLeaveDays("2023-09-01", "1974-05-10", d("2024-09-01")).days, 20);
  // yıldönümünde 49, aynı yıl sonra 50 olan: o yılın hakkı 14
  assert.equal(legalAnnualLeaveDays("2023-09-01", "1974-12-01", d("2024-09-01")).days, 14);
  // 18 yaş ve altı: en az 20
  assert.equal(legalAnnualLeaveDays("2024-03-01", "2007-06-01", d("2025-03-01")).days, 20);
  // doğum tarihi yoksa yaş kuralı uygulanmaz
  assert.equal(legalAnnualLeaveDays("2023-09-01", null, d("2024-09-01")).days, 14);
});

test("İZN-B3 biriken hak: her yıldönümünde o günkü kıdem ve yaşa göre eklenir", () => {
  const c = accruedAnnualLeave("2023-09-01", "1974-05-10", d("2026-12-13"));
  assert.equal(c.total, 60);
  assert.deepEqual(c.grants, [{ year: 2024, days: 20 }, { year: 2025, days: 20 }, { year: 2026, days: 20 }]);
  assert.equal(accruedAnnualLeave("2022-03-01", "1995-01-01", d("2026-12-13")).total, 56); // 4 × 14
  assert.equal(accruedAnnualLeave("2026-03-01", "1995-01-01", d("2026-12-13")).total, 0);
  // 5 yılı geçince 20'ye çıkar: 2019 giriş → 2020..2024 14, 2025..2026 20
  assert.equal(accruedAnnualLeave("2019-01-15", "1990-01-01", d("2026-12-13")).total, 5 * 14 + 2 * 20);
});

test("İZN-B4 defter: devreden önceki yılın sonundan zincirlenir (Coşkunsu: 60 − 23 = 37)", () => {
  const l = ledger("2023-09-01", "1974-05-10", { 2024: 17, 2025: 6 }, 2026, "2026-12-13");
  assert.deepEqual(ends(l), { 2023: 0, 2024: 3, 2025: 17, 2026: 37 });
  const y = l.at(-1)!;
  assert.equal(y.entitled, 20);
  assert.equal(y.carried, 17);
});

test("İZN-B5 defter: hak doğmadan kullanılan izin eksiye düşer ve sonraki yılın hakkından düşülür", () => {
  const l = ledger("2025-06-01", "1995-01-01", { 2025: 5 }, 2026, "2026-12-13");
  assert.deepEqual(ends(l), { 2025: -5, 2026: 9 });
});

test("İZN-B6 defter: elle girilen yıl olduğu gibi alınır, sonraki yıllar ondan zincirlenir", () => {
  const l = ledger("2020-01-10", "1990-01-01", { 2025: 4 }, 2026, "2026-12-13", { 2025: { entitled: 10, carried: 5, used: 2, manual: true } });
  const e = ends(l);
  assert.equal(e[2025], 10 + 5 - 2 - 4);
  assert.equal(e[2026], 9 + 20); // 2026 yıldönümü: 6 yıl → 20
});

test("İZN-B7 özet: hak edilen toplam − kullanılan toplamı = kalan (müşteri ve merkez ekranı aynı sayıyı gösterir)", () => {
  // otomatik bakiye (metadata.prev): Coşkunsu 2026 satırı
  const auto = { entitled_days: 20, carried_days: 17, used_days: 0, remaining_days: 37, metadata: { prev: { earned: 40, used: 23 } } };
  assert.deepEqual(pick(leaveSummary(auto, 0)), { total: 60, used: 23, left: 37 });
  assert.deepEqual(pick(leaveSummary(auto, 35)), { total: 60, used: 58, left: 2 });
  // elle girilmiş bakiye (prev yok): devreden önceki yıllardan kalan sayılır
  const manual = { entitled_days: 14, carried_days: 10, used_days: 3, remaining_days: 21, metadata: null };
  assert.deepEqual(pick(leaveSummary(manual, 4)), { total: 24, used: 7, left: 17 });
  for (const [b, rec] of [[auto, 0], [auto, 35], [manual, 4]] as const) {
    const s = leaveSummary(b, rec);
    assert.equal(Math.round((s.total - s.used) * 10) / 10, s.left, "toplam − kullanılan = kalan");
  }
});

const pick = (s: { total: number; used: number; left: number }) => ({ total: s.total, used: s.used, left: s.left });
