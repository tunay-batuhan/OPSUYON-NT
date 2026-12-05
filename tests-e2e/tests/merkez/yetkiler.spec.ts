/**
 * /merkez/yetkiler (Genel bakış) ve /merkez/yetkiler/musteri-ekranlari — MRK-190…194, MRK-215…219.
 */
import type { Locator, Page } from "@playwright/test";
import { expect, freshData, fx, loginAs, test } from "../../lib/harness";
import { NOT_FOUND, expectNoAccess, field, loginWithOverrides, mainMenu, switchUser, tab, uniq } from "./_helpers";

freshData();

// Müşteri ekranları (app_modules) seed.sql'in referans bloğundan gelir; fixtures'ta karşılığı yok.
const MODULE = {
  formlar: "Formlar", // implemented, açık (sort 45)
  mesajlar: "Mesajlar (menü)", // implemented, kapalı (sort 240)
  banka: "Banka Entegrasyonu", // implemented = false
  cariFaturalar: "Faturalar (Cari Hesap altında)", // REMOVED_MODULES: hiçbir yerde görünmez
};

/** Matris tablosu: sütun başlığında verilen rol adı olan tablo. */
const matrix = (page: Page, roleName: string) =>
  page.getByRole("main").getByRole("table").filter({ has: page.getByRole("columnheader", { name: roleName, exact: true }) });

/** Matristeki "Ekran" satırı (satır başlığına göre). */
const matrixRow = (page: Page, table: Locator, screen: string) =>
  table.getByRole("row").filter({ has: page.getByRole("rowheader", { name: screen, exact: true }) });

/** Bir ekran satırında bir rol sütununun hücresi ("görür" / "görmez"). */
async function matrixCell(page: Page, table: Locator, screen: string, roleName: string) {
  const headers = (await table.getByRole("columnheader").allTextContents()).map((h) => h.trim());
  const idx = headers.indexOf(roleName);
  expect(idx, `sütun: ${roleName}`).toBeGreaterThan(0);
  return matrixRow(page, table, screen).getByRole("cell").nth(idx - 1);
}

/** Müşteri ekranı satırı (anahtarın adıyla). */
const moduleRow = (page: Page, name: string) =>
  page.getByRole("main").getByRole("listitem").filter({ has: page.getByRole("switch", { name: new RegExp(`^${name.replace(/[()]/g, "\\$&")} (aç|kapat)$`) }) });

async function toggleModule(page: Page, name: string, to: "Açık" | "Kapalı") {
  await page.goto("/merkez/yetkiler/musteri-ekranlari");
  const action = to === "Açık" ? "aç" : "kapat";
  await page.getByRole("switch", { name: `${name} ${action}` }).click();
  await expect(page.getByRole("switch", { name: `${name} ${to === "Açık" ? "kapat" : "aç"}` })).toBeVisible();
  await expect(moduleRow(page, name).getByText(to, { exact: true })).toBeVisible();
}

// ------------------------------------------------------------------------------------------- salt okunur
test("MRK-190 access.manage olmayan ve süper yönetici olmayan merkez kullanıcısı Roller ve yetkiler sayfasına giremez", async ({ page }) => {
  await loginAs(page, "kisitli");
  await expect(mainMenu(page).getByRole("link", { name: "Roller ve yetkiler" })).toHaveCount(0);
  await expectNoAccess(page, "/merkez/yetkiler");
});

test("MRK-215 access.manage olmayan merkez kullanıcısı Müşteri ekranları sayfasına giremez", async ({ page }) => {
  await loginAs(page, "kisitli");
  await expectNoAccess(page, "/merkez/yetkiler/musteri-ekranlari");
});

