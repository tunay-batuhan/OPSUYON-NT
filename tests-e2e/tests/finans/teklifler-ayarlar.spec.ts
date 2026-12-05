/**
 * /teklifler/ayarlar: yeni teklif varsayılanları ve maliyet oranları (TKL-50..58) ve oranı sonradan değişen teklifin
 * düzenlenmesi (TKL-78).
 *
 * Seed offer_settings satırı migration varsayılanlarıyla açılır (offerSettingsSeed). Sıra: önce kaydetmeyen testler, sonra
 * ayarı değiştirmeyen kayıt (TKL-56), sonra ayarı değiştirenler.
 */
import type { Page } from "@playwright/test";
import { test, expect, fx, freshData, loginAs, exactLabel } from "../../lib/harness";
import {
  PERM, alertText, compareTable, createOfferUI, expectCells, expectPath, loginKisitliWith, money, num, offerRow, offerSettingsSeed,
  ratesButton, ratesDialog, seedOfferExtra, stepNav,
} from "./_helpers";

freshData();

const SAVE = "Varsayılanları kaydet";
const SAVED = "Varsayılanlar kaydedildi. Yeni tekliflerde kullanılır; mevcut teklifler değişmez.";
const F = {
  fee: "OPSUYON kişi başı tutar (aylık)",
  feeVat: "OPSUYON bedeli KDV oranı",
  profit: "Şirket kâr payı",
  vat: "KDV oranı (hizmet faturası)",
  validity: "Teklif geçerlilik süresi",
  services: "Hizmet satırları",
  severancePct: "Kıdem fon oranı",
  sgk: "SGK işveren payı (%)",
} as const;
const field = (page: Page, label: string) => page.getByLabel(label);
const saved = (page: Page) => page.getByRole("status").filter({ hasText: SAVED });

async function openSettings(page: Page) {
  await loginAs(page, "admin");
  await page.goto("/teklifler/ayarlar");
  await expect(field(page, F.fee)).toBeVisible();
}
async function blurWith(page: Page, label: string, value: string) {
  await field(page, label).fill(value);
  await field(page, label).press("Tab");
}
async function save(page: Page) {
  await page.getByRole("button", { name: SAVE, exact: true }).click();
  await expect(saved(page)).toBeVisible();
}
/** Yeni teklif formunun 2. adımına (karşılaştırmayı eklemeden) geçer. */
async function newOfferStep2(page: Page) {
  await page.goto("/teklifler/yeni");
  await stepNav(page).getByRole("button", { name: /Maliyet karşılaştırma/ }).click();
}

test.describe("okuma ve doğrulama", () => {
  test("TKL-50 yalnızca offers.read: /teklifler/ayarlar → /teklifler", async ({ page }) => {
    await loginKisitliWith(page, [PERM.offersRead]);
    await page.goto("/teklifler/ayarlar");
    await expectPath(page, "/teklifler");
  });

  test("TKL-51 alanlar ayardaki değerlerle dolu gelir (binlik ayraçlı tutar, virgüllü oranlar, satır satır hizmetler)", async ({ page }) => {
    await openSettings(page);
    const s = offerSettingsSeed;
    await expect(page.getByRole("heading", { name: "Yeni teklif varsayılanları ve maliyet oranları" })).toBeVisible();
    await expect(field(page, F.fee)).toHaveValue(num(s.fee)); // 7500 → "7.500"
    await expect(field(page, F.feeVat)).toHaveValue(s.form.feeVat);
    await expect(field(page, F.profit)).toHaveValue(num(s.profitPct));
    await expect(field(page, F.vat)).toHaveValue(num(s.vat));
    await expect(field(page, F.validity)).toHaveValue(String(s.validityDays));
    await expect(field(page, F.services)).toHaveValue(s.services.join("\n"));
    await expect(field(page, F.severancePct)).toHaveValue(s.form.severancePct);
    await expect(field(page, F.sgk)).toHaveValue(s.form.sgkEmployer);
    for (const f of ["Kıdem tazminatı fonu", "Yıllık izin fonu", "Resmi tatil mesaisi fonu"]) {
      await expect(page.getByLabel(exactLabel(f))).not.toBeChecked();
    }
  });

  test("TKL-52 geçerlilik süresi 1..365 ve tam sayı", async ({ page }) => {
    await openSettings(page);
    const cases: [string, string][] = [
      ["0", "Geçerlilik süresi en az 1 olmalı"],
      ["366", "Geçerlilik süresi en fazla 365 olabilir"],
      ["10,5", "Gün sayısı tam sayı olmalı"],
    ];
    for (const [value, message] of cases) {
      await blurWith(page, F.validity, value);
      await expect(alertText(page, message)).toBeVisible();
    }
  });

  test("TKL-53 hizmet satırları: boş / yalnız boşluk ve 81 karakterlik ad", async ({ page }) => {
    await openSettings(page);
    for (const value of ["", "   \n  "]) {
      await blurWith(page, F.services, value);
      await expect(alertText(page, "En az bir hizmet adı yazın")).toBeVisible();
    }
    await blurWith(page, F.services, `Güvenlik\n${"A".repeat(81)}`);
    await expect(alertText(page, "Her hizmet adı en fazla 80 karakter")).toBeVisible();
  });

  test("TKL-55 kıdem fon oranı 120: kayıt yapılmaz (hata alan altında çizilmiyor: BELIRSIZ-3)", async ({ page }) => {
    await openSettings(page);
    await blurWith(page, F.severancePct, "120");
    await page.getByRole("button", { name: SAVE, exact: true }).click();
    // Şema mesajı "En fazla %100 olabilir" params.severance_pct yolunda; Shell yalnız errors[name] okur, metin görünmez.
    await expect(saved(page)).toHaveCount(0);
    await page.reload();
    await expect(field(page, F.severancePct)).toHaveValue(offerSettingsSeed.form.severancePct);
  });
});

