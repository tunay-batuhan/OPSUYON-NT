/**
 * Risk Analizi (/risk-analizi, /risk-analizi/ekle). Envanter: operasyon.md §3, RSK-1…15.
 *
 * fixtures.mjs'te belge (documents) bloğu yok: liste/süzgeç denetimleri bu dosyada arayüzden eklenen raporlara bakar
 * (başlıkları uygulama "Risk Analizi AA/YYYY – Proje" diye üretir).
 */
import fs from "node:fs";
import path from "node:path";
import type { Browser, Page } from "@playwright/test";
import { E2E_DIR, expect, fetchOutput, freshData, fx, pdfPageCount, test, exactLabel } from "../../lib/harness";
import {
  alertMsg, asAdmin, cardHeading, chooseOption, confirmDialog, expectNoPermission, expectNotFound, expectPath, openAs,
  pageHeading, sectionTabs, setModule, statusMsg, thisPeriod, type UploadFile, filterSelect,
} from "./_helpers";

freshData();

const alfa = fx.projects.alfa;
const beta = fx.projects.beta;
const { year } = thisPeriod();
const pad = (n: number) => String(n).padStart(2, "0");
const riskTitle = (month: number, projectName: string) => `Risk Analizi ${pad(month)}/${year} – ${projectName}`;
const VISIBLE = { month: 3, monthName: "Mart", title: riskTitle(3, alfa.name) };
const HIDDEN = { month: 4, monthName: "Nisan", title: riskTitle(4, alfa.name) };

// ------------------------------------------------------------------------------------------------ yerel yardımcılar
/** pdf-lib ile üretilmiş geçerli tek sayfalık PDF (indirilen dosyanın sayfa sayısı okunabilsin). */
async function realPdf(name: string): Promise<UploadFile> {
  const { PDFDocument } = await import(path.join(E2E_DIR, "..", "node_modules", "pdf-lib", "cjs", "index.js"));
  const doc = await PDFDocument.create();
  doc.addPage([200, 200]);
  return { name, mimeType: "application/pdf", buffer: Buffer.from(await doc.save()) };
}

/** Büyük dosya: tampon yerine diskteki yol (Playwright'ın tampon sınırına takılmasın). */
function bigFilePath(mb: number, name: string): string {
  const p = test.info().outputPath(name);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, Buffer.alloc(mb * 1024 * 1024));
  return p;
}

/** /api/documents/<id>: imzalı adrese yönlendirir (download=dosya adı); hedef PDF'tir. */
async function expectDocDownload(page: Page, href: string) {
  const out = await fetchOutput(page.request, href);
  expect([302, 303, 307]).toContain(out.status);
  expect(out.location ?? "").toMatch(/download=/);
  const file = await page.request.get(out.location!);
  expect(file.status()).toBe(200);
  expect(file.headers()["content-type"] ?? "").toContain("application/pdf");
  expect(await pdfPageCount(await file.body())).toBeGreaterThan(0);
}

const docRow = (page: Page, title: string) => page.getByRole("row").filter({ hasText: title });
const fileInput = (page: Page) => page.getByLabel(exactLabel("Dosya"));

async function addRisk(page: Page, opts: { project: string; monthName: string; visible: boolean; file: UploadFile }) {
  await page.goto("/risk-analizi/ekle");
  await chooseOption(page, "Proje adı", opts.project);
  await page.getByLabel(exactLabel("Ay")).selectOption({ label: opts.monthName });
  await page.getByLabel(exactLabel("Yıl")).selectOption(String(year));
  await fileInput(page).setInputFiles(opts.file);
  await expect(page.getByText(`${opts.file.name} yüklendi`)).toBeVisible();
  if (!opts.visible) await page.getByRole("checkbox", { name: "Müşteri görebilsin" }).uncheck();
  await page.getByRole("button", { name: "Risk analizini ekle" }).click();
}

