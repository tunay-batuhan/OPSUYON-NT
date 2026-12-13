/**
 * Yıllık izin ekranlar arası tutarlılık: aynı kişinin hak edilen toplam / kullanılan toplamı / kalan izni
 * merkezin İzin Yönetimi bakiye tablosunda, proje izinlerinde, müşterinin Yıllık İzinler listesinde ve personel
 * kartında AYNI olmalı (13 Aralık: müşteri ekranı 17 / 15, merkez 60 / 58 gösteriyordu).
 * Yeni izin girilince ve silinince dört ekran birlikte değişmeli.
 */
import type { Browser, Page } from "@playwright/test";
import { query } from "../../lib/db.mjs";
import { expect, freshData, loginAs, test } from "../../lib/harness";
import { PER, asAdmin, fullName, pair, prjUrl, type PersonKey } from "./_helpers";

freshData();

const KIM: PersonKey = "ahmet"; // müşteri hesabının projesinde (alfa), elle girilmiş bakiyesi ve bu yıl yıllık izni var
const KAYIT = "c0000000-0000-4000-8000-0000000000e1";
type Sayilar = { hak: number; kullanilan: number; kalan: number };

/** "1.234,5 gün" → 1234.5 */
const sayi = (t: string) => {
  const m = t.replace(/\./g, "").match(/-?\d+(?:,\d+)?/);
  if (!m) throw new Error(`sayı yok: ${t}`);
  return Number(m[0].replace(",", "."));
};
/** Tablo satırından başlık sırasına göre üç sayı (Hak edilen toplam, Kullanılan izin toplamı, Kalan izin süresi). */
async function tablodan(page: Page, ilkSutun: number): Promise<Sayilar> {
  const row = page.getByRole("row").filter({ hasText: fullName(KIM) }).last();
  await expect(row).toBeVisible();
  const c = row.getByRole("cell");
  return { hak: sayi(await c.nth(ilkSutun).innerText()), kullanilan: sayi(await c.nth(ilkSutun + 1).innerText()), kalan: sayi(await c.nth(ilkSutun + 2).innerText()) };
}
async function etiketten(page: Page, scope = page.getByRole("main")): Promise<Sayilar> {
  const oku = async (label: string) => sayi((await scope.getByText(new RegExp(`^\\s*${label}\\s*-?\\d`)).first().innerText()).replace(label, ""));
  return { hak: await oku("Hak edilen"), kullanilan: await oku("Kullanılan"), kalan: await oku("Kalan") };
}

async function dortEkran(browser: Browser, page: Page) {
  const id = PER[KIM].id;
  const merkez = await asAdmin(browser, async (p) => {
    await p.goto(`/izinler?personel=${id}`);
    const izinYonetimi = await tablodan(p, 2);
    await p.goto(prjUrl("alfa", "izinler"));
    const proje = await tablodan(p, 1);
    return { izinYonetimi, proje };
  });
  await page.goto(`/personel/izinler?ad=${encodeURIComponent(fullName(KIM))}`);
  const satir = page.getByRole("main").getByRole("group").filter({ hasText: new RegExp(`^\\s*${fullName(KIM)}`) });
  const musteriListe = await etiketten(page, satir);
  await page.goto(`/personel/${id}`);
  const musteriKart = await etiketten(page);
  return { ...merkez, musteriListe, musteriKart };
}

function ayni(e: Awaited<ReturnType<typeof dortEkran>>) {
  for (const [ekran, s] of Object.entries(e)) {
    expect(s, `${ekran} ≠ İzin Yönetimi`).toEqual(e.izinYonetimi);
    expect(Math.round((s.hak - s.kullanilan) * 10) / 10, `${ekran}: hak − kullanılan = kalan`).toBe(s.kalan);
  }
  return e.izinYonetimi;
}

test("İZN-T1 aynı kişinin yıllık izin sayıları dört ekranda aynı; yeni izin ve silme hepsine birlikte yansır", async ({ browser, page }) => {
  test.setTimeout(180_000);
  // Elle girilmiş bakiye kaldırılır: bakiye işe girişten itibaren otomatik hesaplanır (önceki yıllar metadata.prev'de).
  // Geçen yıl kullanılmış 5 günlük izin, "bu yılın devreden + bu yıl kullanılan" hatasını (17 / 15 ↔ 60 / 58) ortaya çıkarır.
  const y = new Date().getFullYear();
  await query(`delete from public.leave_balances where personnel_id = $1`, [PER[KIM].id]);
  await query(
    `insert into public.leave_records (id, personnel_id, project_id, leave_type, start_date, end_date, return_date, days)
     values ('c0000000-0000-4000-8000-0000000000e0', $1, $2, 'yillik', $3, $4, $5, 5)`,
    [PER[KIM].id, "30000000-0000-4000-8000-000000000001", `${y - 1}-06-09`, `${y - 1}-06-13`, `${y - 1}-06-16`],
  );
  await loginAs(page, "musteri");
  const once = ayni(await dortEkran(browser, page));
  expect(once.kullanilan, "geçen yılın 5 günü kullanılan toplamında").toBeGreaterThanOrEqual(5);

  // bu yıl içinde 4 günlük yıllık izin (uygulamadaki kayıt ile aynı tablo; ekranlar açılışta bakiyeyi eşitler)
  await query(
    `insert into public.leave_records (id, personnel_id, project_id, leave_type, start_date, end_date, return_date, days)
     values ($1, $2, $3, 'yillik', $4, $5, $6, 4)`,
    [KAYIT, PER[KIM].id, "30000000-0000-4000-8000-000000000001", `${y}-01-05`, `${y}-01-08`, `${y}-01-09`],
  );
  try {
    const sonra = ayni(await dortEkran(browser, page));
    expect(sonra).toEqual({ hak: once.hak, kullanilan: once.kullanilan + 4, kalan: once.kalan - 4 });
  } finally {
    await query(`delete from public.leave_records where id = $1`, [KAYIT]);
  }
  expect(ayni(await dortEkran(browser, page))).toEqual(once);
});
