/**
 * Müşteri › Projeler listesi (/projeler). Envanter: docs/expo-gecis/envanter/projeler-personel.md PRJ-1…PRJ-13.
 * Ön koşul: "Projeler" müşteri ekranı seed'de KAPALI; dosya başında açılır.
 * Sıra: salt okunur kontroller → modül kapat/aç → proje durumu / yeni proje gibi veri değiştirenler.
 */
import { expect, freshData, fx, loginAs, logout, test } from "../../lib/harness";
import {
  LINES, P, SEED, STATUS, asAdmin, createProject, editProject, expectNotFound, expectPath, lineOf, main, orgOf,
  pageHeading, prjUrl, sectionTabs, setModule, setProjectStatus, uniq, type ProjectKey,
} from "./_helpers";

freshData();
test.beforeAll(async ({ browser }) => {
  await setModule(browser, "projeler", true);
});

const chips = (page: import("@playwright/test").Page) => page.getByRole("group", { name: "Hizmet alanı filtresi" });
/** Proje kartları: her kart "Projeyi aç" metnini içeren bir bağlantıdır. */
const cards = (page: import("@playwright/test").Page) => main(page).getByRole("link", { name: /Projeyi aç/ });
const card = (page: import("@playwright/test").Page, p: ProjectKey) => cards(page).filter({ hasText: P[p].name });
const musteriProjects = () => (fx.users.musteri.projects as ProjectKey[]).slice().sort((a, b) => P[a].name.localeCompare(P[b].name, "tr"));

// =============================================================================== salt okunur
test("PRJ-1 Müşteri /projeler: başlık, firma adı ve ada göre sıralı proje kartları", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto("/projeler");
  await expect(pageHeading(page, "Projeler")).toBeVisible();
  await expect(page.getByText("Yetkilendirildiğiniz projeler aşağıda listelenir.")).toBeVisible();
  await expect(main(page).getByText(fx.organizations.anadolu.name, { exact: true }).first()).toBeVisible();
  await expect(cards(page)).toHaveCount(fx.visible.musteri.projects);
  const texts = await cards(page).allInnerTexts();
  const order = musteriProjects().map((k) => texts.findIndex((t) => t.includes(P[k].name)));
  expect(order.every((i) => i >= 0)).toBe(true);
  expect(order).toEqual([...order].sort((a, b) => a - b));
});

test("PRJ-2 Merkez kullanıcısı /projeler → /merkez/projeler", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/projeler");
  await expectPath(page, "/merkez/projeler");
});

test("PRJ-3 Merkez kullanıcısı /projeler?hat=guvenlik → /merkez/projeler?hat=guvenlik", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/projeler?hat=guvenlik");
  await expectPath(page, "/merkez/projeler", { hat: "guvenlik" });
});

test("PRJ-5 Oturumsuz kullanıcı /projeler → /", async ({ page }) => {
  await page.goto("/projeler");
  await expectPath(page, "/");
});

test("PRJ-6 İki aktif hatta proje: Tümü + iki hat çipi; tek hatta çip yok", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto("/projeler");
  const lines = [...new Set(musteriProjects().map((k) => lineOf(k)))];
  await expect(chips(page).getByRole("link")).toHaveText(["Tümü", ...lines]);

  await logout(page);
  await loginAs(page, "musteriDar"); // yalnız delta (Güvenlik)
  await page.goto("/projeler");
  await expect(card(page, "delta")).toBeVisible();
  await expect(chips(page)).toHaveCount(0);
});

test("PRJ-7 ?hat=temizlik yalnız temizlik projelerini listeler", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto("/projeler");
  await chips(page).getByRole("link", { name: LINES.temizlik, exact: true }).click();
  await expectPath(page, "/projeler", { hat: "temizlik" });
  await expect(cards(page)).toHaveCount(1);
  await expect(card(page, "beta")).toBeVisible();
  await expect(card(page, "alfa")).toHaveCount(0);
  // Not: seçili çip yalnız renkle ayırt edilir (aria-current / aria-pressed yok) — erişilebilir olarak denetlenemez.
});

