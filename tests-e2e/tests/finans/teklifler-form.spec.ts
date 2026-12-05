/**
 * /teklifler/yeni (ve eski /teklifler/maliyet adresi): form, doğrulama, canlı hesap, Oranlar penceresi, kayıt
 * (TKL-23..49, TKL-59..61).
 *
 * Hesap beklentileri src/lib/offer-calc.ts (calcOffer / calcCost) ile, formdaki varsayılanlarla üretildi:
 * KDV %20, OPSUYON kişi başı 7.500 ₺, şirket kâr payı %5, OPSUYON bedeli KDV'si %20 (Ayarlar = migration varsayılanları).
 * Yeni teklif formu Ayarlar'daki 4 hizmetle açılır: Güvenlik, Temizlik, Teknik Personel, Bahçıvan (satır 0..3).
 */
import type { Page } from "@playwright/test";
import { test, expect, fx, freshData, loginAs, exactLabel } from "../../lib/harness";
import {
  PERM, alertText, cardTitle, cellOf, compareTable, costInput, expectCells, expectPath, expectYetkiYok, fillOfferRows,
  infoItem, loginKisitliWith, money, offerRow, offerSettingsSeed, offerSubmit, ratesButton, ratesDialog, resultTable,
  revokeKisitli, rowWith, stat, stepNav,
} from "./_helpers";

freshData();

const CUSTOMER = "Müşteri / site adı";
const COMPARE_BOX = "Maliyet karşılaştırmasını teklife ekle";
const ADD_COMPARE = "Maliyet karşılaştırma ekle (isteğe bağlı)";

async function openNew(page: Page) {
  await loginAs(page, "admin");
  await page.goto("/teklifler/yeni");
  await expect(page.getByLabel(CUSTOMER)).toBeVisible();
}
const toStep2 = (page: Page) => page.getByRole("button", { name: ADD_COMPARE }).click();
const toStep1 = (page: Page) => page.getByRole("button", { name: "Teklife dön (1. adım)" }).click();
/** Tablo satırı, ilk hücresinin tam metniyle. */
const rowByFirst = (page: Page, table: ReturnType<typeof resultTable>, first: string) =>
  table.getByRole("row").filter({ has: page.getByRole("cell", { name: first, exact: true }) });
/** Teklif tablosunun TOPLAM / KDV / GENEL TOPLAM satırları */
const totalRow = (page: Page) => resultTable(page).getByRole("row").filter({ hasText: "TOPLAM" }).filter({ hasNotText: "GENEL" });
const vatRow = (page: Page, label: string) => resultTable(page).getByRole("row").filter({ hasText: label });
const grandRow = (page: Page) => resultTable(page).getByRole("row").filter({ hasText: "GENEL TOPLAM" });

/** Örnek A (envanter 0.7): Güvenlik 4 × 50.000, Temizlik 2 × 30.000 */
const exampleA = (page: Page) => fillOfferRows(page, [["Güvenlik", "4", "50.000"], ["Temizlik", "2", "30.000"]]);

