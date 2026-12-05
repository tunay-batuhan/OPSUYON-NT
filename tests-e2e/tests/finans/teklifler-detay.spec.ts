/**
 * /teklifler/[id] (teklif sayfası) ve /teklifler/[id]/duzenle (TKL-62..77, TKL-79).
 *
 * Seed teklifleri eski kayıt kuralıyla hesaplanır: cost_params boş → OPSUYON bedeli KDV'siz (fee_vat 0), kâr payı %0.
 * Örnek A / B satırlı teklifler seed'de yok; açıklama ve tutar denetimleri seed tekliflerinin kendi tutarlarıyla yapılır.
 */
import type { Page } from "@playwright/test";
import { test, expect, fx, freshData, loginAs } from "../../lib/harness";
import {
  PERM, alertText, bodyRows, cardTitle, compareTable, confirmDialog, costInput, createOfferUI, deleteOfferUI, dispositionOf, esc,
  expectCells, expectNotFound, expectPath, expectPdf, hrefOf, infoItem, loginKisitliWith, money, offerNoOf, offerRow, offerSubmit,
  resultTable, rowWith, seedOfferExtra, slugify, stat, statusOf, stepNav,
} from "./_helpers";

freshData();

const o = fx.offers;
const detail = (id: string) => `/teklifler/${id}`;
const description = (page: Page, text: string) => page.getByText(text, { exact: true });
const statusButton = (page: Page, label: string) => page.getByRole("button", { name: label, exact: true });
const badge = (page: Page, label: string) => page.getByText(label, { exact: true });
/** Bugünün tarihi formatDateTime biçiminde (tr-TR dateStyle short: gün sıfırsız, ör. "3.12.2026"). */
const todayShort = () => new Intl.DateTimeFormat("tr-TR", { dateStyle: "short", timeZone: "Europe/Istanbul" }).format(new Date());

/** Örnek C: Güvenlik 3 kişi, brüt maaş 33.030, karşılaştırmalı; teklif sayfasının kimliğini döner. */
async function createCostOffer(page: Page, customer: string): Promise<string> {
  await page.goto("/teklifler/yeni");
  await page.getByLabel("Müşteri / site adı").fill(customer);
  await offerRow.people(page, 0).fill("3");
  await page.getByRole("button", { name: "Maliyet karşılaştırma ekle (isteğe bağlı)" }).click();
  await costInput(page, "Güvenlik", "Brüt maaş").fill("33.030");
  await page.getByRole("button", { name: "Teklifi karşılaştırmayla kaydet", exact: true }).click();
  await page.waitForURL(/\/teklifler\/[0-9a-f-]{36}$/);
  return page.url().split("/").pop()!;
}

