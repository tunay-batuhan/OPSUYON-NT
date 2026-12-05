/**
 * İZİN YÖNETİMİ — /izinler, /izinler/tatiller (envanter: docs/expo-gecis/envanter/operasyon.md §2).
 * Sıra: önce salt okunur denetimler, sonra yetki/modül değiştiren testler, en sonda veri değiştirenler.
 * Not: /izinler her açılışta syncLeaveBalances() çalıştırır (hakkı doğmuş personele bakiye satırı açar).
 */
import { writeFileSync } from "node:fs";
import type { Locator, Page } from "@playwright/test";
import { expect, fetchOutput, freshData, fx, loginAs, test, exactLabel } from "../../lib/harness";
import {
  alertMsg, cardHeading, day, expectPath, hrefOf, pageHeading, pdfFile, sectionTabs, setModule, setRolePerms, tableWith, dataRows, today, filterSelect,
} from "./_helpers";

freshData();

// ------------------------------------------------------------------------------------------------ yerel yardımcılar
type PKey = keyof typeof fx.personnel;
type Person = { id: string; fullName: string; firstName: string; lastName: string };
const person = (k: PKey) => fx.personnel[k] as unknown as Person;

/**
 * seed.sql §7 izin kayıtları ve bakiyeleri. fixtures.mjs'te izin bloğu YOK; buradaki değerler seed ile birebir
 * aynıdır ve fixtures.mjs'e (ör. fx.leaves) taşınmalıdır.
 */
const LEAVE_RECORDS = {
  ahmetYillik: { personnel: "ahmet", project: "alfa", type: "yillik", startDays: -12, days: 3, hasDoc: true },
  ahmetBabalik: { personnel: "ahmet", project: "alfa", type: "babalik", startDays: -40, days: 5, hasDoc: false },
  mehmetRaporlu: { personnel: "mehmet", project: "alfa", type: "raporlu", startDays: -5, days: 1, hasDoc: false },
  mehmetYillik: { personnel: "mehmet", project: "alfa", type: "yillik", startDays: -80, days: 22, hasDoc: false },
  ayseMazeret: { personnel: "ayse", project: "beta", type: "mazeret", startDays: -3, days: 1, hasDoc: false },
  fatmaUcretsiz: { personnel: "fatma", project: "beta", type: "ucretsiz", startDays: -20, days: 5, hasDoc: false },
  canYillik: { personnel: "can", project: "delta", type: "yillik", startDays: 10, days: 4, hasDoc: false },
} as const;
const LEAVE_BALANCES = {
  ahmet: { entitled: 14, carried: 2, used: 3 },
  mehmet: { entitled: 20, carried: 0, used: 22 },
  can: { entitled: 14, carried: 0, used: 4 },
} as const;
type RecKey = keyof typeof LEAVE_RECORDS;

/** Arayüzdeki tür adları (src/lib/format.ts LEAVE_TYPE_LABELS). */
const TYPE_LABEL: Record<string, string> = {
  yillik: "Yıllık İzin", ucretsiz: "Ücretsiz İzin", raporlu: "Raporlu (İstirahat)", mazeret: "Mazeret İzni", babalik: "Babalık İzni",
};

const thisYear = () => Number(today().slice(0, 4));
/** Kayıt bu yılın listesinde mi? (liste varsayılan olarak bu yılın kayıtlarını gösterir) */
const inYear = (k: RecKey) => day(LEAVE_RECORDS[k].startDays).startsWith(String(thisYear()));
/** Kişinin bu yılki "Kalan izin"i: bakiye kalan − bu yıl kaydedilmiş yıllık izin günleri. */
function expectedLeft(p: keyof typeof LEAVE_BALANCES) {
  const b = LEAVE_BALANCES[p];
  const recorded = (Object.keys(LEAVE_RECORDS) as RecKey[])
    .filter((k) => LEAVE_RECORDS[k].personnel === p && LEAVE_RECORDS[k].type === "yillik" && inYear(k))
    .reduce((s, k) => s + LEAVE_RECORDS[k].days, 0);
  return { left: b.entitled + b.carried - b.used - recorded, recorded };
}
/** tr-TR sayı: eksi işareti "-" ya da "−" olabilir. */
const numRe = (n: number) => (n < 0 ? `[-−]${Math.abs(n)}` : String(n));