test.describe("erişim ve açılış", () => {
  test("TKL-59 offers.manage: eski /teklifler/maliyet adresi yeni teklif formunun 1. adımını açar", async ({ page }) => {
    await loginAs(page, "admin");
    await page.goto("/teklifler/maliyet");
    await expectPath(page, "/teklifler/yeni");
    await expect(page.getByLabel(CUSTOMER)).toBeVisible();
    await expect(stepNav(page).getByRole("button", { name: /Teklif/ }).first()).toHaveAttribute("aria-current", "step");
  });

  test("TKL-61 offers izni olmayan merkez /teklifler/maliyet → /merkez?yetki=yok", async ({ page }) => {
    await loginAs(page, "kisitli");
    await page.goto("/teklifler/maliyet");
    await expectYetkiYok(page);
  });

  test("TKL-23 TKL-60 yalnızca offers.read: /teklifler/yeni ve /teklifler/maliyet → /teklifler", async ({ page }) => {
    await loginKisitliWith(page, [PERM.offersRead]);
    await page.goto("/teklifler/yeni");
    await expectPath(page, "/teklifler");
    await page.goto("/teklifler/maliyet");
    await expectPath(page, "/teklifler");
  });

  test("TKL-24 yeni teklif Ayarlar'daki hizmetlerle, geçerlilik bugün+30 ile açılır", async ({ page }) => {
    await openNew(page);
    const services = offerSettingsSeed.services;
    await expect(page.getByLabel(/^\s*Hizmet/)).toHaveCount(services.length);
    for (const [i, s] of services.entries()) {
      await expect(offerRow.service(page, i)).toHaveValue(s);
      await expect(offerRow.people(page, i)).toHaveValue("");
      await expect(offerRow.price(page, i)).toHaveValue("");
    }
    await expect(page.getByLabel("Teklif geçerlilik tarihi")).toHaveText(fx.fmtDate(fx.addDays(offerSettingsSeed.validityDays)));
    await expect(stepNav(page).getByRole("button", { name: /Maliyet karşılaştırma/ })).toContainText("İsteğe bağlı");
    await expect(page.getByRole("button", { name: "Teklifi kaydet", exact: true })).toBeVisible();
  });
});

