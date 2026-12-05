/**
 * Proje › Excel aktar sekmesi (/projeler/[id]/aktar) ve şablon indirme (/api/imports/template).
 * Envanter: projeler-personel.md PRJ-107…PRJ-124.
 * Ön koşul: "Projeler" müşteri ekranı seed'de KAPALI; dosya başında açılır.
 * Sıra: salt okunur / önizleme (kaydetmeyen) → içe aktaranlar → rol değiştiren (PRJ-108 kısıtlı rol).
 * Dosyalar exceljs ile (kökteki node_modules) testte üretilir.
 */
import type { Page } from "@playwright/test";
import { expect, fetchOutput, freshData, fx, loginAs, test, exactLabel } from "../../lib/harness";
import {
  IMPORT_DROP_TEXT, IMPORT_TYPES, P, SEED, XLSX_MIME, cardHeading, cellTexts, columnTexts, commitButton, dataRows, day, dmy,
  esc, expectPath, gotoNotFound, importFileInput, importRadio, main, monthName, num, pair, period, prjUrl, previewButton,
  readXlsx, sectionTabs, setModule, setRolePerms, tableWith, thisYear, xlsxFile, type ImportType,
} from "./_helpers";

freshData();
test.beforeAll(async ({ browser }) => {
  await setModule(browser, "projeler", true);
});

const COLUMNS: Record<ImportType, { label: string; required?: boolean }[]> = {
  timesheet: ["Sicil No", "Ad Soyad", "Yıl", "Ay", "Çalışılan Gün", "İzin", "Devamsızlık", "Fazla Mesai (sa)", "Not"].map((label) => ({ label })),
  leave: ["Sicil No", "Ad Soyad", "Yıl", "Hak Edilen", "Devreden", "Kullanılan"].map((label) => ({ label })),
  personnel: [
    { label: "Sicil No" }, { label: "Ad", required: true }, { label: "Soyad", required: true }, { label: "Ünvan" }, { label: "Telefon" },
    { label: "E-posta" }, { label: "İşe Giriş" }, { label: "TC Kimlik No" }, { label: "IBAN" }, { label: "Görev" },
  ],
  ledger: [
    { label: "Tarih", required: true }, { label: "Belge No" }, { label: "Açıklama" }, { label: "Borç" }, { label: "Alacak" }, { label: "Bakiye" },
  ],
};
const TYPES = Object.keys(IMPORT_TYPES) as ImportType[];
const wizAy = (page: Page) => page.getByRole("combobox", { name: "Ay", exact: true });
const wizYil = (page: Page) => page.getByRole("combobox", { name: "Yıl", exact: true });
/**
 * Tür seçimi. Radyo sr-only (1 px, kırpılmış): `check({ force: true })` noktaya tıklayıp başka yere düşüyordu (PRJ-112),
 * kullanıcı gibi kartın başlığına tıklanır.
 */
async function pick(page: Page, t: ImportType) {
  await page.getByRole("group", { name: "1 · Ne aktarılacak?" }).getByText(IMPORT_TYPES[t], { exact: true }).click();
  await expect(importRadio(page, t)).toBeChecked();
}
const history = (page: Page) => tableWith(page, "Aktarılan");
const previewTable = (page: Page) => tableWith(page, "Kayıt");
const onlyErrors = (page: Page) => page.getByRole("checkbox", { name: "Yalnızca hatalı satırları göster" });
const recognizedList = (page: Page) => page.getByRole("group").filter({ has: page.getByText("Tanınan sütunlar", { exact: true }) }).getByRole("listitem");

/** Puantaj dosyası: Ahmet (sicil), Mehmet (ad), bir eşleşmeyen kişi. */
const timesheetRows = () => [
  ["Sicil No", "Ad Soyad", "Çalışılan Gün", "Fazla Mesai (sa)"],
  [fx.personnel.ahmet.no, "", 21, 4],
  ["", fx.personnel.mehmet.firstName + " " + fx.personnel.mehmet.lastName, 19, 0],
  ["", "Ali Veli", 20, 0],
];
const UNMATCHED = `"Ali Veli" bu projede aktif görevli personelle eşleşmedi`;

