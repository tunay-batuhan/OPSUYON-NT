/**
 * Devriye QR etiketleri: /devriye/noktalar/yazdir (bölüm başlığı/sekme yok). Envanter: operasyon.md § 1.
 * Sıra: önce okuyanlar; sonra alfa'ya nokta eklenir (DEV-50) ve bir nokta pasife alınır (DEV-51, DEV-56).
 */
import type { Page } from "@playwright/test";
import { expect, freshData, fx, test } from "../../lib/harness";
import {
  dataRows, expectNotFound, expectPath, hrefOf, openAs, pageHeading, printCalls, statusMsg, stubPrint, tableWith,
} from "./_helpers";

freshData();

const { alfa, epsilon } = fx.projects;
const pts = fx.patrol.alfa.points;
const yazdir = (q: Record<string, string>) => `/devriye/noktalar/yazdir?${new URLSearchParams(q)}`;
const detail = (id: string) => `/devriye/noktalar/${id}`;

/** Etiketler: <article aria-label="… etiketi">. */
const labels = (page: Page) => page.getByRole("article", { name: /etiketi$/ });
const tourLabel = (page: Page) => page.getByRole("article", { name: "Devriye başlat / bitir etiketi" });
const pointLabel = (page: Page, name: string) => page.getByRole("article", { name: `${name} etiketi` });
const summaryMany = (n: number, sheets: number) => `${n} etiket · A7 (74 × 105 mm) · A4 yatay sayfada 8 etiket · ${sheets} sayfa`;
const SUMMARY_ONE = "1 etiket · A7 (74 × 105 mm) · sayfanın sol üstüne basılır";

/** Proje ekranındaki bir noktanın "Etiketi yazdır" adresi (nokta kimliği fixtures'ta yok; bağlantıdan okunur). */
async function labelHref(page: Page, pointName: string): Promise<string> {
  await page.goto(detail(alfa.id));
  const u = await hrefOf(dataRows(tableWith(page, "Sıra"), pointName).getByRole("link", { name: "Etiketi yazdır" }));
  return u.pathname + u.search;
}

test("DEV-49 3 aktif nokta + başlat/bitir → 4 etiket, 1 sayfa, ilk etiket 'BAŞLAT / BİTİR'", async ({ page }) => {
  await openAs(page, "admin", yazdir({ proje: alfa.id }));
  // bölüm başlığı ve sekmeler yok
  await expect(pageHeading(page, "Devriye Sistemi")).toHaveCount(0);
  await expect(page.getByText(summaryMany(pts.length + 1, 1), { exact: true })).toBeVisible();
  await expect(page.getByText("Yazdırırken ölçek %100 ve kenar boşluğu “Yok” seçin; kesik çizgilerden kesin.")).toBeVisible();
  await expect(labels(page)).toHaveCount(pts.length + 1);
  await expect(labels(page).first()).toHaveAccessibleName("Devriye başlat / bitir etiketi");
  const tour = tourLabel(page);
  await expect(tour.getByRole("heading", { name: "BAŞLAT / BİTİR" })).toBeVisible();
  await expect(tour.getByText("Devriye turu", { exact: true })).toBeVisible();
  await expect(tour.getByText("Devriyeye başlarken ve bitirirken okutun", { exact: true })).toBeVisible();
  await expect(tour.getByText(alfa.name, { exact: true })).toBeVisible();
  // noktalar yönetim sırasıyla, "Nokta n" numarasıyla; QR altında kod yazılmaz
  for (const [i, p] of pts.entries()) {
    const l = pointLabel(page, p.name);
    await expect(labels(page).nth(i + 1)).toHaveAccessibleName(`${p.name} etiketi`);
    await expect(l.getByRole("heading", { name: p.name })).toBeVisible();
    await expect(l.getByText("Devriye noktası", { exact: true })).toBeVisible();
    await expect(l.getByText(`Nokta ${i + 1}`, { exact: true })).toBeVisible();
    await expect(l.getByRole("img", { name: `${p.name} QR kodu` })).toBeVisible();
    await expect(l.getByText(p.code)).toHaveCount(0);
  }
  await expect(pointLabel(page, fx.patrol.alfa.inactivePoint.name)).toHaveCount(0);
  await page.getByRole("link", { name: "Projenin noktaları" }).click();
  await expectPath(page, detail(alfa.id));
});

