/**
 * /teklifler: liste, sayaçlar, süzgeçler, sayfalama, rapor PDF ve erişim (TKL-1..22).
 * Seed: 6 teklif (fx.offers) — 2 kabul, 1 red (hazırlayanı silinmiş), 2 taslak (biri karşılaştırmasız), 1 gönderildi.
 * Sıra: önce yalnızca okuyan testler, sonra veriyi değiştirenler (durum değiştirme, tümünü silme, teklif ekleme).
 */
import { test, expect, fx, freshData, loginAs, reseed } from "../../lib/harness";
import {
  PERM, bodyRows, cardTitle, cellOf, columnTexts, createOfferUI, deleteOfferUI, expectPath, expectPdf, expectSignedOut,
  expectTabs, expectYetkiYok, filterButton, filterField, grantKisitli, hrefOf, loginKisitliWith, money, num, offerNoOf,
  pageTitle, pagingText, rowWith, setOfferStatusUI, stat, statusOf, tabNav, type OfferKey,
} from "./_helpers";

freshData();

const offers = fx.offers;
const keys = Object.keys(offers) as OfferKey[];
const all = keys.map((k) => offers[k]);
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
// Sayaçlar seed'den: toplam, bekleyen (taslak + gönderildi), kabul / red, kabul oranı, kabul edilen OPSUYON tutarı, yıllık kâr toplamı
const accepted = all.filter((o) => o.status === "accepted");
const rejected = all.filter((o) => o.status === "rejected");
const open = all.filter((o) => o.status === "draft" || o.status === "sent");
// Kabul oranı ekranda formatNumber(round(oran × 1000) / 10): 2 / (2 + 1) → 66,7
const rate = num(Math.round((accepted.length / (accepted.length + rejected.length)) * 1000) / 10);
/** Liste sırası: created_at azalan (seedOfferExtra.createdDays): taslak, karşılaştırmasız taslak, gönderildi, red, kabul2, kabul1 */
const listOrder: OfferKey[] = ["taslak", "taslakKarsilastirmasiz", "gonderildi", "red", "kabul2", "kabul1"];
const table = (page: import("@playwright/test").Page) => page.getByRole("table");

