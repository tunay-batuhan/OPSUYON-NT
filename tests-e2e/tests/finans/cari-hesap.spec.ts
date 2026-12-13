/**
 * Cari Hesap (/cari-hesap): firma özeti, firma hareketleri, ekstre PDF'i, hareket dosyaları.
 * Kaynak: src/app/(app)/cari-hesap/{page,ledger-file,layout}.tsx, src/app/api/ledger/**, src/app/actions/firm-ledger.ts.
 * Sıra: önce salt okunur testler, sonra veri değiştirenler (her biri gerekiyorsa reseed() ile başlar).
 */
import type { Locator, Page } from "@playwright/test";
import { expect, freshData, fx, loginAs, logout, reseed, test } from "../../lib/harness";
import { query } from "../../lib/db.mjs";
import {
  PERM, bigFile, bodyRows, cardTitle, cellOf, columnTexts, confirmDialog, dispositionOf, esc, expectNotFound, expectPath,
  expectPdf, expectTabs, filterButton, filterField, files, grantKisitli, hrefOf, money, pagingText, pickCombo,
  pickSearchSelect, rowWith, seedLedger, setModule, stat, statusOf,
} from "./_helpers";

freshData();

// ---------------------------------------------------------------- yerel yardımcılar
type Entry = (typeof seedLedger)[keyof typeof seedLedger];
const org = (k: keyof typeof fx.organizations) => fx.organizations[k];
const today = () => fx.trToday();
const day = (days: number) => fx.fmtDate(fx.addDays(days));
const kindLabel = (e: Entry) => (e.kind === "fatura" ? "Fatura" : "Tahsilat");
/** Satır etiketi (dosya düğmelerinin adı ve "Kaldır" penceresinin maddesi): "Fatura 01.11.2026 · ₺10.000,00" */
const rowLabel = (e: Entry) => `${kindLabel(e)} ${day(e.days)} · ${money(e.amount)}`;
/** Tahsilat tutarı ekranda başta "−" (U+2212) ile yazılır. */
const MINUS = "−";
const firmUrl = (k: keyof typeof fx.organizations, extra = "") => `/cari-hesap?firma=${org(k).id}${extra}`;
const table = (page: Page) => page.getByRole("table");
const movementRow = (page: Page, e: Entry) => rowWith(table(page), day(e.days), e.description);
const alertWith = (scope: Page | Locator, msg: string) => scope.getByRole("alert").filter({ hasText: new RegExp(`^\\s*${esc(msg)}\\s*$`) });
const L = seedLedger;

/** Firma özeti tablosunda, hareketi olan firmalar (seed): toplamlar fx.firmLedger'dan. */
const withEntries = (Object.keys(fx.firmLedger) as (keyof typeof fx.firmLedger)[]).filter((k) => fx.firmLedger[k].entries > 0);
const totals = withEntries.reduce(
  (a, k) => ({ inv: a.inv + fx.firmLedger[k].invoiced, col: a.col + fx.firmLedger[k].collected, bal: a.bal + fx.firmLedger[k].balance, n: a.n + fx.firmLedger[k].entries }),
  { inv: 0, col: 0, bal: 0, n: 0 },
);
const hint = (b: number) => (b > 0 ? "Firma borçlu" : b < 0 ? "Firma alacaklı" : "Hesap kapalı");

/** Satırdaki dosya düğmesine tıklayıp dosya seçici ile dosya verir. */
async function chooseFile(page: Page, button: Locator, file: string | { name: string; mimeType: string; buffer: Buffer }) {
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), button.click()]);
  await chooser.setFiles(file);
}

