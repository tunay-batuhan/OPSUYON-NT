/**
 * Proje › Belgeler sekmesi (/projeler/[id]/belgeler). Envanter: projeler-personel.md PRJ-74…PRJ-96.
 * Ön koşul: "Projeler" müşteri ekranı seed'de KAPALI; dosya başında açılır.
 * Sıra: salt okunur (müşteri, merkez) → yükleme formu doğrulamaları → yükleyen / gizleyen / silen testler.
 * Belge sayıları seed/seed.sql'deki 40 belgeden (_helpers.ts SEED.docs) hesaplanır.
 */
import type { Page } from "@playwright/test";
import { expect, fetchOutput, freshData, fx, loginAs, test } from "../../lib/harness";
import {
  CATS, CAT_ORDER, P, SEED, alertMsg, asAdmin, cardHeading, chip, columnTexts, comboOptions, dataRows, day, docFileInput, docId,
  docsOf, esc, expectPath, expectSelected, field, fullName, gotoNotFound, monthName, pagination, pagingText, pdfFile, period,
  periodLabel, prjUrl, searchField, setModule, setRolePerms, statusMsg, tableWith, thisYear, typeChips, uploadAy, uploadDocument,
  uploadYil, type CatCode, type ProjectKey,
} from "./_helpers";

freshData();
test.beforeAll(async ({ browser }) => {
  await setModule(browser, "projeler", true);
});

const docTables = (page: Page) => tableWith(page, "Dönem");
const docRow = (page: Page, title: string) => dataRows(docTables(page), title);
const countBy = (docs: { cat: CatCode }[]) => {
  const m = new Map<CatCode, number>();
  for (const x of docs) m.set(x.cat, (m.get(x.cat) ?? 0) + 1);
  return m;
};
/** Çip adları sırasıyla: "Tümü (n)" + kategoriler (yalnız verilenler, sort_order sırası). */
const expectedChips = (docs: { cat: CatCode }[], include: (c: CatCode, n: number) => boolean) => {
  const m = countBy(docs);
  return [`Tümü (${docs.length})`, ...CAT_ORDER.filter((c) => include(c, m.get(c) ?? 0)).map((c) => `${CATS[c].name} (${m.get(c) ?? 0})`)];
};
const chipNames = async (page: Page) => {
  await expect(typeChips(page).getByRole("link").first()).toBeVisible(); // sayfa akışla gelir: çipler yerleşmeden okunmaz
  return (await typeChips(page).getByRole("link").allInnerTexts()).map((t) => t.replace(/\s+/g, " ").trim());
};
const base = (p: ProjectKey) => prjUrl(p, "belgeler");

// =============================================================================== müşteri (salt okunur)
test("PRJ-75 Hiçbir kategori yetkisi olmayan kullanıcı → 404", async ({ page }) => {
  // test_musteri_dar: projects.read, messages.use (belge yetkisi yok)
  await loginAs(page, "musteriDar");
  await gotoNotFound(page, base("delta"));
});

test("PRJ-77 Müşteri: “Tümü (N)” ve kategori sayıları; sayısı 0 olan kategori çipi yok", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto(base("alfa"));
  const docs = docsOf("alfa", { customer: true });
  expect(await chipNames(page)).toEqual(expectedChips(docs, (_c, n) => n > 0));
  await expect(typeChips(page).getByRole("link", { name: new RegExp(`^${esc(CATS.ozluk.name)} \\(`) })).toHaveCount(0);
});

test("PRJ-74 Müşteri yalnız customer_visible belgeleri görür; yönetim kartı ve sütunları yok", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto(base("alfa"));
  await expect(cardHeading(page, "Belge yükle")).toHaveCount(0);
  for (const hidden of docsOf("alfa").filter((x) => !x.visible)) await expect(page.getByText(hidden.title, { exact: true })).toHaveCount(0);
  await expect(page.getByRole("columnheader", { name: "Görünürlük" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /belgesini sil$/ })).toHaveCount(0);
  await expect(docTables(page).first().getByRole("columnheader")).toHaveText(["Belge", "Personel", "Dönem", "Boyut", "Tarih", ""]);
});