test.describe("1. adım doğrulama", () => {
  test("TKL-25 müşteri adı boş ya da tek harf: Müşteri / site adı zorunlu, 1. adımda kalır", async ({ page }) => {
    await openNew(page);
    await offerSubmit(page).click();
    await expect(alertText(page, "Müşteri / site adı zorunlu")).toBeVisible();
    await expectPath(page, "/teklifler/yeni");
    await page.getByLabel(CUSTOMER).fill("A");
    await page.getByLabel(CUSTOMER).press("Tab");
    await expect(alertText(page, "Müşteri / site adı zorunlu")).toBeVisible();
    await expect(page.getByLabel(CUSTOMER)).toBeVisible();
  });

  test("TKL-26 müşteri adı alandan çıkınca her kelime büyük harfle başlar", async ({ page }) => {
    await openNew(page);
    await page.getByLabel(CUSTOMER).fill("yıldız sitesi yönetimi");
    await page.getByLabel(CUSTOMER).press("Tab");
    await expect(page.getByLabel(CUSTOMER)).toHaveValue("Yıldız Sitesi Yönetimi");
  });

  test("TKL-27 telefon ve e-posta biçim hataları", async ({ page }) => {
    await openNew(page);
    await page.getByLabel("Telefon").fill("abc");
    await page.getByLabel("Telefon").press("Tab");
    await expect(alertText(page, "Geçerli bir telefon numarası girin (örn. 0532 123 45 67)")).toBeVisible();
    await page.getByLabel("E-posta").fill("a@b");
    await page.getByLabel("E-posta").press("Tab");
    await expect(alertText(page, "Geçerli bir e-posta adresi girin")).toBeVisible();
  });

  test("TKL-28 hiçbir satırda kişi yok: En az bir hizmette kişi sayısı girin", async ({ page }) => {
    await openNew(page);
    await page.getByLabel(CUSTOMER).fill("Deneme Sitesi");
    await offerSubmit(page).click();
    await expect(alertText(page, "En az bir hizmette kişi sayısı girin")).toBeVisible();
    await expectPath(page, "/teklifler/yeni");
  });

  test("TKL-29 kişi var bedel yok (karşılaştırma kapalı): bedel uyarısı", async ({ page }) => {
    await openNew(page);
    await page.getByLabel(CUSTOMER).fill("Deneme Sitesi");
    await offerRow.people(page, 0).fill("4");
    await offerSubmit(page).click();
    await expect(
      alertText(page, "Kişi sayısı girilen her hizmette kişi başı bedeli yazın (ya da 2. adımda o hizmetin brüt maaşını girin)"),
    ).toBeVisible();
  });

  test("TKL-30 kişi sayısı tam sayı (en fazla 6 hane) olmalı", async ({ page }) => {
    await openNew(page);
    for (const v of ["2,5", "1234567"]) {
      await offerRow.people(page, 0).fill(v);
      await offerRow.people(page, 0).press("Tab");
      await expect(alertText(page, "Kişi sayısı tam sayı olmalı")).toBeVisible();
    }
  });

  test("TKL-31 kişi başı bedel: binlik ayraç, kuruş ve geçersiz tutar", async ({ page }) => {
    await openNew(page);
    await offerRow.people(page, 0).fill("4");
    // "12.000" → 12000 (toMoney); aylık 4 × 12.000 = 48.000
    await offerRow.price(page, 0).fill("12.000");
    await expectCells(rowByFirst(page, resultTable(page), "Güvenlik"), ["Güvenlik", "4", "₺12.000,00", "₺48.000,00"]);
    // "12.500,75" → 12500,75; aylık 4 × 12.500,75 = 50.003
    await offerRow.price(page, 0).fill("12.500,75");
    await expectCells(rowByFirst(page, resultTable(page), "Güvenlik"), ["Güvenlik", "4", "₺12.500,75", "₺50.003,00"]);
    await offerRow.price(page, 0).fill("abc");
    await offerRow.price(page, 0).press("Tab");
    await expect(alertText(page, "Kişi başı bedel geçerli bir tutar olmalı (ör. 12.500,75)")).toBeVisible();
  });

  test("TKL-32 tek satırda silme pasif; 30 satırda Hizmet ekle pasif", async ({ page }) => {
    await openNew(page);
    for (const s of offerSettingsSeed.services.slice(1)) await offerRow.remove(page, s).click();
    await expect(page.getByLabel(/^\s*Hizmet/)).toHaveCount(1);
    await expect(offerRow.remove(page, offerSettingsSeed.services[0])).toBeDisabled();
    const add = page.getByRole("button", { name: "Hizmet ekle" });
    // Fare tıklaması kullanılmaz: yeni satırın boş Hizmet kutusu odaklı gelir; düğmeye basınca kutu odağı kaybeder,
    // "Hizmet adı zorunlu" uyarısı çıkar ve düğme aşağı kayar, tıklama boşa düşer. Klavyeyle basmak bundan etkilenmez.
    for (let i = 1; i < 30; i++) await add.press("Enter");
    await expect(page.getByLabel(/^\s*Hizmet/)).toHaveCount(30);
    await expect(add).toBeDisabled();
    await expect(offerRow.remove(page, "Satırı").first()).toBeEnabled();
  });

  test("TKL-33 adı boş satır: Hizmet adı zorunlu", async ({ page }) => {
    await openNew(page);
    await page.getByLabel(CUSTOMER).fill("Deneme Sitesi");
    await offerRow.service(page, 0).fill("");
    await offerRow.people(page, 1).fill("2");
    await offerRow.price(page, 1).fill("30.000");
    await offerSubmit(page).click();
    await expect(alertText(page, "Hizmet adı zorunlu")).toBeVisible();
    await expectPath(page, "/teklifler/yeni");
  });
});