test.describe("kayıt", () => {
  test("TKL-56 başarılı kayıt: yeşil bildirim, form değerleri korunur", async ({ page }) => {
    await openSettings(page);
    await save(page);
    await expect(field(page, F.fee)).toHaveValue(num(offerSettingsSeed.fee));
    await expect(field(page, F.services)).toHaveValue(offerSettingsSeed.services.join("\n"));
  });

  test("TKL-78 ayarlarda SGK işveren oranı değişince eski teklifte 'Oranlar 1 değişti'; kaydedince teklif kendi oranını korur", async ({ page }) => {
    await loginAs(page, "admin");
    // seed teklifleri eski kayıt (fee_vat 0) olduğu için zaten farklıdır; bugünkü ayarlarla yeni teklif oluşturulur
    const id = await createOfferUI(page, "Oran Deneme Sitesi", [["Güvenlik", "2", "40.000"]]);
    await page.goto("/teklifler/ayarlar");
    await field(page, F.sgk).fill("15,5");
    await save(page);

    await page.goto(`/teklifler/${id}/duzenle`);
    await stepNav(page).getByRole("button", { name: /Maliyet karşılaştırma/ }).click();
    await expect(ratesButton(page)).toHaveAccessibleName(/^\s*Oranlar\s*1 değişti\s*$/);
    await page.getByRole("button", { name: "Değişiklikleri kaydet", exact: true }).click();
    await page.waitForURL(new RegExp(`/teklifler/${id}$`));

    await page.goto(`/teklifler/${id}/duzenle`);
    await stepNav(page).getByRole("button", { name: /Maliyet karşılaştırma/ }).click();
    await expect(ratesButton(page)).toHaveAccessibleName(/^\s*Oranlar\s*1 değişti\s*$/);
    await ratesButton(page).click();
    await expect(ratesDialog(page).getByLabel(F.sgk)).toHaveValue(offerSettingsSeed.form.sgkEmployer);
  });

  test("TKL-54 hizmetler tekrar ve boş satırla kaydedilir → yeni teklif yalnız 2 satırla açılır", async ({ page }) => {
    await openSettings(page);
    await field(page, F.services).fill("Güvenlik\nGüvenlik\n\nTemizlik");
    await save(page);
    await page.goto("/teklifler/yeni");
    await expect(page.getByLabel(/^\s*Hizmet/)).toHaveCount(2);
    await expect(offerRow.service(page, 0)).toHaveValue("Güvenlik");
    await expect(offerRow.service(page, 1)).toHaveValue("Temizlik");
  });

  test("TKL-57 kişi başı tutar 8.000 → yeni teklifte 8.000; var olan teklifin tutarları değişmez", async ({ page }) => {
    await openSettings(page);
    await field(page, F.fee).fill("8.000");
    await save(page);
    await newOfferStep2(page);
    await expect(page.getByLabel(F.fee)).toHaveValue("8.000");

    const k = fx.offers.kabul1;
    await page.goto(`/teklifler/${k.id}`);
    await expect(
      page.getByText(`${k.people} kişi · aylık matrah ${money(k.monthlyBase)} · maliyet karşılaştırmalı · yıllık net kâr ${money(k.yearlyProfit)}`, { exact: true }),
    ).toBeVisible();
    await expectCells(compareTable(page).getByRole("row").filter({ hasText: /^\s*OPSUYON hizmet bedeli \(/ }), [
      `OPSUYON hizmet bedeli (${k.people} kişi × ${money(seedOfferExtra.kabul1.fee)})`, "—", money(k.offerTotal),
    ]);
  });

  test("TKL-58 Yıllık izin fonu işaretli kaydedilir → yeni teklifin 2. adımında işaretli gelir", async ({ page }) => {
    await openSettings(page);
    await page.getByLabel(exactLabel("Yıllık izin fonu")).check();
    await save(page);
    await expect(page.getByLabel(exactLabel("Yıllık izin fonu"))).toBeChecked();
    await newOfferStep2(page);
    await expect(page.getByLabel(exactLabel("Yıllık izin fonu"))).toBeChecked();
    await expect(page.getByLabel(exactLabel("Resmi tatil mesaisi fonu"))).not.toBeChecked();
  });
});