test("PRJ-78 “Belge adı” araması: yalnız eşleşenler, sayılar güncellenir; eşleşme yoksa boş durum", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto(base("alfa"));
  await searchField(page, "Belge adı").fill("bordro");
  await page.getByRole("button", { name: "Filtrele", exact: true }).click();
  await expectPath(page, base("alfa"), { belge: "bordro" });
  const hits = docsOf("alfa", { customer: true }).filter((x) => x.title.toLocaleLowerCase("tr").includes("bordro"));
  expect(await chipNames(page)).toEqual(expectedChips(hits, (_c, n) => n > 0));
  await expect(dataRows(docTables(page))).toHaveCount(hits.length);

  await searchField(page, "Belge adı").fill("zzqq");
  await page.getByRole("button", { name: "Filtrele", exact: true }).click();
  await expect(page.getByText("Filtrelere uyan belge yok", { exact: true })).toBeVisible();
  await expect(page.getByText("Farklı harfler deneyin veya filtreleri temizleyin.")).toBeVisible();
  await expect(chip(page, "Tümü", 0)).toBeVisible();
});

test("PRJ-79 Personel alanı yalnız personel kapsamlı kategoride; proje kapsamlıda personel parametresi yok sayılır", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto(`${base("alfa")}?kategori=sozlesme`);
  await expect(searchField(page, "Personel")).toBeVisible();
  await expect(searchField(page, "Personel")).toHaveAttribute("placeholder", "Ad soyad…");
  await page.goto(`${base("alfa")}?kategori=bordro&personel=${encodeURIComponent("Zzz Yok")}`);
  await expect(searchField(page, "Personel")).toHaveCount(0);
  await expect(dataRows(docTables(page))).toHaveCount(docsOf("alfa", { customer: true, cats: ["bordro"] }).length);
});

test("PRJ-80 Dönemli kategoride Ay/Yıl; ?ay&yil yalnız o dönem; ?ay=13 yok sayılır", async ({ page }) => {
  await loginAs(page, "musteri");
  const bordro = docsOf("alfa", { customer: true, cats: ["bordro"] });
  await page.goto(`${base("alfa")}?kategori=sozlesme`);
  await expect(page.getByRole("combobox", { name: /^Ay/ })).toHaveCount(0);
  await page.goto(`${base("alfa")}?kategori=bordro`);
  await expect(page.getByRole("combobox", { name: /^Ay/ })).toBeVisible();
  await expect(page.getByRole("combobox", { name: /^Yıl/ })).toBeVisible();
  const p = period(-1);
  await page.goto(`${base("alfa")}?kategori=bordro&ay=${p.month}&yil=${p.year}`);
  const inP = bordro.filter((x) => x.periodK === -1);
  await expect(dataRows(docTables(page))).toHaveCount(inP.length);
  expect(new Set(await columnTexts(docTables(page), "Dönem"))).toEqual(new Set([periodLabel(p)]));
  await page.goto(`${base("alfa")}?kategori=bordro&ay=13`);
  await expect(dataRows(docTables(page))).toHaveCount(bordro.length);
});

test("PRJ-81 Dönemli kategoriden dönemsiz kategori çipine geçilince ay/yil düşer", async ({ page }) => {
  // Geçersiz dönem (ay=13, yil=1999) yok sayılır, adreste kalır; dönemsiz "Diğer" çipi bunları düşürür
  await loginAs(page, "musteri");
  await page.goto(`${base("alfa")}?kategori=bordro&ay=13&yil=1999`);
  const n = docsOf("alfa", { customer: true, cats: ["diger"] }).length;
  await chip(page, CATS.diger.name, n).click();
  await expectPath(page, base("alfa"), { kategori: "diger", ay: null, yil: null });
  // dönemli "Puantaj" çipi dönem parametrelerini korur
  await page.goto(`${base("alfa")}?kategori=bordro&ay=13&yil=1999`);
  await chip(page, CATS.puantaj.name, docsOf("alfa", { customer: true, cats: ["puantaj"] }).length).click();
  await expectPath(page, base("alfa"), { kategori: "puantaj", ay: "13", yil: "1999" });
});

