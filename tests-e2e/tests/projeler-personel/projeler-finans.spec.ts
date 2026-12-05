/**
 * Proje › Cari hesap sekmesi (/projeler/[id]/finans). Envanter: projeler-personel.md PRJ-97…PRJ-106.
 * Ön koşul: "Projeler" müşteri ekranı seed'de KAPALI; dosya başında açılır.
 * Sıra: salt okunur → önceki ekstre silme (PRJ-105) → reseed → güncel ekstre silme (PRJ-104).
 */
import type { Page } from "@playwright/test";
import { expect, freshData, fx, loginAs, test } from "../../lib/harness";
import {
  SEED, cardHeading, columnTexts, confirmDialog, confirmWith, dataRows, day, dmy, esc, expectPath, gotoNotFound, importRadio,
  main, money, pair, prjUrl, resetArea, setModule, tableWith,
} from "./_helpers";

freshData();
test.beforeAll(async ({ browser }) => {
  await setModule(browser, "projeler", true);
});

const A = SEED.ledger.alfa;
const table = (page: Page) => tableWith(page, "Belge no");
const delBtn = (page: Page, file: string) => page.getByRole("button", { name: `${file} — sil`, exact: true });
const sum = (k: "debit" | "credit") => A.entries.reduce((s, e) => s + e[k], 0);

// =============================================================================== müşteri (salt okunur)
test("PRJ-97 ledger.read müşteri: güncel bakiye ve ekstre tablosu; yükleme / silme yok", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto(prjUrl("alfa", "finans"));
  await expect(cardHeading(page, "Güncel cari bakiye")).toBeVisible();
  await expect(page.getByText(new RegExp(`^Ekstrenin son satırı · ${esc(dmy(day(A.current.asOfDays)))} · yükleme: `))).toBeVisible();
  await expect(pair(page, "Güncel bakiye", money(fx.projectLedger.alfa.closing), "Ödenecek tutar")).toBeVisible();
  await expect(cardHeading(page, "Cari hesap ekstresi")).toBeVisible();
  await expect(page.getByText(`${A.current.file} · ${A.current.rows} satır`, { exact: true })).toBeVisible();
  await expect(dataRows(table(page))).toHaveCount(fx.projectLedger.alfa.rows);
  await expect(main(page).getByRole("link", { name: "Ekstre yükle (Excel)" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /— sil$/ })).toHaveCount(0);
  await expect(cardHeading(page, "Önceki ekstreler")).toHaveCount(0);
});

test("PRJ-98 ledger.read ve finance.manage yetkisiz → 404", async ({ page }) => {
  await loginAs(page, "musteriDar");
  await gotoNotFound(page, prjUrl("delta", "finans"));
});

test("PRJ-99 Ekstresi olmayan projede müşteri: “Henüz…”, ₺0,00 “Bakiye yok”, boş tablo metni", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto(prjUrl("beta", "finans"));
  await expect(page.getByText("Henüz cari hesap ekstresi yüklenmemiş.", { exact: true })).toBeVisible();
  await expect(pair(page, "Güncel bakiye", money(0), "Bakiye yok")).toBeVisible();
  await expect(page.getByText("Ekstre bulunmuyor", { exact: true })).toBeVisible();
  await expect(page.getByText("Merkez cari ekstresini yüklediğinde burada görünür.")).toBeVisible();
  await expect(table(page)).toHaveCount(0);
  // Not: tutarın yeşil/kırmızı rengi yalnız görsel; erişilebilir karşılığı yok.
});

test("PRJ-100 Pozitif bakiye “Ödenecek tutar”, negatif bakiye “Alacak”", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto(prjUrl("alfa", "finans"));
  await expect(pair(page, "Güncel bakiye", money(fx.projectLedger.alfa.closing), "Ödenecek tutar")).toBeVisible();
  await page.context().clearCookies();
  await loginAs(page, "admin");
  await page.goto(prjUrl("delta", "finans"));
  await expect(pair(page, "Güncel bakiye", money(fx.projectLedger.delta.closing), "Alacak")).toBeVisible();
});

test("PRJ-101 Toplam borç/alacak satır toplamları; fatura satırları “Borç”, diğerleri “Alacak”", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto(prjUrl("alfa", "finans"));
  await expect(pair(page, "Toplam borç (fatura)", money(sum("debit")))).toBeVisible();
  await expect(pair(page, "Toplam alacak (ödeme)", money(sum("credit")))).toBeVisible();
  await expect(table(page).getByRole("columnheader")).toHaveText(["Tarih", "Tür", "Belge no", "Açıklama", "Borç", "Alacak", "Bakiye"]);
  expect(await columnTexts(table(page), "Tür")).toEqual(A.entries.map((e) => e.kind));
  expect(await columnTexts(table(page), "Belge no")).toEqual(A.entries.map((e) => e.ref));
  expect(await columnTexts(table(page), "Borç")).toEqual(A.entries.map((e) => (e.debit ? money(e.debit) : "")));
  expect(await columnTexts(table(page), "Alacak")).toEqual(A.entries.map((e) => (e.credit ? money(e.credit) : "")));
  const bal = await columnTexts(table(page), "Bakiye");
  expect(bal).toEqual(A.entries.map((e) => money(e.balance)));
  expect(bal.at(-1)).toBe(money(fx.projectLedger.alfa.closing));
  // Not: son satırın vurgusu yalnız görsel (arka plan / kalınlık).
});

