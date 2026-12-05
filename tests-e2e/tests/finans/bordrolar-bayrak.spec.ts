/**
 * Maaş hesaplama ekranları (Maaş bordrosu, Avanslar, Ücret tanımları, Bordro şablonu). Envanter: finans.md § B —
 * [BAYRAK] senaryoları BRD-33..41, 43..47, 49..51, 53..55.
 *
 * Bugün PAYROLL_CALC_ENABLED, src/lib/payroll-shared.ts içinde sabit `false` (ortam değişkeni değil): bu adresler
 * /bordrolar'a yönlenir (BRD-30/42/48/52, bordrolar.spec.ts). Bayrak açılınca bu dosya PAYROLL_CALC_ENABLED=true ile koşar.
 *
 * Seed (seed.sql § 13): ücret tanımı Ahmet, Mehmet, Ayşe, Fatma'da var; Zeynep (alfa, başlangıcı +7 gün) dahil diğerlerinde yok.
 * Dönemler: alfa geçen ay ONAYLI, alfa bu ay TASLAK, beta geçen ay taslak. Avanslar: Ahmet geçen ay 1.500 ve bu ay 1.000,
 * Mehmet geçen ay 2.000 (hepsi alfa). Kayıtlı şablon yok → hazır (DEFAULT_TEMPLATE, 22 sütun).
 * Değiştiren testler, alfa'nın GELECEK ayında (fx.period(1)) yeni dönem açar; sıra: başlat → hesapla → onayla → kilit aç → sil.
 */
import type { Page } from "@playwright/test";
import { expect, freshData, fx, loginAs, logout, test } from "../../lib/harness";
import {
  bodyRows, cardTitle, confirmDialog, expectNotFound, filterButton, filterField, grantKisitli, periodLabel, pickSearchSelect, rowWith, statusOf,
} from "./_helpers";

freshData();

const alfa = fx.projects.alfa;
const ahmet = fx.personnel.ahmet.fullName;
const mehmet = fx.personnel.mehmet.fullName;
const zeynep = fx.personnel.zeynep.fullName;
const buAy = fx.period(0);
const gecenAy = fx.period(-1);
const gelecekAy = fx.period(1);
/** payroll-shared.tl: 28075.5 → "28.075,50" */
const tl = (n: number) => new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
const maasUrl = (p: { year: number; month: number }) => `/bordrolar/maas?proje=${alfa.id}&ay=${p.month}&yil=${p.year}`;
/** Maaş tablosundaki hücre kutusu: "{ad} — {sütun}" (aynı başlıklı sütunlarda "(Grup)" eki). */
const hucre = (page: Page, ad: string, sutun: string) => page.getByRole("textbox", { name: `${ad} — ${sutun}`, exact: true });
const kaydetHesapla = (page: Page) => page.getByRole("button", { name: "Kaydet ve hesapla" });
const GECERSIZ = "Kırmızı işaretli hücrelerde geçersiz değer var (sayı yazın; kuruş için virgül: 1.234,56).";
const PERM_RUN = "Aylık maaş hesapla (eksik gün, fazla mesai) ve bordroyu onayla";