async function openWizard(page: Page, t?: ImportType) {
  await loginAs(page, "admin");
  await page.goto(`${prjUrl("alfa", "aktar")}${t ? `?tur=${t}` : ""}`);
  await expect(cardHeading(page, "Excel ile toplu aktarım")).toBeVisible();
}
async function preview(page: Page, file: Awaited<ReturnType<typeof xlsxFile>> | { name: string; mimeType: string; buffer: Buffer }) {
  await importFileInput(page).setInputFiles(file);
  await previewButton(page).click();
}

// =============================================================================== erişim / ekran
test("PRJ-107 Müşteri (imports.manage yok) aktar sayfası 404; sekme görünmez", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto(prjUrl("alfa"));
  await expect(sectionTabs(page).getByRole("link", { name: "Excel aktar" })).toHaveCount(0);
  await gotoNotFound(page, prjUrl("alfa", "aktar"));
});

test("PRJ-108 Merkez (tüm yönetim yetkileri) 4 tür kartı görür", async ({ page }) => {
  await openWizard(page);
  await expect(page.getByText("1 · Ne aktarılacak?")).toBeVisible();
  for (const t of TYPES) await expect(importRadio(page, t)).toHaveCount(1);
  await expect(page.getByRole("radio")).toHaveCount(4);
  await expect(page.getByText("Dosyayı yükleyin, önizlemede hataları görün, onaylayınca projeye işlensin. Hatalı satırlar atlanır; diğerleri aktarılır.")).toBeVisible();
});

test("PRJ-109 ?tur=ledger → “Cari hesap ekstresi” seçili, Dönem alanı yok", async ({ page }) => {
  await openWizard(page, "ledger");
  await expect(importRadio(page, "ledger")).toBeChecked();
  await expect(wizAy(page)).toHaveCount(0);
  await expect(wizYil(page)).toHaveCount(0);
  await expect(page.getByText(/^Dönem/)).toHaveCount(0);
});

test("PRJ-110 Dönem: Puantaj → Ay + Yıl; Yıllık izin → yalnız Yıl; Personel listesi → yok", async ({ page }) => {
  await openWizard(page);
  await pick(page, "timesheet");
  await expect(wizAy(page)).toBeVisible();
  await expect(wizYil(page)).toBeVisible();
  await expectSelectedText(page, wizAy(page), monthName(new Date().getMonth() + 1));
  await expect(wizYil(page).getByRole("option")).toHaveText([thisYear() + 1, thisYear(), thisYear() - 1, thisYear() - 2].map(String));
  await pick(page, "leave");
  await expect(wizAy(page)).toHaveCount(0);
  await expect(wizYil(page)).toBeVisible();
  await pick(page, "personnel");
  await expect(wizAy(page)).toHaveCount(0);
  await expect(wizYil(page)).toHaveCount(0);
});

async function expectSelectedText(page: Page, select: ReturnType<typeof wizAy>, label: string) {
  void page;
  await expect(select.getByRole("option", { name: label, exact: true, selected: true })).toHaveCount(1);
}

test("PRJ-111 Şablon indirme: opsuyon-{tür}-sablon.xlsx, başlık satırı + “Açıklama” sayfası", async ({ page }) => {
  await openWizard(page);
  for (const t of TYPES) {
    await pick(page, t);
    const link = main(page).getByRole("link", { name: `${IMPORT_TYPES[t]} şablonunu indir (.xlsx)` });
    await expect(link).toHaveAttribute("href", `/api/imports/template?type=${t}`);
    const out = await fetchOutput(page.request, `/api/imports/template?type=${t}`);
    expect(out.status).toBe(200);
    expect(out.contentType).toContain(XLSX_MIME);
    expect(out.filename).toBe(`opsuyon-${t}-sablon.xlsx`);
    const x = await readXlsx(out.body!);
    expect(x.sheets).toEqual([IMPORT_TYPES[t].slice(0, 28), "Açıklama"]);
    expect(x.header).toEqual(COLUMNS[t].map((c) => c.label));
  }
  const bad = await fetchOutput(page.request, "/api/imports/template?type=yok");
  expect(bad.status).toBe(400);
});

test("PRJ-111 Şablon adresi yetkisiz kullanıcıya 403", async ({ page }) => {
  await loginAs(page, "musteri");
  const out = await fetchOutput(page.request, "/api/imports/template?type=timesheet");
  expect(out.status).toBe(403);
});

