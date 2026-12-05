/**
 * Bordrolar (/bordrolar) ve bugün /bordrolar'a yönlenen maaş hesaplama adresleri.
 * Envanter: docs/expo-gecis/envanter/finans.md § B. BORDROLAR — BRD-1..20, BRD-30/31/32/42/48/52.
 * Önce salt okunur testler, sonra veri değiştirenler (gerekirse reseed()).
 */
import type { APIRequestContext, Page } from "@playwright/test";
import { expect, fetchOutput, freshData, fx, loginAs, logout, pdfPageCount, reseed, test } from "../../lib/harness";
import {
  PERM, bodyRows, cardTitle, columnTexts, confirmDialog, expectNotFound, expectPath, expectTabs, filterField, files,
  grantKisitli, hrefOf, lastSegment, pageTitle, pagingText, periodLabel, pickSearchSelect, rowWith, seedDocs, setModule,
  statusOf, thisYear,
} from "./_helpers";

freshData();

const B = seedDocs.bordro;
const projName = (k: keyof typeof fx.projects) => fx.projects[k].name;
const orgName = (k: keyof typeof fx.organizations) => fx.organizations[k].name;
const per = (offset: number) => periodLabel(fx.period(offset));
const MERKEZ_ACIKLAMA = "Tüm projelerin aylık bordroları. İndirebilir, Görüntüle ile açabilir veya silebilirsiniz.";
const MUSTERI_ACIKLAMA = "Bordrolar hizmet bazında toplu olarak yüklenir. Hizmet, ay ve yılı seçin; bordroyu indirin veya altta görüntüleyin.";
const EKLE_IPUCU = "“Bordro ekle” sekmesinden proje ve dönem seçip dosya yükleyebilirsiniz.";

/** /bordrolar/ekle formuyla bordro yükler (yönetici oturumu gerekir); oluşan başlığı döner. */
async function uploadBordro(page: Page, o: { project: keyof typeof fx.projects; month: number; year: number; file?: ReturnType<typeof files.pdf>; visible?: boolean }) {
  const file = o.file ?? files.pdf(`bordro-${o.year}-${o.month}.pdf`);
  await page.goto("/bordrolar/ekle");
  await pickSearchSelect(page, "Proje adı", projName(o.project));
  await page.getByLabel(/^Ay\*?$/).selectOption({ label: fx.TR_MONTHS[o.month - 1] });
  await page.getByLabel(/^Yıl\*?$/).selectOption({ label: String(o.year) });
  await page.getByLabel(/^Dosya/).setInputFiles(file);
  await expect(page.getByText(`${file.name} yüklendi`, { exact: true })).toBeVisible();
  if (o.visible === false) await page.getByLabel("Müşteri görebilsin").uncheck();
  await page.getByRole("button", { name: "Bordroyu ekle" }).click();
  const title = `Bordro ${String(o.month).padStart(2, "0")}/${o.year} – ${projName(o.project)}`;
  await expect(page.getByRole("status").filter({ hasText: `Bordro eklendi: ${title}` })).toBeVisible();
  return title;
}

/** /api/documents/{id}: 307 → 60 sn'lik imzalı adres; o adres dosyayı verilen adla indirir. */
async function expectDocDownload(request: APIRequestContext, id: string, fileName: string, pdf = true) {
  const out = await fetchOutput(request, `/api/documents/${id}`);
  expect(out.status).toBe(307); // NextResponse.redirect → 307 (geçici yönlendirme)
  expect(out.location).toBeTruthy();
  const file = await fetchOutput(request, out.location!);
  expect(file.status).toBe(200);
  expect(file.filename).toBe(fileName);
  if (pdf) expect(await pdfPageCount(file.body!)).toBe(1);
}