test("PRJ-82 Müşteride “Görünürlük” alanı yok; ?gorunum=gizli yok sayılır", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto(`${base("alfa")}?gorunum=gizli`);
  await expect(field(page, "Görünürlük")).toHaveCount(0);
  await expect(chip(page, "Tümü", docsOf("alfa", { customer: true }).length)).toBeVisible();
});

test("PRJ-85 ?kategori=bordro&sayfa=99 → son geçerli sayfaya yönlendirilir", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto(`${base("alfa")}?kategori=bordro&sayfa=99`);
  // 3 bordro → tek sayfa: sayfa parametresi düşer
  await expectPath(page, base("alfa"), { kategori: "bordro", sayfa: null });
  await expect(dataRows(docTables(page))).toHaveCount(docsOf("alfa", { customer: true, cats: ["bordro"] }).length);
});

test("PRJ-86 “İndir” /api/documents/{id}; “Görüntüle” sayfa altında açılır, “Kapat” ve sayfa değişimiyle kapanır", async ({ page }) => {
  const doc = SEED.docs.find((x) => x.n === 40)!; // Hizmet Sözleşmesi (alfa, Diğer)
  await loginAs(page, "musteri");
  await page.goto(`${base("alfa")}?kategori=diger`);
  const row = docRow(page, doc.title);
  await expect(row).toContainText(doc.file);
  await expect(row.getByRole("link", { name: "İndir" })).toHaveAttribute("href", `/api/documents/${docId(doc.n)}`);
  const out = await fetchOutput(page.request, `/api/documents/${docId(doc.n)}`);
  expect([302, 303, 307]).toContain(out.status);
  expect(out.location ?? "").toContain(encodeURIComponent(doc.file).replace(/%2E/g, "."));

  const view = row.getByRole("button", { name: `${doc.title} — görüntüle` });
  await view.click();
  await expect(view).toHaveAttribute("aria-pressed", "true");
  const close = page.getByRole("button", { name: "Görüntüleyiciyi kapat" });
  await expect(close).toBeVisible();
  await expect(page.getByRole("link", { name: "PDF indir" })).toHaveAttribute("href", `/api/documents/${docId(doc.n)}`);
  await close.click();
  await expect(close).toHaveCount(0);
  await expect(view).toHaveAttribute("aria-pressed", "false");

  await view.click();
  await expect(close).toBeVisible();
  await page.getByRole("navigation", { name: "Bölümler" }).getByRole("link", { name: "Genel", exact: true }).click();
  await expectPath(page, prjUrl("alfa"));
  await expect(close).toHaveCount(0);
});

test("PRJ-87 Müşteri gizli belgenin adresini çağırınca 404", async ({ page }) => {
  const hidden = docsOf("alfa").find((x) => !x.visible)!;
  await loginAs(page, "musteri");
  const out = await fetchOutput(page.request, `/api/documents/${docId(hidden.n)}`);
  expect(out.status).toBe(404);
});

// =============================================================================== merkez (salt okunur)
test("PRJ-77 Merkez filtresizken 0 sayılı çipler de görünür", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(base("alfa"));
  expect(await chipNames(page)).toEqual(expectedChips(docsOf("alfa"), () => true));
});

test("PRJ-82 Merkez “Görünürlük=Gizli” → yalnız gizli belgeler", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(base("alfa"));
  await field(page, "Görünürlük").selectOption({ label: "Gizli" });
  await page.getByRole("button", { name: "Filtrele", exact: true }).click();
  await expectPath(page, base("alfa"), { gorunum: "gizli" });
  const hidden = docsOf("alfa").filter((x) => !x.visible);
  await expect(chip(page, "Tümü", hidden.length)).toBeVisible();
  expect((await columnTexts(docTables(page), "Görünürlük")).every((v) => v === "Gizli")).toBe(true);
  await expect(dataRows(docTables(page))).toHaveCount(hidden.length);
});