const recordsTable = (page: Page) => tableWith(page, "Kategori");
const balancesTable = (page: Page) => tableWith(page, "Hak edilen");

/** Sütun adına göre hücre (başlık sırası tablonun kendisinden okunur). */
async function cellOf(table: Locator, row: Locator, column: string): Promise<Locator> {
  await expect(table.getByRole("columnheader").first()).toBeVisible(); // tablo gelmeden başlıklar okunmasın
  const heads = await table.getByRole("columnheader").allTextContents();
  const i = heads.findIndex((h) => h.trim().toLocaleLowerCase("tr") === column.toLocaleLowerCase("tr"));
  expect(i, `"${column}" sütunu`).toBeGreaterThanOrEqual(0);
  return row.getByRole("cell").nth(i);
}

/** Kayıt satırı: personel adı + tür adı. */
const recordRow = (page: Page, k: RecKey) =>
  dataRows(recordsTable(page), person(LEAVE_RECORDS[k].personnel).fullName).filter({ hasText: TYPE_LABEL[LEAVE_RECORDS[k].type] });
const balanceRow = (page: Page, p: PKey) => dataRows(balancesTable(page), person(p).fullName);

// ------------------------------------------------------------------------------------------------ salt okunur
test("IZN-30 /izinler/tatiller kaldırıldı: /izinler'e yönlenir", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/izinler/tatiller");
  await expectPath(page, "/izinler");
  await expect(pageHeading(page, "İzin Yönetimi")).toBeVisible();
});

test("IZN-1 Merkez (leaves.read + manage): sekmeler, iki kart, sil/kalem/Düzelt/Evrak yükle görünür", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/izinler");
  await expect(pageHeading(page, "İzin Yönetimi")).toBeVisible();
  await expect(page.getByText("Personelin izin kayıtları, kalan yıllık izin süresi ve izin evrakları.")).toBeVisible();
  const tabs = sectionTabs(page);
  await expect(tabs.getByRole("link", { name: "İzin kayıtları" })).toHaveAttribute("aria-current", "page");
  await expect(tabs.getByRole("link", { name: "İzin evrakı ekle" })).toBeVisible();

  const y = thisYear();
  await expect(cardHeading(page, `${y} izin kayıtları`)).toBeVisible();
  await expect(cardHeading(page, `${y} yıllık izin bakiyeleri`)).toBeVisible();
  await expect(page.getByText(/kalan = hak edilen \+ devreden − kullanılan\. .*“Düzelt” ile kalan izni elle değiştirebilirsiniz\./)).toBeVisible();

  const visible = (Object.keys(LEAVE_RECORDS) as RecKey[]).filter(inYear);
  expect(visible.length).toBeGreaterThan(0);
  await expect(page.getByText(`${visible.length} kayıt · kayıtlar tek satırda gösterilir`)).toBeVisible();
  await expect(page.getByRole("button", { name: "İzin kaydını sil" })).toHaveCount(visible.length);

  const k = visible[0];
  const row = recordRow(page, k);
  await expect(row.getByRole("button", { name: `${person(LEAVE_RECORDS[k].personnel).fullName} — izin gününü düzelt` })).toBeVisible();
  await expect(balanceRow(page, "ahmet").getByRole("button", { name: `${person("ahmet").fullName} — izin bakiyesini düzelt` })).toBeVisible();
  // evrakı olmayan kayıtta yükleme alanı
  const noDoc = visible.find((r) => !LEAVE_RECORDS[r].hasDoc)!;
  await expect(recordRow(page, noDoc).getByLabel("Evrak yükle")).toBeAttached();
});

test("IZN-4 ?yil=geçen yıl: kart başlıkları o yılı gösterir", async ({ page }) => {
  const y = thisYear() - 1;
  await loginAs(page, "admin");
  await page.goto(`/izinler?yil=${y}`);
  await expect(cardHeading(page, `${y} izin kayıtları`)).toBeVisible();
  await expect(cardHeading(page, `${y} yıllık izin bakiyeleri`)).toBeVisible();
  await expect(filterSelect(page, "Yıl")).toHaveValue(String(y));
});