// ================================================================================================ salt okunur
test("RSK-1 Merkez: 4 süzgeç, sekmeler; her satırda PDF indir, Görüntüle, Sil", async ({ page }) => {
  await openAs(page, "admin", "/risk-analizi");
  await expect(pageHeading(page, "Risk Analizi")).toBeVisible();
  await expect(page.getByText("Tüm projelerin risk analizi raporları. İndirebilir, Görüntüle ile açabilir veya silebilirsiniz.")).toBeVisible();
  const tabs = sectionTabs(page);
  await expect(tabs.getByRole("link", { name: "Risk analizleri" })).toHaveAttribute("aria-current", "page");
  await expect(tabs.getByRole("link", { name: "Risk analizi ekle" })).toBeVisible();
  for (const label of ["Hizmet", "Proje", "Ay", "Yıl"]) await expect(filterSelect(page, label)).toBeVisible();
  await expect(cardHeading(page, /^\d+ belge$/)).toBeVisible();

  const rows = page.getByRole("table").getByRole("row").filter({ has: page.getByRole("cell") });
  const n = await rows.count();
  expect(n).toBeGreaterThan(0);
  for (let i = 0; i < n; i++) {
    const r = rows.nth(i);
    await expect(r.getByRole("link", { name: "PDF indir" })).toBeVisible();
    await expect(r.getByRole("button", { name: /görüntüle$/ })).toBeVisible();
    await expect(r.getByRole("button", { name: /— sil$/ })).toBeVisible();
  }
});

test("RSK-9 /risk-analizi/ekle: müşteri → /panel; documents.manage olmayan merkez → /merkez?yetki=yok", async ({ page }) => {
  await openAs(page, "musteri", "/risk-analizi/ekle");
  await expectPath(page, "/panel");
  await page.context().clearCookies();
  await openAs(page, "kisitli", "/risk-analizi/ekle");
  await expectNoPermission(page);
});

test("RSK-10 Proje seçmeden dosya kutusu pasif ve 'Önce projeyi seçin'", async ({ page }) => {
  await openAs(page, "admin", "/risk-analizi/ekle");
  await expect(cardHeading(page, "Risk analizi ekle")).toBeVisible();
  await expect(fileInput(page)).toBeDisabled();
  await expect(page.getByText("Önce projeyi seçin")).toBeVisible();
  await expect(page.getByText("Başlık (otomatik):")).toContainText("alanlar doldurulunca oluşur");
});

test("RSK-12 Dosyasız gönderim → 'Önce bir dosya seçin'", async ({ page }) => {
  await openAs(page, "admin", "/risk-analizi/ekle");
  await chooseOption(page, "Proje adı", alfa.name);
  await page.getByRole("button", { name: "Risk analizini ekle" }).click();
  await expect(alertMsg(page, "Önce bir dosya seçin")).toBeVisible();
});

test("RSK-13 50 MB'tan büyük dosya reddedilir", async ({ page }) => {
  await openAs(page, "admin", "/risk-analizi/ekle");
  await chooseOption(page, "Proje adı", alfa.name);
  await fileInput(page).setInputFiles(bigFilePath(60, "buyuk-risk.pdf"));
  await expect(alertMsg(page, "Dosya 50 MB'tan büyük olamaz")).toBeVisible();
  await expect(page.getByText("buyuk-risk.pdf yüklendi")).toHaveCount(0);
});

test("RSK-15 Dosya yüklendikten sonra proje değişince dosya alanı sıfırlanır", async ({ page }) => {
  await openAs(page, "admin", "/risk-analizi/ekle");
  await chooseOption(page, "Proje adı", alfa.name);
  const file = await realPdf("degisecek.pdf");
  await fileInput(page).setInputFiles(file);
  await expect(page.getByText("degisecek.pdf yüklendi")).toBeVisible();
  await chooseOption(page, "Proje adı", beta.name);
  await expect(page.getByText("degisecek.pdf yüklendi")).toHaveCount(0);
  await expect(page.getByText("Risk analizi raporunu seçin (PDF veya görsel — en fazla 50 MB)")).toBeVisible();
});

// ================================================================================================ ekleme
test("RSK-11 Proje + Mart + Yıl + PDF: başlık önizlemesi, başarı mesajı, listede görünür", async ({ page }) => {
  await openAs(page, "admin", "/risk-analizi/ekle");
  await chooseOption(page, "Proje adı", alfa.name);
  await page.getByLabel(exactLabel("Ay")).selectOption({ label: VISIBLE.monthName });
  await page.getByLabel(exactLabel("Yıl")).selectOption(String(year));
  await expect(page.getByText(VISIBLE.title)).toBeVisible();
  await expect(page.getByRole("checkbox", { name: "Müşteri görebilsin" })).toBeChecked();
  const file = await realPdf("risk-mart.pdf");
  await fileInput(page).setInputFiles(file);
  await expect(page.getByText("risk-mart.pdf yüklendi")).toBeVisible();
  await page.getByRole("button", { name: "Risk analizini ekle" }).click();
  await expect(statusMsg(page, `Risk Analizi eklendi: ${VISIBLE.title}`)).toBeVisible();
  // form sıfırlanır
  await expect(page.getByText("risk-mart.pdf yüklendi")).toHaveCount(0);

  await page.goto("/risk-analizi");
  const row = docRow(page, VISIBLE.title);
  await expect(row).toHaveCount(1);
  await expect(row).toContainText("risk-mart.pdf");
  await expect(row).toContainText(alfa.name);
  await expect(row).toContainText(`${VISIBLE.monthName} ${year}`);
});

