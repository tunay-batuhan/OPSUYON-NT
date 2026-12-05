/**
 * Merkez rolleri ve müşteri rolleri (liste + detay + yeni) — MRK-195…214.
 */
import type { Page } from "@playwright/test";
import { expect, freshData, fx, loginAs, test } from "../../lib/harness";
import {
  PERM, createStaffAccount, expectNoAccess, expectNotFound, field, loginWithOverrides, mainMenu, selectedLabel, switchUser, uniq,
} from "./_helpers";

freshData();

const STAFF_ROLES = "/merkez/yetkiler/merkez-rolleri";
const CUSTOMER_ROLES = "/merkez/yetkiler/musteri-rolleri";

// Sistem rolü (seed.sql referans bloğu, fixtures'ta yok)
const ACCOUNTANT_ROLE = "Muhasebe";
// tasks.read açıklaması (migrations; _helpers PERM'de yok)
const TASKS_READ = "Görevleri görüntüle ve PDF indir";

/** Rol tablosunda adı verilen rolün satırı. */
const roleRow = (page: Page, name: string) =>
  page.getByRole("main").getByRole("row").filter({ has: page.getByRole("link", { name, exact: true }) });
/** Rol satırı hücreleri: 0 Rol · 1 Açıklama · 2 Yetki · 3 Hesap / Proje erişimi · 4 bağlantı */
const roleCell = (page: Page, name: string, i: number) => roleRow(page, name).getByRole("cell").nth(i);
const box = (page: Page, text: string) => page.getByRole("checkbox", { name: text, exact: true });

/** fixtures: bu merkez rolündeki hesap sayısı. */
const staffAccountsWithRole = (code: string) => Object.values(fx.users).filter((u) => u.role === code).length;

async function createRole(page: Page, scope: "staff" | "customer", name: string, perms: string[]) {
  await page.goto(`${scope === "staff" ? STAFF_ROLES : CUSTOMER_ROLES}/yeni`);
  await field(page, "Rol adı").fill(name);
  for (const p of perms) await box(page, p).check();
  await page.getByRole("button", { name: "Rolü oluştur" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Rol oluşturuldu." })).toBeVisible();
  await page.waitForURL(new RegExp(`${scope === "staff" ? STAFF_ROLES : CUSTOMER_ROLES}/[0-9a-f-]{36}$`));
  await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();
}

// ------------------------------------------------------------------------------------------- salt okunur
test("MRK-195 Süper yönetici Yeni rol düğmesini ve özel rollerde Düzenle bağlantısını görür; Süper Yönetici rolü Tümü ve Görüntüle", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(STAFF_ROLES);
  await expect(page.getByRole("heading", { name: "Merkez rolleri", exact: true })).toBeVisible();
  await expect(page.getByText("Merkez çalışanlarının (kendi ekibiniz) rolleri. Her merkez hesabının tek rolü vardır ve yetkisi TÜM firmalar ve projeler için geçerlidir.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Yeni rol" })).toBeVisible();

  await expect(roleRow(page, fx.roles.kisitli.name).getByText("Özel rol", { exact: true })).toBeVisible();
  await expect(roleRow(page, fx.roles.kisitli.name).getByRole("link", { name: "Düzenle" })).toBeVisible();
  await expect(roleCell(page, fx.roles.kisitli.name, 2)).toHaveText(String(fx.roles.kisitli.permissions.length));

  await expect(roleRow(page, fx.roles.superAdmin.name).getByText("Hazır rol", { exact: true })).toBeVisible();
  await expect(roleCell(page, fx.roles.superAdmin.name, 2)).toHaveText("Tümü");
  await expect(roleRow(page, fx.roles.superAdmin.name).getByRole("link", { name: "Görüntüle" })).toBeVisible();
  await expect(roleRow(page, fx.roles.superAdmin.name).getByRole("link", { name: "Düzenle" })).toHaveCount(0);
});

test("MRK-199 Geçersiz rol kimliği ve müşteri rolünün kimliği merkez rol yolunda 404 verir", async ({ page }) => {
  await loginAs(page, "admin");
  await expectNotFound(page, `${STAFF_ROLES}/abc`);
  await expectNotFound(page, `${STAFF_ROLES}/${fx.roles.musteriDar.id}`);
});

