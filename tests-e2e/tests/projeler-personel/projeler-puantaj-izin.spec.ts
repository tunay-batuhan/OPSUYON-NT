/**
 * Proje › Puantaj ve Yıllık izin sekmeleri (/projeler/[id]/puantaj, /projeler/[id]/izinler).
 * Envanter: projeler-personel.md PRJ-55…PRJ-73 (PRJ-70 kapsam dışı: yalnız renk).
 * Ön koşul: "Projeler" müşteri ekranı seed'de KAPALI; dosya başında açılır.
 * Sıra: salt okunur → form doğrulamaları → kaydedenler → görevden alma (PRJ-71).
 */
import type { Page } from "@playwright/test";
import { expect, freshData, loginAs, test } from "../../lib/harness";
import {
  P, SEED, activeIn, alertMsg, cardHeading, cellTexts, chooseOption, columnTexts, comboOptions, confirmWith, dataRows, expectPath,
  field, fullName, gotoNotFound, monthName, num, period, periodLabel, prjUrl, selectOptions, setModule, statusMsg, tableWith,
  thisYear, trSort,
} from "./_helpers";

freshData();
test.beforeAll(async ({ browser }) => {
  await setModule(browser, "projeler", true);
});

const ay = (page: Page) => page.getByRole("combobox", { name: "Ay", exact: true });
const yil = (page: Page) => page.getByRole("combobox", { name: "Yıl", exact: true });
const show = (page: Page) => page.getByRole("button", { name: "Göster", exact: true });
const tsTable = (page: Page) => tableWith(page, "Çalışılan gün");
const lvTable = (page: Page) => tableWith(page, "Devreden");
const save = (page: Page) => page.getByRole("button", { name: "Kaydet", exact: true }).click();
const years = () => [thisYear() + 1, thisYear(), thisYear() - 1, thisYear() - 2].map(String);

// =============================================================================== puantaj (salt okunur)
test("PRJ-55 Müşteri Puantaj: bu ayın başlığı; giriş kartı yok", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto(prjUrl("alfa", "puantaj"));
  await expect(cardHeading(page, `${periodLabel(period(0))} puantajı`)).toBeVisible();
  await expect(cardHeading(page, "Puantaj gir / güncelle")).toHaveCount(0);
});

test("PRJ-56 timesheets.read yetkisiz kullanıcı → 404", async ({ page }) => {
  await loginAs(page, "musteriDar");
  await gotoNotFound(page, prjUrl("delta", "puantaj"));
});

test("PRJ-57 Ay/Yıl seçip “Göster” → ?ay=3&yil={yıl-1}, başlık o döneme göre", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto(prjUrl("alfa", "puantaj"));
  await ay(page).selectOption({ label: "Mart" });
  await yil(page).selectOption(String(thisYear() - 1));
  await show(page).click();
  await expectPath(page, prjUrl("alfa", "puantaj"), { ay: "3", yil: String(thisYear() - 1) });
  await expect(cardHeading(page, `Mart ${thisYear() - 1} puantajı`)).toBeVisible();
  // seed puantajları yalnız bu ay ve geçen aya ait
  await expect(page.getByText("Bu dönem için puantaj girilmemiş", { exact: true })).toBeVisible();
});

test("PRJ-58 Kaydı olmayan dönemde boş durum ve “Puantaj belgelerine git” bağlantısı", async ({ page }) => {
  await loginAs(page, "musteri");
  const p = period(-6);
  await page.goto(`${prjUrl("alfa", "puantaj")}?ay=${p.month}&yil=${p.year}`);
  await expect(page.getByText("Bu dönem için puantaj girilmemiş", { exact: true })).toBeVisible();
  await expect(page.getByText("Puantaj dosyalarını Belgeler sekmesinden de indirebilirsiniz.")).toBeVisible();
  await page.getByRole("link", { name: "Puantaj belgelerine git" }).click();
  await expectPath(page, prjUrl("alfa", "belgeler"), { kategori: "puantaj" });
});