test.describe("PAYROLL_CALC_ENABLED açıkken", () => {
  test.skip(process.env.PAYROLL_CALC_ENABLED !== "true", "BAYRAK: PAYROLL_CALC_ENABLED kapalı");

  // ------------------------------------------------------------------ salt okunur
  test("BRD-38 müşteri taslak dönemi açar → “henüz onaylanmadı”; dönem dışa aktarımı 404", async ({ page }) => {
    await loginAs(page, "musteri");
    await page.goto(maasUrl(buAy));
    await expect(cardTitle(page, `${alfa.name} · ${periodLabel(buAy)}`)).toBeVisible();
    await expect(page.getByText("Bu dönemin bordrosu henüz onaylanmadı. Merkez bordroyu hazırlayıp onayladığında burada görünür.", { exact: true })).toBeVisible();
    await expect(page.getByRole("textbox", { name: `${ahmet} — Gün` })).toHaveCount(0);
    const id = fx.payroll.runs.alfaBuAy.id;
    expect(await statusOf(page.request, `/api/bordro/donem/${id}?format=pdf`)).toBe(404);
    expect(await statusOf(page.request, `/api/bordro/donem/${id}?format=xlsx`)).toBe(404);
  });

  test("BRD-43 avanslar: ilk açılış bu ay; Ay=Tümü, Yıl=Tümü → “Avanslar”, tüm kayıtlar", async ({ page }) => {
    await loginAs(page, "admin");
    await page.goto("/bordrolar/avans");
    // bu ay: yalnızca Ahmet'in ay başındaki 1.000 ₺ avansı
    await expect(cardTitle(page, `${periodLabel(buAy)} avansları`)).toBeVisible();
    await expect(page.getByText(`1 kayıt · Toplam ${tl(1000)} ₺`, { exact: true })).toBeVisible();
    await filterField(page, "Ay").selectOption({ label: "Tümü" });
    await filterField(page, "Yıl").selectOption({ label: "Tümü" });
    await filterButton(page).click();
    await expect(cardTitle(page, "Avanslar")).toBeVisible();
    await expect(page.getByText(`3 kayıt · Toplam ${tl(4500)} ₺`, { exact: true })).toBeVisible();
    await expect(rowWith(page, ahmet, `${tl(1500)} ₺`, "Ay ortası avans")).toHaveCount(1);
    await expect(rowWith(page, mehmet, `${tl(2000)} ₺`)).toHaveCount(1);
  });

  test("BRD-47 ?ad= ile personel süzgeci; eşleşme yoksa “Avans kaydı yok”", async ({ page }) => {
    await loginAs(page, "admin");
    await page.goto("/bordrolar/avans?ay=&yil=&ad=mehmet");
    await expect(page.getByText(`1 kayıt · Toplam ${tl(2000)} ₺`, { exact: true })).toBeVisible();
    await expect(rowWith(page, mehmet)).toHaveCount(1);
    await expect(rowWith(page, ahmet)).toHaveCount(0);
    await page.goto("/bordrolar/avans?ay=&yil=&ad=ali");
    await expect(page.getByText("Avans kaydı yok", { exact: true })).toBeVisible();
    await expect(page.getByText("Yukarıdaki formdan avans girebilirsiniz.", { exact: true })).toBeVisible();
  });

  test("BRD-46 onaylı (kilitli) ayın avansında “Kilitli”, silme düğmesi yok", async ({ page }) => {
    await loginAs(page, "admin");
    await page.goto(`/bordrolar/avans?proje=${alfa.id}&ay=${gecenAy.month}&yil=${gecenAy.year}`);
    await expect(cardTitle(page, `${periodLabel(gecenAy)} avansları`)).toBeVisible();
    for (const ad of [ahmet, mehmet]) await expect(rowWith(page, ad).getByText("Kilitli", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: /^Avansı sil:/ })).toHaveCount(0);
    // karşı örnek: taslak (bu ay) avansı silinebilir
    await page.goto(`/bordrolar/avans?proje=${alfa.id}`);
    await expect(rowWith(page, ahmet).getByRole("button", { name: /^Avansı sil: Ahmet Yılmaz · / })).toBeVisible();
  });

  test("BRD-44 avans formu doğrulamaları: personel, tutar zorunlu, en az 0.01", async ({ page }) => {
    await loginAs(page, "admin");
    await page.goto("/bordrolar/avans");
    const kaydet = page.getByRole("button", { name: "Avansı kaydet" });
    await kaydet.click();
    await expect(page.getByRole("alert").filter({ hasText: "Proje seçin" })).toBeVisible();
    await expect(page.getByRole("alert").filter({ hasText: "Personel seçin" })).toBeVisible();
    await expect(page.getByRole("alert").filter({ hasText: "Tutar zorunlu" })).toBeVisible();
    await page.getByLabel(/^Proje\*?$/).selectOption({ label: alfa.name });
    await page.getByLabel(/^Tutar\*?$/).fill("0");
    await kaydet.click();
    await expect(page.getByRole("alert").filter({ hasText: "Tutar en az 0.01 olmalı" })).toBeVisible();
    await expect(page.getByRole("alert").filter({ hasText: "Personel seçin" })).toBeVisible();
    await expect(page.getByRole("status").filter({ hasText: "Avans kaydedildi" })).toHaveCount(0);
  });

  test("BRD-49 müşteri ücret tanımları: Notice görünür, düzenleme sütunu yok", async ({ page }) => {
    await loginAs(page, "musteri");
    await page.goto("/bordrolar/ucretler");
    await expect(page.getByText("Ücret tanımlarını merkez girer; değişiklik için merkezle iletişime geçin.", { exact: true })).toBeVisible();
    await expect(page.getByRole("columnheader", { name: "Düzenle" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /^(Düzenle|Tanımla)$/ })).toHaveCount(0);
    await expect(rowWith(page, ahmet, tl(30000))).toHaveCount(1);
  });

  test("BRD-50 ?durum=eksik → yalnızca “Ücret tanımı yok” satırları ve “{m} personelin ücret tanımı yok; …”", async ({ page }) => {
    await loginAs(page, "admin");
    // alfa: yalnızca Zeynep'in tanımı yok
    await page.goto(`/bordrolar/ucretler?proje=${alfa.id}&durum=eksik`);
    await expect(cardTitle(page, "1 personel")).toBeVisible();
    await expect(page.getByText("1 personelin ücret tanımı yok; bordroda tutarları 0 hesaplanır.", { exact: true })).toBeVisible();
    await expect(rowWith(page, zeynep).getByText("Ücret tanımı yok", { exact: true })).toBeVisible();
    await expect(rowWith(page, ahmet)).toHaveCount(0);
    // tüm projeler: her satır tanımsız, açıklamadaki sayı satır sayısına eşit
    await page.goto("/bordrolar/ucretler?durum=eksik");
    const rows = bodyRows(page.getByRole("table"));
    const n = await rows.count();
    expect(n).toBeGreaterThan(0);
    await expect(rows.filter({ hasText: "Ücret tanımı yok" })).toHaveCount(n);
    await expect(cardTitle(page, `${n} personel`)).toBeVisible();
    await expect(page.getByText(`${n} personelin ücret tanımı yok; bordroda tutarları 0 hesaplanır.`, { exact: true })).toBeVisible();
    await expect(filterField(page, "Tanım")).toHaveValue("eksik");
  });

  test("BRD-54 iki sütun birbirine başvurur (a=b, b=a) → döngüsel başvuru hatası, kaydet pasif", async ({ page }) => {
    await loginAs(page, "admin");
    await page.goto("/bordrolar/sablon");
    const n = await page.getByRole("textbox", { name: /^Sütun \d+ kodu$/ }).count();
    const ekle = async (i: number, label: string, code: string, formula: string) => {
      await page.getByRole("button", { name: "Sütun ekle" }).click();
      await page.getByRole("textbox", { name: `Sütun ${i} başlığı`, exact: true }).fill(label);
      await page.getByRole("textbox", { name: `Sütun ${i} kodu`, exact: true }).fill(code);
      await page.getByRole("combobox", { name: `Sütun ${i} türü`, exact: true }).selectOption({ label: "Formül" });
      await page.getByRole("textbox", { name: `Sütun ${i} formülü`, exact: true }).fill(formula);
    };
    await ekle(n + 1, "A", "a", "b");
    await ekle(n + 2, "B", "b", "a");
    await expect(page.getByRole("alert").getByText("“a” formülü kendine dönüyor (döngüsel başvuru).", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Varsayılan olarak kaydet" })).toBeDisabled();
  });

  test("BRD-55 kod “Yol” → küçük harf hatası; “tanim_yol” → hazır değişken hatası", async ({ page }) => {
    await loginAs(page, "admin");
    await page.goto("/bordrolar/sablon");
    const i = (await page.getByRole("textbox", { name: /^Sütun \d+ kodu$/ }).count()) + 1;
    await page.getByRole("button", { name: "Sütun ekle" }).click();
    await page.getByRole("textbox", { name: `Sütun ${i} başlığı`, exact: true }).fill("Ek yol");
    const kod = page.getByRole("textbox", { name: `Sütun ${i} kodu`, exact: true });
    const kucuk = "“Ek yol”: kod küçük harfle başlamalı; yalnızca küçük harf, rakam ve alt çizgi (ör. yol_odeme).";
    const hazir = "“Ek yol”: “tanim_yol” hazır bir değişken adı; başka bir kod seçin.";
    const kaydet = page.getByRole("button", { name: "Varsayılan olarak kaydet" });
    await kod.fill("Yol");
    await expect(page.getByRole("alert").getByText(kucuk, { exact: true })).toBeVisible();
    await expect(kaydet).toBeDisabled();
    await kod.fill("tanim_yol");
    await expect(page.getByRole("alert").getByText(hazir, { exact: true })).toBeVisible();
    await expect(page.getByText(kucuk, { exact: true })).toHaveCount(0);
    await expect(kaydet).toBeDisabled();
    await kod.fill("ek_yol");
    await expect(page.getByText(hazir, { exact: true })).toHaveCount(0);
    await expect(kaydet).toBeEnabled();
  });

  // ------------------------------------------------------------------ değiştiren (sıralı)
  test("BRD-33 dönem yok → “henüz başlatılmamış” + “{Ay YYYY} bordrosunu başlat”; basınca tablo açılır", async ({ page }) => {
    await loginAs(page, "admin");
    await page.goto(maasUrl(gelecekAy));
    await expect(cardTitle(page, `${alfa.name} · ${periodLabel(gelecekAy)}`)).toBeVisible();
    await expect(page.getByText("Bu ay için bordro henüz başlatılmamış.", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: `${periodLabel(gelecekAy)} bordrosunu başlat` }).click();
    // o ay alfa'da görevli: Ahmet, Mehmet, Zeynep (Hasan'ın görevi bitti). Başarı iletisi (“Bordro başlatıldı: 3 personel
    // listelendi. …”) başlat kartıyla birlikte ekrandan kalkar; tablo ve özet doğrulanır.
    await expect(hucre(page, ahmet, "Gün")).toBeVisible();
    await expect(page.getByText(`3 personel · Net ödenen toplam ${tl(70000)} ₺`, { exact: true })).toBeVisible();
    await expect(page.getByText("Taslak.", { exact: true })).toBeVisible();
    await expect(page.getByText("TOPLAM · 3 kişi", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: `${periodLabel(gelecekAy)} bordrosunu başlat` })).toHaveCount(0);
  });

  test("BRD-40 (BRD-33'ten sonra) ücret tanımı olmayan personel → uyarı ve satırda “Ücret tanımı yok” bağlantısı", async ({ page }) => {
    await loginAs(page, "admin");
    await page.goto(maasUrl(gelecekAy));
    // seed'de alfa'da tanımsız tek kişi Zeynep (envanterdeki “2 personel” örnek veriden)
    await expect(page.getByText("1 personelin ücret tanımı yok; ücret tanımından gelen tutarlar 0 hesaplanıyor. Ücret tanımları sekmesinden girin ya da hücreleri elle doldurun.", { exact: true })).toBeVisible();
    const link = rowWith(page, zeynep).getByRole("link", { name: "Ücret tanımı yok" });
    await expect(link).toHaveAttribute("href", "/bordrolar/ucretler");
    await expect(rowWith(page, ahmet).getByRole("link", { name: "Ücret tanımı yok" })).toHaveCount(0);
    await expect(hucre(page, zeynep, "Net ödenen")).toHaveValue("0");
  });

  test("BRD-34 (BRD-33'ten sonra) hazır şablon + seed ücreti → Net ödenen; gün 25 canlı hesap; kaydet", async ({ page }) => {
    await loginAs(page, "admin");
    await page.goto(maasUrl(gelecekAy));
    /*
     * Ahmet'in ücret tanımı (seed.sql § 13): net 30000, yol 2000, ticket (meal) 1500, ek 0, destek 0, BES 0; gelecek ay avans yok.
     * DEFAULT_TEMPLATE (payroll-engine.ts), gün = 30:
     *   normal = 30000 / 30 * 30 = 30000 · yol = 2000 / 30 * 30 = 2000 · ticket = 1500 · emekli = tanim_ek = 0
     *   bankadan = normal + yol + emekli + bayram + fmesai − kesinti_toplam = 32000
     *   net = bankadan + destek_odeme (0) + ticket_odeme (1500) = 33500 → kutuda "33500" (gruplamasız, plain())
     * gün = 25:
     *   normal = 25000 · yol = 2000 / 30 * 25 = 1666,666… · ticket = 1500 / 30 * 25 = 1250
     *   bankadan = 26666,666… → "26666,67" · net = 27916,666… → "27916,67"
     * Mehmet (net 32000, yol 2000, ticket 1500, ek 1000): bankadan 35000, net 36500. Zeynep: 0.
     *   Dönem toplamı: 33500 + 36500 = 70000 → gün 25 sonrası 27916,67 + 36500 = 64416,67.
     */
    await expect(hucre(page, ahmet, "Net maaş")).toHaveValue("30000");
    await expect(hucre(page, ahmet, "Gün")).toHaveValue("30");
    await expect(hucre(page, ahmet, "Normal kazanç")).toHaveValue("30000");
    await expect(hucre(page, ahmet, "Ticket ödeme (Kazançlar)")).toHaveValue("1500");
    await expect(hucre(page, ahmet, "Bankadan ödenen")).toHaveValue("32000");
    await expect(hucre(page, ahmet, "Ticket ödeme (Ödeme)")).toHaveValue("1500");
    await expect(hucre(page, ahmet, "Net ödenen")).toHaveValue("33500");
    await expect(hucre(page, mehmet, "Net ödenen")).toHaveValue("36500");

    await hucre(page, ahmet, "Gün").fill("25");
    // canlı (kaydetmeden)
    await expect(hucre(page, ahmet, "Normal kazanç")).toHaveValue("25000");
    await expect(hucre(page, ahmet, "Yol ödeme")).toHaveValue("1666,67");
    await expect(hucre(page, ahmet, "Ticket ödeme (Kazançlar)")).toHaveValue("1250");
    await expect(hucre(page, ahmet, "Bankadan ödenen")).toHaveValue("26666,67");
    await expect(hucre(page, ahmet, "Net ödenen")).toHaveValue("27916,67");
    await expect(page.getByText("1 satırda kaydedilmemiş değişiklik var.", { exact: true })).toBeVisible();

    await kaydetHesapla(page).click();
    await expect(page.getByRole("status").filter({ hasText: "1 satır kaydedildi ve yeniden hesaplandı." })).toBeVisible();
    await page.reload();
    await expect(hucre(page, ahmet, "Gün")).toHaveValue("25");
    await expect(hucre(page, ahmet, "Net ödenen")).toHaveValue("27916,67");
    await expect(page.getByText(`3 personel · Net ödenen toplam ${tl(64416.67)} ₺`, { exact: true })).toBeVisible();
  });

  test("BRD-35 (BRD-33'ten sonra) hücreye “abc” → kırmızı + uyarı, “Kaydet ve hesapla” pasif", async ({ page }) => {
    await loginAs(page, "admin");
    await page.goto(maasUrl(gelecekAy));
    await hucre(page, mehmet, "Gün").fill("29");
    await expect(kaydetHesapla(page)).toBeEnabled();
    await hucre(page, ahmet, "Gün").fill("abc");
    await expect(hucre(page, ahmet, "Gün")).toHaveAttribute("aria-invalid", "true");
    await expect(page.getByRole("alert").filter({ hasText: GECERSIZ })).toBeVisible();
    await expect(kaydetHesapla(page)).toBeDisabled();
    await hucre(page, ahmet, "Gün").fill("25");
    await expect(page.getByRole("alert").filter({ hasText: GECERSIZ })).toHaveCount(0);
    await expect(kaydetHesapla(page)).toBeEnabled();
    // kaydetmeden çıkılır (Mehmet'in 29 günü kaydedilmez)
    await page.getByRole("button", { name: "Vazgeç" }).click();
    await expect(hucre(page, mehmet, "Gün")).toHaveValue("30");
  });

  test("BRD-36 (BRD-34'ten sonra) formül sütununa 1000 → ezilir, ↺ çıkar; kayıttan sonra uyarı; ↺ ile formüle döner", async ({ page }) => {
    await loginAs(page, "admin");
    await page.goto(maasUrl(gelecekAy));
    const geri = page.getByRole("button", { name: `${ahmet} — Normal kazanç: formüle dön` });
    const uyari = page.getByText("1 personelde formülü elle ezilmiş hücre var (tabloda sarı; dışa aktarımda * ile işaretlenir).", { exact: true });
    await expect(geri).toHaveCount(0);
    await hucre(page, ahmet, "Normal kazanç").fill("1000");
    await expect(geri).toBeVisible();
    // bankadan = 1000 + 1666,67 = 2666,67; net = 2666,67 + 1250 = 3916,67
    await expect(hucre(page, ahmet, "Net ödenen")).toHaveValue("3916,67");
    await expect(uyari).toHaveCount(0); // uyarı sunucuda, kayıttan sonra
    await kaydetHesapla(page).click();
    await expect(page.getByRole("status").filter({ hasText: "1 satır kaydedildi ve yeniden hesaplandı." })).toBeVisible();
    await expect(uyari).toBeVisible();
    await geri.click();
    await expect(hucre(page, ahmet, "Normal kazanç")).toHaveValue("25000");
    await kaydetHesapla(page).click();
    await expect(page.getByRole("status").filter({ hasText: "1 satır kaydedildi ve yeniden hesaplandı." })).toBeVisible();
    await expect(uyari).toHaveCount(0);
    await expect(geri).toHaveCount(0);
  });

  test("BRD-45 geçerli avans 2.500,50 → “Avans kaydedildi; …”; listede tutar ve toplam artar", async ({ page }) => {
    await loginAs(page, "admin");
    await page.goto("/bordrolar/avans");
    await expect(page.getByText(`1 kayıt · Toplam ${tl(1000)} ₺`, { exact: true })).toBeVisible();
    await page.getByLabel(/^Proje\*?$/).selectOption({ label: alfa.name });
    await pickSearchSelect(page, "Personel", mehmet);
    await page.getByLabel(/^Tutar\*?$/).fill("2.500,50");
    await page.getByLabel(/^Açıklama$/).fill("E2E avans");
    await page.getByRole("button", { name: "Avansı kaydet" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Avans kaydedildi; o ayın maaşından düşülecek." })).toBeVisible();
    await expect(page.getByText(`2 kayıt · Toplam ${tl(3500.5)} ₺`, { exact: true })).toBeVisible();
    const row = rowWith(page, mehmet, "E2E avans");
    await expect(row.getByText(`${tl(2500.5)} ₺`, { exact: true })).toBeVisible();
    await expect(row.getByText(periodLabel(buAy), { exact: true })).toBeVisible();
  });

  test("BRD-37 (BRD-34'ten sonra) “Onayla ve kilitle” → onay penceresi → “Onaylandı · …”; tablo salt okunur; müşteri görür", async ({ page }) => {
    await loginAs(page, "admin");
    await page.goto(maasUrl(gelecekAy));
    await page.getByRole("button", { name: "Onayla ve kilitle" }).click();
    const dlg = confirmDialog(page);
    await expect(dlg.getByRole("heading", { name: `${periodLabel(gelecekAy)} bordrosu onaylansın mı?` })).toBeVisible();
    await expect(dlg.getByText("3 personel", { exact: true })).toBeVisible();
    await dlg.getByRole("button", { name: "Onayla ve kilitle" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Bordro onaylandı ve kilitlendi. Site yönetimi bordroyu artık görebilir." })).toBeVisible();
    await expect(page.getByText(/^Onaylandı · /)).toBeVisible();
    await expect(page.getByText("Bu dönem kilitli; site yönetimi bordroyu görebilir. Düzeltme için “Kilidi aç”.", { exact: true })).toBeVisible();
    await expect(hucre(page, ahmet, "Gün")).toHaveCount(0);
    await expect(kaydetHesapla(page)).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Dönemi sil" })).toHaveCount(0);

    await logout(page);
    await loginAs(page, "musteri");
    await page.goto(maasUrl(gelecekAy));
    await expect(page.getByText(/^Onaylandı · /)).toBeVisible();
    await expect(page.getByText("Bu dönem kilitli.", { exact: true })).toBeVisible();
    await expect(rowWith(page, ahmet).getByText(tl(27916.67), { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Kilidi aç" })).toHaveCount(0);
  });

  test("BRD-39 (BRD-37'den sonra) payroll.manage'li merkez “Kilidi aç” → taslak şeridi geri gelir; müşteri artık göremez", async ({ page }) => {
    await loginAs(page, "admin");
    await page.goto(maasUrl(gelecekAy));
    await page.getByRole("button", { name: "Kilidi aç" }).click();
    const dlg = confirmDialog(page);
    await expect(dlg.getByRole("heading", { name: `${periodLabel(gelecekAy)} bordrosu kilidi açılsın mı?` })).toBeVisible();
    await dlg.getByRole("button", { name: "Kilidi aç" }).click();
    await expect(page.getByText("Taslak.", { exact: true })).toBeVisible();
    await expect(hucre(page, ahmet, "Gün")).toBeEditable();
    await expect(page.getByText(/^Onaylandı · /)).toHaveCount(0);

    await logout(page);
    await loginAs(page, "musteri");
    await page.goto(maasUrl(gelecekAy));
    await expect(page.getByText("Bu dönemin bordrosu henüz onaylanmadı. Merkez bordroyu hazırlayıp onayladığında burada görünür.", { exact: true })).toBeVisible();
  });

  test("BRD-41 (BRD-39'dan sonra) “Dönemi sil” → başlatılmamış görünümüne dönüş", async ({ page }) => {
    await loginAs(page, "admin");
    await page.goto(maasUrl(gelecekAy));
    await page.getByRole("button", { name: "Dönemi sil" }).click();
    const dlg = confirmDialog(page);
    await expect(dlg.getByRole("heading", { name: `${periodLabel(gelecekAy)} bordrosu silinsin mi?` })).toBeVisible();
    await dlg.getByRole("button", { name: "Dönemi sil" }).click();
    // “Dönem silindi.” iletisi araç çubuğuyla birlikte ekrandan kalkar; görünüm doğrulanır
    await expect(page.getByText("Bu ay için bordro henüz başlatılmamış.", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: `${periodLabel(gelecekAy)} bordrosunu başlat` })).toBeVisible();
    await expect(hucre(page, ahmet, "Gün")).toHaveCount(0);
  });

  test("BRD-51 “Tanımla” → net maaş boş → “Net maaş zorunlu”; 28.075,50 ile kaydet → satırda “28.075,50”", async ({ page }) => {
    await loginAs(page, "admin");
    await page.goto(`/bordrolar/ucretler?proje=${alfa.id}`);
    await rowWith(page, zeynep).getByRole("button", { name: "Tanımla" }).click();
    await expect(page.getByText(`${zeynep} · ücret tanımı (hepsi net, aylık). Bordro formülleri bu değerleri kullanır.`, { exact: true })).toBeVisible();
    const kaydet = page.getByRole("button", { name: "Kaydet", exact: true });
    await kaydet.click();
    await expect(page.getByRole("alert").filter({ hasText: "Net maaş zorunlu" })).toBeVisible();
    await page.getByLabel(/^Net maaş \(aylık\)\*?$/).fill("28.075,50");
    await kaydet.click();
    // kayıttan sonra satır yeniden çizilir (form kapanır)
    await expect(rowWith(page, zeynep).getByText(tl(28075.5), { exact: true })).toBeVisible();
    await expect(rowWith(page, zeynep).getByRole("button", { name: "Düzenle" })).toBeVisible();
    await expect(rowWith(page, zeynep).getByText("Ücret tanımı yok", { exact: true })).toHaveCount(0);
  });

  test("BRD-53 payroll.manage'siz merkez → /bordrolar/sablon 404", async ({ page }) => {
    // yetkisiz: requirePayrollAccess kapısında 404
    await loginAs(page, "kisitli");
    await page.goto("/bordrolar/sablon");
    await expectNotFound(page);
    await logout(page);
    // yalnız payroll.run: maaş bordrosu açılır, şablon yine 404
    await grantKisitli(page, [PERM_RUN]);
    await loginAs(page, "kisitli");
    await page.goto("/bordrolar/sablon");
    await expectNotFound(page);
    await page.goto(maasUrl(gelecekAy));
    await expect(page.getByText("Bu ay için bordro henüz başlatılmamış.", { exact: true })).toBeVisible();
  });
});
