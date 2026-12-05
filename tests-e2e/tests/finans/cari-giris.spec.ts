/**
 * Cari Hesap → Fatura girişi / Tahsilat girişi (/cari-hesap/fatura-ekle, /cari-hesap/tahsilat-ekle)
 * ve kaldırılan /cari-hesap/faturalar yönlendirmesi.
 * Kaynak: src/app/(app)/cari-hesap/{entry-page,entry-form,ledger-file}.tsx, src/lib/schemas-ledger.ts,
 * src/app/actions/firm-ledger.ts (createFirmLedgerEntry).
 */
import type { Locator, Page } from "@playwright/test";
import { expect, freshData, fx, loginAs, reseed, test } from "../../lib/harness";
import { bodyRows, cardTitle, esc, expectNotFound, expectPath, expectYetkiYok, files, money, rowWith, stat } from "./_helpers";

freshData();

// ---------------------------------------------------------------- yerel yardımcılar
const org = (k: keyof typeof fx.organizations) => fx.organizations[k];
const MINUS = "−";
const alertWith = (scope: Page | Locator, msg: string) => scope.getByRole("alert").filter({ hasText: new RegExp(`^\\s*${esc(msg)}\\s*$`) });
const firmBox = (page: Page) => page.getByRole("combobox", { name: /^Firma/ });
/** Firma kutusundan yazmadan (listeyi açıp) seçer: değer doğrudan yeni firmaya geçer. */
async function chooseFirm(page: Page, name: string) {
  await firmBox(page).click();
  await page.getByRole("listbox", { name: "Seçenekler" }).getByRole("option", { name, exact: true }).click();
  await expect(firmBox(page)).toHaveValue(name);
}
const FATURA_HINT = "Fatura PDF'ini ya da fotoğrafını seçin (PDF, JPG, PNG — en fazla 50 MB)";
const fileInput = (page: Page, label: "Fatura dosyası / görseli" | "Dekont") => page.getByLabel(new RegExp(`^\\s*${esc(label)}`));
/** Türkiye saatiyle şimdi, dakika cinsinden (gün içi). */
const istanbulMinutes = () => {
  const [h, m] = new Intl.DateTimeFormat("en-GB", { timeZone: fx.TZ, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date()).split(":").map(Number);
  return h * 60 + m;
};
async function archiveOrg(page: Page, name: string) {
  await page.goto("/merkez/firmalar");
  // sayfa akışla gelir (yükleme iskeleti): satır sayılmadan önce liste başlığı ("{n} firma") yerleşmiş olmalı
  await expect(page.getByRole("heading", { level: 2, name: /^\d+ firma$/ })).toBeVisible();
  const row = rowWith(page.getByRole("table"), name);
  if ((await row.count()) === 0) return;
  await row.getByRole("button", { name: "Arşivle", exact: true }).click();
  await expect(row).toHaveCount(0);
}

// =================================================================== erişim ve salt okunur
test("CAR-32 CAR-46 finance.manage'siz merkez → /merkez?yetki=yok; müşteri → /panel", async ({ page }) => {
  await loginAs(page, "kisitli");
  await page.goto("/cari-hesap/fatura-ekle");
  await expectYetkiYok(page);
  await page.goto("/cari-hesap/tahsilat-ekle");
  await expectYetkiYok(page);
  await page.context().clearCookies();
  await loginAs(page, "musteri");
  await page.goto("/cari-hesap/fatura-ekle");
  await expectPath(page, "/panel");
});

test("CAR-48 ledger.read'siz merkez /cari-hesap/faturalar → /cari-hesap → 404", async ({ page }) => {
  await loginAs(page, "kisitli");
  await page.goto("/cari-hesap/faturalar");
  await expectPath(page, "/cari-hesap");
  await expectNotFound(page);
});

test("CAR-47 /cari-hesap/faturalar?ay=11&yil=2026 → /cari-hesap (parametreler taşınmaz)", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/cari-hesap/faturalar?ay=11&yil=2026");
  await expectPath(page, "/cari-hesap", "");
  await expect(cardTitle(page, "Firma bazında cari")).toBeVisible();
});

test("CAR-34 Fatura girişi açılınca tarih bugün (İstanbul), saat şimdiki SS:DD", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/cari-hesap/fatura-ekle");
  await expect(cardTitle(page, "Fatura girişi")).toBeVisible();
  await expect(
    page.getByText("Firmayı seçin; fatura tarihi, saati, açıklaması ve genel toplamı girin, isterseniz fatura PDF’ini ya da görselini ekleyin. Fatura firmanın cari bakiyesini artırır.", { exact: true }),
  ).toBeVisible();
  await expect(page.getByLabel(/^Fatura tarihi/)).toHaveText(fx.fmtDate(fx.trToday()));
  const time = await page.getByLabel(/^Fatura saati/).inputValue();
  expect(time).toMatch(/^([01]\d|2[0-3]):[0-5]\d$/);
  const [h, m] = time.split(":").map(Number);
  expect(Math.abs(istanbulMinutes() - (h * 60 + m))).toBeLessThanOrEqual(3);
  await expect(page.getByLabel(/^Açıklama/)).toHaveAttribute("placeholder", "Örn. Ekim 2026 güvenlik hizmeti");
  await expect(page.getByText(FATURA_HINT, { exact: true })).toBeVisible();
});