test("PRJ-59 Satırlar ada göre; “Toplam” satırı sütun toplamları", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto(prjUrl("alfa", "puantaj"));
  const rows = SEED.timesheets.alfa![0];
  const expectedNames = trSort(rows.map((r) => fullName(r.person)));
  const shown = await columnTexts(tsTable(page), "Personel");
  expect(shown).toEqual([...expectedNames, "Toplam"]);
  const sum = (k: "worked" | "leave" | "absence" | "overtime") => rows.reduce((s, r) => s + r[k], 0);
  const total = await cellTexts(dataRows(tsTable(page), /^\s*Toplam/));
  expect(total.slice(0, 5)).toEqual(["Toplam", num(sum("worked")), num(sum("leave")), num(sum("absence")), num(sum("overtime"))]);
  for (const r of rows) {
    const c = await cellTexts(dataRows(tsTable(page), fullName(r.person)));
    expect(c.slice(0, 5)).toEqual([fullName(r.person), num(r.worked), num(r.leave), num(r.absence), num(r.overtime)]);
  }
  await expect(tsTable(page).getByRole("columnheader")).toHaveText(["Personel", "Çalışılan gün", "İzin", "Devamsızlık", "Fazla mesai (sa)", "Not"]);
});

test("PRJ-59 Geçen ayın notu “Not” sütununda", async ({ page }) => {
  await loginAs(page, "musteri");
  const p = period(-1);
  await page.goto(`${prjUrl("alfa", "puantaj")}?ay=${p.month}&yil=${p.year}`);
  const withNote = SEED.timesheets.alfa![-1].find((r) => r.note)!;
  await expect(dataRows(tsTable(page), fullName(withNote.person))).toContainText(withNote.note!);
});

test("PRJ-60 Yıl seçicisinde tam 4 yıl (bu yıl+1 … bu yıl−2)", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto(prjUrl("alfa", "puantaj"));
  expect(await selectOptions(yil(page))).toEqual(years());
  expect(await selectOptions(ay(page))).toEqual(Array.from({ length: 12 }, (_, i) => monthName(i + 1)));
});

// =============================================================================== puantaj (merkez)
test("PRJ-61 Merkez “Puantaj gir / güncelle” kartı; Personel listesinde yalnız aktif atamalılar", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(prjUrl("alfa", "puantaj"));
  await expect(cardHeading(page, "Puantaj gir / güncelle")).toBeVisible();
  await expect(page.getByText("Aynı personel ve dönem için kayıt varsa güncellenir.", { exact: true })).toBeVisible();
  await expect(page.getByText(`Dönem: ${periodLabel(period(0))}. Aynı personel ve dönem için kayıt varsa güncellenir.`)).toBeVisible();
  const opts = await comboOptions(page, "Personel");
  expect(opts.slice().sort()).toEqual(activeIn("alfa").map((a) => fullName(a.person)).sort());
});

test("PRJ-62 Personel seçmeden “Kaydet” → “Personel seçin”", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(prjUrl("alfa", "puantaj"));
  await save(page);
  await expect(alertMsg(page, "Personel seçin")).toBeVisible();
  await expect(statusMsg(page, "Puantaj kaydedildi.")).toHaveCount(0);
});

test("PRJ-63 Sayı doğrulamaları (31 / 0 / sayı / 400 sınırları)", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(prjUrl("alfa", "puantaj"));
  await chooseOption(page, "Personel", fullName("ahmet"));
  const cases: [string, string, string][] = [
    ["Çalışılan gün", "32", "Çalışılan gün en fazla 31 olabilir"],
    ["Çalışılan gün", "-1", "Çalışılan gün en az 0 olmalı"],
    ["Çalışılan gün", "abc", "Çalışılan gün geçerli bir sayı olmalı"],
    ["Fazla mesai", "401", "Fazla mesai en fazla 400 olabilir"],
  ];
  for (const [label, value, msg] of cases) {
    await field(page, label).fill(value);
    await save(page);
    await expect(alertMsg(page, msg)).toBeVisible();
    await field(page, label).fill("");
  }
  await expect(statusMsg(page, "Puantaj kaydedildi.")).toHaveCount(0);
});

