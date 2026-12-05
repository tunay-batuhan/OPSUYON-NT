/**
 * Denetimler (/denetimler, /denetimler/ekle). Envanter: operasyon.md §8, DNT-1…12.
 *
 * fixtures.mjs'te belge (documents) bloğu yok: süzgeç ve sıra denetimleri bu dosyada arayüzden eklenen raporlara
 * bakar (geçen ayın 5'i Gece / 6'sı Gündüz, Anadolu Plaza Güvenlik).
 */
import path from "node:path";
import type { Browser, Page } from "@playwright/test";
import { E2E_DIR, expect, fetchOutput, freshData, fx, pdfPageCount, tableRows, test, exactLabel } from "../../lib/harness";
import {
  alertMsg, asAdmin, cardHeading, chooseOption, confirmDialog, dmy, expectNoPermission, expectNotFound, expectPath, monthName,
  openAs, pageHeading, sectionTabs, setModule, statusMsg, thisPeriod, type UploadFile, filterSelect,
} from "./_helpers";

freshData();

const alfa = fx.projects.alfa;
const beta = fx.projects.beta;
const prev = fx.period(-1) as { year: number; month: number };
const iso = (d: number) => `${prev.year}-${String(prev.month).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
const inspTitle = (date: string, shift: "Gece" | "Gündüz", projectName: string) => `Denetim Raporu ${dmy(date)} ${shift} – ${projectName}`;
const NIGHT = { date: iso(5), shift: "Gece" as const, title: inspTitle(iso(5), "Gece", alfa.name) };
const DAY = { date: iso(6), shift: "Gündüz" as const, title: inspTitle(iso(6), "Gündüz", alfa.name) };
const OLD_YEAR = thisPeriod().year - 2; // yearOptions(): gelecek yıl … 2 yıl önce
const periodUrl = (extra = "") => `/denetimler?ay=${prev.month}&yil=${prev.year}${extra}`;

// ------------------------------------------------------------------------------------------------ yerel yardımcılar
async function realPdf(name: string): Promise<UploadFile> {
  const { PDFDocument } = await import(path.join(E2E_DIR, "..", "node_modules", "pdf-lib", "cjs", "index.js"));
  const doc = await PDFDocument.create();
  doc.addPage([200, 200]);
  return { name, mimeType: "application/pdf", buffer: Buffer.from(await doc.save()) };
}

const pdfLink = (page: Page, title: string) => page.getByRole("link", { name: `${title} PDF indir` });
const fileInput = (page: Page) => page.getByLabel(exactLabel("Dosya"));

async function addInspection(page: Page, o: { date: string; shift: "Gece" | "Gündüz"; title: string; visible: boolean; file: string }) {
  await page.goto("/denetimler/ekle");
  await chooseOption(page, "Proje adı", alfa.name);
  await page.getByLabel("Denetim tarihi").fill(o.date);
  await page.getByLabel("Vardiya").selectOption({ label: o.shift });
  await fileInput(page).setInputFiles(await realPdf(o.file));
  await expect(page.getByText(`${o.file} yüklendi`)).toBeVisible();
  await expect(page.getByText(o.title)).toBeVisible(); // başlık önizlemesi
  if (!o.visible) await page.getByRole("checkbox", { name: "Müşteri görebilsin" }).uncheck();
  await page.getByRole("button", { name: "Denetimi ekle" }).click();
  await expect(statusMsg(page, `Denetim raporu eklendi: ${o.title}`)).toBeVisible();
}

// ================================================================================================ salt okunur
test("DNT-1 Açılışta bu ay ve yıl seçili, kart başlığı '<Ay> <Yıl>'", async ({ page }) => {
  const { year, month } = thisPeriod();
  await openAs(page, "admin", "/denetimler");
  await expect(pageHeading(page, "Denetimler")).toBeVisible();
  await expect(page.getByText("Yapılan denetimlerin raporları.")).toBeVisible();
  await expect(filterSelect(page, "Ay")).toHaveValue(String(month));
  await expect(filterSelect(page, "Yıl")).toHaveValue(String(year));
  await expect(cardHeading(page, `${monthName(month)} ${year}`)).toBeVisible();
  await expect(page.getByText(/^\d+ kayıt$/)).toBeVisible();
  await expect(sectionTabs(page).getByRole("link", { name: "Yeni denetim ekle" })).toBeVisible();
});

test("DNT-9 /denetimler/ekle: müşteri → /panel; izinsiz merkez → /merkez?yetki=yok", async ({ page }) => {
  await openAs(page, "musteri", "/denetimler/ekle");
  await expectPath(page, "/panel");
  await page.context().clearCookies();
  await openAs(page, "kisitli", "/denetimler/ekle");
  await expectNoPermission(page);
});

test("DNT-10 Boş gönderim: proje, tarih, vardiya ve dosya hataları", async ({ page }) => {
  await openAs(page, "admin", "/denetimler/ekle");
  await expect(cardHeading(page, "Yeni denetim ekle")).toBeVisible();
  await page.getByRole("button", { name: "Denetimi ekle" }).click();
  await expect(alertMsg(page, "Proje seçin")).toBeVisible();
  await expect(alertMsg(page, "Denetim tarihi zorunlu")).toBeVisible();
  await expect(alertMsg(page, "Gece veya gündüz seçin")).toBeVisible();
  await expect(alertMsg(page, "Önce bir dosya seçin")).toBeVisible();
});

// ================================================================================================ ekleme
test("DNT-11 Gece denetimi + PDF: başlık önizlemesi, kayıt sonrası ilgili dönemde listelenir", async ({ page }) => {
  await openAs(page, "admin", "/denetimler/ekle");
  await expect(page.getByText("Başlık (otomatik):")).toContainText("alanlar doldurulunca oluşur");
  await addInspection(page, { ...NIGHT, visible: true, file: "denetim-gece.pdf" });
  await page.goto(periodUrl());
  await expect(cardHeading(page, `${monthName(prev.month)} ${prev.year}`)).toBeVisible();
  const row = page.getByRole("row").filter({ has: pdfLink(page, NIGHT.title) });
  await expect(row).toHaveCount(1);
  await expect(row).toContainText(dmy(NIGHT.date));
  await expect(row).toContainText("Gece");
  await expect(row).toContainText(alfa.name);
});

test("DNT-12 'Müşteri görebilsin' işaretsiz rapor müşteri listesinde görünmez", async ({ page }) => {
  await openAs(page, "admin", "/denetimler/ekle");
  await addInspection(page, { ...DAY, visible: false, file: "denetim-gunduz.pdf" });
  await page.goto(periodUrl());
  await expect(pdfLink(page, DAY.title)).toBeVisible();
  await page.context().clearCookies();
  await openAs(page, "musteri", periodUrl());
  await expect(pdfLink(page, NIGHT.title)).toBeVisible();
  await expect(pdfLink(page, DAY.title)).toHaveCount(0);
});

// ================================================================================================ liste (DNT-11/12 kayıtlarıyla)
/**
 * DNT-11/12'nin eklediği iki rapor yoksa yeniden ekler. Bir test kırılınca işçi yeniden başlar ve freshData veriyi
 * yeniden yükler; o zaman bu kayıtlar silinmiş olur ve sonraki liste testleri de kırmızıya düşerdi.
 */
async function ensureInspections(browser: Browser) {
  await asAdmin(browser, async (page) => {
    await page.goto(periodUrl());
    await expect(page.getByText(/^\d+ kayıt$/)).toBeVisible(); // akışla gelen liste yerleşti
    const missing = [
      { ...NIGHT, visible: true, file: "denetim-gece.pdf" },
      { ...DAY, visible: false, file: "denetim-gunduz.pdf" },
    ];
    for (const o of missing) {
      if ((await pdfLink(page, o.title).count()) === 0) await addInspection(page, o);
      await page.goto(periodUrl());
      await expect(page.getByText(/^\d+ kayıt$/)).toBeVisible();
    }
  });
}

test.describe("liste", () => {
  test.beforeAll(async ({ browser }) => {
    await ensureInspections(browser);
  });

  test("DNT-3 Gece / Gündüz = Gece → yalnız gece denetimleri (DNT-11/12 kayıtlarıyla)", async ({ page }) => {
    await openAs(page, "admin", periodUrl());
    await page.getByLabel("Gece / Gündüz").selectOption({ label: "Gece" });
    await page.getByRole("button", { name: "Filtrele" }).click();
    await expectPath(page, "/denetimler", { vardiya: "gece" });
    await expect(pdfLink(page, DAY.title)).toHaveCount(0);
    await expect(pdfLink(page, NIGHT.title)).toBeVisible();
    const rows = await tableRows(page);
    expect(rows.length).toBeGreaterThan(0);
    for (const r of rows) expect(r.split(" | ")[1]).toBe("Gece");
  });

  test("DNT-4 Proje süzgeci, ay/yıl değişimi; boşta 'Bu dönemde denetim kaydı yok' (DNT-11/12 kayıtlarıyla)", async ({ page }) => {
    await openAs(page, "admin", periodUrl());
    await filterSelect(page, "Proje").selectOption(beta.id);
    await page.getByRole("button", { name: "Filtrele" }).click();
    await expectPath(page, "/denetimler", { proje: beta.id });
    await expect(pdfLink(page, NIGHT.title)).toHaveCount(0);
    for (const r of await tableRows(page)) expect(r).toContain(beta.name);

    await page.goto(periodUrl(`&proje=${alfa.id}`));
    await expect(pdfLink(page, NIGHT.title)).toBeVisible();
    await expect(pdfLink(page, DAY.title)).toBeVisible();

    await filterSelect(page, "Yıl").selectOption(String(OLD_YEAR));
    await page.getByRole("button", { name: "Filtrele" }).click();
    await expectPath(page, "/denetimler", { yil: String(OLD_YEAR) });
    await expect(page.getByText("Bu dönemde denetim kaydı yok")).toBeVisible();
    await expect(page.getByText("“Yeni denetim ekle” sekmesinden denetim raporu yükleyebilirsiniz.")).toBeVisible();
    await expect(page.getByText("0 kayıt", { exact: true })).toBeVisible();
  });

  test("DNT-5 Satırlar denetim tarihine göre yeniden eskiye (DNT-11/12 kayıtlarıyla)", async ({ page }) => {
    await openAs(page, "admin", periodUrl());
    await expect(pdfLink(page, NIGHT.title)).toBeVisible(); // akışla gelen tablo yerleşti
    const dates = (await tableRows(page)).map((r) => r.split(" | ")[0].split(".").reverse().join("-"));
    expect(dates.length).toBeGreaterThanOrEqual(2);
    expect([...dates].sort().reverse()).toEqual(dates);
    expect(dates.indexOf(DAY.date)).toBeLessThan(dates.indexOf(NIGHT.date));
  });

  test("DNT-6 Müşteride Sil ve sekmeler yok; yalnız müşteriye açık raporlar (DNT-11/12 kayıtlarıyla)", async ({ page }) => {
    await openAs(page, "musteri", periodUrl());
    await expect(pageHeading(page, "Denetimler")).toBeVisible();
    await expect(sectionTabs(page)).toHaveCount(0);
    await expect(page.getByRole("button", { name: /— sil$/ })).toHaveCount(0);
    await expect(pdfLink(page, NIGHT.title)).toBeVisible();
    await expect(pdfLink(page, DAY.title)).toHaveCount(0);
    await page.goto(`/denetimler?ay=1&yil=${OLD_YEAR}`);
    await expect(page.getByText("Bu dönemde denetim kaydı yok")).toBeVisible();
    await expect(page.getByText("“Yeni denetim ekle” sekmesinden denetim raporu yükleyebilirsiniz.")).toHaveCount(0);
  });

  test("DNT-8 PDF rozeti dosyayı indirir; Görüntüle altta açar", async ({ page }) => {
    await openAs(page, "admin", periodUrl());
    const href = await pdfLink(page, NIGHT.title).getAttribute("href");
    const out = await fetchOutput(page.request, href!);
    expect([302, 303, 307]).toContain(out.status);
    expect(out.location ?? "").toMatch(/download=denetim-gece\.pdf/);
    const file = await page.request.get(out.location!);
    expect(file.status()).toBe(200);
    expect(file.headers()["content-type"] ?? "").toContain("application/pdf");
    expect(await pdfPageCount(await file.body())).toBe(1);

    await page.getByRole("button", { name: `${NIGHT.title} — görüntüle` }).click();
    await expect(page.getByRole("button", { name: `${NIGHT.title} — görüntüle`, pressed: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Görüntüleyiciyi kapat" })).toBeVisible();
  });

  test("DNT-7 Merkez Sil onayı → satır kalkar", async ({ page }) => {
    await openAs(page, "admin", periodUrl());
    await page.getByRole("button", { name: `${DAY.title} — sil` }).click();
    const dlg = confirmDialog(page);
    await expect(dlg.getByText(`“${DAY.title}” silinsin mi?`)).toBeVisible();
    await dlg.getByRole("button", { name: "Sil", exact: true }).click();
    await expect(pdfLink(page, DAY.title)).toHaveCount(0);
    await page.reload();
    await expect(pdfLink(page, DAY.title)).toHaveCount(0);
    await expect(pdfLink(page, NIGHT.title)).toBeVisible();
  });
});

// ================================================================================================ erişim (modül kapatır)
test("DNT-2 inspections.read yok ya da modül kapalı → 404", async ({ page, browser }) => {
  await openAs(page, "musteriDar", "/denetimler");
  await expectNotFound(page);
  await page.context().clearCookies();
  await openAs(page, "kisitli", "/denetimler");
  await expectNotFound(page);
  await page.context().clearCookies();

  await setModule(browser, "denetimler", false);
  try {
    await openAs(page, "musteri", "/denetimler");
    await expectNotFound(page);
  } finally {
    await setModule(browser, "denetimler", true);
  }
});