test("MRK-205 Süper Yönetici rolü sayfasında yetki kutuları yerine sabit açıklama vardır, kaydet ve sil düğmeleri yoktur", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(STAFF_ROLES);
  await roleRow(page, fx.roles.superAdmin.name).getByRole("link", { name: fx.roles.superAdmin.name, exact: true }).click();
  await expect(page.getByText("Süper Yönetici tüm yetkilere sahiptir; yetkileri seçilmez ve kısıtlanamaz.")).toBeVisible();
  await expect(page.getByRole("main").getByRole("checkbox")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Rolü kaydet" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Rolü sil" })).toHaveCount(0);
});

test("MRK-206 Hazır (sistem) rolde Rolü sil düğmesi yoktur", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(STAFF_ROLES);
  await roleRow(page, ACCOUNTANT_ROLE).getByRole("link", { name: ACCOUNTANT_ROLE, exact: true }).click();
  await expect(page.getByText(/^Hazır rol \(silinemez\) · \d+ hesapta kullanılıyor · değişiklik bu roldeki herkese hemen yansır$/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Rolü kaydet" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Rolü sil" })).toHaveCount(0);
});

test("MRK-212 Müşteri rolü formunda yalnızca müşteriye verilebilir yetkiler listelenir", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(`${CUSTOMER_ROLES}/yeni`);
  await expect(page.getByRole("heading", { name: "Yeni müşteri rolü" })).toBeVisible();
  await expect(box(page, PERM["projects.read"].text)).toBeVisible();
  await expect(box(page, PERM["messages.use"].text)).toBeVisible();
  for (const code of ["organizations.manage", "organizations.read", "users.read", "projects.manage", "personnel.sensitive.read"] as const) {
    await expect(box(page, PERM[code].text)).toHaveCount(0);
  }
});

test("MRK-200 Yeni merkez rolünde 2 karakterlik ad reddedilir", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(`${STAFF_ROLES}/yeni`);
  await expect(page.getByRole("heading", { name: "Yeni merkez rolü" })).toBeVisible();
  await field(page, "Rol adı").fill("ab");
  await page.getByRole("button", { name: "Rolü oluştur" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Rol adı en az 3 karakter olmalı" })).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`${STAFF_ROLES}/yeni$`));
});

test("MRK-201 Yetkileri şu rolden kopyala ile seçilen rolün yetkileri işaretlenir ve sayaç güncellenir", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(`${STAFF_ROLES}/yeni`);
  await expect(page.getByText("0 yetki seçili")).toBeVisible();
  await field(page, "Yetkileri şu rolden kopyala (isteğe bağlı)").selectOption({ label: fx.roles.kisitli.name });
  await expect(page.getByText(`${fx.roles.kisitli.permissions.length} yetki seçili`)).toBeVisible();
  const text: Record<string, string> = { "organizations.read": PERM["organizations.read"].text, "personnel.read": PERM["personnel.read"].text, "projects.read": PERM["projects.read"].text, "tasks.read": TASKS_READ };
  for (const code of fx.roles.kisitli.permissions as string[]) await expect(box(page, text[code])).toBeChecked();
  await expect(box(page, PERM["organizations.manage"].text)).not.toBeChecked();
});

test("MRK-202 Değiştirme yetkisi işaretlenince bağlı görme yetkileri de işaretlenir", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(`${STAFF_ROLES}/yeni`);
  await expect(box(page, PERM["organizations.read"].text)).not.toBeChecked();
  await box(page, PERM["organizations.manage"].text).check();
  await expect(box(page, PERM["organizations.read"].text)).toBeChecked();

  for (const c of ["ledger.read", "invoices.read", "payments.read"] as const) await expect(box(page, PERM[c].text)).not.toBeChecked();
  await box(page, PERM["finance.manage"].text).check();
  for (const c of ["ledger.read", "invoices.read", "payments.read"] as const) await expect(box(page, PERM[c].text)).toBeChecked();
  await expect(page.getByText("6 yetki seçili")).toBeVisible();
});

// ------------------------------------------------------------------------------------------- access.manage, süper yönetici değil
test("MRK-196 access.manage sahibi süper yönetici olmayan kullanıcı Yeni rol görmez, tüm satırlarda Görüntüle yazar", async ({ page }) => {
  await loginWithOverrides(page, "kisitli", { "access.manage": "allow" });
  await page.goto(STAFF_ROLES);
  await expect(roleRow(page, fx.roles.kisitli.name)).toBeVisible();
  await expect(page.getByRole("link", { name: "Yeni rol" })).toHaveCount(0);
  await expect(page.getByRole("main").getByRole("link", { name: "Düzenle" })).toHaveCount(0);
  const rows = await page.getByRole("main").getByRole("row").count();
  await expect(page.getByRole("main").getByRole("link", { name: "Görüntüle", exact: true })).toHaveCount(rows - 1); // başlık satırı hariç
});