test("RSK-14 'Müşteri görebilsin' işaretsiz eklenen rapor müşteride görünmez", async ({ page }) => {
  await loginAsAdminAndAdd(page);
  await page.context().clearCookies();
  await openAs(page, "musteri", "/risk-analizi");
  await expect(docRow(page, VISIBLE.title)).toHaveCount(1);
  await expect(docRow(page, HIDDEN.title)).toHaveCount(0);
});

async function loginAsAdminAndAdd(page: Page) {
  await openAs(page, "admin", "/risk-analizi/ekle");
  await addRisk(page, { project: alfa.name, monthName: HIDDEN.monthName, visible: false, file: await realPdf("risk-nisan.pdf") });
  await expect(statusMsg(page, `Risk Analizi eklendi: ${HIDDEN.title}`)).toBeVisible();
  await page.goto("/risk-analizi");
  await expect(docRow(page, HIDDEN.title)).toHaveCount(1);
}

// ================================================================================================ liste (RSK-11/14 kayıtlarıyla)
/**
 * RSK-11/14'ün eklediği iki rapor yoksa yeniden ekler. Bir test kırılınca işçi yeniden başlar ve freshData veriyi
 * yeniden yükler; o zaman bu kayıtlar silinmiş olur ve sonraki liste testleri de kırmızıya düşerdi.
 */
async function ensureRisks(browser: Browser) {
  await asAdmin(browser, async (page) => {
    const wanted = [
      { ...VISIBLE, visible: true, file: "risk-mart.pdf" },
      { ...HIDDEN, visible: false, file: "risk-nisan.pdf" },
    ];
    for (const o of wanted) {
      await page.goto("/risk-analizi");
      await expect(cardHeading(page, /^\d+ belge$/)).toBeVisible(); // akışla gelen liste yerleşti
      if ((await docRow(page, o.title).count()) > 0) continue;
      await addRisk(page, { project: alfa.name, monthName: o.monthName, visible: o.visible, file: await realPdf(o.file) });
      await expect(statusMsg(page, `Risk Analizi eklendi: ${o.title}`)).toBeVisible();
    }
  });
}

