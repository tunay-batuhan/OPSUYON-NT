/**
 * Müşteri › Personel › Özlük Evrakları listesi ve kişi detayı (/personel/ozluk, /personel/ozluk/[id]).
 * Envanter: projeler-personel.md PRS-40…PRS-53.
 * Sıra: salt okunur → belge yükleyen (merkez) → ekran kapatan (geri açılır) → rol yetkisi kaldıran (dosya sonu).
 */
import type { Page } from "@playwright/test";
import { expect, fetchOutput, freshData, fx, loginAs, test } from "../../lib/harness";
import {
  FILE_SECTIONS, LINES, ONAM_GROUP, OTHER_FILES, P, PER, SEED, applyFilters, asAdmin, cardHeading, cellTexts, columnTexts, dataRows,
  day, dmy, docId, expectPath, fullName, gotoNotFound, main, musteriActivePeople, pageHeading, setModule, setRolePerms, tableWith,
  trSort, uploadDocument, type PersonKey,
} from "./_helpers";

freshData();

const LIST = "/personel/ozluk";
const detail = (k: PersonKey, q = "") => `${LIST}/${PER[k].id}${q}`;
const listTable = (page: Page) => tableWith(page, "Evrak");
const checklist = (page: Page) => tableWith(page, "Evrakın adı");
const REQUIRED = FILE_SECTIONS.length;
const uploadedTypes = (k: PersonKey) =>
  new Set(SEED.docs.filter((d) => d.person === k && d.visible && FILE_SECTIONS.some((s) => s.code === d.cat)).map((d) => d.cat)).size;
const summary = (done: number, req: number) =>
  `${done} / ${req} evrak türü yüklü · yeşil satır yüklenmiş, kırmızı satır eksik evraktır · PDF indirebilir veya Görüntüle ile altta açabilirsiniz.`;

// =============================================================================== liste (salt okunur)
test("PRS-40 Liste: “{n} personel”, “Evrak” sütununda “x / y”", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto(LIST);
  const people = musteriActivePeople();
  await expect(cardHeading(page, `${people.length} personel`)).toBeVisible();
  await expect(page.getByText("Evrakları görmek için personele tıklayın.")).toBeVisible();
  await expect(listTable(page).getByRole("columnheader")).toHaveText(["Ad soyad", "Görev", "Hizmet", "Proje", "Evrak", ""]);
  expect(await columnTexts(listTable(page), "Ad soyad")).toEqual(people);
  for (const k of ["ahmet", "mehmet", "ayse", "fatma", "zeynep"] as PersonKey[]) {
    const c = await cellTexts(dataRows(listTable(page), fullName(k)));
    expect(c[4], fullName(k)).toBe(`${uploadedTypes(k)} / ${REQUIRED}`);
    expect(c[1]).toBe(PER[k].title);
  }
});

test("PRS-43 Tüm türleri yüklü personel “10 / 10”, hiç evrakı olmayan “0 / 10”", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto(LIST);
  expect((await cellTexts(dataRows(listTable(page), fullName("ahmet"))))[4]).toBe(`${REQUIRED} / ${REQUIRED}`);
  expect((await cellTexts(dataRows(listTable(page), fullName("ayse"))))[4]).toBe(`0 / ${REQUIRED}`);
  // Not: tamamlanan sayının kalın yeşil, 0'ın gri olması yalnız görsel; erişilebilir karşılığı yok.
});

test("PRS-44 Eski adres ?personel={uuid}&hat=temizlik → /personel/ozluk/{uuid}?hat=temizlik", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto(`${LIST}?personel=${PER.ahmet.id}&hat=temizlik`);
  await expectPath(page, detail("ahmet"), { hat: "temizlik" });
});

test("PRS-45 Hizmet filtresi ve ad araması; boş durum metinleri", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto(LIST);
  await applyFilters(page, { selects: { Hizmet: LINES.temizlik } });
  await expectPath(page, LIST, { hat: "temizlik" });
  expect(await columnTexts(listTable(page), "Ad soyad")).toEqual(trSort([fullName("ayse"), fullName("fatma")]));
  await page.goto(`${LIST}?ad=ozturk`);
  expect(await columnTexts(listTable(page), "Ad soyad")).toEqual([fullName("mehmet")]);
  await page.goto(`${LIST}?ad=zzqq`);
  await expect(page.getByText("Personel bulunamadı", { exact: true })).toBeVisible();
  await expect(page.getByText("Aramanıza uyan personel yok.", { exact: true })).toBeVisible();
  await page.goto(`${LIST}?hat=danisma_tesis`);
  await expect(page.getByText("Seçtiğiniz hizmette aktif personel yok.", { exact: true })).toBeVisible();
});