test("PRJ-112 “Tanınan sütunlar” türün sütunlarını listeler; zorunlular işaretli", async ({ page }) => {
  await openWizard(page);
  for (const t of ["timesheet", "personnel", "ledger"] as ImportType[]) {
    await pick(page, t);
    await page.getByText("Tanınan sütunlar", { exact: true }).click();
    const items = recognizedList(page);
    await expect(items).toHaveCount(COLUMNS[t].length);
    for (let i = 0; i < COLUMNS[t].length; i++) {
      const c = COLUMNS[t][i];
      await expect(items.nth(i)).toContainText(new RegExp(`^\\s*${esc(c.label)}`));
      await expect(items.nth(i).getByLabel(exactLabel("zorunlu"))).toHaveCount(c.required ? 1 : 0);
    }
    await page.getByText("Tanınan sütunlar", { exact: true }).click();
  }
});

test("PRJ-113 Dosya seçilmemişken “Önizle ve doğrula” pasif", async ({ page }) => {
  await openWizard(page);
  await expect(page.getByText(IMPORT_DROP_TEXT)).toBeVisible();
  await expect(previewButton(page)).toBeDisabled();
});

test("PRJ-114 .xls / .csv dosyası reddedilir", async ({ page }) => {
  const msg = "Yalnızca .xlsx dosyaları desteklenir. Eski .xls veya .csv dosyasını Excel'de 'Farklı kaydet → Excel Çalışma Kitabı (.xlsx)' ile dönüştürün.";
  await openWizard(page, "timesheet");
  await preview(page, { name: "eski.xls", mimeType: "application/vnd.ms-excel", buffer: Buffer.from("xls") });
  await expect(page.getByRole("alert").filter({ hasText: msg })).toBeVisible();
  await preview(page, { name: "liste.csv", mimeType: "text/csv", buffer: Buffer.from("Sicil No;Ad Soyad\n") });
  await expect(page.getByRole("alert").filter({ hasText: msg })).toBeVisible();
});

test("PRJ-115 10 MB üstü dosya → “Dosya 10 MB'tan büyük olamaz.”", async ({ page }) => {
  await openWizard(page, "timesheet");
  await preview(page, { name: "buyuk.xlsx", mimeType: XLSX_MIME, buffer: Buffer.alloc(11 * 1024 * 1024) });
  await expect(page.getByRole("alert").filter({ hasText: "Dosya 10 MB'tan büyük olamaz." })).toBeVisible();
});

test("PRJ-116 Başlıkları tanınmayan dosya → “Başlık satırı tanınamadı…”", async ({ page }) => {
  await openWizard(page, "timesheet");
  await preview(page, await xlsxFile([["Foo", "Bar"], ["1", "2"]], "taninmaz.xlsx"));
  await expect(page.getByRole("alert").filter({
    hasText: "Başlık satırı tanınamadı. Şablondaki sütun başlıklarını kullanın (örn. Sicil No, Ad Soyad, Yıl).",
  })).toBeVisible();
});

test("PRJ-117 Geçerli puantaj önizlemesi: kutular, sayfa / başlık / eşleşen sütun bilgisi, satır tablosu", async ({ page }) => {
  await openWizard(page, "timesheet");
  await preview(page, await xlsxFile(timesheetRows(), "puantaj-deneme.xlsx"));
  await expect(pair(page, "Toplam satır", 3)).toBeVisible();
  await expect(pair(page, "Aktarılmaya hazır", 2)).toBeVisible();
  await expect(pair(page, "Hatalı (atlanacak)", 1)).toBeVisible();
  await expect(page.getByText("Sayfa: Sayfa1 · başlık satırı: 1 · eşleşen sütunlar: Sicil No, Ad Soyad, Çalışılan Gün, Fazla Mesai (sa)")).toBeVisible();
  await expect(previewTable(page).getByRole("columnheader")).toHaveText(["Satır", "Durum", "Kayıt", "Ayrıntı"]);
  expect(await columnTexts(previewTable(page), "Satır")).toEqual(["2", "3", "4"]);
  const p = period(0);
  const ahmet = dataRows(previewTable(page), `${fx.personnel.ahmet.firstName} ${fx.personnel.ahmet.lastName}`);
  await expect(ahmet.getByRole("img", { name: "Hazır" })).toBeVisible();
  await expect(ahmet).toContainText(`${p.month}/${p.year} · 21 gün · 0 izin · 0 devamsız · 4 sa`);
  const bad = dataRows(previewTable(page), "Ali Veli");
  await expect(bad.getByRole("img", { name: "Hatalı" })).toBeVisible();
  await expect(bad).toContainText(UNMATCHED);
  await expect(commitButton(page)).toHaveText("2 satırı içe aktar");
  await expect(page.getByText("Hatalı 1 satır aktarılmaz. Dosyayı düzeltip yeniden yükleyebilirsiniz.")).toBeVisible();
  // Not: hatalı satırın kırmızı arka planı yalnız görsel; durum simgesinin adı ("Hatalı") denetlenir.
});