test("MRK-193 Merkez matrisinde Süper Yönetici her ekranı görür; audit.read olmayan rolde İşlem geçmişi görülmez", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/merkez/yetkiler");
  await expect(page.getByRole("heading", { name: "Merkez rolleri hangi ekranları görür?" })).toBeVisible();
  const table = matrix(page, fx.roles.superAdmin.name);
  await expect(table).toBeVisible();

  const screens = (await table.getByRole("rowheader").allTextContents()).map((s) => s.trim());
  expect(screens.length).toBeGreaterThan(0);
  expect(screens).toContain("Yönetim › İşlem geçmişi");
  for (const s of screens) await expect(await matrixCell(page, table, s, fx.roles.superAdmin.name)).toHaveText("görür");

  // test_kisitli_rol: audit.read rolünde yok (kişiye özel istisna rol matrisini etkilemez)
  expect(fx.roles.kisitli.permissions).not.toContain("audit.read");
  await expect(await matrixCell(page, table, "Yönetim › İşlem geçmişi", fx.roles.kisitli.name)).toHaveText("görmez");
  await expect(await matrixCell(page, table, "Yönetim › Firmalar", fx.roles.kisitli.name)).toHaveText("görür");
});

test("MRK-218 Kodlanmamış modül Planlandı kartında turuncu Planlandı rozetiyle ve anahtarsız görünür", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/merkez/yetkiler/musteri-ekranlari");
  await expect(page.getByRole("heading", { name: "Planlandı", exact: true })).toBeVisible();
  await expect(page.getByText("Henüz kodlanmadı (yol haritası Faz 3)")).toBeVisible();
  const row = page.getByRole("main").getByRole("listitem").filter({ hasText: MODULE.banka });
  await expect(row).toHaveCount(1);
  await expect(row.getByText("Planlandı", { exact: true })).toBeVisible();
  await expect(row.getByRole("switch")).toHaveCount(0);
});

test("MRK-219 cari_faturalar modülü hiçbir kartta görünmez", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/merkez/yetkiler/musteri-ekranlari");
  await expect(page.getByRole("heading", { name: "Müşterinin istediği ekranlar" })).toBeVisible();
  for (const h of ["Kapalı ekranlar", "Test aşaması araçları", "Planlandı"]) await expect(page.getByRole("heading", { name: h, exact: true })).toBeVisible();
  await expect(page.getByText(MODULE.cariFaturalar)).toHaveCount(0);
  await expect(page.getByRole("switch", { name: new RegExp(`^${MODULE.cariFaturalar.replace(/[()]/g, "\\$&")}`) })).toHaveCount(0);
});