test.describe("salt okunur", () => {
  test("TKL-2 offers.manage: sekmeler, Rapor PDF ve Yeni teklif görünür", async ({ page }) => {
    await loginAs(page, "admin");
    await page.goto("/teklifler");
    await expect(pageTitle(page, "Teklifler")).toBeVisible();
    await expectTabs(page, ["Teklifler", "Yeni teklif", "Ayarlar"]);
    await expect(page.getByRole("link", { name: "Rapor PDF", exact: true })).toBeVisible();
    // "Yeni teklif": biri sekme, biri kart başlığındaki düğme
    await expect(page.getByRole("link", { name: "Yeni teklif", exact: true })).toHaveCount(2);
    await expect(tabNav(page).getByRole("link", { name: "Yeni teklif", exact: true })).toHaveCount(1);
  });

  test("TKL-13 sayaçlar: toplam, bekleyen, kabul / red ve kabul oranı", async ({ page }) => {
    await loginAs(page, "admin");
    await page.goto("/teklifler");
    await expect(stat(page, "Toplam teklif", num(all.length), `${open.length} bekleyen (taslak + gönderildi)`)).toBeVisible();
    await expect(stat(page, "Kabul / red", `${accepted.length} / ${rejected.length}`, `Kabul oranı %${rate}`)).toBeVisible();
    await expect(
      stat(page, "Kabul edilen aylık tutar", money(sum(accepted.map((o) => o.offerTotal))), "Kabul edilen tekliflerin aylık OPSUYON tutarı (KDV dahil)"),
    ).toBeVisible();
    await expect(
      stat(page, "Yıllık kâr potansiyeli", money(sum(all.map((o) => o.yearlyProfit))), "Tüm tekliflerde müşterilere gösterilen yıllık net kâr"),
    ).toBeVisible();
    await expect(cardTitle(page, `${all.length} teklif`)).toBeVisible();
    await expect(page.getByText("En yeni üstte", { exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Temizle", exact: true })).toHaveCount(0);
    // sıralama: en yeni üstte
    expect(await columnTexts(table(page), "Teklif no")).toEqual(listOrder.map(offerNoOf));
  });

  test("TKL-15 karşılaştırmasız satırda tutarlar —, karşılaştırmalı ve zararlı satırlarda değerler", async ({ page }) => {
    await loginAs(page, "admin");
    await page.goto("/teklifler");
    const t = table(page);
    const plain = rowWith(t, offerNoOf("taslakKarsilastirmasiz"));
    for (const h of ["OPSUYON aylık (KDV dahil)", "Aylık kâr", "Yıllık kâr"]) await expect(await cellOf(t, plain, h)).toHaveText("—");
    await expect(await cellOf(t, plain, "Aylık matrah")).toHaveText(money(offers.taslakKarsilastirmasiz.monthlyBase));
    await expect(await cellOf(t, plain, "Kişi")).toHaveText(num(offers.taslakKarsilastirmasiz.people));

    const won = rowWith(t, offerNoOf("kabul1"));
    await expect(await cellOf(t, won, "OPSUYON aylık (KDV dahil)")).toHaveText(money(offers.kabul1.offerTotal));
    await expect(await cellOf(t, won, "Aylık kâr")).toHaveText(money(offers.kabul1.monthlyProfit));
    await expect(await cellOf(t, won, "Yıllık kâr")).toHaveText(money(offers.kabul1.yearlyProfit));
    await expect(await cellOf(t, won, "Durum")).toHaveText("Kabul edildi");

    // eksi kâr ("-₺5.700,00"): renk (kırmızı) erişilebilir ağaçta yok; yalnızca değer denetlenir
    const lost = rowWith(t, offerNoOf("red"));
    await expect(await cellOf(t, lost, "Aylık kâr")).toHaveText(money(offers.red.monthlyProfit));
    await expect(await cellOf(t, lost, "Yıllık kâr")).toHaveText(money(offers.red.yearlyProfit));
    await expect(await cellOf(t, lost, "Durum")).toHaveText("Reddedildi");
  });

  test("TKL-21 hazırlayan hesabı silinmiş teklifte Hazırlayan —; diğerlerinde ad", async ({ page }) => {
    await loginAs(page, "admin");
    await page.goto("/teklifler");
    const t = table(page);
    await expect(await cellOf(t, rowWith(t, offerNoOf("red")), "Hazırlayan")).toHaveText("—");
    await expect(await cellOf(t, rowWith(t, offerNoOf("kabul1")), "Hazırlayan")).toHaveText(fx.users.admin.fullName);
  });

  test("TKL-22 teklif no tıklanınca teklif sayfası açılır", async ({ page }) => {
    await loginAs(page, "admin");
    await page.goto("/teklifler");
    await page.getByRole("link", { name: offerNoOf("kabul2"), exact: true }).click();
    await expectPath(page, `/teklifler/${offers.kabul2.id}`);
    await expect(cardTitle(page, `${offerNoOf("kabul2")} · ${offers.kabul2.customer}`)).toBeVisible();
  });

  test("TKL-7 ?durum=accepted yalnız kabul edilenler; Temizle süzgeci kaldırır", async ({ page }) => {
    await loginAs(page, "admin");
    await page.goto("/teklifler?durum=accepted");
    expect(await columnTexts(table(page), "Durum")).toEqual(accepted.map(() => "Kabul edildi"));
    await expect(page.getByText("Süzgeçlere uyan teklifler, en yeni üstte", { exact: true })).toBeVisible();
    await page.getByRole("link", { name: "Temizle", exact: true }).click();
    await expectPath(page, "/teklifler", "");
    await expect(cardTitle(page, `${all.length} teklif`)).toBeVisible();
  });

  test("TKL-8 ?durum=xyz yok sayılır", async ({ page }) => {
    await loginAs(page, "admin");
    await page.goto("/teklifler?durum=xyz");
    await expect(cardTitle(page, `${all.length} teklif`)).toBeVisible();
    await expect(page.getByText("En yeni üstte", { exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Temizle", exact: true })).toHaveCount(0);
  });

  test("TKL-9 tarih aralığı İstanbul günüyle, iki uç dahil", async ({ page }) => {
    // Seed: kabul2 30 gün, red 25 gün önce (10:00 TR); kabul1 40, gönderildi 7 gün önce. Aralık [−30, −25] → yalnız red ve kabul2.
    // (Envanterdeki 23:30 / 00:10 sınır örneği seed'de yok: teklif saati arayüzden seçilemez.)
    await loginAs(page, "admin");
    await page.goto(`/teklifler?bas=${fx.addDays(-30)}&bit=${fx.addDays(-25)}`);
    expect(await columnTexts(table(page), "Teklif no")).toEqual([offerNoOf("red"), offerNoOf("kabul2")]);
    await expect(page.getByRole("link", { name: "Temizle", exact: true })).toBeVisible();
    await expect(stat(page, "Toplam teklif", "2", "0 bekleyen (taslak + gönderildi)")).toBeVisible();
  });

  test("TKL-10 geçersiz tarih (?bas=2026-13-45) süzgeç uygulanmaz", async ({ page }) => {
    await loginAs(page, "admin");
    await page.goto("/teklifler?bas=2026-13-45");
    await expect(cardTitle(page, `${all.length} teklif`)).toBeVisible();
    await expect(page.getByRole("link", { name: "Temizle", exact: true })).toHaveCount(0);
  });

  test("TKL-11 Hazırlayan süzgeci: yalnız o kişinin teklifleri; seçenekler yalnız teklif hazırlamış kişiler", async ({ page }) => {
    await loginAs(page, "admin");
    await page.goto("/teklifler");
    // red teklifinin hazırlayanı silinmiş (created_by boş): seçeneklerde yalnız "Herkes" + admin
    await expect(filterField(page, "Hazırlayan").getByRole("option")).toHaveText(["Herkes", fx.users.admin.fullName]);
    await filterField(page, "Hazırlayan").selectOption({ label: fx.users.admin.fullName });
    await filterButton(page).click();
    await expect(page).toHaveURL((u) => u.searchParams.get("hazirlayan") === fx.users.admin.id);
    const mine = all.filter((o) => !("createdByDeleted" in o));
    await expect(cardTitle(page, `${mine.length} teklif`)).toBeVisible();
    expect(await columnTexts(table(page), "Hazırlayan")).toEqual(mine.map(() => fx.users.admin.fullName));
  });

  test("TKL-12 Müşteri araması büyük/küçük harf duyarsız; yalnız % temizlenince süzgeç yok", async ({ page }) => {
    await loginAs(page, "admin");
    // "Kartal Plaza Yönetimi" → "plaza" (küçük harf)
    const part = offers.kabul2.customer.split(" ")[1].toLowerCase();
    await page.goto(`/teklifler?musteri=${encodeURIComponent(part)}`);
    expect(await columnTexts(table(page), "Teklif no")).toEqual([offerNoOf("kabul2")]);
    await page.goto("/teklifler?musteri=%25");
    await expect(cardTitle(page, `${all.length} teklif`)).toBeVisible();
    await expect(page.getByRole("link", { name: "Temizle", exact: true })).toHaveCount(0);
  });

  test("TKL-18 Rapor PDF süzgeçsiz: tüm teklifler, dosya adı teklif-raporu-{bugün}.pdf", async ({ page }) => {
    await loginAs(page, "admin");
    await page.goto("/teklifler");
    const href = await hrefOf(page.getByRole("link", { name: "Rapor PDF", exact: true }));
    expect(href).toBe("/api/teklifler/rapor");
    // PDF metni (künye "Süzgeç yok (tüm teklifler)") okunamaz: durum, tür, ad ve sayfa sayısı (6 satır tek sayfaya sığar)
    await expectPdf(page.request, href, { filename: `teklif-raporu-${fx.trToday()}.pdf`, pages: 1 });
  });

  test("TKL-19 Rapor PDF bağlantısı ekrandaki süzgeçleri taşır (sayfa hariç)", async ({ page }) => {
    await loginAs(page, "admin");
    const part = offers.gonderildi.customer.split(" ").pop()!; // "Hastanesi"
    await page.goto(`/teklifler?durum=sent&musteri=${encodeURIComponent(part)}&sayfa=1`);
    const href = await hrefOf(page.getByRole("link", { name: "Rapor PDF", exact: true }));
    expect(href).toBe(`/api/teklifler/rapor?durum=sent&musteri=${encodeURIComponent(part)}`);
    await expectPdf(page.request, href, { filename: `teklif-raporu-${fx.trToday()}.pdf`, pages: 1 });
  });

  test("TKL-3 TKL-20 offers izni olmayan merkez: /merkez?yetki=yok, rapor 404", async ({ page }) => {
    await loginAs(page, "kisitli");
    await page.goto("/teklifler");
    await expectYetkiYok(page);
    expect(await statusOf(page.request, "/api/teklifler/rapor")).toBe(404);
  });

  test("TKL-4 müşteri /panel'e, oturumsuz / adresine yönlenir", async ({ page }) => {
    await loginAs(page, "musteri");
    await page.goto("/teklifler");
    await expectPath(page, "/panel");
    await expectSignedOut(page, "/teklifler");
  });

  test("TKL-1 yalnızca offers.read: liste ve sayaçlar var, sekme çubuğu ve Yeni teklif yok", async ({ page }) => {
    await loginKisitliWith(page, [PERM.offersRead]);
    await page.goto("/teklifler");
    await expect(pageTitle(page, "Teklifler")).toBeVisible();
    await expect(stat(page, "Toplam teklif", num(all.length), `${open.length} bekleyen (taslak + gönderildi)`)).toBeVisible();
    await expect(cardTitle(page, `${all.length} teklif`)).toBeVisible();
    await expectTabs(page, null);
    await expect(page.getByRole("link", { name: "Yeni teklif", exact: true })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Rapor PDF", exact: true })).toBeVisible();
    // hazırlayan adları servis anahtarıyla okunur: profilleri göremeyen kullanıcıda da görünür
    await expect(await cellOf(table(page), rowWith(table(page), offerNoOf("kabul1")), "Hazırlayan")).toHaveText(fx.users.admin.fullName);
  });
});

test.describe("veri değiştiren", () => {
  test("TKL-14 kabul edilen aylık tutar yalnız karşılaştırmalı tekliflerin OPSUYON tutarını toplar", async ({ page }) => {
    await loginAs(page, "admin");
    const before = money(sum(accepted.map((o) => o.offerTotal)));
    // karşılaştırmasız taslak kabul edilir: offer_total 0 saklandığı için sayaca katkısı yok (BELIRSIZ-12)
    await setOfferStatusUI(page, offers.taslakKarsilastirmasiz.id, "Kabul edildi");
    await page.goto("/teklifler");
    // 3 kabul / 1 red → oran %75
    await expect(stat(page, "Kabul / red", `${accepted.length + 1} / ${rejected.length}`, "Kabul oranı %75")).toBeVisible();
    await expect(stat(page, "Kabul edilen aylık tutar", before, "Kabul edilen tekliflerin aylık OPSUYON tutarı (KDV dahil)")).toBeVisible();
  });

  test("TKL-5 hiç teklif yokken (manage): 0 teklif, boş durum açıklamalı, sayaçlar sıfır", async ({ page }) => {
    test.setTimeout(120_000);
    await loginAs(page, "admin");
    for (const k of keys) await deleteOfferUI(page, offers[k].id);
    await page.goto("/teklifler");
    await expect(cardTitle(page, "0 teklif")).toBeVisible();
    await expect(page.getByText("Henüz teklif yok", { exact: true })).toBeVisible();
    await expect(page.getByText("“Yeni teklif” ile müşterinin yanında tabletten teklif hazırlayabilirsiniz.", { exact: true })).toBeVisible();
    await expect(stat(page, "Toplam teklif", "0", "0 bekleyen (taslak + gönderildi)")).toBeVisible();
    await expect(stat(page, "Kabul / red", "0 / 0", "Henüz karar verilmiş teklif yok")).toBeVisible();
    await expect(stat(page, "Kabul edilen aylık tutar", money(0))).toBeVisible();
    await expect(stat(page, "Yıllık kâr potansiyeli", money(0))).toBeVisible();
  });

  test("TKL-6 (TKL-5'ten sonra) yalnızca offers.read, teklif yok: boş durum başlığı var, açıklama yok", async ({ page }) => {
    await loginKisitliWith(page, [PERM.offersRead]);
    await page.goto("/teklifler");
    await expect(page.getByText("Henüz teklif yok", { exact: true })).toBeVisible();
    await expect(page.getByText("“Yeni teklif” ile müşterinin yanında tabletten teklif hazırlayabilirsiniz.", { exact: true })).toHaveCount(0);
  });

  test("TKL-16 sayfalama: 11 teklif → 2 sayfa; ?sayfa=0 ve ?sayfa=abc 1. sayfa", async ({ page }) => {
    // Envanterdeki 23 teklif yerine seed (6) + arayüzden 5 teklif = 11 (iki sayfa).
    test.setTimeout(180_000);
    reseed();
    await loginAs(page, "admin");
    for (let i = 1; i <= 5; i++) await createOfferUI(page, `Sayfa Testi ${i}`, [["Güvenlik", "1", "10.000"]]);
    await page.goto("/teklifler");
    await expect(cardTitle(page, "11 teklif")).toBeVisible();
    await expect(bodyRows(table(page))).toHaveCount(10);
    await expect(pagingText(page, 1, 10, 11)).toBeVisible();
    await page.goto("/teklifler?sayfa=2");
    await expect(bodyRows(table(page))).toHaveCount(1);
    await expect(pagingText(page, 11, 11, 11)).toBeVisible();
    for (const bad of ["0", "abc"]) {
      await page.goto(`/teklifler?sayfa=${bad}`);
      await expect(pagingText(page, 1, 10, 11)).toBeVisible();
    }
  });

  test("TKL-17 (TKL-16'dan sonra) süzgeç değiştirip Filtrele: adreste sayfa kalmaz", async ({ page }) => {
    await loginAs(page, "admin");
    await page.goto("/teklifler?sayfa=2");
    await filterField(page, "Durum").selectOption({ label: "Taslak" });
    await filterButton(page).click();
    await expect(page).toHaveURL((u) => u.searchParams.get("durum") === "draft" && !u.searchParams.has("sayfa"));
    await expect(page.getByText("Süzgeçlere uyan teklifler, en yeni üstte", { exact: true })).toBeVisible();
  });
});
