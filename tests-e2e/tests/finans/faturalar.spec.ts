/**
 * /faturalar: kaldırılan Faturalar menüsünün eski adresi; koşulsuz /cari-hesap'a yönlenir (src/app/(app)/faturalar/page.tsx).
 */
import { expect, freshData, loginAs, logout, reseed, test } from "../../lib/harness";
import { cardTitle, expectNotFound, expectPath, setModule } from "./_helpers";

freshData();

test("FAT-1 merkez (ledger.read) /faturalar → /cari-hesap genel özet", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/faturalar");
  await expectPath(page, "/cari-hesap", "");
  await expect(cardTitle(page, "Firma bazında cari")).toBeVisible();
});

test("FAT-2 müşteri (cari_hesap açık, ledger.read) /faturalar → /cari-hesap kendi hareketleri", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto("/faturalar");
  await expectPath(page, "/cari-hesap", "");
  await expect(cardTitle(page, "Cari hareketler")).toBeVisible();
});

test("FAT-3 oturumsuz /faturalar → /", async ({ page }) => {
  await logout(page);
  await page.goto("/faturalar");
  await expectPath(page, "/");
});

test("FAT-4 cari_hesap modülü kapalı müşteri /faturalar → /cari-hesap → 404", async ({ page }) => {
  await loginAs(page, "admin");
  await setModule(page, "Cari Hesap", false);
  try {
    await logout(page);
    await loginAs(page, "musteri");
    await page.goto("/faturalar");
    await expectPath(page, "/cari-hesap");
    await expectNotFound(page);
  } finally {
    reseed();
  }
});