test("CAR-35 CAR-36 doğrulama: firma, genel toplam, saat", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/cari-hesap/fatura-ekle");
  const save = page.getByRole("button", { name: "Faturayı kaydet", exact: true });
  const amount = page.getByLabel(/^Genel toplam/);
  await save.click();
  await expect(alertWith(page, "Firma seçin")).toBeVisible();
  await expect(alertWith(page, "Genel toplam zorunlu")).toBeVisible();
  await amount.fill("0");
  await amount.blur();
  await expect(alertWith(page, "Genel toplam en az 0.01 olmalı")).toBeVisible();
  await amount.fill("abc");
  await amount.blur();
  await expect(alertWith(page, "Genel toplam geçerli bir tutar olmalı (ör. 12.500,75)")).toBeVisible();
  // CAR-36: tarayıcının saat kutusu "25:00" yazdırmaz (geçersiz saat kutuyu boşaltır); boş saat aynı kuralı tetikler
  await page.getByLabel(/^Fatura saati/).fill("");
  await save.click();
  await expect(alertWith(page, "Fatura saati SS:DD biçiminde olmalı")).toBeVisible();
});

test("CAR-37 firma seçmeden dosya seçilince 'Önce firmayı seçin'", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/cari-hesap/fatura-ekle");
  await fileInput(page, "Fatura dosyası / görseli").setInputFiles(files.pdf());
  await expect(alertWith(page, "Önce firmayı seçin")).toBeVisible();
  await expect(page.getByText(FATURA_HINT, { exact: true })).toBeVisible();
});

test("CAR-43 CAR-45 Tahsilat girişi: etiketler, düğme, zorunlu tutar", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/cari-hesap/tahsilat-ekle");
  await expect(cardTitle(page, "Tahsilat girişi")).toBeVisible();
  await expect(page.getByLabel(/^Tahsilat tarihi/)).toHaveText(fx.fmtDate(fx.trToday()));
  await expect(page.getByLabel(/^Tahsilat saati/)).toBeVisible();
  await expect(page.getByLabel(/^Tahsilat tutarı/)).toBeVisible();
  await expect(fileInput(page, "Dekont")).toBeAttached();
  await expect(page.getByText("Dekontu seçin (PDF, JPG, PNG — en fazla 50 MB)", { exact: true })).toBeVisible();
  await expect(page.getByLabel(/^Açıklama/)).toHaveAttribute("placeholder", "Örn. Havale / EFT");
  await page.getByRole("button", { name: "Tahsilatı kaydet", exact: true }).click();
  await expect(alertWith(page, "Tahsilat tutarı zorunlu")).toBeVisible();
});

// =================================================================== kayıt (veri değiştirir)
test("CAR-38 fatura + PDF kaydı: mesaj, form sıfırlanır, harekette dosya ve bakiye artışı", async ({ page }) => {
  reseed();
  await loginAs(page, "admin");
  await page.goto("/cari-hesap/fatura-ekle");
  await chooseFirm(page, org("anadolu").name);
  await page.getByLabel(/^Açıklama/).fill("Test aylık hizmet faturası");
  await page.getByLabel(/^Genel toplam/).fill("12.500,75");
  await fileInput(page, "Fatura dosyası / görseli").setInputFiles(files.pdf("fatura.pdf"));
  await expect(page.getByText("fatura.pdf yüklendi", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Faturayı kaydet", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: `${org("anadolu").name}: fatura kaydedildi (₺12.500,75), dosya eklendi (fatura.pdf).` })).toBeVisible();
  // form sıfırlandı
  await expect(firmBox(page)).toHaveValue("");
  await expect(page.getByLabel(/^Genel toplam/)).toHaveValue("");
  await expect(page.getByText(FATURA_HINT, { exact: true })).toBeVisible();

  await page.goto(`/cari-hesap?firma=${org("anadolu").id}`);
  const row = rowWith(page.getByRole("table"), fx.fmtDate(fx.trToday()), "Test aylık hizmet faturası");
  await expect(row.getByRole("link", { name: "İndir", exact: true })).toBeVisible();
  await expect(row.getByRole("button", { name: /fatura\.pdf — görüntüle$/ })).toBeVisible();
  // 3.000 + 12.500,75 = 15.500,75
  await expect(stat(page, "Bakiye", "₺15.500,75", "Firma borçlu · faturalar − tahsilatlar")).toBeVisible();
});

test("CAR-39 binlik ayraçlı tutar '12.345' → ₺12.345,00", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/cari-hesap/fatura-ekle");
  await chooseFirm(page, org("bogazici").name);
  await page.getByLabel(/^Genel toplam/).fill("12.345");
  await page.getByRole("button", { name: "Faturayı kaydet", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: `${org("bogazici").name}: fatura kaydedildi (₺12.345,00).` })).toBeVisible();
});

