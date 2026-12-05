/**
 * Müşteri › Personel › Yıllık İzinler ve Kıyafet ve Ekipman (/personel/izinler, /personel/kiyafet).
 * Envanter: projeler-personel.md PRS-54…PRS-67 (PRS-58 kapsam dışı: yalnız renk).
 * Not: /personel/izinler her açılışta otomatik bakiye eşitlemesi yapar (Fatma Kaya için satır açılır).
 * Sıra: salt okunur → elle bakiye giren (PRS-63) → ekran kapatan (geri açılır) → rol yetkisi kaldıran (dosya sonu).
 */
import type { Locator, Page } from "@playwright/test";
import { expect, fetchOutput, freshData, fx, loginAs, test } from "../../lib/harness";
import {
  LINES, PER, SEED, applyFilters, asAdmin, cardHeading, chooseOption, day, dmy, docId, expectPath, field, fullName, gotoNotFound,
  leaveCard, musteriActivePeople, num, pair, prjUrl, setModule, setRolePerms, statusMsg, tenureLabel, trSort, type PersonKey,
} from "./_helpers";

freshData();

const IZIN = "/personel/izinler";
const KIYAFET = "/personel/kiyafet";
/** Kişi satırı: açılır/kapanır <details> (role=group). */
const personRow = (page: Page, k: PersonKey) =>
  page.getByRole("main").getByRole("group").filter({ hasText: new RegExp(`^\\s*${fullName(k)}`) });
const toggle = (row: Locator, k: PersonKey) => row.getByText(fullName(k), { exact: true }).click();
const listed = async (page: Page) => {
  const out: string[] = [];
  for (const n of musteriActivePeople()) if ((await page.getByRole("main").getByRole("group").filter({ hasText: new RegExp(`^\\s*${n}`) }).count()) > 0) out.push(n);
  return out;
};
/** 14 gün × tamamlanan kıdem yılı (1–5 yıl, 50 yaş altı) — Fatma Kaya için otomatik hak. */
const autoEntitled = (k: PersonKey) => {
  const label = tenureLabel(day(PER[k].hireDays));
  const years = Number(label.match(/^(\d+) yıl/)?.[1] ?? 0);
  return years * 14;
};

// =============================================================================== yıllık izinler (salt okunur)
test("PRS-54 Yıllık İzinler: “{n} personel”, satırlarda işe giriş ve bakiye", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto(IZIN);
  const people = musteriActivePeople();
  await expect(cardHeading(page, `${people.length} personel`)).toBeVisible();
  await expect(page.getByText("Belgeleri görmek için personel adına tıklayın.")).toBeVisible();
  expect(await listed(page)).toEqual(people);
  for (const k of ["ahmet", "mehmet"] as PersonKey[]) {
    const n = leaveCard(k)!;
    const row = personRow(page, k);
    await expect(row).toContainText(`${PER[k].title} · ${LINES[PER[k].serviceLine]}`);
    await expect(pair(row, "İşe giriş", dmy(day(PER[k].hireDays)))).toBeVisible();
    await expect(pair(row, "Hak edilen", `${num(n.entitled)} gün`)).toBeVisible();
    await expect(pair(row, "Kullanılan", `${num(n.used)} gün`)).toBeVisible();
    await expect(pair(row, "Kalan", `${num(n.remaining)} gün`)).toBeVisible();
  }
});

test("PRS-56 Satıra tıklanınca izin formları açılır, ikinci tıklamada kapanır; formu olmayanda boş metin", async ({ page }) => {
  const form = SEED.docs.find((d) => d.person === "ahmet" && d.cat === "yillik_izin")!;
  await loginAs(page, "musteri");
  await page.goto(IZIN);
  const row = personRow(page, "ahmet");
  const link = row.getByRole("link", { name: "PDF indir" });
  await expect(link).toBeHidden();
  await toggle(row, "ahmet");
  await expect(row.getByText(form.title, { exact: true })).toBeVisible();
  await expect(row.getByText(`${form.file} · ${dmy(day(form.createdDays))}`)).toBeVisible();
  await expect(link).toHaveAttribute("href", `/api/documents/${docId(form.n)}`);
  await toggle(row, "ahmet");
  await expect(link).toBeHidden();

  const m = personRow(page, "mehmet");
  await toggle(m, "mehmet");
  await expect(m.getByText("Bu personel için yüklenmiş belge yok.", { exact: true })).toBeVisible();
});