test("IZN-5 Süzgeçler: proje, ad, tür, evrak var/yok ayrı ayrı doğru alt küme; eşleşmezse boş durum", async ({ page }) => {
  await loginAs(page, "admin");
  const keys = (Object.keys(LEAVE_RECORDS) as RecKey[]).filter(inYear);

  // tür = raporlu (arayüzden)
  await page.goto("/izinler");
  await filterSelect(page, "İzin türü").selectOption({ label: TYPE_LABEL.raporlu });
  await page.getByRole("button", { name: "Filtrele" }).click();
  await expectPath(page, "/izinler", { tur: "raporlu" });
  const raporlu = keys.filter((k) => LEAVE_RECORDS[k].type === "raporlu");
  await expect(dataRows(recordsTable(page))).toHaveCount(raporlu.length);
  for (const k of raporlu) await expect(recordRow(page, k)).toHaveCount(1);

  // proje
  await page.goto(`/izinler?proje=${fx.projects.beta.id}`);
  const beta = keys.filter((k) => LEAVE_RECORDS[k].project === "beta");
  await expect(dataRows(recordsTable(page))).toHaveCount(beta.length);
  for (const r of await dataRows(recordsTable(page)).all()) await expect(r).toContainText(fx.projects.beta.name);

  // ad
  await page.goto(`/izinler?ad=${encodeURIComponent(person("mehmet").lastName)}`);
  const mehmet = keys.filter((k) => LEAVE_RECORDS[k].personnel === "mehmet");
  await expect(dataRows(recordsTable(page))).toHaveCount(mehmet.length);
  for (const r of await dataRows(recordsTable(page)).all()) await expect(r).toContainText(person("mehmet").fullName);

  // evrak var / yok
  await page.goto("/izinler?evrak=var");
  const withDoc = keys.filter((k) => LEAVE_RECORDS[k].hasDoc);
  await expect(dataRows(recordsTable(page))).toHaveCount(withDoc.length);
  await page.goto("/izinler?evrak=yok");
  await expect(dataRows(recordsTable(page))).toHaveCount(keys.length - withDoc.length);
  for (const k of withDoc) await expect(recordRow(page, k)).toHaveCount(0);

  // eşleşme yok
  await page.goto("/izinler?ad=zzzqqq");
  await expect(page.getByText("Filtrelere uyan izin kaydı yok")).toBeVisible();
  await expect(page.getByText("“İzin evrakı ekle” sekmesinden izin ve imzalı evrakı birlikte kaydedebilirsiniz.")).toBeVisible();
});

test("IZN-6 Raporlu kayıtta tür rozeti + \"bakiyeden düşmez\"; yıllıkta bu not yok", async ({ page }) => {
  test.skip(!inYear("mehmetRaporlu") || !inYear("ahmetYillik"), "seed kaydı bu yılın listesinde değil (yıl başı)");
  await loginAs(page, "admin");
  await page.goto("/izinler");
  const rap = await cellOf(recordsTable(page), recordRow(page, "mehmetRaporlu"), "Kategori");
  await expect(rap).toContainText(TYPE_LABEL.raporlu);
  await expect(rap.getByText("bakiyeden düşmez")).toBeVisible();
  const yil = await cellOf(recordsTable(page), recordRow(page, "ahmetYillik"), "Kategori");
  await expect(yil).toContainText(TYPE_LABEL.yillik);
  await expect(yil.getByText("bakiyeden düşmez")).toHaveCount(0);
});