test("PRJ-84 Merkez boş kategori bölümünde “Bu belge türünde belge yok / Yukarıdaki formdan yükleyebilirsiniz.”", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(`${base("alfa")}?kategori=ozluk`);
  await expect(cardHeading(page, CATS.ozluk.name)).toBeVisible();
  await expect(page.getByText("0 belge", { exact: true })).toBeVisible();
  await expect(page.getByText("Bu belge türünde belge yok", { exact: true })).toBeVisible();
  await expect(page.getByText("Yukarıdaki formdan yükleyebilirsiniz.")).toBeVisible();
});

test("PRJ-95 ?kategori=sozlesme ile açılınca yükleme formunda Kategori varsayılanı", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(`${base("alfa")}?kategori=sozlesme`);
  await expectSelected(field(page, "Kategori"), CATS.sozlesme.name);
  await page.goto(base("alfa"));
  await expectSelected(field(page, "Kategori"), CATS[CAT_ORDER[0]].name);
});

test("PRJ-94 Dönemli kategoride Ay/Yıl varsayılanları; Personel seçimi geçmiş dahil proje personeli", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(base("alfa"));
  await field(page, "Kategori").selectOption({ label: CATS.bordro.name });
  await expectSelected(uploadAy(page), monthName(new Date().getMonth() + 1));
  await expect(uploadYil(page)).toHaveValue(String(new Date().getFullYear()));
  await expect(page.getByRole("combobox", { name: "Personel", exact: true })).toHaveCount(0);

  await field(page, "Kategori").selectOption({ label: CATS.sozlesme.name });
  await expect(uploadAy(page)).toHaveCount(0);
  const everAssigned = [...new Set(SEED.assignments.filter((a) => a.project === "alfa").map((a) => fullName(a.person)))];
  expect((await comboOptions(page, "Personel")).sort()).toEqual(everAssigned.sort());
});

test("PRJ-90 Dosyasız kayıt “Önce bir dosya yükleyin”; başlık boşsa “Başlık zorunlu”", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(base("alfa"));
  await field(page, "Kategori").selectOption({ label: CATS.diger.name });
  await page.getByRole("button", { name: "Belgeyi kaydet" }).click();
  await expect(alertMsg(page, "Başlık zorunlu")).toBeVisible();
  await expect(alertMsg(page, "Önce bir dosya yükleyin")).toBeVisible();
  await expect(statusMsg(page, "Belge yüklendi.")).toHaveCount(0);
});

test("PRJ-91 51 MB dosya → “Dosya 50 MB'tan büyük olamaz”, yükleme yapılmaz", async ({ page }, testInfo) => {
  const { writeFileSync } = await import("node:fs");
  const big = testInfo.outputPath("buyuk-51mb.pdf");
  writeFileSync(big, Buffer.alloc(51 * 1024 * 1024));
  await loginAs(page, "admin");
  await page.goto(base("alfa"));
  await docFileInput(page).setInputFiles(big);
  await expect(alertMsg(page, "Dosya 50 MB'tan büyük olamaz")).toBeVisible();
  await expect(page.getByText("buyuk-51mb.pdf yüklendi")).toHaveCount(0);
});

test("PRJ-93 Denetim kategorisi: tarih + vardiya alanları, zorunluluk, dönem tarihten türetilir", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(base("alfa"));
  await field(page, "Kategori").selectOption({ label: CATS.denetim.name });
  await expect(field(page, "Denetim tarihi")).toBeVisible();
  await expect(field(page, "Vardiya")).toBeVisible();
  await expect(uploadAy(page)).toHaveCount(0);
  await expect(uploadYil(page)).toHaveCount(0);
  await field(page, "Başlık").fill("Denetim Deneme");
  await page.getByRole("button", { name: "Belgeyi kaydet" }).click();
  await expect(alertMsg(page, "Denetim tarihini girin")).toBeVisible();
  await expect(alertMsg(page, "Gece veya gündüz seçin")).toBeVisible();
});