test("PRJ-102 “Cari Hesap” bağlantısı /cari-hesap adresine gider", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto(prjUrl("alfa", "finans"));
  await main(page).getByRole("link", { name: "Cari Hesap", exact: true }).click();
  await expectPath(page, "/cari-hesap");
});

// =============================================================================== merkez
test("PRJ-103 Merkez “Ekstre yükle (Excel)” → aktar?tur=ledger, “Cari hesap ekstresi” seçili", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(prjUrl("alfa", "finans"));
  await main(page).getByRole("link", { name: "Ekstre yükle (Excel)" }).click();
  await expectPath(page, prjUrl("alfa", "aktar"), { tur: "ledger" });
  await expect(importRadio(page, "ledger")).toBeChecked();
});

test("PRJ-106 Tek ekstreli projede “Önceki ekstreler” kartı yok", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(prjUrl("delta", "finans"));
  await expect(cardHeading(page, "Cari hesap ekstresi")).toBeVisible();
  await expect(delBtn(page, SEED.ledger.delta.current.file)).toBeVisible();
  await expect(cardHeading(page, "Önceki ekstreler")).toHaveCount(0);
});

test("PRJ-105 Önceki ekstreler kartı; önceki ekstre silinince güncel bakiye değişmez", async ({ page }) => {
  const prev = A.previous[0];
  await loginAs(page, "admin");
  await page.goto(prjUrl("alfa", "finans"));
  await expect(cardHeading(page, "Önceki ekstreler")).toBeVisible();
  await expect(page.getByText("Yeni ekstre yüklendiğinde öncekiler arşivlenir.")).toBeVisible();
  const item = main(page).getByRole("listitem").filter({ hasText: prev.file });
  await expect(item).toContainText(`· bakiye ${money(prev.closing)}`);
  await item.getByRole("button", { name: `${prev.file} — sil` }).click();
  const dlg = confirmDialog(page);
  await expect(dlg).toHaveAccessibleName("Önceki ekstre silinsin mi?");
  await expect(dlg).toContainText("Arşivdeki bu ekstre kalıcı olarak silinir. Güncel bakiye değişmez.");
  await expect(dlg).toContainText(`${prev.file} · bakiye ${money(prev.closing)}`);
  await confirmWith(page, "Sil");
  await expect(cardHeading(page, "Önceki ekstreler")).toHaveCount(0);
  await expect(pair(page, "Güncel bakiye", money(A.current.closing), "Ödenecek tutar")).toBeVisible();
  await expect(page.getByText(`${A.current.file} · ${A.current.rows} satır`, { exact: true })).toBeVisible();
});

test("PRJ-104 Güncel ekstre silme: onay metinleri, “Vazgeç” değiştirmez, “Sil” ile önceki ekstre güncel olur", async ({ page, browser }) => {
  await resetArea(browser);
  const prev = A.previous[0];
  await loginAs(page, "admin");
  await page.goto(prjUrl("alfa", "finans"));
  await delBtn(page, A.current.file).click();
  const dlg = confirmDialog(page);
  await expect(dlg).toHaveAccessibleName("Güncel ekstre silinsin mi?");
  await expect(dlg).toContainText("Ekstre ve satırları kalıcı olarak silinir. Önceki ekstre varsa o güncel olur ve bakiye ona döner. Bu işlem geri alınamaz.");
  await expect(dlg).toContainText(`${A.current.file} · bakiye ${money(A.current.closing)}`);
  await confirmWith(page, "Vazgeç");
  await expect(page.getByText(`${A.current.file} · ${A.current.rows} satır`, { exact: true })).toBeVisible();

  await delBtn(page, A.current.file).click();
  await confirmWith(page, "Sil");
  await expect(page.getByText(`${prev.file} · ${prev.rows} satır`, { exact: true })).toBeVisible();
  await expect(pair(page, "Güncel bakiye", money(prev.closing), "Ödenecek tutar")).toBeVisible();
  await expect(dataRows(table(page))).toHaveCount(prev.rows);
  await expect(cardHeading(page, "Önceki ekstreler")).toHaveCount(0);
});