test("PRJ-118 “Yalnızca hatalı satırları göster” yalnız hatalı satırları listeler", async ({ page }) => {
  await openWizard(page, "timesheet");
  await preview(page, await xlsxFile(timesheetRows(), "puantaj-deneme.xlsx"));
  await expect(dataRows(previewTable(page))).toHaveCount(3);
  await onlyErrors(page).check();
  await expect(dataRows(previewTable(page))).toHaveCount(1);
  await expect(dataRows(previewTable(page), "Ali Veli")).toHaveCount(1);
  await onlyErrors(page).uncheck();
  await expect(dataRows(previewTable(page))).toHaveCount(3);
});

test("PRJ-119 Önizleme sonrası tür ya da dönem değişince önizleme kaybolur", async ({ page }) => {
  await openWizard(page, "timesheet");
  const file = await xlsxFile(timesheetRows(), "puantaj-deneme.xlsx");
  await preview(page, file);
  await expect(previewTable(page)).toBeVisible();
  await pick(page, "leave");
  await expect(previewTable(page)).toHaveCount(0);
  await expect(page.getByText("Toplam satır", { exact: true })).toHaveCount(0);

  await pick(page, "timesheet");
  await preview(page, file);
  await expect(previewTable(page)).toBeVisible();
  const other = period(-1).month === period(0).month ? period(-2) : period(-1);
  await wizAy(page).selectOption({ label: monthName(other.month) });
  await expect(previewTable(page)).toHaveCount(0);
});

test("PRJ-121 Tüm satırları hatalı dosyada “0 satırı içe aktar” pasif", async ({ page }) => {
  await openWizard(page, "timesheet");
  await preview(page, await xlsxFile([["Sicil No", "Ad Soyad", "Çalışılan Gün"], ["X-1", "", 5], ["", "Ali Veli", 32]], "hepsi-hatali.xlsx"));
  await expect(pair(page, "Aktarılmaya hazır", 0)).toBeVisible();
  await expect(commitButton(page)).toHaveText("0 satırı içe aktar");
  await expect(commitButton(page)).toBeDisabled();
  await expect(page.getByText(`Sicil no "X-1" bu projede aktif görevli personelle eşleşmedi`)).toBeVisible();
  await expect(page.getByText("Çalışılan gün 0-31 arasında olmalı (32)")).toBeVisible();
});

test("PRJ-123 Hiç aktarım yapılmamış projede “Henüz aktarım yapılmadı”; seed aktarımları alfa'da listelenir", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(prjUrl("beta", "aktar"));
  await expect(cardHeading(page, "Son aktarımlar")).toBeVisible();
  await expect(page.getByText("Henüz aktarım yapılmadı", { exact: true })).toBeVisible();
  await page.goto(prjUrl("alfa", "aktar"));
  await expect(history(page).getByRole("columnheader")).toHaveText(["Dosya", "Tür", "Satır", "Aktarılan", "Hatalı", "Durum", "Tarih"]);
  for (const imp of SEED.imports) {
    const c = await cellTexts(dataRows(history(page), imp.file));
    // sayaçlar `?? "—"` ile yazılır: 0 "0" görünür, yalnız boş (null) "—"
    const n = (v: number | null) => (v === null ? "—" : num(v));
    expect(c.slice(0, 6)).toEqual([imp.file, imp.kind, n(imp.total), n(imp.ok), n(imp.failed), imp.status]);
  }
});