test("CAR-40 dosya yüklendikten sonra firma değişirse 'Firma değişti; dosyayı yeniden seçin'", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/cari-hesap/fatura-ekle");
  await chooseFirm(page, org("anadolu").name);
  await fileInput(page, "Fatura dosyası / görseli").setInputFiles(files.pdf("ilk.pdf"));
  await expect(page.getByText("ilk.pdf yüklendi", { exact: true })).toBeVisible();
  // Not (kaynak): firma kutusuna YAZILIRSA değer önce boşalır ve dosya uyarısız temizlenir; uyarı listeden doğrudan başka firma seçilince çıkar.
  await chooseFirm(page, org("bogazici").name);
  await expect(alertWith(page, "Firma değişti; dosyayı yeniden seçin")).toBeVisible();
  await expect(page.getByText(FATURA_HINT, { exact: true })).toBeVisible();
  await expect(page.getByText("ilk.pdf yüklendi", { exact: true })).toHaveCount(0);
});

test("CAR-41 yüklenen dosya 'Kaldır' ile çıkarılır; kayıt dosyasız yapılır", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/cari-hesap/fatura-ekle");
  await chooseFirm(page, org("bogazici").name);
  await fileInput(page, "Fatura dosyası / görseli").setInputFiles(files.png("foto.png"));
  await expect(page.getByText("foto.png yüklendi", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Seçilen dosyayı kaldır", exact: true }).click();
  await expect(page.getByText(FATURA_HINT, { exact: true })).toBeVisible();
  await page.getByLabel(/^Genel toplam/).fill("250");
  await page.getByRole("button", { name: "Faturayı kaydet", exact: true }).click();
  const ok = page.getByRole("status").filter({ hasText: `${org("bogazici").name}: fatura kaydedildi (₺250,00).` });
  await expect(ok).toBeVisible();
  await expect(ok).not.toContainText("dosya eklendi");
});

test("CAR-44 tahsilat kaydı: mesaj, bakiye düşer, satır − ile", async ({ page }) => {
  reseed();
  await loginAs(page, "admin");
  await page.goto("/cari-hesap/tahsilat-ekle");
  await chooseFirm(page, org("anadolu").name);
  await page.getByLabel(/^Açıklama/).fill("Test havalesi");
  await page.getByLabel(/^Tahsilat tutarı/).fill("3.000");
  await page.getByRole("button", { name: "Tahsilatı kaydet", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: `${org("anadolu").name}: tahsilat kaydedildi (₺3.000,00).` })).toBeVisible();

  await page.goto(`/cari-hesap?firma=${org("anadolu").id}`);
  const t = page.getByRole("table");
  const row = rowWith(t, fx.fmtDate(fx.trToday()), "Test havalesi");
  await expect(row).toContainText(`${MINUS}${money(3000)}`);
  await expect(row).toContainText("Tahsilat");
  await expect(bodyRows(t)).toHaveCount(fx.firmLedger.anadolu.entries + 1);
  // 3.000 − 3.000 = 0
  await expect(stat(page, "Bakiye", money(fx.firmLedger.anadolu.balance - 3000), "Hesap kapalı · faturalar − tahsilatlar")).toBeVisible();
});

test("CAR-42 kayıt sırasında arşivlenen firma: 'Firma bulunamadı veya arşivde.' ve 'Aktif bir firma seçin'", async ({ page, context }) => {
  reseed();
  await loginAs(page, "admin");
  await page.goto("/cari-hesap/fatura-ekle");
  await chooseFirm(page, org("firat").name);
  await page.getByLabel(/^Genel toplam/).fill("100");
  const other = await context.newPage();
  await archiveOrg(other, org("firat").name);
  await other.close();
  await page.getByRole("button", { name: "Faturayı kaydet", exact: true }).click();
  await expect(alertWith(page, "Firma bulunamadı veya arşivde.")).toBeVisible();
  await expect(alertWith(page, "Aktif bir firma seçin")).toBeVisible();
});

test("CAR-33 aktif firma yokken 'Aktif firma yok'", async ({ page }) => {
  await loginAs(page, "admin");
  for (const k of ["anadolu", "bogazici", "firat"] as const) await archiveOrg(page, org(k).name);
  await page.goto("/cari-hesap/fatura-ekle");
  await expect(page.getByText("Aktif firma yok", { exact: true })).toBeVisible();
  await expect(page.getByText("Önce Firmalar ekranından bir firma ekleyin.", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Faturayı kaydet", exact: true })).toHaveCount(0);
  reseed();
});