test.describe("canlı hesap", () => {
  test("TKL-34 karşılaştırma kapalı Örnek A: HİZMET TEKLİFİ tablosu, kâr kartları yok", async ({ page }) => {
    await openNew(page);
    await exampleA(page);
    await expect(page.getByText("HİZMET TEKLİFİ", { exact: true })).toBeVisible();
    const rt = resultTable(page);
    // kişisi 0 olan satırlar (Teknik Personel, Bahçıvan) gösterilmez
    await expectCells(rowByFirst(page, rt, "Güvenlik"), ["Güvenlik", "4", "₺50.000,00", "₺200.000,00"]);
    await expectCells(rowByFirst(page, rt, "Temizlik"), ["Temizlik", "2", "₺30.000,00", "₺60.000,00"]);
    await expect(rowByFirst(page, rt, "Bahçıvan")).toHaveCount(0);
    // matrah 200.000 + 60.000 = 260.000; KDV %20 = 52.000; genel toplam 312.000
    await expectCells(totalRow(page), ["", "6", "TOPLAM", "₺260.000,00"]);
    await expectCells(vatRow(page, "KDV %20"), ["", "KDV %20", "₺52.000,00"]);
    await expectCells(grandRow(page), ["", "GENEL TOPLAM", "₺312.000,00"]);
    await expect(page.getByText("Aylık net kâr'ınız", { exact: true })).toHaveCount(0);
    await expect(compareTable(page)).toHaveCount(0);
  });

  test("TKL-35 karşılaştırma eklenince 2. adım, kâr kartları ve KDV farkı (Örnek A)", async ({ page }) => {
    await openNew(page);
    await exampleA(page);
    await toStep2(page);
    await expect(page.getByLabel(COMPARE_BOX)).toBeChecked();
    await expect(page.getByLabel(COMPARE_BOX)).toBeVisible();
    await expect(stepNav(page).getByRole("button", { name: /Maliyet karşılaştırma/ })).toContainText("Teklife eklendi");
    await expect(page.getByRole("button", { name: "Teklifi karşılaştırmayla kaydet", exact: true })).toBeVisible();
    await expect(page.getByText("OPSUYON İLE KÂR'A GEÇİN", { exact: true })).toBeVisible();
    // calcOffer: OPSUYON 6 × 7.500 = 45.000 + %20 = 54.000; KDV farkı 52.000 − 54.000 = −2.000;
    // kâr payı bedelin içinden: 50.000 × 5/105 = 2.380,95 × 4 + 30.000 × 5/105 = 1.428,57 × 2 = 12.380,94;
    // aylık net kâr −2.000 + 12.380,94 = 10.380,94; yıllık × 12 = 124.571,28
    await expect(stat(page, "Aylık net kâr'ınız", "₺10.380,94")).toBeVisible();
    await expect(stat(page, "Yıllık net kâr'ınız", "₺124.571,28")).toBeVisible();
    await expect(stat(page, "KDV farkı", "-₺2.000,00", "KDV ₺52.000,00 − OPSUYON ₺54.000,00 (KDV dahil)")).toBeVisible();
    await expect(stat(page, "Şirket kâr payı", "₺12.380,94", "%5 kâr payı × 6 personel")).toBeVisible();
  });

  test("TKL-36 zararlı teklif (Bahçıvan 1 × 10.000): eksi kâr ve uyarı", async ({ page }) => {
    await openNew(page);
    await offerRow.people(page, 3).fill("1");
    await offerRow.price(page, 3).fill("10.000");
    await toStep2(page);
    // KDV 2.000 − OPSUYON (7.500 + %20) 9.000 = −7.000; kâr payı 10.000 × 5/105 = 476,19; aylık −6.523,81; yıllık −78.285,72
    await expect(stat(page, "Aylık net kâr'ınız", "-₺6.523,81")).toBeVisible();
    await expect(stat(page, "Yıllık net kâr'ınız", "-₺78.285,72")).toBeVisible();
    await expect(
      page.getByRole("status").filter({
        hasText: "OPSUYON teklif tutarı, müşterinin kazancını (KDV + şirket kâr payı) aşıyor: bu teklifle müşteri kâr etmez. Kişi başı tutarı ya da kişi sayısını kontrol edin.",
      }),
    ).toBeVisible();
  });

  test("TKL-37 karşılaştırma tablosu (Örnek B: Güvenlik 10 × 60.000)", async ({ page }) => {
    await openNew(page);
    await fillOfferRows(page, [["Güvenlik", "10", "60.000"]]);
    await toStep2(page);
    const ct = compareTable(page);
    // matrah 600.000; kâr payı 60.000 × 5/105 = 2.857,14 × 10 = 28.571,40; personel maliyeti 600.000 − 28.571,40 = 571.428,60
    await expectCells(rowByFirst(page, ct, "Personel maliyeti"), ["Personel maliyeti", "₺571.428,60", "₺571.428,60"]);
    await expectCells(rowByFirst(page, ct, "Şirket kâr payı (%5)"), ["Şirket kâr payı (%5)", "₺28.571,40", "—"]);
    await expectCells(rowByFirst(page, ct, "KDV (%20)"), ["KDV (%20)", "₺120.000,00", "—"]);
    // OPSUYON 10 × 7.500 = 75.000; KDV %20 = 15.000
    await expectCells(rowByFirst(page, ct, "OPSUYON hizmet bedeli (10 kişi × ₺7.500,00)"), ["OPSUYON hizmet bedeli (10 kişi × ₺7.500,00)", "—", "₺75.000,00"]);
    await expectCells(rowByFirst(page, ct, "OPSUYON hizmet bedeli KDV (%20)"), ["OPSUYON hizmet bedeli KDV (%20)", "—", "₺15.000,00"]);
    // aylık toplam 600.000 + 120.000 = 720.000; OPSUYON ile 720.000 − 58.571,40 = 661.428,60
    await expectCells(rowByFirst(page, ct, "Aylık toplam"), ["Aylık toplam", "₺720.000,00", "₺661.428,60"]);
    // net kâr: KDV farkı 120.000 − 90.000 = 30.000 + 28.571,40 = 58.571,40
    await expectCells(rowByFirst(page, ct, "Aylık net kâr (hizmet satın alma − OPSUYON ile)"), ["Aylık net kâr (hizmet satın alma − OPSUYON ile)", "₺58.571,40"]);
  });

  test("TKL-38 Oranlar: OPSUYON KDV'si 0 → KDV satırı kalkar, '1 değişti'; varsayılanlara dön", async ({ page }) => {
    await openNew(page);
    await exampleA(page);
    await toStep2(page);
    await expect(ratesButton(page)).toHaveAccessibleName(/^\s*Oranlar\s*$/);
    await ratesButton(page).click();
    const dlg = ratesDialog(page);
    await expect(dlg).toBeVisible();
    await dlg.getByLabel("OPSUYON bedeli KDV oranı (%)").fill("0");
    await dlg.getByRole("button", { name: "Tamam", exact: true }).click();
    await expect(dlg).toBeHidden();
    await expect(ratesButton(page)).toHaveAccessibleName(/^\s*Oranlar\s*1 değişti\s*$/);
    await expect(rowByFirst(page, compareTable(page), "OPSUYON hizmet bedeli KDV (%20)")).toHaveCount(0);
    await expect(rowByFirst(page, compareTable(page), "OPSUYON hizmet bedeli KDV (%0)")).toHaveCount(0);
    // OPSUYON 45.000 (KDV'siz); KDV farkı 52.000 − 45.000 = 7.000 ve "(KDV dahil)" yok
    await expect(stat(page, "KDV farkı", "₺7.000,00", "KDV ₺52.000,00 − OPSUYON ₺45.000,00")).toBeVisible();

    await ratesButton(page).click();
    const reset = dlg.getByRole("button", { name: "Ayarlardaki varsayılanlara dön" });
    await reset.click();
    await expect(reset).toBeDisabled();
    await expect(dlg.getByLabel("OPSUYON bedeli KDV oranı (%)")).toHaveValue(offerSettingsSeed.form.feeVat);
    await dlg.getByRole("button", { name: "Tamam", exact: true }).click();
    await expect(ratesButton(page)).toHaveAccessibleName(/^\s*Oranlar\s*$/);
  });

  test("TKL-41 brüt maaş 33.030 (Güvenlik 3 kişi): kart özeti ve 1. adımda salt okunur bedel", async ({ page }) => {
    await openNew(page);
    await offerRow.people(page, 0).fill("3");
    await toStep2(page);
    await expect(page.getByText("Güvenlik · 3 kişi", { exact: true })).toBeVisible();
    await costInput(page, "Güvenlik", "Brüt maaş").fill("33.030");
    // calcCost: SGK işveren 19,75 % = 6.523,425; işsizlik işveren 2 % = 660,60 → ara toplam 40.214,025;
    // kâr %5 = 2.010,70; kişi başı 42.224,73; net ele geçen (gelir vergisi ve damga 0) 28.075,50; aylık 3 × 42.224,72625 = 126.674,18
    await expect(page.getByText("Kişi başı bedel: ₺42.224,73 (kâr payı ₺2.010,70 dahil)")).toBeVisible();
    await expect(page.getByText("Net ele geçen: ₺28.075,50")).toBeVisible();
    await expect(page.getByText("Aylık bedel: ₺126.674,18")).toBeVisible();
    await toStep1(page);
    await expect(page.getByText("maliyet tablosundan", { exact: true })).toBeVisible();
    await expect(page.getByLabel(/^\s*Kişi başı bedel \(KDV hariç\)/)).toHaveCount(offerSettingsSeed.services.length - 1);
    await expectCells(rowByFirst(page, resultTable(page), "Güvenlik"), ["Güvenlik", "3", "₺42.224,73", "₺126.674,18"]);
  });

  test("TKL-42 karşılaştırma kaldırılınca yazılan bedel kullanılır, bedel kutusu geri gelir", async ({ page }) => {
    await openNew(page);
    await fillOfferRows(page, [["Güvenlik", "3", "30.000"]]);
    await toStep2(page);
    await costInput(page, "Güvenlik", "Brüt maaş").fill("33.030");
    await expectCells(rowByFirst(page, resultTable(page), "Güvenlik"), ["Güvenlik", "3", "₺42.224,73", "₺126.674,18"]);
    await page.getByLabel(COMPARE_BOX).uncheck();
    // maliyet yok sayılır: 3 × 30.000 = 90.000
    await expectCells(rowByFirst(page, resultTable(page), "Güvenlik"), ["Güvenlik", "3", "₺30.000,00", "₺90.000,00"]);
    await toStep1(page);
    await expect(offerRow.price(page, 0)).toHaveValue("30.000");
    await expect(page.getByText("maliyet tablosundan", { exact: true })).toHaveCount(0);
  });

  test("TKL-43 maliyet analiz tablosu: 50 satır, ARA TOPLAM ve GENEL TOPLAM", async ({ page }) => {
    await openNew(page);
    await offerRow.people(page, 0).fill("3");
    await toStep2(page);
    await costInput(page, "Güvenlik", "Brüt maaş").fill("33.030");
    await page.getByText("Maliyet analiz tablosunu göster", { exact: true }).click();
    await expect(page.getByText("Güvenlik · maliyet analizi (kişi başı)", { exact: true })).toBeVisible();
    const cost = page.getByRole("table").filter({ has: page.getByRole("cell", { name: "ARA TOPLAM", exact: true }) });
    await expect(cost.getByRole("row")).toHaveCount(50);
    await expectCells(rowByFirst(page, cost, "ARA TOPLAM"), ["ARA TOPLAM", "₺40.214,03"]);
    await expectCells(rowByFirst(page, cost, "GENEL TOPLAM (kişi başı bedel)"), ["GENEL TOPLAM (kişi başı bedel)", "₺42.224,73"]);
    await expectCells(rowByFirst(page, cost, "Yıllık izin fonu (dahil değil)"), ["Yıllık izin fonu (dahil değil)", "₺0,00"]);
  });

  test("TKL-44 Yıllık izin fonu işaretlenince kişi başı bedel artar ve satır '(dahil)' olur", async ({ page }) => {
    await openNew(page);
    await offerRow.people(page, 0).fill("3");
    await toStep2(page);
    await costInput(page, "Güvenlik", "Brüt maaş").fill("33.030");
    await page.getByLabel(exactLabel("Yıllık izin fonu")).check();
    // izin fonu = ((maaş maliyeti 40.214,025) / 30 × 16 gün) / 12 = 1.787,29; ara toplam 42.001,31; kâr %5 = 2.100,07; kişi başı 44.101,38
    await expect(page.getByText("Kişi başı bedel: ₺44.101,38 (kâr payı ₺2.100,07 dahil)")).toBeVisible();
    await page.getByText("Maliyet analiz tablosunu göster", { exact: true }).click();
    const cost = page.getByRole("table").filter({ has: page.getByRole("cell", { name: "ARA TOPLAM", exact: true }) });
    await expectCells(rowByFirst(page, cost, "Yıllık izin fonu (dahil)"), ["Yıllık izin fonu (dahil)", "₺1.787,29"]);
  });
});

