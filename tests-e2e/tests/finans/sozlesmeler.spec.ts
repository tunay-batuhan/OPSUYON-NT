/**
 * Sözleşmeler (/sozlesmeler → CategoryDocuments, kategori "sozlesme"). Envanter: finans.md § E — SZL-1..10.
 * Seed: 4 yayında sözleşme (Ahmet ve Mehmet/Alfa, Fatma/Beta, Can/Delta). Gizli ve fazladan kayıtlar proje
 * belgeleri ekranından (/projeler/{id}/belgeler?kategori=sozlesme) yüklenir.
 */
import type { Page } from "@playwright/test";
import { expect, fetchOutput, freshData, fx, loginAs, logout, reseed, test } from "../../lib/harness";
import {
  PERM, bodyRows, cardTitle, columnTexts, confirmDialog, expectPath, filterButton, filterField, files, grantKisitli, hrefOf,
  lastSegment, pageTitle, pagingText, pickSearchSelect, rowWith, seedDocs, thisYear,
} from "./_helpers";

freshData();

const S = seedDocs.sozlesme;
const TITLE = S.ahmet.title; // "Personel İş Sözleşmesi" (dördünde de aynı)
const projName = (k: keyof typeof fx.projects) => fx.projects[k].name;
const ACIKLAMA = "Personel sözleşmeleri. Görüntüleyip indirebilirsiniz.";
const PROJE_SECIN = "Belge yüklemek için bir proje seçin";

