/**
 * Bordro ekle (/bordrolar/ekle). Envanter: finans.md § B — BRD-21..28 (BRD-29 kapsam dışı: seed'de 140 karakteri aşan proje adı yok).
 */
import type { Page } from "@playwright/test";
import { expect, freshData, fx, loginAs, logout, test } from "../../lib/harness";
import { bigFile, cardTitle, expectPath, expectTabs, expectYetkiYok, files, pageTitle, pickSearchSelect, rowWith, thisYear } from "./_helpers";

freshData();

const alfa = fx.projects.alfa.name;
const beta = fx.projects.beta.name;
const IPUCU = "Bordro dosyasını seçin (PDF, Excel veya görsel — en fazla 50 MB)";
const dosya = (page: Page) => page.getByLabel(/^Dosya/);
const ay = (page: Page) => page.getByLabel(/^Ay\*?$/);
const yil = (page: Page) => page.getByLabel(/^Yıl\*?$/);
const proje = (page: Page) => page.getByRole("combobox", { name: /^\s*Proje adı/ });
const gonder = (page: Page) => page.getByRole("button", { name: "Bordroyu ekle" });

test("BRD-21 müşteri /bordrolar/ekle → /panel; documents.manage'siz merkez → /merkez?yetki=yok", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto("/bordrolar/ekle");
  await expectPath(page, "/panel");
  await logout(page);
  await loginAs(page, "kisitli");
  await page.goto("/bordrolar/ekle");
  await expectYetkiYok(page);
});