test.describe("okuma", () => {
  test("TKL-62 geçersiz ya da olmayan teklif kimliği → Sayfa bulunamadı", async ({ page }) => {
    await loginAs(page, "admin");
    await page.goto("/teklifler/abc");
    await expectNotFound(page);
    await page.goto(detail(fx.id("90", 99)));
    await expectNotFound(page);
  });

  test("TKL-64 karşılaştırmasız teklif: açıklama 'yalnızca teklif', HİZMET TEKLİFİ, kâr kartı ve karşılaştırma yok", async ({ page }) => {
    await loginAs(page, "admin");
    const t = o.taslakKarsilastirmasiz;
    await page.goto(detail(t.id));
    await expect(cardTitle(page, `${offerNoOf("taslakKarsilastirmasiz")} · ${t.customer}`)).toBeVisible();
    // 2 × 42.000 = 84.000; KDV %20 dahil 84.000 × 1,2 = 100.800
    await expect(description(page, `${t.people} kişi · aylık matrah ${money(t.monthlyBase)} · KDV dahil ${money(t.monthlyBase + t.monthlyVat)} · yalnızca teklif`)).toBeVisible();
    await expect(page.getByText("HİZMET TEKLİFİ", { exact: true })).toBeVisible();
    await expect(page.getByText("Aylık net kâr'ınız", { exact: true })).toHaveCount(0);
    await expect(compareTable(page)).toHaveCount(0);
    await expect(page.getByText("Şartlar ve koşullar", { exact: true })).toHaveCount(0);
  });

  test("TKL-65 TKL-72 karşılaştırmalı eski teklif: açıklama, OPSUYON KDV'siz (fee_vat 0), KDV satırı yok", async ({ page }) => {
    await loginAs(page, "admin");
    const k = o.kabul1;
    await page.goto(detail(k.id));
    // 6 kişi; matrah 4 × 40.000 + 2 × 30.000 = 220.000; KDV 44.000; OPSUYON 6 × 5.000 = 30.000 (KDV'siz); kâr payı %0;
    // aylık 44.000 − 30.000 = 14.000; yıllık 168.000
    await expect(description(page, `${k.people} kişi · aylık matrah ${money(k.monthlyBase)} · maliyet karşılaştırmalı · yıllık net kâr ${money(k.yearlyProfit)}`)).toBeVisible();
    await expect(page.getByText("OPSUYON İLE KÂR'A GEÇİN", { exact: true })).toBeVisible();
    await expect(stat(page, "KDV farkı", money(k.monthlyVat - k.offerTotal), `KDV ${money(k.monthlyVat)} − OPSUYON ${money(k.offerTotal)}`)).toBeVisible();
    await expect(stat(page, "Aylık net kâr'ınız", money(k.monthlyProfit))).toBeVisible();
    const ct = compareTable(page);
    await expectCells(ct.getByRole("row").filter({ hasText: /^\s*OPSUYON hizmet bedeli \(/ }), [
      `OPSUYON hizmet bedeli (${k.people} kişi × ${money(seedOfferExtra.kabul1.fee)})`, "—", money(k.offerTotal),
    ]);
    await expect(ct.getByRole("row").filter({ hasText: "OPSUYON hizmet bedeli KDV" })).toHaveCount(0);
  });

  test("TKL-73 telefon tel: bağlantısı (boşluksuz)", async ({ page }) => {
    await loginAs(page, "admin");
    await page.goto(detail(o.kabul1.id));
    const phone = seedOfferExtra.kabul1.phone;
    await expect(page.getByRole("link", { name: phone, exact: true })).toHaveAttribute("href", `tel:${phone.replace(/[^\d+]/g, "")}`);
    await expect(page.getByRole("link", { name: seedOfferExtra.kabul1.email, exact: true })).toHaveAttribute("href", `mailto:${seedOfferExtra.kabul1.email}`);
  });

  test("TKL-69 PDF indir (attachment, teklif-{no}-{müşteri}.pdf) ve PDF görüntüle (yeni sekme, inline)", async ({ page }) => {
    await loginAs(page, "admin");
    const k = o.kabul1;
    await page.goto(detail(k.id));
    const down = await hrefOf(page.getByRole("link", { name: "PDF indir" }));
    // "Anadolu Yapı A.Ş." → slugify → "anadolu-yapi-a.s." (ilk 40 karakter)
    const filename = `teklif-${offerNoOf("kabul1")}-${slugify(k.customer).slice(0, 40)}.pdf`;
    await expectPdf(page.request, down, { filename, minPages: 2 });
    expect(await dispositionOf(page.request, down)).toBe("attachment");
    const view = page.getByRole("link", { name: "PDF görüntüle" });
    await expect(view).toHaveAttribute("target", "_blank");
    const viewHref = await hrefOf(view);
    await expectPdf(page.request, viewHref, { filename, minPages: 2 });
    expect(await dispositionOf(page.request, viewHref)).toBe("inline");
  });

  test("TKL-75 düzenleme formu kayıttaki değerlerle açılır; karşılaştırmalı teklifte 2. adım 'Teklife eklendi'", async ({ page }) => {
    await loginAs(page, "admin");
    const k = o.kabul1;
    const x = seedOfferExtra.kabul1;
    await page.goto(`${detail(k.id)}/duzenle`);
    await expect(page.getByRole("link", { name: `${offerNoOf("kabul1")} · ${k.customer}` })).toBeVisible();
    await expect(page.getByLabel("Müşteri / site adı")).toHaveValue(k.customer);
    await expect(page.getByLabel("Yetkili")).toHaveValue(x.contact);
    await expect(page.getByLabel("Telefon")).toHaveValue(x.phone);
    await expect(page.getByLabel("E-posta")).toHaveValue(x.email);
    await expect(page.getByLabel("Adres")).toHaveValue(x.address);
    await expect(page.getByLabel("Teklif geçerlilik tarihi")).toHaveText(fx.fmtDate(fx.addDays(x.validDays)));
    await expect(page.getByLabel(/^\s*Hizmet/)).toHaveCount(x.lines.length);
    for (const [i, [service, people, price]] of x.lines.entries()) {
      await expect(offerRow.service(page, i)).toHaveValue(service);
      await expect(offerRow.people(page, i)).toHaveValue(String(people));
      // 40000 → "40.000" (formatNumber)
      await expect(offerRow.price(page, i)).toHaveValue(new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 2 }).format(price));
    }
    await expect(stepNav(page).getByRole("button", { name: /Maliyet karşılaştırma/ })).toContainText("Teklife eklendi");
    await expect(page.getByRole("button", { name: "Değişiklikleri kaydet", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Maliyet karşılaştırmaya geç" })).toBeVisible();
  });
});

test.describe("yetki (merkez rolü değişir, teklif verisi değişmez)", () => {
  test("TKL-70 offers izni olmayan oturum: PDF adresi 404", async ({ page }) => {
    await loginAs(page, "kisitli");
    expect(await statusOf(page.request, `/api/teklifler/${o.kabul1.id}/pdf`)).toBe(404);
  });

  test("TKL-63 TKL-74 yalnızca offers.read: PDF bağlantıları var; Düzenle, Durum ve Teklifi sil yok; /duzenle → teklif sayfası", async ({ page }) => {
    await loginKisitliWith(page, [PERM.offersRead]);
    const id = o.kabul1.id;
    await page.goto(detail(id));
    await expect(page.getByRole("link", { name: "PDF indir" })).toBeVisible();
    await expect(page.getByRole("link", { name: "PDF görüntüle" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Düzenle" })).toHaveCount(0);
    await expect(cardTitle(page, "Durum")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Teklifi sil" })).toHaveCount(0);
    await page.goto(`${detail(id)}/duzenle`);
    await expectPath(page, detail(id));
  });
});

test.describe("değiştiren", () => {
  test("TKL-68 Teklifi sil: başlık ve madde, Vazgeç hiçbir şey yapmaz, Sil listeye döner ve sayaç azalır", async ({ page }) => {
    await loginAs(page, "admin");
    const r = o.red;
    const no = offerNoOf("red");
    await page.goto(detail(r.id));
    await page.getByRole("button", { name: "Teklifi sil", exact: true }).click();
    const dlg = confirmDialog(page);
    await expect(dlg).toBeVisible();
    await expect(dlg.getByText(`“${no}” teklifi silinsin mi?`, { exact: true })).toBeVisible();
    await expect(dlg.getByText(`${no} · ${r.customer}`, { exact: true })).toBeVisible();
    await dlg.getByRole("button", { name: "Vazgeç", exact: true }).click();
    await expect(dlg).toBeHidden();
    await expectPath(page, detail(r.id));
    await page.getByRole("button", { name: "Teklifi sil", exact: true }).click();
    await confirmDialog(page).getByRole("button", { name: "Sil", exact: true }).click();
    await expectPath(page, "/teklifler");
    await expect(rowWith(page.getByRole("table"), no)).toHaveCount(0);
    const all = Object.values(o);
    const left = all.filter((x) => x.id !== r.id);
    const open = left.filter((x) => x.status === "draft" || x.status === "sent").length;
    // 6 − 1 = 5 teklif; bekleyen taslak 2 + gönderildi 1 = 3; yıllık kâr potansiyeli red'in −68.400'ü çıkınca artar
    await expect(stat(page, "Toplam teklif", String(left.length), `${open} bekleyen (taslak + gönderildi)`)).toBeVisible();
    await expect(stat(page, "Yıllık kâr potansiyeli", money(left.reduce((s, x) => s + x.yearlyProfit, 0)))).toBeVisible();
  });

  test("TKL-66 taslak teklif: durum düğmeleri, Kabul edildi → rozet ve karar tarihi dolar", async ({ page }) => {
    await loginAs(page, "admin");
    await page.goto(detail(o.taslak.id));
    await expect(badge(page, "Taslak")).toBeVisible();
    for (const l of ["Gönderildi", "Kabul edildi", "Reddedildi"]) await expect(statusButton(page, l)).toBeVisible();
    await expect(statusButton(page, "Taslağa al")).toHaveCount(0);
    await expect(infoItem(page, "Karar tarihi", "—")).toBeVisible();
    await statusButton(page, "Kabul edildi").click();
    await expect(statusButton(page, "Kabul edildi")).toHaveCount(0);
    await expect(badge(page, "Kabul edildi")).toBeVisible();
    await expect(page.getByText(new RegExp(`^\\s*Karar tarihi\\s*${esc(todayShort())} \\d{1,2}:\\d{2}\\s*$`))).toBeVisible();
    for (const l of ["Gönderildi", "Reddedildi", "Taslağa al"]) await expect(statusButton(page, l)).toBeVisible();
  });

  test("TKL-67 kabul edilmiş teklif Taslağa al → Karar tarihi —", async ({ page }) => {
    await loginAs(page, "admin");
    await page.goto(detail(o.kabul2.id));
    await expect(infoItem(page, "Karar tarihi", "—")).toHaveCount(0);
    await statusButton(page, "Taslağa al").click();
    await expect(statusButton(page, "Taslağa al")).toHaveCount(0);
    await expect(badge(page, "Taslak")).toBeVisible();
    await expect(infoItem(page, "Karar tarihi", "—")).toBeVisible();
  });

  test("TKL-71 TKL-76 maliyetli teklif: analiz tablosu ve şartlar; düzenlemede brüt maaş silinince bedel boş ve kayıt hatası", async ({ page }) => {
    await loginAs(page, "admin");
    const id = await createCostOffer(page, "Maliyetli Deneme Sitesi");
    await expect(page.getByText("Güvenlik · maliyet analiz tablosu", { exact: true })).toBeVisible();
    await expect(page.getByText("Şartlar ve koşullar", { exact: true })).toBeVisible();
    // costTerms(varsayılan oranlar): kıdem, resmi tatil, yıllık izin fonları fiyata dahil değil → 3 madde
    const terms = page.getByRole("listitem").filter({ hasText: "fiyata dahil değildir" });
    await expect(terms).toHaveCount(3);
    for (const f of ["Kıdem tazminatı fonu", "Resmi tatil mesaisi fonu", "Yıllık izin fonu"]) {
      await expect(terms.filter({ hasText: new RegExp(`^\\s*${esc(f)} fiyata dahil değildir\\.`) })).toHaveCount(1);
    }

    await page.goto(`${detail(id)}/duzenle`);
    // 1. adımda bedel kutusu yok, hesaplanan değer salt okunur: Örnek C kişi başı 42.224,73
    await expect(page.getByText("maliyet tablosundan", { exact: true })).toBeVisible();
    // Yeni teklif formundaki kişisiz hizmet satırları (Temizlik, Teknik Personel, Bahçıvan) da kaydedilip düzenlemede
    // geri gelir; onların bedel kutusu var. Bedel kutusu olmayan tek satır maliyetten hesaplanan Güvenlik'tir.
    const serviceRows = await page.getByLabel(/^\s*Hizmet/).count();
    const priceBoxes = page.getByLabel(/^\s*Kişi başı bedel \(KDV hariç\)/);
    await expect(priceBoxes).toHaveCount(serviceRows - 1);
    await expectCells(resultTable(page).getByRole("row").filter({ hasText: /^\s*Güvenlik/ }), ["Güvenlik", "3", "₺42.224,73", "₺126.674,18"]);
    await page.getByRole("button", { name: "Maliyet karşılaştırmaya geç" }).click();
    await costInput(page, "Güvenlik", "Brüt maaş").fill("");
    await page.getByRole("button", { name: "Teklife dön (1. adım)" }).click();
    await expect(priceBoxes).toHaveCount(serviceRows);
    await expect(offerRow.price(page, 0)).toHaveValue("");
    await offerSubmit(page).click();
    await expect(
      alertText(page, "Kişi sayısı girilen her hizmette kişi başı bedeli yazın (ya da 2. adımda o hizmetin brüt maaşını girin)"),
    ).toBeVisible();
    await expectPath(page, `${detail(id)}/duzenle`);
  });

  test("TKL-75 kuruşlu bedel düzenlemede '58.333,33' olarak gelir", async ({ page }) => {
    await loginAs(page, "admin");
    const id = await createOfferUI(page, "Kuruşlu Deneme Sitesi", [["Güvenlik", "1", "58.333,33"]]);
    await page.goto(`${detail(id)}/duzenle`);
    await expect(offerRow.price(page, 0)).toHaveValue("58.333,33");
  });

  test("TKL-77 kabul edilmiş teklif düzenlenir: durum kalır, tutarlar güncellenir, satır sırası korunur", async ({ page }) => {
    await loginAs(page, "admin");
    const k = o.kabul1;
    await page.goto(`${detail(k.id)}/duzenle`);
    await offerRow.people(page, 0).fill("5");
    await page.getByRole("button", { name: "Değişiklikleri kaydet", exact: true }).click();
    await page.waitForURL(new RegExp(`/teklifler/${k.id}$`));
    await expect(badge(page, "Kabul edildi")).toBeVisible();
    // eski oranlar korunur (fee_vat 0, kâr payı %0): matrah 5 × 40.000 + 2 × 30.000 = 260.000; KDV 52.000;
    // OPSUYON 7 × 5.000 = 35.000; aylık 17.000; yıllık 204.000
    await expect(description(page, "7 kişi · aylık matrah ₺260.000,00 · maliyet karşılaştırmalı · yıllık net kâr ₺204.000,00")).toBeVisible();
    const rows = bodyRows(resultTable(page));
    await expectCells(rows.nth(0), ["Güvenlik", "5", "₺40.000,00", "₺200.000,00"]);
    await expectCells(rows.nth(1), ["Temizlik", "2", "₺30.000,00", "₺60.000,00"]);
  });

  test("TKL-79 başka sekmede silinen teklif kaydedilince 'Teklif bulunamadı.'", async ({ page }) => {
    await loginAs(page, "admin");
    const g = o.gonderildi;
    await page.goto(`${detail(g.id)}/duzenle`);
    await expect(page.getByLabel("Müşteri / site adı")).toHaveValue(g.customer);
    const other = await page.context().newPage();
    await deleteOfferUI(other, g.id);
    await other.close();
    await offerSubmit(page).click();
    await expect(alertText(page, "Teklif bulunamadı.")).toBeVisible();
    await expectPath(page, `${detail(g.id)}/duzenle`);
  });
});