test("PRS-46 Detay bağlantısı hat / ad / sayfa parametrelerini taşır", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto(`${LIST}?hat=guvenlik&ad=ahmet`);
  const row = dataRows(listTable(page), fullName("ahmet"));
  await expect(row.getByRole("link", { name: "Detay" })).toHaveAttribute("href", detail("ahmet", "?hat=guvenlik&ad=ahmet"));
  await row.getByRole("link", { name: fullName("ahmet"), exact: true }).click();
  await expectPath(page, detail("ahmet"), { hat: "guvenlik", ad: "ahmet" });
});

// =============================================================================== detay (salt okunur)
test("PRS-47 Detay: sıralı evrak tablosu; yüklüler belge adıyla, eksikler “Yüklenmemiş”", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto(detail("mehmet"));
  await expect(pageHeading(page, fullName("mehmet"))).toBeVisible();
  await expect(page.getByText(`${PER.mehmet.title} · ${LINES.guvenlik} · ${P.alfa.name}`, { exact: true })).toBeVisible();
  await expect(cardHeading(page, "Özlük Evrakları")).toBeVisible();
  const done = uploadedTypes("mehmet");
  await expect(page.getByText(summary(done, REQUIRED), { exact: true })).toBeVisible();
  await expect(checklist(page).getByRole("columnheader")).toHaveText(["Sıra", "Evrak türü", "Personel adı", "Evrakın adı", ""]);

  const rows = dataRows(checklist(page));
  const all: string[][] = [];
  await expect(rows.first()).toBeVisible(); // akışla gelen tablo yerleşmeden satır sayılmaz
  for (let i = 0; i < (await rows.count()); i++) all.push(await cellTexts(rows.nth(i)));
  // sıra: 1…6, "7 Onam Formları" grup satırı, 7-1…7-4
  const order = all.map((c) => c[0]).filter(Boolean);
  expect(order).toEqual(["1", "2", "3", "4", "5", "6", "7", "7-1", "7-2", "7-3", "7-4"]);
  expect(all.find((c) => c[0] === "7")![1]).toBe(ONAM_GROUP);
  const have = new Set(SEED.docs.filter((d) => d.person === "mehmet" && d.visible).map((d) => d.cat));
  for (const s of FILE_SECTIONS) {
    const c = all.find((x) => x[0] === s.no)!;
    expect(c[1]).toBe(s.label);
    expect(c[2]).toBe(fullName("mehmet"));
    if (have.has(s.code)) {
      const doc = SEED.docs.find((d) => d.person === "mehmet" && d.cat === s.code)!;
      expect(c[3]).toBe(`${doc.title} ${doc.file} · ${dmy(day(doc.createdDays))}`);
    } else expect(c[3]).toBe("Yüklenmemiş");
  }
  await expect(dataRows(checklist(page), "Yüklenmemiş")).toHaveCount(REQUIRED - done);
  // Not: yeşil / kırmızı satır rengi yalnız görsel; "Yüklenmemiş" metni denetlenir.
});

test("PRS-49 “Diğer Özlük Evrakları” belgesi yoksa satırı görünmez", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto(detail("ahmet"));
  await expect(checklist(page)).toBeVisible();
  await expect(page.getByText(OTHER_FILES.label, { exact: true })).toHaveCount(0);
});

test("PRS-51 Geçersiz id, görünmeyen personel → 404", async ({ page }) => {
  await loginAs(page, "musteri");
  await gotoNotFound(page, `${LIST}/abc`);
  await gotoNotFound(page, detail("can"));
});

test("PRS-52 Geri bağlantı hat / ad / sayfa ile listeye döner", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto(detail("ahmet", "?hat=guvenlik&ad=ahmet&sayfa=1"));
  const back = main(page).getByRole("link", { name: "Özlük Evrakları", exact: true });
  await expect(back).toHaveAttribute("href", `${LIST}?hat=guvenlik&ad=ahmet&sayfa=1`);
  await page.goto(detail("ahmet", "?hat=guvenlik&ad=ahmet"));
  await main(page).getByRole("link", { name: "Özlük Evrakları", exact: true }).click();
  await expectPath(page, LIST, { hat: "guvenlik", ad: "ahmet" });
});

test("PRS-53 “PDF indir” ve “Görüntüle” çalışır", async ({ page }) => {
  const doc = SEED.docs.find((d) => d.person === "ahmet" && d.cat === "ikametgah")!;
  await loginAs(page, "musteri");
  await page.goto(detail("ahmet"));
  const row = dataRows(checklist(page), doc.title);
  await expect(row.getByRole("link", { name: "PDF indir" })).toHaveAttribute("href", `/api/documents/${docId(doc.n)}`);
  const out = await fetchOutput(page.request, `/api/documents/${docId(doc.n)}`);
  expect([302, 303, 307]).toContain(out.status);
  await row.getByRole("button", { name: `${doc.title} — görüntüle` }).click();
  const close = page.getByRole("button", { name: "Görüntüleyiciyi kapat" });
  await expect(close).toBeVisible();
  await close.click();
  await expect(close).toHaveCount(0);
});

