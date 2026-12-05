/**
 * /merkez (ana sayfa) ve /merkez/moduller (eski adres) — envanter: docs/expo-gecis/envanter/merkez.md, MRK-1…12, MRK-115…116.
 * Sıra: salt okunur kontroller → kısıtlı kullanıcı (istisnasız) → kişiye özel istisnalı → veri değiştiren (en sonda).
 */
import { test, expect, fx, freshData, loginAs, logout, reseed } from "../../lib/harness";
import { YETKI_YOK, esc, field, loginWithOverrides, mainMenu, statValue, switchUser } from "./_helpers";

freshData();

// Referans veri (seed.sql › service_lines; fixtures'ta yok): aktif hatların adı ve pasif hat.
const LINE_NAMES: Record<string, string> = {
  guvenlik: "Güvenlik",
  temizlik: "Temizlik",
  danisma_tesis: "Danışma",
  tesis_yonetimi: "Tesis Yönetimi",
  teknik_personel: "Teknik Personel",
};
const ACTIVE_LINES = Object.keys(LINE_NAMES);
const INACTIVE_LINE = "kurumsal_tedarik"; // "Kurumsal Tedarik", is_active = false
const lineTitle = (name: string) => (name.toLocaleLowerCase("tr").endsWith("yönetimi") ? name : `${name} Yönetimi`);

type ProjectKey = keyof typeof fx.projects;
const projects = Object.values(fx.projects);
const liveProjects = projects.filter((p) => p.status === "active" && ACTIVE_LINES.includes(p.serviceLine));
const liveIds = new Set(liveProjects.map((p) => p.id));
/** Açık ataması (fixtures: `project`) aktif hatta olan personel. */
const assigned = Object.values(fx.personnel).filter((p) => p.project && ACTIVE_LINES.includes(fx.projects[p.project as ProjectKey].serviceLine));
const perLine = (code: string) => ({
  projects: liveProjects.filter((p) => p.serviceLine === code).length,
  people: new Set(
    assigned.filter((p) => liveIds.has(fx.projects[p.project as ProjectKey].id) && fx.projects[p.project as ProjectKey].serviceLine === code).map((p) => p.id),
  ).size,
});
const activeOrgs = Object.values(fx.organizations).filter((o) => o.status === "active").length;
const expiring = liveProjects.filter((p) => p.endDays !== null && p.endDays >= 0 && p.endDays <= 60).length;

const lineCard = (page: import("@playwright/test").Page, code: string) =>
  page.getByRole("main").getByRole("link", { name: new RegExp(`^${esc(lineTitle(LINE_NAMES[code]))}\\b`) });

test("MRK-1 Süper yönetici ana sayfayı açar: başlık, açıklama, uyarı yok", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/merkez");
  await expect(page.getByRole("heading", { level: 1, name: "Ana Sayfa" })).toBeVisible();
  await expect(page.getByText("Operasyonun anlık özeti.")).toBeVisible();
  await expect(page.getByText(YETKI_YOK)).toHaveCount(0);
  await expect(page).toHaveTitle("Ana Sayfa · OPSUYON");
});

test("MRK-2 ?yetki=yok ile açılınca erişim uyarısı görünür", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/merkez?yetki=yok");
  await expect(page.getByRole("status").filter({ hasText: YETKI_YOK })).toBeVisible();
});

test("MRK-3 Müşteri /panel'e, personel /gorevlerim'e, oturumsuz kullanıcı /'a yönlenir", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto("/merkez");
  await page.waitForURL((u) => u.pathname === "/panel");

  await switchUser(page, "personel");
  await page.goto("/merkez");
  await page.waitForURL((u) => u.pathname === "/gorevlerim");

  await logout(page);
  await page.goto("/merkez");
  await page.waitForURL((u) => u.pathname === "/");
});