test("PRJ-8 ?hat=gecersiz yok sayılır: tüm projeler listelenir", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto("/projeler?hat=gecersiz");
  await expect(cards(page)).toHaveCount(fx.visible.musteri.projects);
  await expect(chips(page).getByRole("link", { name: "Tümü", exact: true })).toBeVisible();
});

test("PRJ-11 Adresi olan projenin kartında adres satırı görünür", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto("/projeler");
  await expect(card(page, "alfa")).toContainText(SEED.projects.alfa.address);
  await expect(card(page, "alfa")).toContainText(lineOf("alfa"));
});

test("PRJ-12 Karta tıklanınca proje Genel sekmesi açılır", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto("/projeler");
  await card(page, "alfa").click();
  await expectPath(page, prjUrl("alfa"));
  await expect(pageHeading(page, P.alfa.name)).toBeVisible();
  await expect(sectionTabs(page).getByRole("link", { name: "Genel", exact: true })).toHaveAttribute("aria-current", "page");
});

test("PRJ-13 Kapalı (closed) proje müşteri listesinde görünmez", async ({ page }) => {
  // gama kapalı ve aynı firmanın projesi; müşteri listesinde yok
  expect(P.gama.status).toBe("closed");
  expect(orgOf("gama").name).toBe(fx.organizations.anadolu.name);
  await loginAs(page, "musteri");
  await page.goto("/projeler");
  await expect(card(page, "gama")).toHaveCount(0);
});

// =============================================================================== veri değiştirenler
test("PRJ-4 Projeler ekranı kapalıyken müşteri /projeler → 404", async ({ page, browser }) => {
  await setModule(browser, "projeler", false);
  try {
    await loginAs(page, "musteri");
    await page.goto("/projeler");
    await expectNotFound(page);
  } finally {
    await setModule(browser, "projeler", true);
  }
});

test("PRJ-10 Duraklatılmış projede “Duraklatıldı”, aktif projede “Aktif” rozeti", async ({ page, browser }) => {
  await setProjectStatus(browser, "beta", "paused");
  await loginAs(page, "musteri");
  await page.goto("/projeler");
  await expect(card(page, "beta").getByText(STATUS.paused, { exact: true })).toBeVisible();
  await expect(card(page, "alfa").getByText(STATUS.active, { exact: true })).toBeVisible();
  await setProjectStatus(browser, "beta", "active");
});

test("PRJ-11 Adresi olmayan projenin kartında adres satırı yok", async ({ page, browser }) => {
  const name = `Adressiz Proje ${uniq()}`;
  await asAdmin(browser, async (admin) => {
    await createProject(admin, { org: "anadolu", line: "guvenlik", name });
  });
  await loginAs(page, "musteri");
  await page.goto("/projeler");
  const c = cards(page).filter({ hasText: name });
  await expect(c).toHaveCount(1);
  await expect(c).toContainText(LINES.guvenlik);
  await expect(c).not.toContainText(/İstanbul|Bulvarı|Caddesi/);
});

test("PRJ-9 Hiç projesi olmayan müşteri boş durum görür", async ({ page, browser }) => {
  // test_musteri_dar yalnız delta'nın üyesi; delta kapatılınca görünür projesi kalmaz.
  // Giriş, görünür projesi olmayan müşteriyi "Hesabınıza henüz proje tanımlanmamış" ile reddeder (auth.ts; GIR-26):
  // önce giriş yapılır, proje oturum açıkken kapatılır, liste sonra açılır.
  await loginAs(page, "musteriDar");
  await setProjectStatus(browser, "delta", "closed");
  await page.goto("/projeler");
  await expect(page.getByText("Henüz size atanmış bir proje yok", { exact: true })).toBeVisible();
  await expect(page.getByText("Merkez projenizi tanımladığında burada görünecek.")).toBeVisible();
  await expect(cards(page)).toHaveCount(0);
});

test("PRJ-13 Pasif yapılan proje müşteri listesinden düşer", async ({ page, browser }) => {
  await asAdmin(browser, (admin) => editProject(admin, "beta", { status: "closed" }));
  await loginAs(page, "musteri");
  await page.goto("/projeler");
  await expect(card(page, "beta")).toHaveCount(0);
  await expect(card(page, "alfa")).toBeVisible();
});