// ================================================================ merkez (yönetici: documents.manage + payroll.read)
test.describe("merkez görünümü", () => {
  test.beforeEach(async ({ page }) => {
    await loginAs(page, "admin");
  });

  test("BRD-2 documents.manage + payroll.read: sekmeler Bordrolar / Bordro ekle, satırlarda Sil, Yayında rozeti", async ({ page }) => {
    await page.goto("/bordrolar");
    await expect(pageTitle(page, "Bordrolar")).toBeVisible();
    await expect(page.getByText(MERKEZ_ACIKLAMA, { exact: true })).toBeVisible();
    await expectTabs(page, ["Bordrolar", "Bordro ekle"]);
    await expect(cardTitle(page, "5 bordro")).toBeVisible();
    await expect(page.getByText("Dönem sırasıyla, en yeni üstte", { exact: true })).toBeVisible();
    const rows = bodyRows(page.getByRole("table"));
    await expect(rows).toHaveCount(5);
    for (const d of Object.values(B)) {
      await expect(page.getByRole("button", { name: `${d.title} — sil` }).first()).toBeVisible();
    }
    expect(await columnTexts(page.getByRole("table"), "Durum")).toEqual(Array(5).fill("Yayında"));
    for (const label of ["Proje", "Firma", "Ay", "Yıl", "Başlık", "Görünürlük"]) await expect(filterField(page, label)).toBeVisible();
  });

  test("BRD-13 sıralama: yıl/ay azalan, aynı dönemde yükleme tarihi azalan; 10'dan az kayıtta sayfalama yok", async ({ page }) => {
    await page.goto("/bordrolar");
    const table = page.getByRole("table");
    // dönem −1: 37 (delta, 11:37) > 35 (beta, 11:35) > 27 (Ahmet, 11:27) > 25 (alfa, 11:25); sonra dönem −2: 26
    expect(await columnTexts(table, "Belge")).toEqual([
      `${B.delta.title} ${B.delta.file}`,
      `${B.beta.title} ${B.beta.file}`,
      `${B.ahmet.title} ${fx.personnel.ahmet.fullName} · ${B.ahmet.file}`,
      `${B.alfaGecenAy.title} ${B.alfaGecenAy.file}`,
      `${B.alfaIkiAyOnce.title} ${B.alfaIkiAyOnce.file}`,
    ]);
    expect(await columnTexts(table, "Proje")).toEqual([projName("delta"), projName("beta"), projName("alfa"), projName("alfa"), projName("alfa")]);
    expect(await columnTexts(table, "Firma")).toEqual([orgName("bogazici"), orgName("anadolu"), orgName("anadolu"), orgName("anadolu"), orgName("anadolu")]);
    expect(await columnTexts(table, "Dönem")).toEqual([per(-1), per(-1), per(-1), per(-1), per(-2)]);
    expect(await columnTexts(table, "Yükleme tarihi")).toEqual([
      fx.fmtDate(fx.addDays(-15)), fx.fmtDate(fx.addDays(-15)), fx.fmtDate(fx.addDays(-15)), fx.fmtDate(fx.addDays(-15)), fx.fmtDate(fx.addDays(-45)),
    ]);
    await expect(page.getByRole("navigation", { name: "Sayfalama" })).toHaveCount(0);
  });

  test("BRD-14 personele bağlı bordro satırında alt satır “{personel adı} · {dosya adı}”", async ({ page }) => {
    await page.goto("/bordrolar");
    const row = rowWith(page, B.ahmet.title);
    await expect(row).toHaveCount(1);
    await expect(row.getByText(`${fx.personnel.ahmet.fullName} · ${B.ahmet.file}`, { exact: true })).toBeVisible();
    // personelsiz satırda yalnızca dosya adı
    await expect(rowWith(page, B.beta.title).getByText(B.beta.file, { exact: true })).toBeVisible();
  });

  test("BRD-8 ?firma={orgId} → yalnızca o firmanın projelerindeki bordrolar", async ({ page }) => {
    await page.goto(`/bordrolar?firma=${fx.organizations.anadolu.id}`);
    await expect(cardTitle(page, "4 bordro")).toBeVisible();
    expect(await columnTexts(page.getByRole("table"), "Firma")).toEqual(Array(4).fill(orgName("anadolu")));
    await expect(filterField(page, "Firma")).toHaveValue(fx.organizations.anadolu.id);
    await page.goto(`/bordrolar?firma=${fx.organizations.bogazici.id}`);
    await expect(cardTitle(page, "1 bordro")).toBeVisible();
    expect(await columnTexts(page.getByRole("table"), "Firma")).toEqual([orgName("bogazici")]);
  });

  test("BRD-9 ?ay&yil → yalnızca o dönem; ?yil=26 (biçim dışı) süzgeç uygulamaz", async ({ page }) => {
    const p = fx.period(-1);
    await page.goto(`/bordrolar?ay=${p.month}&yil=${p.year}`);
    await expect(cardTitle(page, "4 bordro")).toBeVisible();
    expect(await columnTexts(page.getByRole("table"), "Dönem")).toEqual(Array(4).fill(per(-1)));
    const p2 = fx.period(-2);
    await page.goto(`/bordrolar?ay=${p2.month}&yil=${p2.year}`);
    await expect(cardTitle(page, "1 bordro")).toBeVisible();
    await page.goto("/bordrolar?yil=26");
    await expect(cardTitle(page, "5 bordro")).toBeVisible();
    // Boş listede bu adresin "Filtrelere uyan bordro yok" demesi BRD-6 testinde (tüm bordrolar silindikten sonra) denetlenir.
  });

  test("BRD-10 ?baslik → başlığında geçenler (büyük/küçük harf duyarsız)", async ({ page }) => {
    await page.goto("/bordrolar?baslik=Temizlik");
    await expect(cardTitle(page, "1 bordro")).toBeVisible();
    await expect(rowWith(page, B.beta.title)).toHaveCount(1);
    await page.goto("/bordrolar?baslik=temizlik");
    await expect(cardTitle(page, "1 bordro")).toBeVisible();
    await page.goto("/bordrolar?baslik=Bordrosu");
    await expect(cardTitle(page, "5 bordro")).toBeVisible();
    await page.goto("/bordrolar?baslik=Yok Böyle");
    await expect(page.getByText("Filtrelere uyan bordro yok", { exact: true })).toBeVisible();
  });

  test("BRD-7 ?durum=gizli → gizli bordro yokken “Filtrelere uyan bordro yok”; ?durum=yayinda → yalnızca Yayında", async ({ page }) => {
    await page.goto("/bordrolar?durum=gizli");
    await expect(cardTitle(page, "0 bordro")).toBeVisible();
    await expect(page.getByText("Filtrelere uyan bordro yok", { exact: true })).toBeVisible();
    await expect(page.getByText(EKLE_IPUCU, { exact: true })).toBeVisible();
    await page.goto("/bordrolar?durum=yayinda");
    await expect(cardTitle(page, "5 bordro")).toBeVisible();
    expect(await columnTexts(page.getByRole("table"), "Durum")).toEqual(Array(5).fill("Yayında"));
  });

  test("BRD-11 Excel dosyasında “Excel indir”, PDF'te “PDF indir”; Görüntüle alt görüntüleyicide açar, Kapat kapatır; Excel'de İndir sayfası", async ({ page }) => {
    await page.goto("/bordrolar");
    const xlsxRow = rowWith(page, B.alfaIkiAyOnce.file);
    const pdfRow = rowWith(page, B.alfaGecenAy.title, projName("alfa")).filter({ hasNotText: B.alfaIkiAyOnce.file });
    await expect(xlsxRow.getByRole("link", { name: "Excel indir" })).toBeVisible();
    await expect(xlsxRow.getByRole("link", { name: "PDF indir" })).toHaveCount(0);
    await expect(pdfRow.getByRole("link", { name: "PDF indir" })).toBeVisible();

    // indirme: 307 → imzalı adres, dosya adı korunur
    expect(lastSegment(await hrefOf(pdfRow.getByRole("link", { name: "PDF indir" })))).toBe(B.alfaGecenAy.id);
    await expectDocDownload(page.request, B.alfaGecenAy.id, B.alfaGecenAy.file);
    await expectDocDownload(page.request, B.alfaIkiAyOnce.id, B.alfaIkiAyOnce.file, false);

    // PDF: sayfa altı görüntüleyici
    const view = pdfRow.getByRole("button", { name: `${B.alfaGecenAy.title} — görüntüle` });
    await view.click();
    await expect(view).toHaveAttribute("aria-pressed", "true");
    const close = page.getByRole("button", { name: "Görüntüleyiciyi kapat" });
    await expect(close).toBeVisible();
    const inline = await page.request.get(`/api/documents/${B.alfaGecenAy.id}/view`);
    expect(inline.status()).toBe(200);
    expect(inline.headers()["content-type"]).toContain("application/pdf");
    await close.click();
    await expect(close).toHaveCount(0);

    // Excel: görüntüleyici açılır; içeriği "önizlenemez" sayfası
    await xlsxRow.getByRole("button", { name: `${B.alfaIkiAyOnce.title} — görüntüle` }).click();
    await expect(page.getByRole("button", { name: "Görüntüleyiciyi kapat" })).toBeVisible();
    const html = await (await page.request.get(`/api/documents/${B.alfaIkiAyOnce.id}/view`)).text();
    expect(html).toContain("Bu dosya türü sayfada görüntülenemez. İndirerek açabilirsiniz.");
    expect(html).toContain(">İndir</a>");
    expect(html).toContain(B.alfaIkiAyOnce.file);
  });

  test("BRD-30 BRD-42 BRD-48 BRD-52 (bugün) maaş / avans / ücret tanımları / şablon adresleri /bordrolar'a yönlenir", async ({ page }) => {
    for (const url of [`/bordrolar/maas?proje=${fx.projects.alfa.id}&ay=11&yil=${thisYear()}`, "/bordrolar/avans", "/bordrolar/ucretler", "/bordrolar/sablon"]) {
      await page.goto(url);
      await expectPath(page, "/bordrolar", "");
      await expect(cardTitle(page, "5 bordro")).toBeVisible();
    }
  });
});