test("MRK-4 Her aktif hizmet alanının kartı var; projesiz hat 0/0; kart projeler listesini o hatla açar", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/merkez");
  for (const code of ACTIVE_LINES) {
    const { projects: n, people: m } = perLine(code);
    await expect(lineCard(page, code)).toHaveAccessibleName(new RegExp(`${n} aktif proje · ${m} personel`));
  }
  // projesi olmayan hat (Teknik Personel) de görünür
  expect(perLine("teknik_personel")).toEqual({ projects: 0, people: 0 });
  await expect(lineCard(page, "teknik_personel")).toHaveAccessibleName(/0 aktif proje · 0 personel/);

  await lineCard(page, "guvenlik").click();
  await page.waitForURL((u) => u.pathname === "/merkez/projeler" && u.searchParams.get("hat") === "guvenlik");
  await expect(field(page, "Hizmet alanı").getByRole("option", { selected: true })).toHaveText(LINE_NAMES.guvenlik);
});

test("MRK-5 Pasif hizmet alanındaki proje ve personel sayılara girmez", async ({ page }) => {
  // Seed: Zeta (Kurumsal Tedarik, pasif hat) aktif ve Burak Yıldız'ın açık ataması var.
  expect(fx.projects.zeta.serviceLine).toBe(INACTIVE_LINE);
  expect(fx.personnel.burak.project).toBe("zeta");
  await loginAs(page, "admin");
  await page.goto("/merkez");
  expect(await statValue(page, "Aktif Proje")).toBe(liveProjects.length);
  expect(await statValue(page, "Personel Sayısı")).toBe(new Set(assigned.map((p) => p.id)).size);
  expect(assigned.map((p) => p.id)).not.toContain(fx.personnel.burak.id);
  await expect(page.getByRole("main").getByRole("link", { name: /^Kurumsal Tedarik/ })).toHaveCount(0);
});

test("MRK-6 Toplam Müşteri yalnızca aktif firmaları sayar (süper yönetici)", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/merkez");
  // Çamlıca askıda, Ege arşivde: sayılmaz
  expect(await statValue(page, "Toplam Müşteri")).toBe(activeOrgs);
});

test("MRK-7 Yaklaşan Sözleşme: 30 gün sonra biten aktif proje sayılır, 61 gün sonra biten sayılmaz", async ({ page }) => {
  // Seed: Alfa +30 gün (sayılır), Delta +61 gün (sayılmaz). "Dün biten" aktif proje seed'de yok: bitişi geçen proje
  // merkez girişinde Pasif'e çekildiği için aktif olarak kalamaz.
  expect(fx.projects.alfa.endDays).toBe(30);
  expect(fx.projects.delta.endDays).toBe(61);
  await loginAs(page, "admin");
  await page.goto("/merkez");
  expect(await statValue(page, "Yaklaşan Sözleşme", "60 gün içinde biten projeler")).toBe(expiring);
  expect(expiring).toBe(1);
});

test("MRK-9 Son Mesajlar: en fazla 4 mesaj, merkez gönderenler “Merkez”; satır konuyu açar", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/merkez");
  await expect(page.getByRole("heading", { name: "Son Mesajlar" })).toBeVisible();
  const subjects = Object.values(fx.threads).map((t) => esc(t.subject)).join("|");
  const rows = page.getByRole("main").getByRole("link", { name: new RegExp(`(${subjects}):`) });
  await expect(rows).toHaveCount(Math.min(4, fx.counts.messages));
  const fromCenter = page.getByRole("main").getByRole("link", { name: /^Merkez\b/ });
  await expect(fromCenter.first()).toBeVisible();
  // en yeni merkez mesajı: “Ziyaretçi kayıt düzeni” konusunda (seed: 2 gün önce)
  await expect(fromCenter.first()).toHaveAccessibleName(new RegExp(esc(fx.threads.ziyaretci.subject)));
  await fromCenter.first().click();
  await page.waitForURL((u) => u.pathname === `/mesajlar/${fx.threads.ziyaretci.id}`);
});

test("MRK-12 users.manage sahibi “Müşteriler nasıl giriş yapar?” kartını görür; “Hesap aç” müşteri hesabı formunu açar", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/merkez");
  await expect(page.getByText("Müşteriler nasıl giriş yapar?")).toBeVisible();
  await page.getByRole("link", { name: "Hesap aç", exact: true }).click();
  await page.waitForURL((u) => u.pathname === "/merkez/kullanicilar/musteri-ekle");
});