// =================================================================== salt okunur
test.describe("salt okunur", () => {
  test("CAR-2 ledger.read + finance.manage: sekmeler Cari Hesap / Fatura girişi / Tahsilat girişi", async ({ page }) => {
    await loginAs(page, "admin");
    await page.goto("/cari-hesap");
    await expect(page.getByRole("heading", { level: 1, name: "Cari Hesap", exact: true })).toBeVisible();
    await expect(
      page.getByText("Firma bazında faturalar, tahsilatlar ve bakiye (tüm faturalar − tüm tahsilatlar). Ekli dosyaları görüntüleyin, Rapor al ile ekstre PDF alın.", { exact: true }),
    ).toBeVisible();
    await expectTabs(page, ["Cari Hesap", "Fatura girişi", "Tahsilat girişi"]);
  });

  test("CAR-6 CAR-7 firma özeti: satırlar, Toplam satırı ve sayaçlar", async ({ page }) => {
    await loginAs(page, "admin");
    await page.goto("/cari-hesap");
    await expect(cardTitle(page, "Firma bazında cari")).toBeVisible();
    await expect(page.getByText("Bakiye = tüm faturalar − tüm tahsilatlar. Hareketleri görmek için firmaya tıklayın.", { exact: true })).toBeVisible();
    const t = table(page);
    await expect(bodyRows(t)).toHaveCount(withEntries.length + 1); // + Toplam satırı

    // CAR-6: borçlu (Anadolu) ve alacaklı (Boğaziçi) firma. Renk (kırmızı/yeşil) erişilebilir ağaçta yok; metin ipucu denetlenir.
    for (const k of ["anadolu", "bogazici"] as const) {
      const f = fx.firmLedger[k];
      const row = rowWith(t, org(k).name);
      await expect(await cellOf(t, row, "Hareket")).toHaveText(String(f.entries));
      await expect(await cellOf(t, row, "Toplam fatura")).toHaveText(money(f.invoiced));
      await expect(await cellOf(t, row, "Toplam tahsilat")).toHaveText(money(f.collected));
      const bal = await cellOf(t, row, "Bakiye");
      await expect(bal).toContainText(money(f.balance));
      await expect(bal).toContainText(hint(f.balance));
    }
    // son hareket tarihi firma adının altında
    await expect(rowWith(t, org("anadolu").name)).toContainText(`Son hareket: ${day(L.anadoluTahsilat.days)}`);

    // CAR-7: faturası ve tahsilatı eşit firma
    const closed = rowWith(t, org("camlica").name);
    await expect(await cellOf(t, closed, "Bakiye")).toContainText(money(0));
    await expect(await cellOf(t, closed, "Bakiye")).toContainText("Hesap kapalı");

    // Toplam satırı (son satır)
    const total = bodyRows(t).last();
    await expect(total.getByRole("cell").nth(0)).toHaveText("Toplam");
    await expect(total.getByRole("cell").nth(1)).toHaveText(String(totals.n));
    await expect(total.getByRole("cell").nth(2)).toHaveText(money(totals.inv));
    await expect(total.getByRole("cell").nth(3)).toHaveText(money(totals.col));
    await expect(total.getByRole("cell").nth(4)).toHaveText(money(totals.bal));

    // sayaçlar
    await expect(stat(page, "Toplam fatura", money(totals.inv), `${withEntries.length} firma`)).toBeVisible();
    await expect(stat(page, "Toplam tahsilat", money(totals.col))).toBeVisible();
    await expect(stat(page, "Genel bakiye", money(totals.bal), hint(totals.bal))).toBeVisible();
  });

  test("CAR-8 CAR-9 Firma kutusu: yazıp seçince firma sayfası açılır; arşivli ama hareketi olan firma listede", async ({ page }) => {
    await loginAs(page, "admin");
    await page.goto("/cari-hesap");
    // CAR-9: liste aktif firmalar + hareketi olan (askıda / arşivde) firmalar
    const box = page.getByRole("combobox", { name: "Firma", exact: true });
    await box.click();
    const list = page.getByRole("listbox", { name: "Seçenekler" });
    await expect(list.getByRole("option", { name: "Tüm firmalar", exact: true })).toBeVisible();
    for (const k of ["anadolu", "bogazici", "camlica", "ege", "firat"] as const) {
      await expect(list.getByRole("option", { name: org(k).name, exact: true })).toBeVisible();
    }
    await page.keyboard.press("Escape");

    // CAR-8: "Filtrele"ye basmadan seçimle gider
    await pickCombo(page, "Firma", org("anadolu").name.slice(0, 4).toLocaleLowerCase("tr"), org("anadolu").name);
    await expect(page).toHaveURL((u) => u.pathname === "/cari-hesap" && u.searchParams.get("firma") === org("anadolu").id);
    await expect(cardTitle(page, `${org("anadolu").name} — hareketler`)).toBeVisible();
  });

  test("CAR-10 firma hareketleri en yeni üstte; yürüyen bakiye kronolojik; tahsilat − ile", async ({ page }) => {
    await loginAs(page, "admin");
    await page.goto(firmUrl("anadolu"));
    await expect(cardTitle(page, `${org("anadolu").name} — hareketler`)).toBeVisible();
    await expect(
      page.getByText(`${fx.firmLedger.anadolu.entries} kayıt · en yeni üstte (sıralamak için Tarih başlığına tıklayın) · Bakiye sütunu o hareketten sonraki bakiyedir`, { exact: true }),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: "Tüm firmalar" })).toHaveAttribute("href", "/cari-hesap");
    const t = table(page);
    await expect(bodyRows(t)).toHaveCount(3);
    // en yeni üstte: tahsilat (−23), fatura (−28), fatura (−32)
    expect(await columnTexts(t, "Tarih")).toEqual([day(L.anadoluTahsilat.days), day(L.anadoluFatura2.days), day(L.anadoluFatura1.days)]);
    expect(await columnTexts(t, "Saat")).toEqual([L.anadoluTahsilat.time, L.anadoluFatura2.time, L.anadoluFatura1.time]);
    expect(await columnTexts(t, "Tür")).toEqual(["Tahsilat", "Fatura", "Fatura"]);
    expect(await columnTexts(t, "Açıklama")).toEqual([L.anadoluTahsilat.description, L.anadoluFatura2.description, L.anadoluFatura1.description]);
    expect(await columnTexts(t, "Tutar")).toEqual([`${MINUS}${money(12000)}`, money(5000), money(10000)]);
    // bakiye: 10.000 → 15.000 → 3.000 (kronolojik)
    expect(await columnTexts(t, "Bakiye")).toEqual([money(3000), money(15000), money(10000)]);
    // dosyalı satırda İndir + Görüntüle
    const withFile = movementRow(page, L.anadoluFatura1);
    await expect(withFile.getByRole("link", { name: "İndir", exact: true })).toHaveAttribute("href", `/api/ledger/files/${L.anadoluFatura1.id}`);
    await expect(withFile.getByRole("button", { name: `Fatura · ${day(L.anadoluFatura1.days)} · ${L.anadoluFatura1.file} — görüntüle` })).toBeVisible();
    // sayaçlar firma geneli
    const f = fx.firmLedger.anadolu;
    await expect(stat(page, "Toplam fatura", money(f.invoiced), `${f.entries} hareket`)).toBeVisible();
    await expect(stat(page, "Toplam tahsilat", money(f.collected))).toBeVisible();
    await expect(stat(page, "Bakiye", money(f.balance), `${hint(f.balance)} · faturalar − tahsilatlar`)).toBeVisible();
  });

  test("CAR-11 Tarih başlığı sıralamayı çevirir; bakiye değerleri değişmez", async ({ page }) => {
    await loginAs(page, "admin");
    await page.goto(firmUrl("anadolu"));
    const t = table(page);
    await page.getByRole("link", { name: "Tarih — en yeniden eskiye sıralı; en eski üstte sırala", exact: true }).click();
    await expect(page).toHaveURL((u) => u.searchParams.get("sira") === "eski" && u.searchParams.get("firma") === org("anadolu").id);
    await expect(page.getByRole("link", { name: "Tarih — en eskiden yeniye sıralı; en yeni üstte sırala", exact: true })).toBeVisible();
    await expect(page.getByText(/· en eski üstte \(sıralamak için Tarih başlığına tıklayın\)/)).toBeVisible();
    expect(await columnTexts(t, "Tarih")).toEqual([day(L.anadoluFatura1.days), day(L.anadoluFatura2.days), day(L.anadoluTahsilat.days)]);
    expect(await columnTexts(t, "Bakiye")).toEqual([money(10000), money(15000), money(3000)]);
    await page.getByRole("link", { name: "Tarih — en eskiden yeniye sıralı; en yeni üstte sırala", exact: true }).click();
    await expect(page).toHaveURL((u) => u.pathname === "/cari-hesap" && !u.searchParams.has("sira") && u.searchParams.get("firma") === org("anadolu").id);
  });

  test("CAR-12 CAR-16 ?tur= yalnız o türü listeler; bakiye ve sayaçlar firma geneli kalır", async ({ page }) => {
    await loginAs(page, "admin");
    await page.goto(firmUrl("anadolu", "&tur=tahsilat"));
    const t = table(page);
    await expect(bodyRows(t)).toHaveCount(1);
    expect(await columnTexts(t, "Tür")).toEqual(["Tahsilat"]);
    expect(await columnTexts(t, "Bakiye")).toEqual([money(3000)]);
    await expect(page.getByRole("link", { name: "Süzgeçleri temizle", exact: true })).toBeVisible();

    // CAR-16: ?tur=fatura iken "Toplam tahsilat" yine firma geneli
    await page.goto(firmUrl("anadolu", "&tur=fatura"));
    await expect(bodyRows(t)).toHaveCount(2);
    await expect(stat(page, "Toplam tahsilat", money(fx.firmLedger.anadolu.collected))).toBeVisible();
    await expect(stat(page, "Toplam fatura", money(fx.firmLedger.anadolu.invoiced), `${fx.firmLedger.anadolu.entries} hareket`)).toBeVisible();
  });

  test("CAR-13 CAR-14 tarih süzgeci; biçim dışı tarih yok sayılır; sonuç yoksa boş durum", async ({ page }) => {
    await loginAs(page, "admin");
    const t = table(page);
    // 2. faturadan bir gün öncesi → bugün: 2. fatura ve tahsilat
    await page.goto(firmUrl("anadolu", `&bas=${fx.addDays(L.anadoluFatura2.days - 1)}&bit=${today()}`));
    expect(await columnTexts(t, "Tarih")).toEqual([day(L.anadoluTahsilat.days), day(L.anadoluFatura2.days)]);
    // ekranda bakiye firma geneli: 3.000 ve 15.000
    expect(await columnTexts(t, "Bakiye")).toEqual([money(3000), money(15000)]);

    // biçim dışı (GG.AA.YYYY) → süzgeç yok
    await page.goto(firmUrl("anadolu", `&bas=${day(L.anadoluFatura2.days - 1)}`));
    await expect(bodyRows(t)).toHaveCount(3);
    await expect(page.getByRole("link", { name: "Süzgeçleri temizle", exact: true })).toHaveCount(0);

    // CAR-14: sonuç yok → "Süzgeçlere uyan hareket yok" (açıklamasız)
    await page.goto(firmUrl("anadolu", `&bas=${fx.addDays(-5)}&bit=${today()}`));
    await expect(page.getByText("Süzgeçlere uyan hareket yok", { exact: true })).toBeVisible();
    await expect(page.getByText("“Fatura girişi” ve “Tahsilat girişi” sekmelerinden kayıt ekleyin.", { exact: true })).toHaveCount(0);
    await expect(page.getByRole("table")).toHaveCount(0);
  });

  test("CAR-30 hareketsiz aktif firma: sıfır sayaçlar, boş liste, tarih kutusu bugün", async ({ page }) => {
    await loginAs(page, "admin");
    await page.goto(firmUrl("firat"));
    await expect(stat(page, "Toplam fatura", money(0), "0 hareket")).toBeVisible();
    await expect(stat(page, "Toplam tahsilat", money(0))).toBeVisible();
    await expect(stat(page, "Bakiye", money(0), "Hesap kapalı · faturalar − tahsilatlar")).toBeVisible();
    await expect(page.getByText("Henüz cari hareket yok", { exact: true })).toBeVisible();
    await expect(page.getByText("“Fatura girişi” ve “Tahsilat girişi” sekmelerinden kayıt ekleyin.", { exact: true })).toBeVisible();
    // tarih aralığı kutusu (adı yok; görünen metni bugün–bugün → tek gün)
    await expect(page.getByRole("button", { name: fx.fmtDate(today()), exact: true })).toBeVisible();
  });

  test("CAR-31 Tür seçip Filtrele: varsayılan tarih aralığı da adrese yazılır; Süzgeçleri temizle firmaya döner", async ({ page }) => {
    await loginAs(page, "admin");
    await page.goto(firmUrl("anadolu"));
    await filterField(page, "Tür").selectOption({ label: "Fatura" });
    await filterButton(page).click();
    await expect(page).toHaveURL(
      (u) =>
        u.searchParams.get("firma") === org("anadolu").id &&
        u.searchParams.get("tur") === "fatura" &&
        u.searchParams.get("bas") === fx.addDays(L.anadoluFatura1.days) &&
        u.searchParams.get("bit") === today(),
    );
    const clear = page.getByRole("link", { name: "Süzgeçleri temizle", exact: true });
    await expect(clear).toBeVisible();
    await clear.click();
    await expectPath(page, "/cari-hesap", `?firma=${org("anadolu").id}`);
  });

  test("CAR-17 CAR-18 CAR-19 CAR-20 Rapor al / Görüntüle: ekstre PDF'i (adres, dosya adı, indirme/satır içi)", async ({ page }) => {
    // Not: PDF metni (Dönem faturaları, dönem içi bakiye 0'dan başlar, "Tür: Yalnızca faturalar…") bu araçla okunamaz;
    // HTTP yanıtı (durum, tür, dosya adı, sayfa) ve ekrandaki bağlantı adresi denetlenir.
    await loginAs(page, "admin");
    const first = fx.addDays(L.anadoluFatura1.days);

    // CAR-17: süzgeçsiz
    await page.goto(firmUrl("anadolu"));
    const report = page.getByRole("link", { name: "Rapor al", exact: true });
    expect(await hrefOf(report)).toBe(`/api/ledger/statement?firma=${org("anadolu").id}`);
    await expectPdf(page.request, await hrefOf(report), { filename: `cari-ekstre-${first}_${today()}.pdf` });
    expect(await dispositionOf(page.request, await hrefOf(report))).toBe("attachment");

    // CAR-18: başlangıç tarihli ekstre; ekranda aynı satırların bakiyesi firma geneli (15.000 ve 3.000)
    const bas = fx.addDays(L.anadoluFatura2.days - 1);
    await page.goto(firmUrl("anadolu", `&bas=${bas}`));
    expect(await columnTexts(table(page), "Bakiye")).toEqual([money(3000), money(15000)]);
    expect(await hrefOf(report)).toBe(`/api/ledger/statement?firma=${org("anadolu").id}&bas=${bas}`);
    await expectPdf(page.request, await hrefOf(report), { filename: `cari-ekstre-${bas}_${today()}.pdf` });

    // CAR-19: tür süzgeci ekstre adresine taşınır
    await page.goto(firmUrl("anadolu", "&tur=fatura"));
    expect(await hrefOf(report)).toBe(`/api/ledger/statement?firma=${org("anadolu").id}&tur=fatura`);
    await expectPdf(page.request, await hrefOf(report), { filename: `cari-ekstre-${first}_${today()}.pdf` });

    // CAR-20: Görüntüle → yeni sekmede satır içi
    await page.goto(firmUrl("anadolu"));
    const view = page.getByRole("link", { name: "Görüntüle", exact: true });
    expect(await hrefOf(view)).toBe(`/api/ledger/statement?firma=${org("anadolu").id}&goster=1`);
    await expect(view).toHaveAttribute("target", "_blank");
    expect(await dispositionOf(page.request, await hrefOf(view))).toBe("inline");
    await expectPdf(page.request, await hrefOf(view), { filename: `cari-ekstre-${first}_${today()}.pdf` });
  });

  test("CAR-22 merkez ekstre: firma UUID değilse 400 'Geçersiz istek'", async ({ page }) => {
    await loginAs(page, "admin");
    const res = await page.request.get("/api/ledger/statement?firma=abc", { maxRedirects: 0 });
    expect(res.status()).toBe(400);
    expect(await res.text()).toBe("Geçersiz istek");
  });

  test("CAR-29 hareket dosyası: dosyasız kayıt 404, dosyalı kayıt imzalı adrese yönlenir", async ({ page }) => {
    await loginAs(page, "admin");
    expect(await statusOf(page.request, `/api/ledger/files/${L.anadoluFatura2.id}`)).toBe(404);
    expect(await statusOf(page.request, `/api/ledger/files/${L.anadoluFatura1.id}`)).toBe(307);
  });

  test("CAR-23 CAR-21 CAR-29 müşteri: kendi firmasının hareketleri, salt okunur; ekstre yalnız kendi firması", async ({ page }) => {
    await loginAs(page, "musteri");
    await page.goto("/cari-hesap");
    await expect(cardTitle(page, "Cari hareketler")).toBeVisible();
    await expect(page.getByRole("combobox", { name: "Firma", exact: true })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Tüm firmalar" })).toHaveCount(0);
    await expectTabs(page, null);
    const t = table(page);
    await expect(bodyRows(t)).toHaveCount(fx.firmLedger.anadolu.entries);
    await expect(t.getByRole("button", { name: /— dosya ekle$/ })).toHaveCount(0);
    await expect(t.getByRole("button", { name: /— sil$/ })).toHaveCount(0);
    await expect(await cellOf(t, movementRow(page, L.anadoluFatura2), "Dosya")).toHaveText("—");
    await expect(movementRow(page, L.anadoluFatura1).getByRole("link", { name: "İndir", exact: true })).toBeVisible();

    // CAR-21: başka firmanın ekstresi 404; parametresiz → kendi firması
    expect(await statusOf(page.request, `/api/ledger/statement?firma=${org("bogazici").id}`)).toBe(404);
    await expectPdf(page.request, "/api/ledger/statement", { filename: `cari-ekstre-${fx.addDays(L.anadoluFatura1.days)}_${today()}.pdf` });
    expect(await hrefOf(page.getByRole("link", { name: "Rapor al", exact: true }))).toBe(`/api/ledger/statement?firma=${org("anadolu").id}`);

    // CAR-29: başka firmanın kaydı (müşteri, RLS) → 404; kendi dosyalı kaydı → yönlendirme
    // (seed'de başka firmanın dosyalı kaydı yok; dosyasız kayıt da 404 verdiği için yalnızca durum denetlenir)
    expect(await statusOf(page.request, `/api/ledger/files/${L.bogaziciFatura.id}`)).toBe(404);
    expect(await statusOf(page.request, `/api/ledger/files/${L.anadoluFatura1.id}`)).toBe(307);
  });

  test("CAR-3 CAR-22 ledger.read'siz merkez: /cari-hesap 404, ekstre 404; ledger.read'siz müşteri 404", async ({ page }) => {
    await loginAs(page, "kisitli");
    await page.goto("/cari-hesap");
    await expectNotFound(page);
    expect(await statusOf(page.request, `/api/ledger/statement?firma=${org("anadolu").id}`)).toBe(404);
    await logout(page);
    await loginAs(page, "musteriDar");
    await page.goto("/cari-hesap");
    await expectNotFound(page);
  });

  test("CAR-1 ledger.read'li, finance.manage'siz merkez: genel özet; dosya ve silme düğmeleri yok; sekme çubuğu yok", async ({ page }) => {
    await grantKisitli(page, [PERM.ledgerRead]);
    try {
      await loginAs(page, "kisitli");
      await page.goto("/cari-hesap");
      await expect(cardTitle(page, "Firma bazında cari")).toBeVisible();
      await expectTabs(page, null);
      await page.goto(firmUrl("anadolu"));
      const t = table(page);
      await expect(bodyRows(t)).toHaveCount(3);
      await expect(t.getByRole("button", { name: /— dosya ekle$/ })).toHaveCount(0);
      await expect(t.getByRole("button", { name: /— sil$/ })).toHaveCount(0);
      await expect(movementRow(page, L.anadoluFatura1).getByRole("link", { name: "İndir", exact: true })).toBeVisible();
      await expect(await cellOf(t, movementRow(page, L.anadoluFatura2), "Dosya")).toHaveText("—");
    } finally {
      reseed();
    }
  });
});