/** Proje belgeleri ekranından sözleşme yükler (yönetici oturumu gerekir). Yeni yüklenen belge varsayılan olarak gizlidir. */
async function uploadSozlesme(page: Page, o: { project: keyof typeof fx.projects; personnel: keyof typeof fx.personnel; title: string; visible: boolean }) {
  await page.goto(`/projeler/${fx.projects[o.project].id}/belgeler?kategori=sozlesme`);
  await page.getByLabel(/^Başlık\*?$/).fill(o.title);
  await pickSearchSelect(page, "Personel", fx.personnel[o.personnel].fullName);
  const file = files.pdf(`${o.title.replace(/\s+/g, "-").toLowerCase()}.pdf`);
  await page.getByLabel(/^Dosya/).setInputFiles(file);
  await expect(page.getByText(`${file.name} yüklendi`, { exact: true })).toBeVisible();
  if (o.visible) await page.getByLabel("Müşteri bu belgeyi görebilsin (yetkisi varsa)").check();
  await page.getByRole("button", { name: "Belgeyi kaydet" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Belge yüklendi." })).toBeVisible();
}

// ================================================================ salt okunur
test.describe("yönetici (documents.manage)", () => {
  test.beforeEach(async ({ page }) => {
    await loginAs(page, "admin");
    await page.goto("/sozlesmeler");
  });

  test("SZL-2 başlık “Sözleşmeler”, “Belge yüklemek için bir proje seçin”; Görünürlük sütunu ve Sil var", async ({ page }) => {
    await expect(pageTitle(page, "Sözleşmeler")).toBeVisible();
    await expect(page.getByText(ACIKLAMA, { exact: true })).toBeVisible();
    await expect(page.getByText(PROJE_SECIN, { exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Belge yükle" })).toHaveCount(0);
    await expect(cardTitle(page, "4 belge")).toBeVisible();
    await expect(page.getByRole("columnheader", { name: "Görünürlük" })).toBeVisible();
    await expect(page.getByRole("button", { name: `${TITLE} — sil` })).toHaveCount(4);
    // tek süzgeç alanı: Proje
    await expect(filterField(page, "Proje")).toBeVisible();
    await expect(filterField(page, "Ay")).toHaveCount(0);
    // Gizli sözleşmenin listede "Gizli" rozetiyle görünmesi: aşağıdaki "SZL-2 SZL-4" testi.
  });

  test("SZL-6 Personel sütunu personel adı, Tarih yükleme tarihi (gg.aa.yyyy), Boyut “2.0 KB”", async ({ page }) => {
    const table = page.getByRole("table");
    // sıra: dönem yok → yükleme anı azalan (seed: 23 > 22 > 17 > 1 dakika)
    expect(await columnTexts(table, "Personel")).toEqual([fx.personnel.can.fullName, fx.personnel.fatma.fullName, fx.personnel.mehmet.fullName, fx.personnel.ahmet.fullName]);
    expect(await columnTexts(table, "Proje")).toEqual([projName("delta"), projName("beta"), projName("alfa"), projName("alfa")]);
    expect(await columnTexts(table, "Tarih")).toEqual(Array(4).fill(fx.fmtDate(fx.addDays(S.ahmet.createdDays))));
    expect(await columnTexts(table, "Boyut")).toEqual(Array(4).fill("2.0 KB"));
    expect(await columnTexts(table, "Görünürlük")).toEqual(Array(4).fill("Yayında"));
    expect(await columnTexts(table, "Belge")).toEqual(Array(4).fill(`${TITLE} ${S.ahmet.file}`));
    // Not: personelsiz sözleşmede "—" — sözleşme kategorisi personel kapsamlı; seed'de personelsiz sözleşme yok.
  });

  test("SZL-3 proje seçip “Filtrele” → yalnız o projenin sözleşmeleri; “Belge yükle” → proje belgeleri", async ({ page }) => {
    await filterField(page, "Proje").selectOption({ label: projName("beta") });
    await filterButton(page).click();
    await expect(page).toHaveURL((u) => u.pathname === "/sozlesmeler" && u.searchParams.get("proje") === fx.projects.beta.id);
    await expect(cardTitle(page, "1 belge")).toBeVisible();
    expect(await columnTexts(page.getByRole("table"), "Personel")).toEqual([fx.personnel.fatma.fullName]);
    await expect(page.getByText(PROJE_SECIN, { exact: true })).toHaveCount(0);
    const upload = page.getByRole("link", { name: "Belge yükle" });
    expect(await hrefOf(upload)).toBe(`/projeler/${fx.projects.beta.id}/belgeler?kategori=sozlesme`);
    await upload.click();
    await expect(page).toHaveURL((u) => u.pathname === `/projeler/${fx.projects.beta.id}/belgeler` && u.searchParams.get("kategori") === "sozlesme");
  });

  test("SZL-8 “İndir” dosyayı indirir; “Görüntüle” sayfa altında açar; “Kapat” kapatır", async ({ page }) => {
    const row = rowWith(page, fx.personnel.can.fullName);
    const dl = row.getByRole("link", { name: "İndir" });
    expect(lastSegment(await hrefOf(dl))).toBe(S.can.id);
    const out = await fetchOutput(page.request, `/api/documents/${S.can.id}`);
    expect(out.status).toBe(307); // NextResponse.redirect → 307 (geçici yönlendirme)
    const file = await fetchOutput(page.request, out.location!);
    expect(file.status).toBe(200);
    expect(file.filename).toBe(S.can.file);

    const view = row.getByRole("button", { name: `${TITLE} — görüntüle` });
    await view.click();
    await expect(view).toHaveAttribute("aria-pressed", "true");
    const close = page.getByRole("button", { name: "Görüntüleyiciyi kapat" });
    await expect(close).toBeVisible();
    const inline = await page.request.get(`/api/documents/${S.can.id}/view`);
    expect(inline.headers()["content-type"]).toContain("application/pdf");
    await close.click();
    await expect(close).toHaveCount(0);
    await expect(view).toHaveAttribute("aria-pressed", "false");
  });

  test("SZL-9 ?yil=… (süzgeç alanı görünmese de) adresten uygulanır", async ({ page }) => {
    await expect(filterField(page, "Yıl")).toHaveCount(0);
    await page.goto(`/sozlesmeler?yil=${thisYear()}`);
    // seed sözleşmelerinin dönemi yok → period_year süzgeci hepsini eler
    await expect(cardTitle(page, "0 belge")).toBeVisible();
    await expect(page.getByText("Belge bulunamadı", { exact: true })).toBeVisible();
    await page.goto(`/sozlesmeler?ay=1`);
    await expect(cardTitle(page, "0 belge")).toBeVisible();
  });
});

test("SZL-1 müşteri /sozlesmeler → /personel/sozlesmeler → /personel/ozluk", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto("/sozlesmeler?hat=guvenlik");
  // /sozlesmeler'den gelirken hat parametresi taşınmaz
  await expectPath(page, "/personel/ozluk", "");
});

test("SZL-4 documents.manage'siz ve contracts.read'siz merkez: “0 belge”, “Merkez belge paylaştığında burada görünür.”", async ({ page }) => {
  await loginAs(page, "kisitli");
  await page.goto("/sozlesmeler");
  await expect(pageTitle(page, "Sözleşmeler")).toBeVisible();
  await expect(cardTitle(page, "0 belge")).toBeVisible();
  await expect(page.getByText("Belge bulunamadı", { exact: true })).toBeVisible();
  await expect(page.getByText("Merkez belge paylaştığında burada görünür.", { exact: true })).toBeVisible();
  await expect(page.getByText(PROJE_SECIN, { exact: true })).toHaveCount(0);
});

// ================================================================ veri değiştirenler
test("SZL-2 SZL-4 gizli sözleşme: yönetici “Gizli” rozetiyle görür; contracts.read'li merkez yalnız yayındakileri, Görünürlük/Sil/Belge yükle olmadan", async ({ page }) => {
  const hidden = "Gizli Sözleşme";
  await loginAs(page, "admin");
  await uploadSozlesme(page, { project: "alfa", personnel: "ahmet", title: hidden, visible: false });
  await page.goto("/sozlesmeler");
  await expect(cardTitle(page, "5 belge")).toBeVisible();
  await expect(rowWith(page, hidden).getByText("Gizli", { exact: true })).toBeVisible();

  await logout(page);
  await grantKisitli(page, [PERM.contractsRead]);
  await loginAs(page, "kisitli");
  await page.goto("/sozlesmeler");
  await expect(cardTitle(page, "4 belge")).toBeVisible();
  await expect(rowWith(page, hidden)).toHaveCount(0);
  await expect(page.getByRole("columnheader", { name: "Görünürlük" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /— sil$/ })).toHaveCount(0);
  await expect(page.getByText(PROJE_SECIN, { exact: true })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "İndir" })).toHaveCount(4);
  await page.goto(`/sozlesmeler?proje=${fx.projects.alfa.id}`);
  await expect(page.getByRole("link", { name: "Belge yükle" })).toHaveCount(0);
});

test("SZL-7 (SZL-2 SZL-4'ten sonra) “Sil” → onay ““{başlık}” silinsin mi?” → satır kalkar", async ({ page }) => {
  const hidden = "Gizli Sözleşme";
  await loginAs(page, "admin");
  await page.goto("/sozlesmeler");
  await page.getByRole("button", { name: `${hidden} — sil` }).click();
  const dlg = confirmDialog(page);
  await expect(dlg.getByRole("heading", { name: `“${hidden}” silinsin mi?` })).toBeVisible();
  await dlg.getByRole("button", { name: "Sil", exact: true }).click();
  await expect(cardTitle(page, "4 belge")).toBeVisible();
  await expect(rowWith(page, hidden)).toHaveCount(0);
});

test("SZL-10 15 sözleşme → 2 sayfa; oturumsuz /sozlesmeler → /", async ({ page }) => {
  test.setTimeout(120_000); // 11 yükleme 60 sn'ye sığmıyor (temel-cizgi.md)
  reseed();
  await loginAs(page, "admin");
  for (let i = 1; i <= 11; i++) {
    await uploadSozlesme(page, { project: "alfa", personnel: "mehmet", title: `Ek Sözleşme ${String(i).padStart(2, "0")}`, visible: true });
  }
  await page.goto("/sozlesmeler");
  await expect(cardTitle(page, "15 belge")).toBeVisible();
  await expect(bodyRows(page.getByRole("table"))).toHaveCount(10);
  await expect(pagingText(page, 1, 10, 15)).toBeVisible();
  await page.getByRole("link", { name: "Sonraki sayfa" }).click();
  await expect(pagingText(page, 11, 15, 15)).toBeVisible();
  await expect(bodyRows(page.getByRole("table"))).toHaveCount(5);

  await logout(page);
  await page.goto("/sozlesmeler");
  await expectPath(page, "/");
});

test("SZL-5 hiç sözleşme yokken (manage) “0 belge”, “Belge bulunamadı” + “Proje seçip belge yükleyebilirsiniz.”", async ({ page }) => {
  reseed();
  await loginAs(page, "admin");
  await page.goto("/sozlesmeler");
  for (let left = 4; left > 0; left--) {
    await expect(cardTitle(page, `${left} belge`)).toBeVisible();
    await page.getByRole("button", { name: `${TITLE} — sil` }).first().click();
    await confirmDialog(page).getByRole("button", { name: "Sil", exact: true }).click();
  }
  await expect(cardTitle(page, "0 belge")).toBeVisible();
  await expect(page.getByText("Belge bulunamadı", { exact: true })).toBeVisible();
  await expect(page.getByText("Proje seçip belge yükleyebilirsiniz.", { exact: true })).toBeVisible();
});
