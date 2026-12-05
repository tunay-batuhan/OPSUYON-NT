/**
 * Eski personel adresleri: /personel/sozlesmeler, /personel/bordrolar, /personel/savunmalar.
 * Envanter: projeler-personel.md PRS-68…PRS-73. Veri değiştirmez.
 */
import { freshData, loginAs, test } from "../../lib/harness";
import { expectPath } from "./_helpers";

freshData();

test("PRS-68 /personel/sozlesmeler → /personel/ozluk", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto("/personel/sozlesmeler");
  await expectPath(page, "/personel/ozluk", { hat: null });
});

test("PRS-69 /personel/sozlesmeler?hat=guvenlik → /personel/ozluk?hat=guvenlik", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto("/personel/sozlesmeler?hat=guvenlik");
  await expectPath(page, "/personel/ozluk", { hat: "guvenlik" });
});

test("PRS-70 /personel/bordrolar → /bordrolar", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto("/personel/bordrolar");
  await expectPath(page, "/bordrolar");
});

test("PRS-71 /personel/bordrolar?hat=x → /bordrolar (parametre düşer)", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto("/personel/bordrolar?hat=x");
  await expectPath(page, "/bordrolar", { hat: null });
});

test("PRS-72 /personel/savunmalar → /savunmalar", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto("/personel/savunmalar");
  await expectPath(page, "/savunmalar");
});

test("PRS-73 Oturumsuz /personel/savunmalar → /", async ({ page }) => {
  await page.goto("/personel/savunmalar");
  await expectPath(page, "/");
});