test("MRK-211 Süper yönetici olmayan izleyici müşteri rollerinde Yeni rol görmez; satırlarda Görüntüle", async ({ page }) => {
  await loginWithOverrides(page, "kisitli", { "access.manage": "allow" });
  await page.goto(CUSTOMER_ROLES);
  await expect(roleRow(page, fx.roles.customerManager.name)).toBeVisible();
  await expect(page.getByRole("link", { name: "Yeni rol" })).toHaveCount(0);
  await expect(page.getByRole("main").getByRole("link", { name: "Düzenle" })).toHaveCount(0);
  const rows = await page.getByRole("main").getByRole("row").count();
  await expect(page.getByRole("main").getByRole("link", { name: "Görüntüle", exact: true })).toHaveCount(rows - 1); // "Firma Görüntüleyici" bağlantısı dışarıda kalsın
});

test("MRK-198 Süper yönetici olmayan access.manage sahibi yeni rol adresini açınca rol listesine döner", async ({ page }) => {
  await loginWithOverrides(page, "kisitli", { "access.manage": "allow" });
  await page.goto(`${STAFF_ROLES}/yeni`);
  await page.waitForURL((u) => u.pathname === STAFF_ROLES);
  await expect(page.getByRole("heading", { name: "Merkez rolleri", exact: true })).toBeVisible();
  await page.goto(`${CUSTOMER_ROLES}/yeni`);
  await page.waitForURL((u) => u.pathname === CUSTOMER_ROLES);
});

test("MRK-209 Süper yönetici olmayan izleyici var olan rolde tüm kutuları pasif görür", async ({ page }) => {
  await loginWithOverrides(page, "kisitli", { "access.manage": "allow" });
  await page.goto(`${STAFF_ROLES}/${fx.roles.kisitli.id}`);
  await expect(page.getByRole("heading", { name: fx.roles.kisitli.name, exact: true })).toBeVisible();
  await expect(page.getByText("Rolleri yalnızca Süper Yönetici düzenleyebilir.")).toBeVisible();
  await expect(field(page, "Rol adı")).toBeDisabled();
  const boxes = page.getByRole("main").getByRole("checkbox");
  const n = await boxes.count();
  expect(n).toBeGreaterThan(0);
  for (let i = 0; i < n; i++) await expect(boxes.nth(i)).toBeDisabled();
  await expect(page.getByRole("button", { name: "Rolü kaydet" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Rolü sil" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Tümünü seç" })).toHaveCount(0);
});

// ------------------------------------------------------------------------------------------- veri değiştiren
test("MRK-207 Kullanımdaki özel rol silinmek istenince uyarı verir ve silinmez", async ({ page }) => {
  const used = staffAccountsWithRole(fx.roles.kisitli.code);
  await loginAs(page, "admin");
  await page.goto(`${STAFF_ROLES}/${fx.roles.kisitli.id}`);
  await expect(page.getByText(`Özel rol · ${used} hesapta kullanılıyor · değişiklik bu roldeki herkese hemen yansır`)).toBeVisible();
  await page.getByRole("button", { name: "Rolü sil" }).click();
  const dialog = page.getByRole("alertdialog", { name: `“${fx.roles.kisitli.name}” rolü silinsin mi?` });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText(`Bu rol ${used} hesapta kullanılıyor; silinemez. Önce o hesaplara başka rol verin.`)).toBeVisible();
  await dialog.getByRole("button", { name: "Rolü sil" }).click();
  await expect(page.getByRole("alert").filter({ hasText: `Bu rol ${used} hesapta kullanılıyor. Önce o hesaplara başka rol verin.` })).toBeVisible();
  await page.goto(STAFF_ROLES);
  await expect(roleRow(page, fx.roles.kisitli.name)).toBeVisible();
});

test("MRK-197 Hesap sütunu o roldeki merkez hesabı sayısıdır; yeni hesap açılınca 1 artar", async ({ page }) => {
  const before = staffAccountsWithRole(fx.roles.kisitli.code);
  await loginAs(page, "admin");
  await page.goto(STAFF_ROLES);
  await expect(page.getByRole("columnheader", { name: "Hesap", exact: true })).toBeVisible();
  await expect(roleCell(page, fx.roles.kisitli.name, 3)).toHaveText(String(before));
  await expect(roleCell(page, fx.roles.superAdmin.name, 3)).toHaveText(String(staffAccountsWithRole(fx.roles.superAdmin.code)));

  const u = uniq();
  await createStaffAccount(page, { fullName: "Rol Sayaç Deneme", username: `rolsayac${u}`, role: fx.roles.kisitli.name, password: fx.PASSWORD });
  await page.goto(STAFF_ROLES);
  await expect(roleCell(page, fx.roles.kisitli.name, 3)).toHaveText(String(before + 1));
});