// ================================================================ müşteri (Anadolu: Alfa + Beta, payroll.read)
test.describe("müşteri görünümü", () => {
  test.beforeEach(async ({ page }) => {
    await loginAs(page, "musteri");
  });

  test("BRD-15 müşteri: Hizmet/Ay/Yıl süzgeçleri, “N belge”, ilk belge önizlenir; Görüntüle → ?belge={id}", async ({ page }) => {
    await page.goto("/bordrolar");
    await expect(pageTitle(page, "Bordrolar")).toBeVisible();
    await expect(page.getByText(MUSTERI_ACIKLAMA, { exact: true })).toBeVisible();
    await expectTabs(page, null);
    for (const label of ["Hizmet", "Ay", "Yıl"]) await expect(filterField(page, label)).toBeVisible();
    // görünür: 35 (beta), 27 (Ahmet), 25 (alfa pdf), 26 (alfa xlsx); delta (Boğaziçi) yok
    await expect(cardTitle(page, "4 belge")).toBeVisible();
    const table = page.getByRole("table");
    expect(await columnTexts(table, "Hizmet / proje")).toEqual([projName("beta"), projName("alfa"), projName("alfa"), projName("alfa")]);
    expect(await columnTexts(table, "Boyut")).toEqual(["2.0 KB", "2.0 KB", "2.0 KB", "6.0 KB"]);
    // önizlenen (ilk) satırda "Görüntüle" bağlantısı yok, diğerlerinde var; başlık önizleme kartında da yazılı
    const first = rowWith(page, B.beta.title);
    const second = rowWith(page, B.ahmet.title);
    await expect(first.getByRole("link", { name: "Görüntüle" })).toHaveCount(0);
    await expect(second.getByRole("link", { name: "Görüntüle" })).toBeVisible();
    await expect(page.getByText(B.beta.title, { exact: true })).toHaveCount(2);
    await expect(page.getByText(B.ahmet.title, { exact: true })).toHaveCount(1);
    // müşteri satırında Görüntüle düğmesi değil bağlantı; indirme "PDF indir"
    await expect(table.getByRole("button", { name: /— görüntüle$/ })).toHaveCount(0);
    await expect(second.getByRole("link", { name: "PDF indir" })).toBeVisible();

    await second.getByRole("link", { name: "Görüntüle" }).click();
    await expect(page).toHaveURL((u) => u.pathname === "/bordrolar" && u.searchParams.get("belge") === B.ahmet.id);
    await expect(rowWith(page, B.ahmet.title).getByRole("link", { name: "Görüntüle" })).toHaveCount(0);
    await expect(rowWith(page, B.beta.title).getByRole("link", { name: "Görüntüle" })).toBeVisible();
    await expect(page.getByText(B.ahmet.title, { exact: true })).toHaveCount(2);
  });

  test("BRD-18 ?hat=temizlik → yalnızca temizlik projelerinin bordroları; Hizmet listesinde yalnızca müşterinin hizmetleri", async ({ page }) => {
    await page.goto("/bordrolar?hat=temizlik");
    await expect(cardTitle(page, "1 belge")).toBeVisible();
    await expect(rowWith(page, B.beta.title)).toHaveCount(1);
    await expect(filterField(page, "Hizmet").getByRole("option", { includeHidden: true })).toHaveText(["Tümü", "Güvenlik", "Temizlik"]);
    await page.goto("/bordrolar?hat=guvenlik");
    await expect(cardTitle(page, "3 belge")).toBeVisible();
  });

  test("BRD-19 Excel bordro önizlemesi: “Excel Aç” ve “Bu dosya türü sayfada önizlenemez…”", async ({ page }) => {
    await page.goto(`/bordrolar?belge=${B.alfaIkiAyOnce.id}`);
    await expect(rowWith(page, B.alfaIkiAyOnce.file).getByRole("link", { name: "Görüntüle" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Excel Aç" })).toBeVisible();
    expect(lastSegment(await hrefOf(page.getByRole("link", { name: "Excel Aç" })))).toBe(B.alfaIkiAyOnce.id);
    await expect(page.getByText("Bu dosya türü sayfada önizlenemez. Yukarıdaki düğmeyle açabilirsiniz.", { exact: true })).toBeVisible();
  });

  test("BRD-31 (bugün) müşteri /bordrolar/maas → /bordrolar", async ({ page }) => {
    await page.goto("/bordrolar/maas");
    await expectPath(page, "/bordrolar", "");
    await expect(cardTitle(page, "4 belge")).toBeVisible();
  });

  test("BRD-16 müşteri başka firmanın bordrosunu indiremez (RLS → 404)", async ({ page }) => {
    // Gizli bordro için aynı denetim aşağıdaki "BRD-1 BRD-7 BRD-16" testinde.
    expect(await statusOf(page.request, `/api/documents/${B.delta.id}`)).toBe(404);
    expect(await statusOf(page.request, `/api/documents/${B.beta.id}`)).toBe(307);
  });
});

test("BRD-3 payroll.read'i hiçbir projede olmayan müşteri → 404", async ({ page }) => {
  await loginAs(page, "musteriDar");
  await page.goto("/bordrolar");
  await expectNotFound(page);
});

test("BRD-32 (bugün) oturumsuz /bordrolar/maas → /", async ({ page }) => {
  await logout(page);
  await page.goto("/bordrolar/maas");
  await expectPath(page, "/");
});

test("BRD-20 oturumsuz /api/documents/{id} → 401", async ({ request }) => {
  expect(await statusOf(request, `/api/documents/${B.alfaGecenAy.id}`)).toBe(401);
});

// ================================================================ veri değiştirenler
test("BRD-12 Sil → onay penceresi; Vazgeç değiştirmez, Sil satırı kaldırır ve toplam 1 azalır", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/bordrolar");
  await expect(cardTitle(page, "5 bordro")).toBeVisible();
  const del = page.getByRole("button", { name: `${B.beta.title} — sil` });
  await del.click();
  const dlg = confirmDialog(page);
  await expect(dlg.getByRole("heading", { name: `“${B.beta.title}” silinsin mi?` })).toBeVisible();
  await expect(dlg.getByText("Kayıt ve yüklenen dosya kalıcı olarak silinir. Bu işlem geri alınamaz.", { exact: true })).toBeVisible();
  await dlg.getByRole("button", { name: "Vazgeç" }).click();
  await expect(dlg).toHaveCount(0);
  await expect(cardTitle(page, "5 bordro")).toBeVisible();

  await del.click();
  await confirmDialog(page).getByRole("button", { name: "Sil", exact: true }).click();
  await expect(cardTitle(page, "4 bordro")).toBeVisible();
  await expect(rowWith(page, B.beta.title)).toHaveCount(0);
});

test("BRD-1 BRD-7 BRD-16 gizli bordro: yönetici “Gizli” rozetiyle görür; payroll.read'li merkez ve müşteri göremez", async ({ page }) => {
  // BRD-12'den sonra: 4 yayında bordro. Yönetici Alfa'ya gizli bir bordro ekler.
  await loginAs(page, "admin");
  const now = fx.period(0);
  const hiddenTitle = await uploadBordro(page, { project: "alfa", month: now.month, year: now.year, visible: false });
  await page.goto("/bordrolar?durum=gizli");
  await expect(cardTitle(page, "1 bordro")).toBeVisible();
  const hiddenRow = rowWith(page, hiddenTitle);
  await expect(hiddenRow.getByText("Gizli", { exact: true })).toBeVisible();
  const hiddenId = lastSegment(await hrefOf(hiddenRow.getByRole("link", { name: "PDF indir" })));
  await page.goto("/bordrolar");
  await expect(cardTitle(page, "5 bordro")).toBeVisible();

  // BRD-1: payroll.read'li (documents.manage'siz) merkez
  await logout(page);
  await grantKisitli(page, [PERM.payrollRead]);
  await loginAs(page, "kisitli");
  await page.goto("/bordrolar");
  await expect(pageTitle(page, "Bordrolar")).toBeVisible();
  await expectTabs(page, null);
  await expect(cardTitle(page, "4 bordro")).toBeVisible();
  await expect(rowWith(page, hiddenTitle)).toHaveCount(0);
  await expect(page.getByRole("button", { name: /— sil$/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /— görüntüle$/ }).first()).toBeVisible();
  expect(await statusOf(page.request, `/api/documents/${hiddenId}`)).toBe(404);

  // BRD-16: müşteri gizli bordroyu görmez, doğrudan indirme 404
  await logout(page);
  await loginAs(page, "musteri");
  await page.goto("/bordrolar");
  await expect(cardTitle(page, "3 belge")).toBeVisible();
  await expect(rowWith(page, hiddenTitle)).toHaveCount(0);
  expect(await statusOf(page.request, `/api/documents/${hiddenId}`)).toBe(404);
});

test("BRD-5 yalnızca documents.manage'li (payroll.read'siz) merkez /bordrolar → 404", async ({ page }) => {
  reseed();
  await grantKisitli(page, [PERM.documentsManage]);
  await loginAs(page, "kisitli");
  await page.goto("/bordrolar");
  await expectNotFound(page);
});

test("BRD-4 personel_bordro modülü kapalıyken müşteri /bordrolar → 404", async ({ page }) => {
  reseed();
  await loginAs(page, "admin");
  await setModule(page, "Bordrolar", false);
  await logout(page);
  await loginAs(page, "musteri");
  await page.goto("/bordrolar");
  await expectNotFound(page);
});

test("BRD-13 12 bordro → 2 sayfa; 2. sayfada en eski dönemler", async ({ page }) => {
  reseed();
  await loginAs(page, "admin");
  // 5 seed + 7 yeni: iki yıl önce Ocak..Temmuz (seed dönemlerinden eski → listenin sonunda)
  const old = thisYear() - 2;
  for (let m = 1; m <= 7; m++) await uploadBordro(page, { project: "beta", month: m, year: old });
  await page.goto("/bordrolar");
  await expect(cardTitle(page, "12 bordro")).toBeVisible();
  await expect(bodyRows(page.getByRole("table"))).toHaveCount(10);
  await expect(pagingText(page, 1, 10, 12)).toBeVisible();
  await page.getByRole("link", { name: "Sonraki sayfa" }).click();
  await expect(page).toHaveURL((u) => u.searchParams.get("sayfa") === "2");
  await expect(pagingText(page, 11, 12, 12)).toBeVisible();
  expect(await columnTexts(page.getByRole("table"), "Dönem")).toEqual([`Şubat ${old}`, `Ocak ${old}`]);
  // Not: "dönemi olmayan belge en sonda" — bordro formu dönemsiz kayıt açamaz; seed'de de yok (SEED notu).
});

test("BRD-6 BRD-9 BRD-17 bordro yokken: merkez “0 bordro / Henüz bordro yüklenmemiş”, süzgeçliyken “Filtrelere uyan bordro yok”; müşteri “0 belge”", async ({ page }) => {
  reseed();
  await loginAs(page, "admin");
  await page.goto("/bordrolar");
  // seed'deki 5 bordroyu arayüzden sil
  for (let left = 5; left > 0; left--) {
    await expect(cardTitle(page, `${left} bordro`)).toBeVisible();
    await page.getByRole("button", { name: /— sil$/ }).first().click();
    await confirmDialog(page).getByRole("button", { name: "Sil", exact: true }).click();
  }
  await expect(cardTitle(page, "0 bordro")).toBeVisible();
  await expect(page.getByText("Henüz bordro yüklenmemiş", { exact: true })).toBeVisible();
  await expect(page.getByText(EKLE_IPUCU, { exact: true })).toBeVisible();
  // BRD-9: biçim dışı ?yil=26 süzgeç uygulamaz ama "süzgeçli" sayılır
  await page.goto("/bordrolar?yil=26");
  await expect(page.getByText("Filtrelere uyan bordro yok", { exact: true })).toBeVisible();

  // BRD-17: müşteri
  await logout(page);
  await loginAs(page, "musteri");
  await page.goto("/bordrolar");
  await expect(cardTitle(page, "0 belge")).toBeVisible();
  await expect(page.getByText("Belge bulunamadı", { exact: true })).toBeVisible();
  await expect(page.getByText("Seçtiğiniz hizmet ve dönem için bordro yüklenmemiş.", { exact: true })).toBeVisible();
});