test("MRK-115 access.manage sahibi /merkez/moduller → Müşteri ekranları", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/merkez/moduller");
  await page.waitForURL((u) => u.pathname === "/merkez/yetkiler/musteri-ekranlari");
  await expect(mainMenu(page).getByRole("link", { name: "Roller ve yetkiler" })).toHaveAttribute("aria-current", "page");
});

test("MRK-116 Müşteri /merkez/moduller → /panel; access.manage olmayan merkez kullanıcısı → yetki yok", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto("/merkez/moduller");
  await page.waitForURL((u) => u.pathname === "/panel");

  await switchUser(page, "kisitli");
  await page.goto("/merkez/moduller");
  await page.waitForURL((u) => u.pathname === "/merkez" && u.searchParams.get("yetki") === "yok");
  await expect(page.getByText(YETKI_YOK)).toBeVisible();
});

test("MRK-9 Mesaj yetkisi olmayan merkez kullanıcısında Son Mesajlar “Henüz mesaj yok”", async ({ page }) => {
  // kisitli: rolünde messages.use / messages.manage yok
  await loginAs(page, "kisitli");
  await page.goto("/merkez");
  await expect(page.getByRole("heading", { name: "Son Mesajlar" })).toBeVisible();
  await expect(page.getByText("Henüz mesaj yok")).toBeVisible();
});

test("MRK-12 users.manage olmayan kullanıcıda “Müşteriler nasıl giriş yapar?” kartı yok", async ({ page }) => {
  await loginAs(page, "kisitli");
  await page.goto("/merkez");
  await expect(page.getByRole("heading", { level: 1, name: "Ana Sayfa" })).toBeVisible();
  await expect(page.getByText("Müşteriler nasıl giriş yapar?")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Hesap aç", exact: true })).toHaveCount(0);
  // kisitli'nin hiçbir .manage izni yok: Başlangıç adımları da görünmez
  await expect(page.getByRole("heading", { name: "Başlangıç adımları" })).toHaveCount(0);
});

test("MRK-6 organizations.read olmayan merkez kullanıcısında Toplam Müşteri kutusu yok", async ({ page }) => {
  await loginWithOverrides(page, "kisitli", { "organizations.read": "deny" });
  await page.goto("/merkez");
  await expect(page.getByText("Aktif Proje", { exact: true })).toBeVisible();
  await expect(page.getByText("Toplam Müşteri", { exact: true })).toHaveCount(0);
});

test("MRK-11 Yalnızca personnel.manage izinli kullanıcı: personel varken Başlangıç adımları kartı gizlenir", async ({ page }) => {
  // Seed'de personel var (counts.personnel): görünen tek adım ("Personel ekle") tamam olduğundan kart hiç çizilmez.
  // "Personel yokken yalnızca 'Personel ekle' adımı" yarısı boş personel tablosu ister (bkz. rapor).
  expect(fx.counts.personnel).toBeGreaterThan(0);
  await loginWithOverrides(page, "kisitli", { "organizations.read": "default", "personnel.manage": "allow" });
  await page.goto("/merkez");
  await expect(page.getByRole("heading", { level: 1, name: "Ana Sayfa" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Başlangıç adımları" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: /Personel ekle/ })).toHaveCount(0);
});

test("MRK-8 Hiç aktif atama yokken “Henüz atanmış personel yok” (tüm atamalar arayüzden sonlandırılır)", async ({ page }) => {
  await loginAs(page, "admin");
  const withAssignment = Object.values(fx.personnel).filter((p) => p.project);
  for (const p of withAssignment) {
    await page.goto(`/merkez/personel/${p.id}/gorevler`);
    const main = page.getByRole("main");
    await main.getByRole("button", { name: "Görevden al" }).click();
    const dialog = page.getByRole("alertdialog");
    await dialog.getByRole("button", { name: /^(Görevden al|Atamayı iptal et)$/ }).click();
    await expect(dialog).toHaveCount(0);
    await expect(main.getByRole("button", { name: "Görevden al" })).toHaveCount(0);
  }
  await page.goto("/merkez");
  await expect(page.getByRole("heading", { name: "Proje Bazlı Personel Dağılımı" })).toBeVisible();
  await expect(page.getByText("Henüz atanmış personel yok")).toBeVisible();
  expect(await statValue(page, "Personel Sayısı")).toBe(0);
  reseed();
});