// =============================================================================== veri değiştirenler
test("PRJ-93 Denetim belgesi kaydedilince dönemi denetim tarihinden gelir", async ({ page }) => {
  const insp = day(-40);
  await loginAs(page, "admin");
  await uploadDocument(page, "alfa", { category: "denetim", title: "Eski Denetim Raporu", inspection: { date: insp, shift: "Gece" } });
  await page.goto(`${base("alfa")}?kategori=denetim`);
  const row = docRow(page, "Eski Denetim Raporu");
  await expect(row).toContainText(periodLabel({ year: Number(insp.slice(0, 4)), month: Number(insp.slice(5, 7)) }));
});

test("PRJ-92 Geçerli dosya: “{ad} yüklendi”; kayıt “Belge yüklendi.”, form sıfırlanır, belge “Gizli”", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(base("alfa"));
  await field(page, "Kategori").selectOption({ label: CATS.diger.name });
  await field(page, "Başlık").fill("Yeni Gizli Belge");
  const f = pdfFile("yeni-gizli.pdf");
  await docFileInput(page).setInputFiles(f);
  await expect(page.getByText(`${f.name} yüklendi`)).toBeVisible({ timeout: 30_000 });
  await page.getByRole("button", { name: "Belgeyi kaydet" }).click();
  await expect(statusMsg(page, "Belge yüklendi.")).toBeVisible();
  await expect(field(page, "Başlık")).toHaveValue("");
  await expect(page.getByText("Dosya seçmek için tıklayın (PDF, Excel, Word, görsel — en fazla 50 MB)")).toBeVisible();
  await page.goto(`${base("alfa")}?kategori=diger`);
  await expect(docRow(page, "Yeni Gizli Belge").getByRole("button", { name: "Gizli", exact: true })).toBeVisible();
  await expect(docRow(page, "Yeni Gizli Belge")).toContainText(f.name);
});

test("PRJ-96 “Müşteri bu belgeyi görebilsin” işaretli belge yetkili müşteriye anında görünür", async ({ page, browser }) => {
  await asAdmin(browser, (admin) => uploadDocument(admin, "alfa", { category: "diger", title: "Paylaşılan Belge", visible: true }));
  await loginAs(page, "musteri");
  await page.goto(`${base("alfa")}?kategori=diger`);
  await expect(docRow(page, "Paylaşılan Belge")).toHaveCount(1);
  await expect(page.getByText("Yeni Gizli Belge", { exact: true })).toHaveCount(0);
});

test("PRJ-88 Merkez “Gizli” → “Yayında” (müşteri görür) → tekrar “Gizli”", async ({ page, browser }) => {
  const doc = docsOf("alfa", { cats: ["diger"] }).find((x) => !x.visible)!; // İç Değerlendirme Notu
  await loginAs(page, "admin");
  await page.goto(`${base("alfa")}?kategori=diger`);
  await docRow(page, doc.title).getByRole("button", { name: "Gizli", exact: true }).click();
  await expect(docRow(page, doc.title).getByRole("button", { name: "Yayında", exact: true })).toBeVisible();

  const ctx = await browser.newContext({ locale: "tr-TR", timezoneId: "Europe/Istanbul" });
  const cust = await ctx.newPage();
  await loginAs(cust, "musteri");
  await cust.goto(`${base("alfa")}?kategori=diger`);
  await expect(dataRows(tableWith(cust, "Dönem"), doc.title)).toHaveCount(1);

  await docRow(page, doc.title).getByRole("button", { name: "Yayında", exact: true }).click();
  await expect(docRow(page, doc.title).getByRole("button", { name: "Gizli", exact: true })).toBeVisible();
  await cust.reload();
  await expect(dataRows(tableWith(cust, "Dönem"), doc.title)).toHaveCount(0);
  await ctx.close();
});