test("MRK-203 Yeni rol oluşturulur, rol sayfasına geçilir; menü önizlemesi yetkilere göre dolar, görme yetkisi yoksa uyarı çıkar", async ({ page }) => {
  await loginAs(page, "admin");
  const withRead = `Firma İzleyici ${uniq()}`;
  await createRole(page, "staff", withRead, [PERM["organizations.read"].text]);
  await expect(page.getByRole("heading", { name: "Bu rolle görünen menüler" })).toBeVisible();
  await expect(page.getByText("Kayıtlı yetkilere göre merkez menüsünde görünen ekranlar.")).toBeVisible();
  await expect(page.getByRole("main").getByRole("listitem").filter({ hasText: /^Yönetim › Firmalar$/ })).toBeVisible();
  await expect(page.getByText(/^Özel rol · 0 hesapta kullanılıyor/)).toBeVisible();

  // Yetkisiz merkez rolü: İş Planlama her merkez kullanıcısına görünür (src/lib/menu.ts staffMenu; kendisine atanan
  // merkez görevleri için), bu yüzden önizleme boş kalmaz ve uyarı çıkmaz.
  const empty = `Boş Rol ${uniq()}`;
  await createRole(page, "staff", empty, []);
  await expect(page.getByRole("main").getByRole("listitem")).toHaveText(["İş Planlama"]);
  await expect(page.getByText("Bu rol hiçbir menüyü görmüyor; en az bir görme yetkisi seçip kaydedin.")).toHaveCount(0);

  // Görme yetkisi olmayan müşteri rolünde menü boş: uyarı çıkar
  const emptyCustomer = `Boş Müşteri Rolü ${uniq()}`;
  await createRole(page, "customer", emptyCustomer, []);
  await expect(page.getByText("Bu rol hiçbir menüyü görmüyor; en az bir görme yetkisi seçip kaydedin.")).toBeVisible();
});

test("MRK-208 Kullanılmayan özel rol silinince rol listesine dönülür ve rol listede yoktur", async ({ page }) => {
  await loginAs(page, "admin");
  const name = `Silinecek Rol ${uniq()}`;
  await createRole(page, "staff", name, [PERM["projects.read"].text]);
  await page.getByRole("button", { name: "Rolü sil" }).click();
  const dialog = page.getByRole("alertdialog", { name: `“${name}” rolü silinsin mi?` });
  await expect(dialog.getByText("Rol kalıcı olarak silinir. Bu işlem geri alınamaz.")).toBeVisible();
  await dialog.getByRole("button", { name: "Rolü sil" }).click();
  await page.waitForURL((u) => u.pathname === STAFF_ROLES);
  await expect(roleRow(page, fx.roles.kisitli.name)).toBeVisible();
  await expect(page.getByRole("link", { name, exact: true })).toHaveCount(0);
});

test("MRK-213 Yeni müşteri rolü oluşturulur, Özel rol rozetiyle listelenir ve Projeye erişim ver formunun Rol listesine eklenir", async ({ page }) => {
  await loginAs(page, "admin");
  const name = `Firma Proje İzleyici ${uniq()}`;
  await createRole(page, "customer", name, [PERM["projects.read"].text]);
  await expect(page.getByText(/^Özel rol · 0 proje erişiminde kullanılıyor/)).toBeVisible();

  await page.goto(CUSTOMER_ROLES);
  await expect(roleRow(page, name).getByText("Özel rol", { exact: true })).toBeVisible();

  // dar müşterinin firmasında (Boğaziçi) erişimi olmayan proje var (Zeta) → form görünür
  await page.goto(`/merkez/kullanicilar/${fx.users.musteriDar.id}/erisim-ver`);
  const role = field(page, "Rol");
  await role.selectOption({ label: name });
  expect(await selectedLabel(role)).toBe(name);
});