// =============================================================================== izinler (salt okunur)
test("PRJ-66 İzin tablosu bu yılın; giriş kartı yalnız merkezde", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto(prjUrl("alfa", "izinler"));
  await expect(cardHeading(page, `${thisYear()} yıllık izin durumu`)).toBeVisible();
  await expect(lvTable(page).getByRole("columnheader")).toHaveText(["Personel", "Hak edilen", "Devreden", "Kullanılan", "Kalan"]);
  const withBalance = activeIn("alfa").filter((a) => SEED.leaveBalances[a.person]).map((a) => a.person);
  expect(await columnTexts(lvTable(page), "Personel")).toEqual(trSort(withBalance.map(fullName)));
  for (const k of withBalance) {
    const b = SEED.leaveBalances[k]!;
    const c = await cellTexts(dataRows(lvTable(page), fullName(k)));
    expect(c).toEqual([fullName(k), num(b.entitled), num(b.carried), num(b.used), num(b.entitled + b.carried - b.used)]);
  }
  await expect(cardHeading(page, "İzin bakiyesi gir / güncelle")).toHaveCount(0);

  await page.context().clearCookies();
  await loginAs(page, "admin");
  await page.goto(prjUrl("alfa", "izinler"));
  await expect(cardHeading(page, "İzin bakiyesi gir / güncelle")).toBeVisible();
});

test("PRJ-67 leaves.read yetkisiz → 404", async ({ page }) => {
  await loginAs(page, "musteriDar");
  await gotoNotFound(page, prjUrl("delta", "izinler"));
});

test("PRJ-68 Yıl seçip “Göster” → ?yil=YYYY, başlık o yıl", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto(prjUrl("alfa", "izinler"));
  expect(await selectOptions(yil(page))).toEqual(years());
  await yil(page).selectOption(String(thisYear() - 1));
  await show(page).click();
  await expectPath(page, prjUrl("alfa", "izinler"), { yil: String(thisYear() - 1) });
  await expect(cardHeading(page, `${thisYear() - 1} yıllık izin durumu`)).toBeVisible();
});

test("PRJ-69 Bakiye satırı olmayan yıl → “Bu yıl için izin bilgisi girilmemiş”", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto(`${prjUrl("alfa", "izinler")}?yil=${thisYear() - 2}`);
  await expect(page.getByText("Bu yıl için izin bilgisi girilmemiş", { exact: true })).toBeVisible();
  // aktif personelin bakiyesi olmayan proje (beta: Ayşe / Fatma)
  await page.goto(prjUrl("beta", "izinler"));
  await expect(page.getByText("Bu yıl için izin bilgisi girilmemiş", { exact: true })).toBeVisible();
});

test("PRJ-72 Merkez: personel seçmeden “Personel seçin”; Hak edilen 61 → “Hak edilen en fazla 60 olabilir”", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(prjUrl("alfa", "izinler"));
  await save(page);
  await expect(alertMsg(page, "Personel seçin")).toBeVisible();
  await field(page, "Hak edilen").fill("61");
  await save(page);
  await expect(alertMsg(page, "Hak edilen en fazla 60 olabilir")).toBeVisible();
  await expect(statusMsg(page, "İzin bakiyesi kaydedildi.")).toHaveCount(0);
});