test.describe("liste", () => {
  test.beforeAll(async ({ browser }) => {
    await ensureRisks(browser);
  });

  test("RSK-2 Müşteri: yalnız Hizmet süzgeci, Sil ve sekme yok, yalnız müşteriye açık belgeler (RSK-11/14 kayıtlarıyla)", async ({ page }) => {
    await openAs(page, "musteri", "/risk-analizi");
    await expect(page.getByText("Merkez tarafından hazırlanıp yüklenen risk analizi raporları. PDF olarak indirebilirsiniz.")).toBeVisible();
    await expect(filterSelect(page, "Hizmet")).toBeVisible();
    for (const label of ["Proje", "Ay", "Yıl"]) await expect(filterSelect(page, label)).toHaveCount(0);
    await expect(sectionTabs(page)).toHaveCount(0);
    await expect(page.getByRole("button", { name: /— sil$/ })).toHaveCount(0);
    await expect(docRow(page, VISIBLE.title).getByRole("link", { name: "PDF indir" })).toBeVisible();
    await expect(docRow(page, VISIBLE.title).getByRole("button", { name: /görüntüle$/ })).toBeVisible();
    await expect(docRow(page, HIDDEN.title)).toHaveCount(0);
  });

  test("RSK-4 Hizmet / Proje / Ay / Yıl süzgeçleri sonucu daraltır; eşleşme yoksa 'Belge bulunamadı' (RSK-11/14 kayıtlarıyla)", async ({ page }) => {
    await openAs(page, "admin", "/risk-analizi");
    const filter = async (values: Record<string, string>) => {
      await page.goto("/risk-analizi");
      for (const [label, v] of Object.entries(values)) await filterSelect(page, label).selectOption(v);
      await page.getByRole("button", { name: "Filtrele" }).click();
      await page.waitForURL((u) => u.searchParams.has("hat"));
    };

    await filter({ Hizmet: alfa.serviceLine });
    await expectPath(page, "/risk-analizi", { hat: alfa.serviceLine });
    await expect(docRow(page, VISIBLE.title)).toHaveCount(1);
    await filter({ Hizmet: beta.serviceLine });
    await expect(docRow(page, VISIBLE.title)).toHaveCount(0);

    await filter({ Proje: beta.id });
    await expectPath(page, "/risk-analizi", { proje: beta.id });
    await expect(docRow(page, VISIBLE.title)).toHaveCount(0);
    await filter({ Proje: alfa.id });
    await expect(docRow(page, VISIBLE.title)).toHaveCount(1);

    await filter({ Ay: String(VISIBLE.month), Yıl: String(year) });
    await expectPath(page, "/risk-analizi", { ay: String(VISIBLE.month), yil: String(year) });
    await expect(docRow(page, VISIBLE.title)).toHaveCount(1);
    await expect(docRow(page, HIDDEN.title)).toHaveCount(0);
    await expect(cardHeading(page, /^\d+ belge$/)).toBeVisible();

    await filter({ Ay: String(VISIBLE.month), Yıl: String(year - 2) });
    await expect(page.getByText("Belge bulunamadı")).toBeVisible();
    await expect(cardHeading(page, "0 belge")).toBeVisible();
  });

  test("RSK-7 Belgesiz durumda merkez ve müşteri için farklı boş metinler", async ({ page }) => {
    const empty = `/risk-analizi?yil=${year - 2}`;
    await openAs(page, "admin", empty);
    await expect(page.getByText("Belge bulunamadı")).toBeVisible();
    await expect(page.getByText("Henüz risk analizi raporu yüklenmemiş. “Risk analizi ekle” sekmesinden ekleyebilirsiniz.")).toBeVisible();
    await page.context().clearCookies();
    await openAs(page, "musteri", empty);
    await expect(page.getByText("Belge bulunamadı")).toBeVisible();
    await expect(page.getByText("Henüz risk analizi raporu yüklenmemiş.", { exact: true })).toBeVisible();
  });

  test("RSK-6 Görüntüle sayfa altında görüntüleyiciyi açar, düğme basılı görünür; PDF indir dosyayı verir", async ({ page }) => {
    await openAs(page, "admin", "/risk-analizi");
    const row = docRow(page, VISIBLE.title);
    await row.getByRole("button", { name: `${VISIBLE.title} — görüntüle` }).click();
    await expect(row.getByRole("button", { name: `${VISIBLE.title} — görüntüle`, pressed: true })).toBeVisible();
    const closeBtn = page.getByRole("button", { name: "Görüntüleyiciyi kapat" });
    await expect(closeBtn).toBeVisible();
    await closeBtn.click();
    await expect(closeBtn).toHaveCount(0);

    const href = await row.getByRole("link", { name: "PDF indir" }).getAttribute("href");
    await expectDocDownload(page, href!);
  });

  test("RSK-5 Sil: Vazgeç silmez; onaylanınca satır kaybolur", async ({ page }) => {
    await openAs(page, "admin", "/risk-analizi");
    const del = page.getByRole("button", { name: `${HIDDEN.title} — sil` });
    await del.click();
    const dlg = confirmDialog(page);
    await expect(dlg.getByText(`“${HIDDEN.title}” silinsin mi?`)).toBeVisible();
    await expect(dlg.getByText("Kayıt ve yüklenen dosya kalıcı olarak silinir. Bu işlem geri alınamaz.")).toBeVisible();
    await dlg.getByRole("button", { name: "Vazgeç" }).click();
    await expect(docRow(page, HIDDEN.title)).toHaveCount(1);

    await del.click();
    await confirmDialog(page).getByRole("button", { name: "Sil", exact: true }).click();
    await expect(docRow(page, HIDDEN.title)).toHaveCount(0);
    await page.reload();
    await expect(docRow(page, HIDDEN.title)).toHaveCount(0);
  });
});

// ================================================================================================ erişim (modül kapatır)
test("RSK-3 Müşteri: risk.read yoksa ya da modül kapalıysa 404", async ({ page, browser }) => {
  await openAs(page, "musteriDar", "/risk-analizi");
  await expectNotFound(page);
  await page.context().clearCookies();
  await openAs(page, "kisitli", "/risk-analizi");
  await expectNotFound(page);
  await page.context().clearCookies();

  await setModule(browser, "risk_analizi", false);
  try {
    await openAs(page, "musteri", "/risk-analizi");
    await expectNotFound(page);
  } finally {
    await setModule(browser, "risk_analizi", true);
  }
});