test.describe("2. adım doğrulama", () => {
  test("TKL-45 brüt maaş ve fazla mesai hataları; kaydet 2. adıma döndürür", async ({ page }) => {
    await openNew(page);
    await page.getByLabel(CUSTOMER).fill("Deneme Sitesi");
    await offerRow.people(page, 0).fill("3");
    await toStep2(page);
    const gross = costInput(page, "Güvenlik", "Brüt maaş");
    await gross.fill("abc");
    await gross.press("Tab");
    await expect(alertText(page, "Brüt maaş geçerli bir tutar olmalı (ör. 12.500,75)")).toBeVisible();
    await gross.fill("33.030");
    const ot = costInput(page, "Güvenlik", "Fazla mesai saati");
    await ot.fill("500");
    await ot.press("Tab");
    await expect(alertText(page, "Fazla mesai saati en fazla 400 olabilir")).toBeVisible();
    await toStep1(page);
    await expect(ot).toBeHidden();
    await offerSubmit(page).click();
    await expect(ot).toBeVisible();
    await expect(alertText(page, "Fazla mesai saati en fazla 400 olabilir")).toBeVisible();
    await expectPath(page, "/teklifler/yeni");
  });

  test("TKL-46 KDV oranı ve şirket kâr payı sınırları", async ({ page }) => {
    await openNew(page);
    await toStep2(page);
    const vat = page.getByLabel(/^\s*KDV oranı/);
    const pct = page.getByLabel(/^\s*Şirket kâr payı/);
    const cases: [typeof vat, string, string][] = [
      [vat, "101", "KDV oranı en fazla 100 olabilir"],
      [vat, "", "KDV oranı zorunlu"],
      [pct, "-1", "Şirket kâr payı en az 0 olmalı"],
      [pct, "abc", "Şirket kâr payı geçerli bir sayı olmalı"],
    ];
    for (const [field, value, message] of cases) {
      await field.fill(value);
      await field.press("Tab");
      await expect(alertText(page, message)).toBeVisible();
    }
  });

  test("TKL-39 Oranlarda OPSUYON KDV'si 150: kayıt yapılmaz, 'hata' rozeti, pencere kendiliğinden açılır", async ({ page }) => {
    await openNew(page);
    await page.getByLabel(CUSTOMER).fill("Deneme Sitesi");
    await exampleA(page);
    await toStep2(page);
    await ratesButton(page).click();
    await ratesDialog(page).getByLabel("OPSUYON bedeli KDV oranı (%)").fill("150");
    await ratesDialog(page).getByRole("button", { name: "Tamam", exact: true }).click();
    await expect(ratesDialog(page)).toBeHidden();
    await offerSubmit(page).click();
    await expect(ratesDialog(page)).toBeVisible();
    await expect(ratesButton(page)).toHaveAccessibleName(/^\s*Oranlar\s*hata\s*$/);
    await expectPath(page, "/teklifler/yeni");
    // Şema mesajı "En fazla %100 olabilir"; params.* hataları alan altında çizilmiyor (BELIRSIZ-3), bu yüzden metin denetlenmez.
  });

  test("TKL-40 Oranlarda bir alan boşaltılınca 'hata' rozeti", async ({ page }) => {
    await openNew(page);
    await toStep2(page);
    await ratesButton(page).click();
    const field = ratesDialog(page).getByLabel("SGK işveren payı (%)");
    await field.fill("");
    await field.press("Tab");
    await ratesDialog(page).getByRole("button", { name: "Tamam", exact: true }).click();
    await expect(ratesButton(page)).toHaveAccessibleName(/^\s*Oranlar\s*hata\s*$/);
  });
});