test("IZN-7 Kalan izin = bakiye − yıl içi yıllık kayıtlar; süzgeçten bağımsız; eksi değer", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/izinler");
  const a = expectedLeft("ahmet");
  const m = expectedLeft("mehmet");

  // bakiye kartı: Kullanılan = elle düşülen + kayıtlı, Kalan (kayıtlar dahil)
  const bt = balancesTable(page);
  await expect(await cellOf(bt, balanceRow(page, "ahmet"), "Kalan (kayıtlar dahil)")).toHaveText(new RegExp(`^${numRe(a.left)}$`));
  await expect(await cellOf(bt, balanceRow(page, "ahmet"), "Kullanılan")).toHaveText(String(LEAVE_BALANCES.ahmet.used + a.recorded));
  await expect(await cellOf(bt, balanceRow(page, "mehmet"), "Kalan (kayıtlar dahil)")).toHaveText(new RegExp(`^${numRe(m.left)}$`));
  expect(m.left).toBeLessThan(0); // eksi bakiye (arayüzde kırmızı; renk erişilebilir adla denetlenemez)

  // kayıt satırlarında aynı değer; tür süzgeci değişse de aynı
  if (inYear("ahmetYillik")) {
    await expect(await cellOf(recordsTable(page), recordRow(page, "ahmetYillik"), "Kalan izin")).toHaveText(`${a.left} gün`);
  }
  if (inYear("ahmetBabalik")) {
    await page.goto("/izinler?tur=babalik");
    await expect(await cellOf(recordsTable(page), recordRow(page, "ahmetBabalik"), "Kalan izin")).toHaveText(`${a.left} gün`);
  }
  if (inYear("mehmetRaporlu")) {
    await page.goto("/izinler?tur=raporlu");
    await expect(await cellOf(recordsTable(page), recordRow(page, "mehmetRaporlu"), "Kalan izin")).toHaveText(new RegExp(`^${numRe(m.left)} gün$`));
  }
});

test("IZN-9 Bakiye araması yalnız eşleşeni gösterir; \"Aramayı temizle\" diğer süzgeçleri korur", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(`/izinler?tur=yillik`);
  await page.getByRole("searchbox", { name: "Personel ara" }).fill(person("mehmet").lastName);
  await page.getByRole("button", { name: "Ara", exact: true }).click();
  await expectPath(page, "/izinler", { tur: "yillik", bkisi: person("mehmet").lastName });
  await expect(dataRows(balancesTable(page))).toHaveCount(1);
  await expect(balanceRow(page, "mehmet")).toHaveCount(1);

  await page.getByRole("link", { name: "Aramayı temizle" }).click();
  await page.waitForURL((u) => u.pathname === "/izinler" && !u.searchParams.has("bkisi") && u.searchParams.get("tur") === "yillik");
  await expect(balanceRow(page, "ahmet")).toHaveCount(1);

  await page.goto("/izinler?bkisi=zzzqqq");
  await expect(page.getByText("Aramaya uyan personel bakiyesi yok")).toBeVisible();
});

test("IZN-16 Proje seçiliyken \"Bakiye gir\" /projeler/<id>/izinler'e gider; proje yokken görünmez", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/izinler");
  await expect(page.getByRole("link", { name: "Bakiye gir" })).toHaveCount(0);
  await page.goto(`/izinler?proje=${fx.projects.alfa.id}`);
  const link = page.getByRole("link", { name: "Bakiye gir" });
  expect((await hrefOf(link)).pathname).toBe(`/projeler/${fx.projects.alfa.id}/izinler`);
  await link.click();
  await expectPath(page, `/projeler/${fx.projects.alfa.id}/izinler`);
});

test("IZN-15 \"Evrak görüntüle\" belgeyi sayfa altındaki görüntüleyicide açar; \"Kapat\" kapatır", async ({ page }) => {
  test.skip(!inYear("ahmetYillik"), "evraklı seed kaydı bu yılın listesinde değil (yıl başı)");
  await loginAs(page, "admin");
  await page.goto("/izinler");
  const view = recordRow(page, "ahmetYillik").getByRole("button", { name: /evrak görüntüle/i });
  await view.click();
  await expect(view).toHaveAttribute("aria-pressed", "true");
  const close = page.getByRole("button", { name: "Görüntüleyiciyi kapat" });
  await expect(close).toBeVisible();
  await expect(page.getByRole("link", { name: "PDF indir" })).toBeVisible();
  await close.click();
  await expect(close).toBeHidden();
  await expect(view).toHaveAttribute("aria-pressed", "false");
});