test("PRS-57 Bakiye satırı olmayan kişide sayılar “—”", async ({ page }) => {
  // Ayşe Demir: işe girişi 1 yıldan az → otomatik bakiye de açılmaz
  await loginAs(page, "musteri");
  await page.goto(IZIN);
  const row = personRow(page, "ayse");
  for (const l of ["Hak edilen", "Kullanılan", "Kalan"]) await expect(pair(row, l, "—")).toBeVisible();
});

test("PRS-59 “Personel adı” araması Türkçe harf duyarsız; eşleşmeyen arama boş durum", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto(IZIN);
  await applyFilters(page, { texts: { "Personel adı": "ozt" } });
  await expectPath(page, IZIN, { ad: "ozt" });
  await expect(cardHeading(page, "1 personel")).toBeVisible();
  await expect(personRow(page, "mehmet")).toHaveCount(1);
  await page.goto(`${IZIN}?ad=zzqq`);
  await expect(page.getByText("Personel bulunamadı", { exact: true })).toBeVisible();
  await expect(page.getByText("Aramanıza uyan personel yok.", { exact: true })).toBeVisible();
});

test("PRS-60 Hizmet filtresi sonuçsuz → “Seçtiğiniz hizmet için aktif personel yok.”", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto(`${IZIN}?hat=danisma_tesis`);
  await expect(page.getByText("Seçtiğiniz hizmet için aktif personel yok.", { exact: true })).toBeVisible();
  await page.goto(IZIN);
  await applyFilters(page, { selects: { Hizmet: LINES.temizlik } });
  await expect(cardHeading(page, "2 personel")).toBeVisible();
});

test("PRS-61 ?sayfa=99 yönlendirmeden son sayfayı gösterir", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto(`${IZIN}?sayfa=99`);
  await expect(cardHeading(page, `${musteriActivePeople().length} personel`)).toBeVisible();
  expect(new URL(page.url()).searchParams.get("sayfa")).toBe("99");
  expect(await listed(page)).toEqual(musteriActivePeople());
});

test("PRS-62 Kıdemi 1 yılı doldurmuş, bakiyesiz personelde sayfa açılınca otomatik hak", async ({ page }) => {
  expect(SEED.leaveBalances.fatma).toBeUndefined();
  const days = autoEntitled("fatma");
  expect(days).toBeGreaterThan(0);
  await loginAs(page, "musteri");
  await page.goto(IZIN);
  const row = personRow(page, "fatma");
  await expect(pair(row, "Hak edilen", `${num(days)} gün`)).toBeVisible();
  await expect(pair(row, "Kullanılan", "0 gün")).toBeVisible(); // ücretsiz izin yıllıktan düşmez
  await expect(pair(row, "Kalan", `${num(days)} gün`)).toBeVisible();
});

// =============================================================================== kıyafet (salt okunur)
test("PRS-64 Kıyafet ve Ekipman: her satırda “{n} belge”", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto(KIYAFET);
  await expect(page.getByText("Personel adına tıklayınca kıyafet ve ekipman teslim tutanakları açılır.")).toBeVisible();
  await expect(cardHeading(page, `${musteriActivePeople().length} personel`)).toBeVisible();
  for (const k of ["ahmet", "mehmet", "ayse", "fatma", "zeynep"] as PersonKey[]) {
    const n = SEED.docs.filter((d) => d.person === k && d.cat === "kiyafet_ekipman" && d.visible).length;
    await expect(personRow(page, k)).toContainText(`${n} belge`);
  }
});

