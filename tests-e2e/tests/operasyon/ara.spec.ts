/**
 * Arama: /ara. Kaynak: src/app/(app)/ara/page.tsx. Salt okuma.
 */
import type { Page } from "@playwright/test";
import { expect, freshData, fx, test } from "../../lib/harness";
import { expectPath, hrefOf, openAs, pageHeading } from "./_helpers";

freshData();

/** fixtures.mjs adı çalışma anında ekler; tipte yok. */
const fullName = (p: { firstName: string; lastName: string }) => `${p.firstName} ${p.lastName}`;
const searchBox = (page: Page) => page.getByRole("textbox", { name: "Arama", exact: true });
const noResult = (page: Page, q: string) => page.getByText(`"${q}" için sonuç yok`, { exact: true });
const startHint = async (page: Page) => {
  await expect(page.getByText("Aramaya başlayın", { exact: true })).toBeVisible();
  await expect(page.getByText("Proje adı, personel adı veya belge başlığı yazın.")).toBeVisible();
};

test("ARA-1 /ara boş → 'Aramaya başlayın', kutu odaklı", async ({ page }) => {
  await openAs(page, "admin", "/ara");
  await expect(pageHeading(page, "Ara")).toBeVisible();
  await expect(page.getByText("Proje, personel ve belge arayın.")).toBeVisible();
  await expect(page.getByPlaceholder("En az 2 karakter…")).toBeFocused();
  await startHint(page);
});

test("ARA-2 Tek karakter 'a' → yine 'Aramaya başlayın'", async ({ page }) => {
  await openAs(page, "admin", "/ara");
  await searchBox(page).fill("a");
  await searchBox(page).press("Enter");
  await expectPath(page, "/ara", { q: "a" });
  await startHint(page);
});

test("ARA-3 Eşleşmeyen arama → '\"zzzqqq\" için sonuç yok'", async ({ page }) => {
  await openAs(page, "admin", "/ara?q=zzzqqq");
  await expect(noResult(page, "zzzqqq")).toBeVisible();
});

test("ARA-4 Proje adı parçası → 'Projeler' kartında; tıklayınca proje sayfası", async ({ page }) => {
  const p = fx.projects.alfa;
  const q = p.name.split(" ")[1]; // ad parçası
  const expected = Object.values(fx.projects).filter((x) => x.name.toLocaleLowerCase("tr").includes(q.toLocaleLowerCase("tr"))).length;
  await openAs(page, "admin", `/ara?q=${encodeURIComponent(q)}`);
  await expect(page.getByRole("heading", { level: 2, name: "Projeler", exact: true })).toBeVisible();
  await expect(page.getByText(`${expected} sonuç`, { exact: true })).toBeVisible();
  const link = page.getByRole("link", { name: p.name });
  await expect(link).toContainText(fx.organizations.anadolu.name);
  await link.click();
  await expectPath(page, `/projeler/${p.id}`);
});

test("ARA-5 Personel bağlantısı: merkezde /merkez/personel/<id>, müşteride /personel/<id>", async ({ page }) => {
  const p = fx.personnel.mehmet;
  await openAs(page, "admin", `/ara?q=${encodeURIComponent(p.lastName)}`);
  await expect(page.getByRole("heading", { level: 2, name: "Personel", exact: true })).toBeVisible();
  const staffLink = page.getByRole("link", { name: fullName(p) });
  await expect(staffLink).toContainText(p.title);
  expect((await hrefOf(staffLink)).pathname).toBe(`/merkez/personel/${p.id}`);

  await page.context().clearCookies();
  await openAs(page, "musteri", `/ara?q=${encodeURIComponent(p.lastName)}`);
  expect((await hrefOf(page.getByRole("link", { name: fullName(p) }))).pathname).toBe(`/personel/${p.id}`);
});

test("ARA-6 Müşteri başka firmanın projesini / personelini bulamaz", async ({ page }) => {
  const q = fx.organizations.bogazici.name.split(" ")[0]; // Boğaziçi projeleri
  const other = fx.personnel.can; // Boğaziçi personeli
  await openAs(page, "admin", `/ara?q=${encodeURIComponent(q)}`);
  await expect(page.getByRole("link", { name: fx.projects.delta.name })).toBeVisible(); // denetim: merkez bulur

  await page.context().clearCookies();
  await openAs(page, "musteri", `/ara?q=${encodeURIComponent(q)}`);
  await expect(noResult(page, q)).toBeVisible();
  await page.goto(`/ara?q=${encodeURIComponent(fullName(other))}`);
  await expect(noResult(page, fullName(other))).toBeVisible();
});

test("ARA-8 61+ karakterlik q 60 karaktere kırpılır", async ({ page }) => {
  const long = "x".repeat(70);
  await openAs(page, "admin", `/ara?q=${long}`);
  await expect(searchBox(page)).toHaveValue("x".repeat(60));
  await expect(noResult(page, "x".repeat(60))).toBeVisible();
});