// ------------------------------------------------------------------------------------------------ yetki / modül değiştirenler
test("IZN-2 Merkez (yalnız leaves.read): sekme yok, sil/kalem/Düzelt/yükleme yok; evraksız kayıtta \"—\"", async ({ page, browser }) => {
  await setRolePerms(browser, { scope: "staff", roleName: fx.roles.kisitli.name, add: ["leaves.read"] });
  await loginAs(page, "kisitli");
  await page.goto("/izinler");
  await expect(pageHeading(page, "İzin Yönetimi")).toBeVisible();
  await expect(sectionTabs(page)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "İzin kaydını sil" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /izin gününü düzelt$/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /izin bakiyesini düzelt$/ })).toHaveCount(0);
  await expect(page.getByLabel("Evrak yükle")).toHaveCount(0);
  await expect(page.getByText(/“Düzelt” ile kalan izni elle değiştirebilirsiniz/)).toHaveCount(0);
  const noDoc = (Object.keys(LEAVE_RECORDS) as RecKey[]).find((k) => inYear(k) && !LEAVE_RECORDS[k].hasDoc)!;
  await expect(await cellOf(recordsTable(page), recordRow(page, noDoc), "Evrak")).toHaveText("—");
});

test("IZN-3 Müşteri: izin_yonetimi kapalıyken /personel/izinler'e yönlenir; açıkken yalnız görüntüleme", async ({ page, browser }) => {
  await loginAs(page, "musteri");
  await page.goto("/izinler");
  await expectPath(page, "/personel/izinler");

  await setModule(browser, "izin_yonetimi", true);
  await page.goto("/izinler");
  await expectPath(page, "/izinler");
  await expect(pageHeading(page, "İzin Yönetimi")).toBeVisible();
  await expect(sectionTabs(page)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "İzin kaydını sil" })).toHaveCount(0);
  await expect(page.getByLabel("Evrak yükle")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /izin bakiyesini düzelt$/ })).toHaveCount(0);
  // müşteri yalnız kendi projelerinin (alfa, beta) kayıtlarını görür
  await expect(dataRows(recordsTable(page), person("can").fullName)).toHaveCount(0);
});

// ------------------------------------------------------------------------------------------------ veri değiştirenler
test("IZN-14 \"Evrak yükle\" ile PDF: \"Evrak yüklendi · sayfayı yenileyin\"; yenileyince görüntüle + indir; 60 MB reddedilir", async ({ page }) => {
  test.skip(!inYear("mehmetRaporlu") || !inYear("ahmetBabalik"), "seed kaydı bu yılın listesinde değil (yıl başı)");
  await loginAs(page, "admin");
  await page.goto("/izinler");
  const row = recordRow(page, "mehmetRaporlu");
  await row.getByLabel("Evrak yükle").setInputFiles(pdfFile("izin-evraki.pdf"));
  await expect(row.getByText("Evrak yüklendi · sayfayı yenileyin")).toBeVisible();

  await page.reload();
  const row2 = recordRow(page, "mehmetRaporlu");
  await expect(row2.getByRole("button", { name: /evrak görüntüle/i })).toBeVisible();
  const dl = row2.getByRole("link", { name: "İndir" });
  const out = await fetchOutput(page.request, (await hrefOf(dl)).pathname);
  expect([200, 302, 307]).toContain(out.status);
  await expect(row2.getByLabel("Değiştir")).toBeAttached();

  // 60 MB: Playwright 50 MB'tan büyük tamponu kabul etmez, dosya diske yazılır
  const big = test.info().outputPath("izin-60mb.pdf");
  writeFileSync(big, Buffer.alloc(60 * 1024 * 1024));
  const other = recordRow(page, "ahmetBabalik");
  await other.getByLabel("Evrak yükle").setInputFiles(big);
  await expect(alertMsg(other, "Dosya 50 MB'tan büyük olamaz.")).toBeVisible();
});