// =============================================================================== yükleyenler
test("PRS-48 Bir türde 2 belge: iki satır, sıra ve tür adı yalnız ilkinde", async ({ page, browser }) => {
  const title = "Ek Sözleşme Belgesi";
  await asAdmin(browser, (admin) =>
    uploadDocument(admin, "alfa", { category: "sozlesme", title, personnel: fullName("mehmet"), visible: true }));
  await loginAs(page, "musteri");
  await page.goto(detail("mehmet"));
  const rows = dataRows(checklist(page));
  const all: string[][] = [];
  await expect(rows.first()).toBeVisible(); // akışla gelen tablo yerleşmeden satır sayılmaz
  for (let i = 0; i < (await rows.count()); i++) all.push(await cellTexts(rows.nth(i)));
  const i = all.findIndex((c) => c[3].startsWith(title));
  expect(i).toBeGreaterThanOrEqual(0);
  expect(all[i].slice(0, 3)).toEqual(["1", FILE_SECTIONS[0].label, fullName("mehmet")]);
  expect(all[i + 1].slice(0, 3)).toEqual(["", "", fullName("mehmet")]);
  expect(all[i + 1][3].startsWith(SEED.docs.find((d) => d.person === "mehmet" && d.cat === "sozlesme")!.title)).toBe(true);
  // tür sayısı değişmez
  await expect(page.getByText(summary(uploadedTypes("mehmet"), REQUIRED), { exact: true })).toBeVisible();
});

test("PRS-49 “Diğer Özlük Evrakları” belgesi varsa “8” satırı görünür, sayıma girmez", async ({ page, browser }) => {
  const title = "Eski Özlük Dosyası";
  await asAdmin(browser, (admin) =>
    uploadDocument(admin, "alfa", { category: "ozluk", title, personnel: fullName("mehmet"), visible: true }));
  await loginAs(page, "musteri");
  await page.goto(detail("mehmet"));
  const row = dataRows(checklist(page), title);
  expect((await cellTexts(row)).slice(0, 2)).toEqual([OTHER_FILES.no, OTHER_FILES.label]);
  await expect(page.getByText(summary(uploadedTypes("mehmet"), REQUIRED), { exact: true })).toBeVisible();
});

// =============================================================================== ekran / yetki değiştirenler
test("PRS-41 PRS-51 “Özlük Evrakları” ekranı kapalıyken liste ve detay 404", async ({ page, browser }) => {
  await setModule(browser, "personel_ozluk", false);
  try {
    await loginAs(page, "musteri");
    await gotoNotFound(page, LIST);
    await gotoNotFound(page, detail("ahmet"));
  } finally {
    await setModule(browser, "personel_ozluk", true);
  }
});

test("PRS-42 PRS-50 Yalnız contracts.read: sayfa açılır, beklenen “1 / 1”; detayda yalnız “1 Personel İş Sözleşmesi”", async ({ page, browser }) => {
  await setRolePerms(browser, { scope: "customer", roleName: fx.roles.customerManager.name, remove: ["personnel.files.read"] });
  await loginAs(page, "musteri");
  await page.goto(LIST);
  expect((await cellTexts(dataRows(listTable(page), fullName("ahmet"))))[4]).toBe("1 / 1");
  expect((await cellTexts(dataRows(listTable(page), fullName("fatma"))))[4]).toBe("1 / 1");
  expect((await cellTexts(dataRows(listTable(page), fullName("ayse"))))[4]).toBe("0 / 1");

  await page.goto(detail("ahmet"));
  await expect(page.getByText(summary(1, 1), { exact: true })).toBeVisible();
  const rows = dataRows(checklist(page));
  await expect(rows).toHaveCount(1);
  expect((await cellTexts(rows.first())).slice(0, 2)).toEqual(["1", FILE_SECTIONS[0].label]);
  await expect(page.getByText(ONAM_GROUP, { exact: true })).toHaveCount(0);
});

test("PRS-41 İki yetki de yoksa liste 404", async ({ page, browser }) => {
  // PRS-42'de personnel.files.read kaldırıldı; contracts.read de kaldırılır
  await setRolePerms(browser, { scope: "customer", roleName: fx.roles.customerManager.name, remove: ["contracts.read", "personnel.files.read"] });
  await loginAs(page, "musteri");
  await gotoNotFound(page, LIST);
  await gotoNotFound(page, detail("ahmet"));
});