test("PRJ-124 Dosya alana sürükleyip bırakılınca dosya adı görünür", async ({ page }) => {
  await openWizard(page, "timesheet");
  const f = await xlsxFile(timesheetRows(), "surukle-birak.xlsx");
  const dt = await page.evaluateHandle(
    ({ b64, name, type }) => {
      const bytes = Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0));
      const data = new DataTransfer();
      data.items.add(new File([bytes], name, { type }));
      return data;
    },
    { b64: f.buffer.toString("base64"), name: f.name, type: f.mimeType },
  );
  const zone = page.getByText(IMPORT_DROP_TEXT, { exact: true });
  await zone.dispatchEvent("dragover", { dataTransfer: dt });
  await zone.dispatchEvent("drop", { dataTransfer: dt });
  await expect(page.getByText(f.name, { exact: true })).toBeVisible();
  await expect(previewButton(page)).toBeEnabled();
});

// =============================================================================== içe aktaranlar
test("PRJ-120 İçe aktar: başarı mesajı, “Son aktarımlar”da “Tamamlandı”, puantaj sekmesinde kayıtlar", async ({ page }) => {
  const p = period(-6);
  await openWizard(page, "timesheet");
  await wizAy(page).selectOption({ label: monthName(p.month) });
  await wizYil(page).selectOption(String(p.year));
  await preview(page, await xlsxFile(timesheetRows(), "puantaj-aktar.xlsx"));
  await commitButton(page).click();
  await expect(page.getByRole("status").filter({
    hasText: "2 satır içe aktarıldı, 1 satır hatalı olduğu için atlandı. Dosya işlem kaydına eklendi.",
  })).toBeVisible({ timeout: 60_000 });
  await expect(previewTable(page)).toHaveCount(0);
  await expect(page.getByText(IMPORT_DROP_TEXT)).toBeVisible();
  const row = dataRows(history(page), "puantaj-aktar.xlsx");
  await expect(row).toHaveCount(1);
  expect((await cellTexts(row)).slice(1, 6)).toEqual([IMPORT_TYPES.timesheet, "3", "2", "1", "Tamamlandı"]);

  await page.goto(`${prjUrl("alfa", "puantaj")}?ay=${p.month}&yil=${p.year}`);
  const ts = tableWith(page, "Çalışılan gün");
  expect((await cellTexts(dataRows(ts, `${fx.personnel.ahmet.firstName} ${fx.personnel.ahmet.lastName}`)))[1]).toBe("21");
  expect((await cellTexts(dataRows(ts, `${fx.personnel.mehmet.firstName} ${fx.personnel.mehmet.lastName}`)))[1]).toBe("19");
});

test("PRJ-122 Ekstrede tek hatalı satır varken içe aktarma reddedilir, hiçbir satır kaydedilmez", async ({ page }) => {
  await openWizard(page, "ledger");
  const rows = [
    ["Tarih", "Belge No", "Açıklama", "Borç", "Alacak", "Bakiye"],
    [dmy(day(-3)), "FT-901", "Hizmet bedeli", 1000, 0, 1000],
    ["abc", "HV-901", "Tahsilat", 0, 500, 500],
  ];
  await preview(page, await xlsxFile(rows, "ekstre-hatali.xlsx"));
  await expect(page.getByText(`Tarih geçersiz ("abc")`)).toBeVisible();
  await commitButton(page).click();
  await expect(page.getByRole("alert").filter({
    hasText: "Ekstrede 1 hatalı satır var. Bakiyenin doğru olması için tüm satırlar geçerli olmalı; dosyayı düzeltip yeniden yükleyin.",
  })).toBeVisible({ timeout: 60_000 });
  await page.goto(prjUrl("alfa", "finans"));
  await expect(page.getByText(`${SEED.ledger.alfa.current.file} · ${SEED.ledger.alfa.current.rows} satır`, { exact: true })).toBeVisible();
});

// =============================================================================== rol değiştiren
test("PRJ-108 Yalnız imports.manage + timesheets.manage yetkili merkez rolünde yalnız “Puantaj” kartı", async ({ page, browser }) => {
  await setRolePerms(browser, { scope: "staff", roleName: fx.roles.kisitli.name, add: ["imports.manage", "timesheets.manage"] });
  await loginAs(page, "kisitli");
  await page.goto(prjUrl("alfa", "aktar"));
  await expect(page.getByRole("radio")).toHaveCount(1);
  await expect(importRadio(page, "timesheet")).toBeChecked();
  void P; void expectPath;
});