// =================================================================== veri değiştiren
test.describe("dosya işlemleri ve silme", () => {
  test("CAR-24 CAR-25 Dosya ekle: hatalı dosyalar satırda uyarı verir; PDF yüklenince İndir / Görüntüle / değiştir / kaldır", async ({ page }, testInfo) => {
    reseed();
    await loginAs(page, "admin");
    await page.goto(firmUrl("anadolu"));
    const e = L.anadoluFatura2;
    const row = movementRow(page, e);
    const add = row.getByRole("button", { name: `${rowLabel(e)} — dosya ekle`, exact: true });
    await expect(add).toHaveAttribute("title", "PDF ya da görsel ekle (en fazla 50 MB)");

    // CAR-25: uzantı, boyut, boş dosya (tarayıcıda denetlenir, yükleme yapılmaz)
    await chooseFile(page, add, files.docx());
    await expect(alertWith(row, "Yalnızca PDF ya da görsel (JPG, PNG, WEBP, GIF) yüklenebilir")).toBeVisible();
    await chooseFile(page, add, bigFile(testInfo, "buyuk.pdf", 60));
    await expect(alertWith(row, "Dosya 50 MB'tan büyük olamaz")).toBeVisible();
    await chooseFile(page, add, files.empty());
    await expect(alertWith(row, "Dosya boş")).toBeVisible();

    // CAR-24: geçerli PDF
    await chooseFile(page, add, files.pdf("ek-fatura.pdf"));
    // yükleme + sunucu eylemi + sayfa yenilemesi test veritabanında 5 sn'yi aşabiliyor
    await expect(row.getByRole("link", { name: "İndir", exact: true })).toHaveAttribute("href", `/api/ledger/files/${e.id}`, { timeout: 20_000 });
    await expect(row.getByRole("button", { name: `Fatura · ${day(e.days)} · ek-fatura.pdf — görüntüle`, exact: true })).toBeVisible();
    await expect(row.getByRole("button", { name: `${rowLabel(e)} — dosyayı değiştir`, exact: true })).toBeVisible();
    await expect(row.getByRole("button", { name: `${rowLabel(e)} — dosyayı kaldır`, exact: true })).toBeVisible();
    expect(await statusOf(page.request, `/api/ledger/files/${e.id}`)).toBe(307);
  });

  test("CAR-26 CAR-27 dosyayı değiştir (görsel) ve kaldır; tahsilatta pencere 'Dekont dosyası'", async ({ page }) => {
    reseed();
    await loginAs(page, "admin");
    await page.goto(firmUrl("anadolu"));
    const e = L.anadoluFatura1;
    const row = movementRow(page, e);

    // CAR-26: görselle değiştir → Görüntüle yeni dosyayı (sığdırılmış görsel sayfası) gösterir
    await chooseFile(page, row.getByRole("button", { name: `${rowLabel(e)} — dosyayı değiştir`, exact: true }), files.png("yeni-fatura.png"));
    const viewBtn = row.getByRole("button", { name: `Fatura · ${day(e.days)} · yeni-fatura.png — görüntüle`, exact: true });
    await expect(viewBtn).toBeVisible();
    await viewBtn.click();
    await expect(page.getByRole("button", { name: "Görüntüleyiciyi kapat", exact: true })).toBeVisible();
    const view = await page.request.get(`/api/ledger/files/${e.id}/view`);
    expect(view.status()).toBe(200);
    expect(view.headers()["content-type"]).toContain("text/html");
    expect(await view.text()).toContain('alt="yeni-fatura.png"');

    // CAR-27: kaldır → onay penceresi → dosya sütunu "Dosya ekle"ye döner; tutar ve bakiye değişmez
    await row.getByRole("button", { name: `${rowLabel(e)} — dosyayı kaldır`, exact: true }).click();
    const dlg = confirmDialog(page);
    await expect(dlg.getByRole("heading", { name: "Fatura dosyası kaldırılsın mı?", exact: true })).toBeVisible();
    await expect(dlg.getByText("Yalnızca dosya kalıcı olarak silinir; kayıt ve tutar değişmez.", { exact: true })).toBeVisible();
    await expect(dlg.getByText(rowLabel(e), { exact: true })).toBeVisible();
    await dlg.getByRole("button", { name: "Kaldır", exact: true }).click();
    await expect(row.getByRole("button", { name: `${rowLabel(e)} — dosya ekle`, exact: true })).toBeVisible();
    await expect(await cellOf(table(page), row, "Tutar")).toHaveText(money(e.amount));
    await expect(await cellOf(table(page), row, "Bakiye")).toHaveText(money(10000));
    await expect(stat(page, "Bakiye", money(fx.firmLedger.anadolu.balance), `${hint(fx.firmLedger.anadolu.balance)} · faturalar − tahsilatlar`)).toBeVisible();

    // tahsilat: dosya ekle, sonra kaldır penceresi "Dekont dosyası kaldırılsın mı?"
    const c = L.anadoluTahsilat;
    const crow = movementRow(page, c);
    await chooseFile(page, crow.getByRole("button", { name: `${rowLabel(c)} — dosya ekle`, exact: true }), files.pdf("dekont.pdf"));
    await crow.getByRole("button", { name: `${rowLabel(c)} — dosyayı kaldır`, exact: true }).click();
    await expect(dlg.getByRole("heading", { name: "Dekont dosyası kaldırılsın mı?", exact: true })).toBeVisible();
    await dlg.getByRole("button", { name: "Vazgeç", exact: true }).click();
    await expect(crow.getByRole("link", { name: "İndir", exact: true })).toBeVisible();
  });

  test("CAR-28 dosyalı faturayı sil: pencere metni ve maddeler; satır kalkar, bakiye azalır", async ({ page }) => {
    reseed();
    await loginAs(page, "admin");
    await page.goto(firmUrl("anadolu"));
    const e = L.anadoluFatura1;
    const row = movementRow(page, e);
    await row.getByRole("button", { name: `Fatura ${day(e.days)} — sil`, exact: true }).click();
    const dlg = confirmDialog(page);
    await expect(dlg.getByRole("heading", { name: "Fatura kaydı silinsin mi?", exact: true })).toBeVisible();
    await expect(
      dlg.getByText(`Kayıt ve ekli dosyası kalıcı olarak silinir; ${org("anadolu").name} bakiyesi buna göre değişir. Bu işlem geri alınamaz.`, { exact: true }),
    ).toBeVisible();
    await expect(dlg.getByText(`${day(e.days)} ${e.time} · ${money(e.amount)} · ${e.description}`, { exact: true })).toBeVisible();
    await expect(dlg.getByText(`Dosya: ${e.file}`, { exact: true })).toBeVisible();
    // Vazgeç → değişiklik yok
    await dlg.getByRole("button", { name: "Vazgeç", exact: true }).click();
    await expect(bodyRows(table(page))).toHaveCount(3);
    // Sil
    await row.getByRole("button", { name: `Fatura ${day(e.days)} — sil`, exact: true }).click();
    await dlg.getByRole("button", { name: "Sil", exact: true }).click();
    // Silme sürerken tablo bir an boşalabiliyor (row sayısı 0 olur ama işlem bitmemiştir): asıl bekleme 2 satırda.
    // Sunucu eylemi + sayfa yenilemesi test veritabanında 5 sn'yi aşabiliyor.
    await expect(bodyRows(table(page))).toHaveCount(2, { timeout: 20_000 });
    await expect(row).toHaveCount(0);
    const bal = fx.firmLedger.anadolu.balance - e.amount; // 3.000 − 10.000 = −7.000
    await expect(stat(page, "Bakiye", money(bal), `${hint(bal)} · faturalar − tahsilatlar`)).toBeVisible();
  });

  test("CAR-15 10'dan fazla hareket sayfalanır; sıralama değişince 1. sayfaya döner", async ({ page }) => {
    // Envanter 25 hareket/3 sayfa der; aynı davranış 11 hareket/2 sayfa ile denetlenir (8 fatura arayüzden eklenir).
    test.setTimeout(240_000);
    reseed();
    await loginAs(page, "admin");
    const add = 8;
    for (let i = 0; i < add; i++) {
      await page.goto("/cari-hesap/fatura-ekle");
      await pickSearchSelect(page, "Firma", org("anadolu").name);
      await page.getByLabel(/^Genel toplam/).fill(String(100 + i));
      await page.getByRole("button", { name: "Faturayı kaydet", exact: true }).click();
      await expect(page.getByText(`${org("anadolu").name}: fatura kaydedildi (${money(100 + i)}).`, { exact: true })).toBeVisible();
    }
    const total = fx.firmLedger.anadolu.entries + add;
    await page.goto(firmUrl("anadolu"));
    await expect(bodyRows(table(page))).toHaveCount(10);
    await expect(pagingText(page, 1, 10, total)).toBeVisible();
    await page.getByRole("navigation", { name: "Sayfalama" }).getByRole("link", { name: "2", exact: true }).click();
    await expect(pagingText(page, 11, total, total)).toBeVisible();
    await expect(bodyRows(table(page))).toHaveCount(total - 10);
    await page.getByRole("link", { name: "Tarih — en yeniden eskiye sıralı; en eski üstte sırala", exact: true }).click();
    await expect(page).toHaveURL((u) => u.searchParams.get("sira") === "eski" && !u.searchParams.has("sayfa"));
    await expect(pagingText(page, 1, 10, total)).toBeVisible();
  });

  test("CAR-3 cari_hesap modülü kapalıyken müşteri → 404", async ({ page }) => {
    await loginAs(page, "admin");
    await setModule(page, "Cari Hesap", false);
    try {
      await logout(page);
      await loginAs(page, "musteri");
      await page.goto("/cari-hesap");
      await expectNotFound(page);
      expect(await statusOf(page.request, "/api/ledger/statement")).toBe(404);
    } finally {
      reseed();
    }
  });

  test("CAR-5 hiç hareket yokken: sayaç yok, 'Henüz cari hareket yok' (yönetici ve salt okuyan açıklamaları)", async ({ page }) => {
    test.setTimeout(180_000);
    reseed();
    await loginAs(page, "admin");
    // tüm hareketler arayüzden silinir
    for (const e of Object.values(L)) {
      await page.goto(firmUrl(e.org as keyof typeof fx.organizations));
      await movementRow(page, e).getByRole("button", { name: `${kindLabel(e)} ${day(e.days)} — sil`, exact: true }).click();
      await confirmDialog(page).getByRole("button", { name: "Sil", exact: true }).click();
      await expect(movementRow(page, e)).toHaveCount(0);
    }
    // satır ekrandan, silme veritabanına yazılmadan kalkabiliyor: son silme işlenmeden özete gidilirse Ege görünür kalırdı
    await expect.poll(async () => (await query("select count(*)::int as n from public.firm_ledger_entries"))[0].n, { timeout: 15_000 }).toBe(0);
    await page.goto("/cari-hesap");
    await expect(page.getByText("Henüz cari hareket yok", { exact: true })).toBeVisible();
    await expect(page.getByText("“Fatura girişi” ve “Tahsilat girişi” sekmelerinden kayıt ekleyin.", { exact: true })).toBeVisible();
    await expect(page.getByText("Genel bakiye", { exact: true })).toHaveCount(0);
    await expect(page.getByText("Toplam tahsilat", { exact: true })).toHaveCount(0);
    await logout(page);

    await grantKisitli(page, [PERM.ledgerRead]);
    try {
      await loginAs(page, "kisitli");
      await page.goto("/cari-hesap");
      await expect(page.getByText("Henüz cari hareket yok", { exact: true })).toBeVisible();
      await expect(page.getByText("Fatura veya tahsilat girildiğinde burada görünür.", { exact: true })).toBeVisible();
    } finally {
      reseed();
    }
  });
});