test("DEV-52 proje eksik/geçersiz → 404; aktif etiketi olmayan proje → 404", async ({ page }) => {
  await openAs(page, "admin", "/devriye/noktalar/yazdir");
  await expectNotFound(page);
  await page.goto(yazdir({ proje: "abc" }));
  await expectNotFound(page);
  await page.goto(yazdir({ proje: epsilon.id }));
  await expectNotFound(page);
  await page.goto(yazdir({ proje: alfa.id, nokta: fx.id("80", 999) }));
  await expectNotFound(page);
});

test("DEV-54 Yerel adreste etiket uyarısı (SITE_URL tanımlı değilse)", async ({ page, baseURL }) => {
  await openAs(page, "admin", yazdir({ proje: alfa.id }));
  const warn = page.getByRole("alert").filter({ hasText: "Bu etiketler yerel adresi" });
  // SITE_URL test sunucusunda tanımlıysa uyarı çıkmaz (ortama bağlı); tanımsızsa istek kökeni yerel adrestir
  if ((await warn.count()) === 0) {
    test.info().annotations.push({ type: "ortam", description: "SITE_URL tanımlı: yerel adres uyarısı yok" });
    return;
  }
  const origin = new URL(baseURL!).origin;
  await expect(warn).toHaveText(
    `Bu etiketler yerel adresi (${origin}) içeriyor; sahadaki telefonlar açamaz. Sahaya asılacak etiketleri yayındaki siteden yazdırın.`,
  );
});

test("DEV-55 'Yazdır' tarayıcı yazdırmasını çağırır; yazdırma görünümünde yalnız etiketler kalır", async ({ page }) => {
  await stubPrint(page);
  await openAs(page, "admin", yazdir({ proje: alfa.id }));
  await page.getByRole("button", { name: "Yazdır" }).click();
  expect(await printCalls(page)).toBe(1);
  await page.emulateMedia({ media: "print" });
  await expect(page.getByRole("button", { name: "Yazdır" })).toBeHidden();
  await expect(page.getByRole("link", { name: "Projenin noktaları" })).toBeHidden();
  await expect(page.getByRole("navigation", { name: "Ana menü" })).toBeHidden();
  await expect(labels(page)).toHaveCount(pts.length + 1);
  await expect(tourLabel(page)).toBeVisible();
  await page.emulateMedia({ media: "screen" });
});

test("DEV-50 9 aktif etiket → 2 sayfa", async ({ page }) => {
  await openAs(page, "admin", detail(alfa.id));
  const extra = 8 - pts.length; // 1 başlat/bitir + 3 nokta + 5 yeni = 9
  await page.getByLabel("Nokta adları").fill(Array.from({ length: extra }, (_, i) => `Kat ${i + 1} koridoru`).join("\n"));
  await page.getByRole("button", { name: "Noktaları ekle" }).click();
  await expect(statusMsg(page, `${extra} nokta eklendi. Etiketlerini yazdırabilirsiniz.`)).toBeVisible();
  await page.goto(yazdir({ proje: alfa.id }));
  await expect(labels(page)).toHaveCount(9);
  await expect(page.getByText(summaryMany(9, 2), { exact: true })).toBeVisible();
});

test("DEV-51 DEV-56 Tek etiket sol üste; pasif noktanın etiketi 404; sonraki aktif noktanın numarası yönetim sırasıyla aynı", async ({ page }) => {
  await openAs(page, "admin", detail(alfa.id));
  const href = await labelHref(page, pts[1].name);
  expect(new URL(href, "http://x").searchParams.get("proje")).toBe(alfa.id);

  await page.goto(href);
  await expect(page.getByText(SUMMARY_ONE, { exact: true })).toBeVisible();
  await expect(labels(page)).toHaveCount(1);
  await expect(pointLabel(page, pts[1].name).getByText("Nokta 2", { exact: true })).toBeVisible();

  // nokta pasife alınır → tek etiket adresi 404
  await page.goto(detail(alfa.id));
  await dataRows(tableWith(page, "Sıra"), pts[1].name).getByRole("button", { name: "Pasife al" }).click();
  await expect(dataRows(tableWith(page, "Sıra"), pts[1].name).getByText("Pasif", { exact: true })).toBeVisible();
  await page.goto(href);
  await expectNotFound(page);

  // DEV-56: pasif noktadan sonraki aktif nokta yönetim ekranındaki sırasını korur (Nokta 3)
  await page.goto(yazdir({ proje: alfa.id }));
  await expect(pointLabel(page, pts[1].name)).toHaveCount(0);
  await expect(pointLabel(page, pts[2].name).getByText("Nokta 3", { exact: true })).toBeVisible();
  await expect(pointLabel(page, pts[0].name).getByText("Nokta 1", { exact: true })).toBeVisible();
});