test("IZN-11 Kalem: \"0,5\" kaydedilir; \"0\" ve \"400\" reddedilir", async ({ page }) => {
  test.skip(!inYear("mehmetRaporlu"), "seed kaydı bu yılın listesinde değil (yıl başı)");
  await loginAs(page, "admin");
  await page.goto("/izinler");
  const name = person("mehmet").fullName;
  const open = () => recordRow(page, "mehmetRaporlu").getByRole("button", { name: `${name} — izin gününü düzelt` }).click();
  const dlg = page.getByRole("dialog", { name: "İzin gününü düzelt" });

  await open();
  await expect(dlg.getByText(`${name} için bu izinde bakiyeden düşecek gün. Yarım gün için 0,5 yazabilirsiniz; tarihler değişmez.`)).toBeVisible();
  for (const bad of ["0", "400"]) {
    await dlg.getByLabel("Gün (izin süresi)").fill(bad);
    await dlg.getByRole("button", { name: "Kaydet" }).click();
    await expect(alertMsg(dlg, "Gün sayısı 0,5 ile 365 arasında olmalı.")).toBeVisible();
  }
  await dlg.getByLabel("Gün (izin süresi)").fill("0,5");
  await dlg.getByRole("button", { name: "Kaydet" }).click();
  await expect(dlg).toBeHidden();
  await expect(await cellOf(recordsTable(page), recordRow(page, "mehmetRaporlu"), "Süre")).toContainText("0,5 gün");
});

test("IZN-10 Çöp kutusu onaysız siler; satır kalkar, kalan izin yeniden hesaplanır", async ({ page }) => {
  test.skip(!inYear("ahmetYillik"), "seed kaydı bu yılın listesinde değil (yıl başı)");
  await loginAs(page, "admin");
  await page.goto("/izinler");
  const before = expectedLeft("ahmet").left;
  const kalan = async () => cellOf(balancesTable(page), balanceRow(page, "ahmet"), "Kalan (kayıtlar dahil)");
  await expect(await kalan()).toHaveText(new RegExp(`^${numRe(before)}$`));

  await recordRow(page, "ahmetYillik").getByRole("button", { name: "İzin kaydını sil" }).click();
  await expect(confirmOrNothing(page)).toHaveCount(0); // onay penceresi yok
  await expect(recordRow(page, "ahmetYillik")).toHaveCount(0);
  await expect(await kalan()).toHaveText(new RegExp(`^${numRe(before + LEAVE_RECORDS.ahmetYillik.days)}$`));
});
const confirmOrNothing = (page: Page) => page.getByRole("alertdialog");

test("IZN-12 Düzelt: \"Kalan izin hakkı\" 10 → Hak edilen ayarlanır, özet 10 gün, tablo güncellenir; -1 reddedilir", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/izinler");
  const name = person("can").fullName;
  const y = thisYear();
  const { recorded } = expectedLeft("can");
  const b = LEAVE_BALANCES.can;
  const open = () => balanceRow(page, "can").getByRole("button", { name: `${name} — izin bakiyesini düzelt` }).click();
  const dlg = page.getByRole("dialog", { name: `${y} izin bakiyesini düzelt` });

  await open();
  await expect(dlg.getByText(`${name}. Kalan = hak edilen + devreden − elle düşülen − kayıtlı yıllık izinler (${recorded} gün).`)).toBeVisible();
  await dlg.getByLabel("Kalan izin hakkı").fill("10");
  await expect(dlg.getByLabel("Hak edilen")).toHaveValue(String(10 + b.used + recorded - b.carried));
  await expect(dlg.getByText(/Kaydedince kalan:\s*10 gün/)).toBeVisible();
  await dlg.getByRole("button", { name: "Kaydet" }).click();
  await expect(dlg).toBeHidden();
  await expect(await cellOf(balancesTable(page), balanceRow(page, "can"), "Kalan (kayıtlar dahil)")).toHaveText("10");

  await open();
  await dlg.getByLabel("Elle düşülen").fill("-1");
  await dlg.getByRole("button", { name: "Kaydet" }).click();
  await expect(alertMsg(dlg, "Gün alanları 0 ile 999 arasında sayı olmalı (yarım gün için 0,5).")).toBeVisible();
  await dlg.getByRole("button", { name: "Vazgeç" }).click();
  await expect(dlg).toBeHidden();
});

test("IZN-13 Elle düzeltilmiş bakiye, sayfa yeniden açılınca (senkron) değişmez", async ({ page }) => {
  await loginAs(page, "admin");
  // IZN-12'de elle 10'a çekilen bakiye; iki ekran da açılışta syncLeaveBalances() çalıştırır
  await page.goto("/izinler/ekle");
  await page.goto("/izinler");
  await expect(await cellOf(balancesTable(page), balanceRow(page, "can"), "Kalan (kayıtlar dahil)")).toHaveText("10");
});