test("PRS-66 Satır açılınca teslim tutanakları “PDF indir” + “Görüntüle” ile listelenir", async ({ page }) => {
  const doc = SEED.docs.find((d) => d.person === "ahmet" && d.cat === "kiyafet_ekipman")!;
  await loginAs(page, "musteri");
  await page.goto(KIYAFET);
  const row = personRow(page, "ahmet");
  await toggle(row, "ahmet");
  await expect(row.getByText(doc.title, { exact: true })).toBeVisible();
  await expect(row.getByText(`${doc.file} · ${dmy(day(doc.createdDays))}`)).toBeVisible();
  await expect(row.getByRole("link", { name: "PDF indir" })).toHaveAttribute("href", `/api/documents/${docId(doc.n)}`);
  const out = await fetchOutput(page.request, `/api/documents/${docId(doc.n)}`);
  expect([302, 303, 307]).toContain(out.status);
  await row.getByRole("button", { name: `${doc.title} — görüntüle` }).click();
  await expect(page.getByRole("button", { name: "Görüntüleyiciyi kapat" })).toBeVisible();
  const z = personRow(page, "zeynep");
  await toggle(z, "zeynep");
  await expect(z.getByText("Bu personel için yüklenmiş belge yok.", { exact: true })).toBeVisible();
});

test("PRS-67 Hizmet + ad filtreleri ve boş durum metinleri", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto(KIYAFET);
  await applyFilters(page, { selects: { Hizmet: LINES.temizlik } });
  await expectPath(page, KIYAFET, { hat: "temizlik" });
  await expect(async () => expect(await listed(page)).toEqual(trSort([fullName("ayse"), fullName("fatma")]))).toPass();
  await applyFilters(page, { texts: { "Personel adı": "kaya" } });
  await expectPath(page, KIYAFET, { hat: "temizlik", ad: "kaya" });
  await expect(async () => expect(await listed(page)).toEqual([fullName("fatma")])).toPass();
  await page.goto(`${KIYAFET}?ad=zzqq`);
  await expect(page.getByText("Aramanıza uyan personel yok.", { exact: true })).toBeVisible();
  await page.goto(`${KIYAFET}?hat=danisma_tesis`);
  await expect(page.getByText("Seçtiğiniz hizmet için aktif personel yok.", { exact: true })).toBeVisible();
});

// =============================================================================== veri değiştirenler
test("PRS-63 Elle girilmiş bakiye sayfa açılınca değişmez", async ({ page, browser }) => {
  // Fatma Kaya'ya Projeler › Yıllık izin formundan elle bakiye girilir (metadata.manual)
  await asAdmin(browser, async (admin) => {
    await admin.goto(prjUrl("beta", "izinler"));
    await chooseOption(admin, "Personel", fullName("fatma"));
    await field(admin, "Hak edilen").fill("10");
    await field(admin, "Devreden").fill("0");
    await field(admin, "Kullanılan").fill("1");
    await admin.getByRole("button", { name: "Kaydet", exact: true }).click();
    await expect(statusMsg(admin, "İzin bakiyesi kaydedildi.")).toBeVisible();
  });
  await loginAs(page, "musteri");
  for (let i = 0; i < 2; i++) {
    await page.goto(IZIN);
    const row = personRow(page, "fatma");
    await expect(pair(row, "Hak edilen", "10 gün")).toBeVisible();
    await expect(pair(row, "Kullanılan", "1 gün")).toBeVisible();
    await expect(pair(row, "Kalan", "9 gün")).toBeVisible();
  }
  // seed'deki elle bakiye (Ahmet Yılmaz) de değişmedi
  const n = leaveCard("ahmet")!;
  await expect(pair(personRow(page, "ahmet"), "Hak edilen", `${num(n.entitled)} gün`)).toBeVisible();
});

test("PRS-55 PRS-65 Ekran kapalıyken /personel/izinler ve /personel/kiyafet 404", async ({ page, browser }) => {
  await setModule(browser, "personel_izin", false);
  await setModule(browser, "personel_kiyafet", false);
  try {
    await loginAs(page, "musteri");
    await gotoNotFound(page, IZIN);
    await gotoNotFound(page, KIYAFET);
  } finally {
    await setModule(browser, "personel_izin", true);
    await setModule(browser, "personel_kiyafet", true);
  }
});

test("PRS-55 PRS-65 leaves.read / uniform.read yoksa 404", async ({ page, browser }) => {
  await setRolePerms(browser, { scope: "customer", roleName: fx.roles.customerManager.name, remove: ["leaves.read", "uniform.read"] });
  await loginAs(page, "musteri");
  await gotoNotFound(page, IZIN);
  await gotoNotFound(page, KIYAFET);
});