// =============================================================================== veri değiştirenler
test("PRJ-64 Geçerli puantaj kaydedilir; aynı personel/dönem ikinci kayıt satırı günceller", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(prjUrl("alfa", "puantaj"));
  const who = fullName("zeynep");
  await chooseOption(page, "Personel", who);
  await field(page, "Çalışılan gün").fill("10");
  await field(page, "Fazla mesai").fill("2,5");
  await field(page, "Not").fill("İlk kayıt");
  await save(page);
  await expect(statusMsg(page, "Puantaj kaydedildi.")).toBeVisible();
  await expect(dataRows(tsTable(page), who)).toHaveCount(1);
  expect((await cellTexts(dataRows(tsTable(page), who))).slice(0, 6)).toEqual([who, num(10), num(0), num(0), num(2.5), "İlk kayıt"]);

  await chooseOption(page, "Personel", who);
  await field(page, "Çalışılan gün").fill("12");
  await save(page);
  await expect(statusMsg(page, "Puantaj kaydedildi.")).toBeVisible();
  await expect(dataRows(tsTable(page), who)).toHaveCount(1);
  // ilk kaydın mesajı hâlâ ekranda: tablo ikinci kaydın yenilemesiyle güncellenene kadar beklenir
  await expect(async () => expect((await cellTexts(dataRows(tsTable(page), who)))[1]).toBe(num(12))).toPass();
});

test("PRJ-65 Yalnız personel seçilip kaydedilince tüm sayılar 0", async ({ page }) => {
  await loginAs(page, "admin");
  const p = period(-6);
  await page.goto(`${prjUrl("alfa", "puantaj")}?ay=${p.month}&yil=${p.year}`);
  await expect(page.getByText(`Dönem: ${periodLabel(p)}. Aynı personel ve dönem için kayıt varsa güncellenir.`)).toBeVisible();
  await chooseOption(page, "Personel", fullName("ahmet"));
  await save(page);
  await expect(statusMsg(page, "Puantaj kaydedildi.")).toBeVisible();
  expect((await cellTexts(dataRows(tsTable(page), fullName("ahmet")))).slice(0, 5)).toEqual([fullName("ahmet"), "0", "0", "0", "0"]);
});

test("PRJ-73 Geçerli izin bakiyesi kaydedilir; aynı personel+yıl için tek satır kalır", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(prjUrl("alfa", "izinler"));
  const who = fullName("zeynep");
  await chooseOption(page, "Personel", who);
  await field(page, "Hak edilen").fill("14");
  await field(page, "Devreden").fill("1");
  await field(page, "Kullanılan").fill("2");
  await save(page);
  await expect(statusMsg(page, "İzin bakiyesi kaydedildi.")).toBeVisible();
  await expect(dataRows(lvTable(page), who)).toHaveCount(1);
  expect(await cellTexts(dataRows(lvTable(page), who))).toEqual([who, "14", "1", "2", "13"]);

  await chooseOption(page, "Personel", who);
  await field(page, "Kullanılan").fill("5");
  await save(page);
  await expect(statusMsg(page, "İzin bakiyesi kaydedildi.")).toBeVisible();
  await expect(dataRows(lvTable(page), who)).toHaveCount(1);
  // ilk kaydın mesajı hâlâ ekranda: tablo ikinci kaydın yenilemesiyle güncellenene kadar beklenir
  await expect(async () => expect(await cellTexts(dataRows(lvTable(page), who))).toEqual([who, "0", "0", "5", "-5"])).toPass();
});

test("PRJ-71 Ayrılmış personelin bakiyesi listede görünmez", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(prjUrl("alfa", "izinler"));
  await expect(dataRows(lvTable(page), fullName("mehmet"))).toHaveCount(1);
  // Mehmet Öztürk görevden alınır
  await page.goto(`${prjUrl("alfa", "personel")}?durum=tumu`);
  await dataRows(tableWith(page, "Ünvan / görev"), fullName("mehmet")).getByRole("button", { name: "Görevden al", exact: true }).click();
  await confirmWith(page, "Görevden al");
  await expect(statusMsg(page, /itibarıyla görevden alındı/)).toBeVisible();
  await page.goto(prjUrl("alfa", "izinler"));
  await expect(cardHeading(page, `${thisYear()} yıllık izin durumu`)).toBeVisible();
  await expect(dataRows(lvTable(page), fullName("mehmet"))).toHaveCount(0);
  await expect(dataRows(lvTable(page), fullName("ahmet"))).toHaveCount(1);
  void P;
});