test.describe("yönetici", () => {
  test.beforeEach(async ({ page }) => {
    await loginAs(page, "admin");
    await page.goto("/bordrolar/ekle");
  });

  test("BRD-22 proje seçilmeden dosya kutusu pasif ve “Önce projeyi seçin”; varsayılanlar", async ({ page }) => {
    await expect(pageTitle(page, "Bordrolar")).toBeVisible();
    await expect(page.getByText("Proje, ay ve yıl seçip bordro dosyasını (Excel ya da PDF) ekleyin; işaretliyse müşteri Bordrolar ekranında görür.", { exact: true })).toBeVisible();
    await expectTabs(page, ["Bordrolar", "Bordro ekle"]);
    await expect(cardTitle(page, "Bordro ekle")).toBeVisible();
    await expect(page.getByText("Projeyi ve dönemi seçin, bordro dosyasını yükleyin. Başlık otomatik oluşur; müşteri, işaretliyse Bordrolar ekranında görür.", { exact: true })).toBeVisible();
    await expect(page.getByText("Önce projeyi seçin", { exact: true })).toBeVisible();
    await expect(dosya(page)).toBeDisabled();
    await expect(proje(page)).toHaveValue("");
    await expect(ay(page)).toHaveValue(String(fx.period(0).month));
    await expect(yil(page)).toHaveValue(String(thisYear()));
    await expect(yil(page).getByRole("option", { includeHidden: true })).toHaveText([thisYear() + 1, thisYear(), thisYear() - 1, thisYear() - 2].map(String));
    await expect(page.getByLabel("Müşteri görebilsin")).toBeChecked();
    await expect(page.getByText("İşaretliyse müşteri Bordrolar ekranında bu dosyayı görür (yetkisi varsa).", { exact: true })).toBeVisible();
    await expect(page.getByText(/^Başlık \(otomatik\):\s*alanlar doldurulunca oluşur$/)).toBeVisible();
  });

  test("BRD-23 proje + Kasım + yıl seçilince başlık önizlemesi “Bordro 11/{yıl} – {proje}”", async ({ page }) => {
    await pickSearchSelect(page, "Proje adı", alfa);
    await ay(page).selectOption({ label: "Kasım" });
    await yil(page).selectOption({ label: String(thisYear()) });
    await expect(page.getByText(`Başlık (otomatik): Bordro 11/${thisYear()} – ${alfa}`, { exact: true })).toBeVisible();
    await expect(dosya(page)).toBeEnabled();
    await expect(page.getByText(IPUCU, { exact: true })).toBeVisible();
    await expect(page.getByText("Gözat", { exact: true })).toBeVisible();
  });

  test("BRD-24 dosya seçmeden “Bordroyu ekle” → “Önce bir dosya seçin”; proje boşsa “Proje seçin”", async ({ page }) => {
    await gonder(page).click();
    await expect(page.getByRole("alert").filter({ hasText: "Proje seçin" })).toBeVisible();
    await expect(page.getByRole("alert").filter({ hasText: "Önce bir dosya seçin" })).toBeVisible();
    await pickSearchSelect(page, "Proje adı", alfa);
    await gonder(page).click();
    await expect(page.getByRole("alert").filter({ hasText: "Önce bir dosya seçin" })).toBeVisible();
    await expect(page.getByRole("status").filter({ hasText: "Bordro eklendi" })).toHaveCount(0);
  });

  test("BRD-25 60 MB dosya → “Dosya 50 MB'tan büyük olamaz”, yükleme yapılmaz", async ({ page }, testInfo) => {
    await pickSearchSelect(page, "Proje adı", alfa);
    await dosya(page).setInputFiles(bigFile(testInfo, "buyuk-bordro.pdf", 60));
    await expect(page.getByRole("alert").filter({ hasText: "Dosya 50 MB'tan büyük olamaz" })).toBeVisible();
    await expect(page.getByText("buyuk-bordro.pdf yüklendi", { exact: true })).toHaveCount(0);
    await expect(page.getByText(IPUCU, { exact: true })).toBeVisible();
  });

  test("BRD-26 dosya yüklendikten sonra proje değişince “… yüklendi” kaybolur, dosya yeniden istenir", async ({ page }) => {
    await pickSearchSelect(page, "Proje adı", alfa);
    await dosya(page).setInputFiles(files.pdf("kasim-bordro.pdf"));
    await expect(page.getByText("kasim-bordro.pdf yüklendi", { exact: true })).toBeVisible();
    await pickSearchSelect(page, "Proje adı", beta);
    await expect(page.getByText("kasim-bordro.pdf yüklendi", { exact: true })).toHaveCount(0);
    await expect(page.getByText(IPUCU, { exact: true })).toBeVisible();
    await gonder(page).click();
    await expect(page.getByRole("alert").filter({ hasText: "Önce bir dosya seçin" })).toBeVisible();
  });

  test("BRD-27 başarılı kayıt → “Bordro eklendi: …”, form sıfırlanır, listede “Yayında”", async ({ page }) => {
    const title = `Bordro 11/${thisYear()} – ${alfa}`;
    await pickSearchSelect(page, "Proje adı", alfa);
    await ay(page).selectOption({ label: "Kasım" });
    await yil(page).selectOption({ label: String(thisYear()) });
    await dosya(page).setInputFiles(files.xlsx("kasim-bordro.xlsx"));
    await expect(page.getByText("kasim-bordro.xlsx yüklendi", { exact: true })).toBeVisible();
    await gonder(page).click();
    await expect(page.getByRole("status").filter({ hasText: `Bordro eklendi: ${title}` })).toBeVisible();
    // form sıfırlanır: proje boş, ay/yıl varsayılan, kutucuk işaretli, dosya kutusu boş
    await expect(proje(page)).toHaveValue("");
    await expect(ay(page)).toHaveValue(String(fx.period(0).month));
    await expect(yil(page)).toHaveValue(String(thisYear()));
    await expect(page.getByLabel("Müşteri görebilsin")).toBeChecked();
    await expect(page.getByText("Önce projeyi seçin", { exact: true })).toBeVisible();

    await page.goto("/bordrolar");
    await expect(cardTitle(page, "6 bordro")).toBeVisible();
    const row = rowWith(page, title);
    await expect(row.getByText("Yayında", { exact: true })).toBeVisible();
    await expect(row.getByText("kasim-bordro.xlsx", { exact: true })).toBeVisible();
    await expect(row.getByRole("link", { name: "Excel indir" })).toBeVisible();
    await expect(row.getByText(`Kasım ${thisYear()}`, { exact: true })).toBeVisible();
  });

  test("BRD-28 (BRD-27'den sonra) “Müşteri görebilsin” kaldırılarak eklenen bordro listede “Gizli”; müşteri göremez", async ({ page }) => {
    const title = `Bordro 10/${thisYear()} – ${alfa}`;
    await pickSearchSelect(page, "Proje adı", alfa);
    await ay(page).selectOption({ label: "Ekim" });
    await dosya(page).setInputFiles(files.pdf("ekim-bordro.pdf"));
    await expect(page.getByText("ekim-bordro.pdf yüklendi", { exact: true })).toBeVisible();
    await page.getByLabel("Müşteri görebilsin").uncheck();
    await gonder(page).click();
    await expect(page.getByRole("status").filter({ hasText: `Bordro eklendi: ${title}` })).toBeVisible();

    await page.goto("/bordrolar");
    await expect(rowWith(page, title).getByText("Gizli", { exact: true })).toBeVisible();
    await logout(page);
    await loginAs(page, "musteri");
    await page.goto("/bordrolar");
    await expect(rowWith(page, title)).toHaveCount(0);
    // görünür olan BRD-27 kaydı müşteride listelenir (Alfa, Kasım)
    await expect(rowWith(page, `Bordro 11/${thisYear()} – ${alfa}`)).toHaveCount(1);
  });
});