// ------------------------------------------------------------------------------------------- kişiye özel izin
test("MRK-191 access.manage sahibi Roller ve yetkiler sayfasını 4 sekme ve Genel bakış açıklamasıyla görür", async ({ page }) => {
  await loginWithOverrides(page, "kisitli", { "access.manage": "allow" });
  await expect(mainMenu(page).getByRole("link", { name: "Roller ve yetkiler" })).toBeVisible();
  await page.goto("/merkez/yetkiler");
  await expect(page.getByRole("heading", { level: 1, name: "Roller ve yetkiler" })).toBeVisible();
  await expect(page.getByText("Kim neyi görür, neyi değiştirebilir? Roller birer yetki paketidir; buradan tanımlanır ve hesaplara verilir.")).toBeVisible();
  for (const t of ["Genel bakış", "Merkez rolleri", "Müşteri rolleri", "Müşteri ekranları"]) await expect(tab(page, t)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Yetki nasıl belirlenir?" })).toBeVisible();
  for (const s of ["Hesap türü", "Rol = yetki paketi", "Kişiye özel istisna"]) await expect(page.getByText(new RegExp(`^\\d?\\s*${s}$`))).toBeVisible();
  await expect(page.getByRole("heading", { name: "Yetkileri kim değiştirebilir?" })).toBeVisible();
});

// ------------------------------------------------------------------------------------------- veri değiştiren
test("MRK-192 Müşteri matrisinde Mesajlar satırı ekran açıkken messages.use rolünde görür; ekran kapanınca satır kalkar", async ({ page }) => {
  await loginAs(page, "admin");
  // seed: "Mesajlar (menü)" ekranı kapalı → satır yok
  await page.goto("/merkez/yetkiler");
  const table = matrix(page, fx.roles.customerManager.name);
  await expect(table).toBeVisible();
  await expect(matrixRow(page, table, "Mesajlar")).toHaveCount(0);

  await toggleModule(page, MODULE.mesajlar, "Açık");
  await page.goto("/merkez/yetkiler");
  // Firma Yöneticisi (customer_manager) rolünde messages.use var
  await expect(matrixRow(page, table, "Mesajlar")).toHaveCount(1);
  await expect(await matrixCell(page, table, "Mesajlar", fx.roles.customerManager.name)).toHaveText("görür");

  await toggleModule(page, MODULE.mesajlar, "Kapalı");
  await page.goto("/merkez/yetkiler");
  await expect(table).toBeVisible();
  await expect(matrixRow(page, table, "Mesajlar")).toHaveCount(0);
});

test("MRK-216 Açık ekran kapatılınca rozet Kapalı olur; müşterinin menüsünden kalkar ve adresi 404 verir; merkez etkilenmez", async ({ page }) => {
  await loginAs(page, "musteri");
  await expect(mainMenu(page).getByRole("link", { name: MODULE.formlar, exact: true })).toBeVisible();

  await switchUser(page, "admin");
  await page.goto("/merkez/yetkiler/musteri-ekranlari");
  await expect(moduleRow(page, MODULE.formlar).getByText("Açık", { exact: true })).toBeVisible();
  await toggleModule(page, MODULE.formlar, "Kapalı");

  // merkez kullanıcısı etkilenmez
  await page.goto("/formlar");
  await expect(page.getByRole("heading", { name: NOT_FOUND })).toHaveCount(0);
  await expect(page.getByText(fx.formTemplates.izin.title)).toBeVisible();

  await switchUser(page, "musteri");
  await expect(mainMenu(page).getByRole("link", { name: MODULE.formlar, exact: true })).toHaveCount(0);
  await page.goto("/formlar");
  await expect(page.getByRole("heading", { name: NOT_FOUND })).toBeVisible();
});

test("MRK-217 Kapalı ekran yeniden açılınca rozet Açık olur ve müşteri menüsünde geri görünür (MRK-216 devamı)", async ({ page }) => {
  await loginAs(page, "admin");
  await toggleModule(page, MODULE.formlar, "Açık");

  await switchUser(page, "musteri");
  await expect(mainMenu(page).getByRole("link", { name: MODULE.formlar, exact: true })).toBeVisible();
  await page.goto("/formlar");
  await expect(page.getByRole("heading", { name: NOT_FOUND })).toHaveCount(0);
  await expect(page.getByText(fx.formTemplates.izin.title)).toBeVisible();
});

test("MRK-194 Adında (kullanılmıyor) geçen rol matrislerde sütun olarak görünmez", async ({ page }) => {
  await loginAs(page, "admin");
  const name = `Eski Rol ${uniq()} (kullanılmıyor)`;
  await page.goto("/merkez/yetkiler/merkez-rolleri/yeni");
  await field(page, "Rol adı").fill(name);
  await page.getByRole("checkbox", { name: "Firmaları görüntüle", exact: true }).check();
  await page.getByRole("button", { name: "Rolü oluştur" }).click();
  await page.waitForURL(/\/merkez\/yetkiler\/merkez-rolleri\/[0-9a-f-]{36}$/);

  // rol listede var ama matriste sütun değil
  await page.goto("/merkez/yetkiler/merkez-rolleri");
  await expect(page.getByRole("link", { name, exact: true })).toBeVisible();
  await page.goto("/merkez/yetkiler");
  await expect(matrix(page, fx.roles.superAdmin.name)).toBeVisible();
  await expect(page.getByRole("columnheader", { name, exact: true })).toHaveCount(0);
});