test("PRJ-76 12 belgeli kategori: Tümü'nde 10 satır + “Tümünü gör (12)”; tek kategoride sayfalama", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(base("alfa"));
  const have = Number((await typeChips(page).getByRole("link", { name: new RegExp(`^${esc(CATS.diger.name)} \\(\\d+\\)$`) }).innerText()).match(/\((\d+)\)/)![1]);
  for (let i = have; i < 12; i++) await uploadDocument(page, "alfa", { category: "diger", title: `Toplu Belge ${i + 1}` });
  await page.goto(base("alfa"));
  await expect(chip(page, CATS.diger.name, 12)).toBeVisible();
  const all = page.getByRole("link", { name: /^Tümünü gör \(12\)/ });
  await expect(all).toBeVisible();
  await all.click();
  await expectPath(page, base("alfa"), { kategori: "diger" });
  expect(new URL(page.url()).hash).toBe("#liste");
  await expect(dataRows(docTables(page))).toHaveCount(10);
  await expect(pagination(page).getByText(pagingText(1, 10, 12))).toBeVisible();
});

test("PRJ-89 Çöp kutusu onaysız siler; belge listeden ve indirme adresinden kalkar", async ({ page }) => {
  const doc = SEED.docs.find((x) => x.n === 40)!;
  await loginAs(page, "admin");
  // PRJ-76 "Diğer"i 12 belgeye tamamlar; en yenisi üstte, bu seed belgesi 2. sayfaya düşer: adıyla süzülür
  await page.goto(`${base("alfa")}?kategori=diger&belge=${encodeURIComponent(doc.title)}`);
  await docRow(page, doc.title).getByRole("button", { name: `${doc.title} belgesini sil` }).click();
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
  await expect(docRow(page, doc.title)).toHaveCount(0);
  const out = await fetchOutput(page.request, `/api/documents/${docId(doc.n)}`);
  expect(out.status).toBe(404);
});

test("PRJ-74 Yalnız payroll.read yetkili müşteri: yalnız bordro kategorisi, yalnız yayındaki belgeler", async ({ page, browser }) => {
  await setRolePerms(browser, { scope: "customer", roleName: fx.roles.musteriDar.name, add: ["payroll.read"] });
  await loginAs(page, "musteriDar");
  await page.goto(base("delta"));
  const bordro = docsOf("delta", { customer: true, cats: ["bordro"] });
  expect(await chipNames(page)).toEqual([`Tümü (${bordro.length})`, `${CATS.bordro.name} (${bordro.length})`]);
  await expect(cardHeading(page, CATS.bordro.name)).toBeVisible();
  await expect(cardHeading(page, "Belge yükle")).toHaveCount(0);
  await expect(page.getByRole("columnheader", { name: "Görünürlük" })).toHaveCount(0);
  // bordro gizlenince müşteri görmez
  await asAdmin(browser, async (admin) => {
    await admin.goto(`${base("delta")}?kategori=bordro`);
    for (const d of bordro) await dataRows(tableWith(admin, "Dönem"), d.title).getByRole("button", { name: "Yayında", exact: true }).click();
    await expect(admin.getByRole("button", { name: "Yayında", exact: true })).toHaveCount(0);
  });
  await page.reload();
  await expect(chip(page, "Tümü", 0)).toBeVisible();
});

test("PRJ-83 Hiç görünür belgesi olmayan projede müşteri “Henüz belge yok”", async ({ page, browser }) => {
  const docs = docsOf("beta", { customer: true });
  await asAdmin(browser, async (admin) => {
    await admin.goto(base("beta"));
    for (const d of docs) {
      await admin.goto(`${base("beta")}?kategori=${d.cat}`);
      await dataRows(tableWith(admin, "Dönem"), d.title).getByRole("button", { name: "Yayında", exact: true }).click();
      await expect(dataRows(tableWith(admin, "Dönem"), d.title).getByRole("button", { name: "Gizli", exact: true })).toBeVisible();
    }
  });
  await loginAs(page, "musteri");
  await page.goto(base("beta"));
  await expect(page.getByText("Henüz belge yok", { exact: true })).toBeVisible();
  await expect(page.getByText("Merkez belge paylaştığında burada görünür.")).toBeVisible();
  void P; void thisYear;
});