test.describe("kayıt", () => {
  test("TKL-47 geçerli teklif kaydı: teklif sayfası açılır, numara sıradaki, durum Taslak, hazırlayan giriş yapan", async ({ page }) => {
    await openNew(page);
    await page.getByLabel(CUSTOMER).fill("Yıldız Sitesi Yönetimi");
    await offerRow.people(page, 0).fill("3");
    await toStep2(page);
    await costInput(page, "Güvenlik", "Brüt maaş").fill("33.030");
    await page.getByRole("button", { name: "Teklifi karşılaştırmayla kaydet", exact: true }).click();
    await page.waitForURL(/\/teklifler\/[0-9a-f-]{36}$/);
    const no = fx.offerNo(fx.NEXT_OFFER_SEQ);
    await expect(cardTitle(page, `${no} · Yıldız Sitesi Yönetimi`)).toBeVisible();
    // Sunucu aynı hesabı yapar (Örnek C): matrah 3 × 42.224,73 = 126.674,18; KDV 25.334,84; OPSUYON 3 × 7.500 + %20 = 27.000;
    // KDV farkı −1.665,16; kâr payı 3 × 2.010,70125 = 6.032,10; aylık 4.366,94; yıllık 52.403,28
    await expect(page.getByText("3 kişi · aylık matrah ₺126.674,18 · maliyet karşılaştırmalı · yıllık net kâr ₺52.403,28", { exact: true })).toBeVisible();
    await expect(page.getByText("Taslak", { exact: true })).toBeVisible();
    await expect(infoItem(page, "Hazırlayan", fx.users.admin.fullName)).toBeVisible();
    await expect(infoItem(page, "Karar tarihi", "—")).toBeVisible();
  });

  test("TKL-48 (TKL-47'den sonra) karşılaştırmasız kayıt: listede OPSUYON/kâr —, yıllık kâr toplamına katılmaz", async ({ page }) => {
    await openNew(page);
    await page.getByLabel(CUSTOMER).fill("Karşılaştırmasız Site");
    await exampleA(page);
    await page.getByRole("button", { name: "Teklifi kaydet", exact: true }).click();
    await page.waitForURL(/\/teklifler\/[0-9a-f-]{36}$/);
    await page.goto("/teklifler");
    const t = page.getByRole("table");
    const row = rowWith(t, fx.offerNo(fx.NEXT_OFFER_SEQ + 1));
    await expect(await cellOf(t, row, "Aylık matrah")).toHaveText(money(260000));
    for (const h of ["OPSUYON aylık (KDV dahil)", "Aylık kâr", "Yıllık kâr"]) await expect(await cellOf(t, row, h)).toHaveText("—");
    // yıllık kâr potansiyeli = seed toplamı + TKL-47'deki teklif (52.403,28); karşılaştırmasız teklif 0 saklar
    const seedYearly = Object.values(fx.offers).reduce((s, o) => s + o.yearlyProfit, 0);
    await expect(stat(page, "Yıllık kâr potansiyeli", money(seedYearly + 52403.28))).toBeVisible();
  });

  test("TKL-49 kayıt sırasında yetki kalkarsa form altında 'Bu işlem için yetkiniz yok.'", async ({ page, browser }) => {
    // Envanterde RLS (42501) örneği; arayüzden üretilebilen eşdeğeri: form açıkken offers.manage kaldırılır, assertStaff reddeder.
    await loginKisitliWith(page, [PERM.offersManage]);
    await page.goto("/teklifler/yeni");
    await page.getByLabel(CUSTOMER).fill("Yetki Deneme Sitesi");
    await fillOfferRows(page, [["Güvenlik", "1", "10.000"]]);
    const admin = await browser.newContext();
    try {
      await revokeKisitli(await admin.newPage(), [PERM.offersManage]);
    } finally {
      await admin.close();
    }
    await page.getByRole("button", { name: "Teklifi kaydet", exact: true }).click();
    await expect(alertText(page, "Bu işlem için yetkiniz yok.")).toBeVisible();
    await expectPath(page, "/teklifler/yeni");
  });
});