test("MRK-210 Müşteri rolleri listesi yalnızca müşteri rollerini gösterir; Proje erişimi sütunu üyelik sayısıdır", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(CUSTOMER_ROLES);
  await expect(page.getByRole("heading", { name: "Müşteri rolleri", exact: true })).toBeVisible();
  await expect(page.getByRole("columnheader", { name: "Proje erişimi" })).toBeVisible();
  for (const n of [fx.roles.customerManager.name, fx.roles.customerViewer.name, fx.roles.musteriDar.name]) await expect(roleRow(page, n)).toBeVisible();
  for (const n of [fx.roles.superAdmin.name, fx.roles.kisitli.name]) await expect(page.getByRole("link", { name: n, exact: true })).toHaveCount(0);

  // seed üyelikleri: test_musteri iki projede Firma Yöneticisi, test_pasif bir projede Firma Görüntüleyici, dar müşteri bir projede Firma Dar
  const managerCount = fx.users.musteri.projects.length;
  await expect(roleCell(page, fx.roles.customerManager.name, 3)).toHaveText(String(managerCount));
  await expect(roleCell(page, fx.roles.customerViewer.name, 3)).toHaveText(String(fx.users.pasif.projects.length));
  await expect(roleCell(page, fx.roles.musteriDar.name, 3)).toHaveText(String(fx.users.musteriDar.projects.length));

  // aynı müşteriye firmasının başka projesinde (Gama) aynı rol verilir → 1 artar
  await page.goto(`/merkez/kullanicilar/${fx.users.musteri.id}/erisim-ver`);
  await field(page, "Proje").selectOption({ label: fx.projects.gama.name });
  await field(page, "Rol").selectOption({ label: fx.roles.customerManager.name });
  await page.getByRole("button", { name: "Erişim ver" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Proje erişimi verildi." })).toBeVisible();
  await page.goto(CUSTOMER_ROLES);
  await expect(roleCell(page, fx.roles.customerManager.name, 3)).toHaveText(String(managerCount + 1));
});

test("MRK-214 Müşteri rolünden Mesajlar görme yetkisi kaldırılınca önizlemeden ve o roldeki müşterinin menüsünden Mesajlar düşer", async ({ page }) => {
  await loginAs(page, "admin");
  // seed'de "Mesajlar (menü)" müşteri ekranı kapalı: önce açılır (menüde görünmesi için şart)
  await page.goto("/merkez/yetkiler/musteri-ekranlari");
  await page.getByRole("switch", { name: "Mesajlar (menü) aç" }).click();
  await expect(page.getByRole("switch", { name: "Mesajlar (menü) kapat" })).toBeVisible();

  await switchUser(page, "musteri");
  await expect(mainMenu(page).getByRole("link", { name: "Mesajlar", exact: true })).toBeVisible();

  await switchUser(page, "admin");
  await page.goto(CUSTOMER_ROLES);
  await roleRow(page, fx.roles.customerManager.name).getByRole("link", { name: fx.roles.customerManager.name, exact: true }).click();
  const preview = page.getByRole("main").getByRole("listitem").filter({ hasText: /^Mesajlar$/ });
  await expect(page.getByText("Kayıtlı yetkilere göre müşteri panelinde görünen ekranlar. Müşteri ekranları sekmesinde kapalı olan ekranlar, yetki olsa da görünmez.")).toBeVisible();
  await expect(preview).toBeVisible();
  await box(page, PERM["messages.use"].text).uncheck();
  await page.getByRole("button", { name: "Rolü kaydet" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Rol kaydedildi. Bu roldeki kullanıcıların yetkileri hemen güncellendi." })).toBeVisible();
  await expect(preview).toHaveCount(0);

  await switchUser(page, "musteri");
  await expect(mainMenu(page).getByRole("link", { name: "Ana Sayfa" })).toBeVisible();
  await expect(mainMenu(page).getByRole("link", { name: "Mesajlar", exact: true })).toHaveCount(0);
});

test("MRK-204 Özel rolden bir yetki kaldırılıp kaydedilince o roldeki kullanıcı ilgili sayfaya erişemez", async ({ page }) => {
  await loginAs(page, "kisitli");
  await page.goto("/merkez/firmalar");
  await expect(page).toHaveURL(/\/merkez\/firmalar$/);

  await switchUser(page, "admin");
  await page.goto(`${STAFF_ROLES}/${fx.roles.kisitli.id}`);
  await box(page, PERM["organizations.read"].text).uncheck();
  await expect(page.getByText(`${fx.roles.kisitli.permissions.length - 1} yetki seçili`)).toBeVisible();
  await page.getByRole("button", { name: "Rolü kaydet" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Rol kaydedildi. Bu roldeki kullanıcıların yetkileri hemen güncellendi." })).toBeVisible();

  await switchUser(page, "kisitli");
  await expect(mainMenu(page).getByRole("link", { name: "Firmalar" })).toHaveCount(0);
  await expectNoAccess(page, "/merkez/firmalar");
});
