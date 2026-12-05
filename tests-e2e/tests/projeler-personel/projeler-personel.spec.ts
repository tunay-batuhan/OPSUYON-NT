/**
 * Proje › Personel sekmesi (/projeler/[id]/personel). Envanter: projeler-personel.md PRJ-35…PRJ-54.
 * Ön koşul: "Projeler" müşteri ekranı seed'de KAPALI; dosya başında açılır.
 * Sıra: salt okunur (müşteri, merkez) → atama / görevden alma / içe aktarma gibi veri değiştirenler.
 */
import type { Page } from "@playwright/test";
import { expect, freshData, fx, loginAs, test } from "../../lib/harness";
import {
  P, PER, activeIn, alertMsg, asAdmin, cardHeading, cellTexts, chooseOption, columnTexts, comboOptions, confirmDialog, confirmWith,
  createProject, dataRows, day, dmy, endedIn, esc, expectPath, field, fullName, gotoNotFound, main, newPeopleRows,
  pagination, pagingText, prjUrl, runImport, setModule, statusMsg, tableWith, today, uniq, xlsxFile,
} from "./_helpers";

freshData();
test.beforeAll(async ({ browser }) => {
  await setModule(browser, "projeler", true);
});

const statusChips = (page: Page) => page.getByRole("group", { name: "Durum filtresi" });
const chipLink = (page: Page, name: "Aktif" | "Ayrılan" | "Tümü") => statusChips(page).getByRole("link", { name, exact: true });
const table = (page: Page) => tableWith(page, "Ünvan / görev");
const counter = (a: number, l: number) => `${a} aktif · ${l} ayrılan`;
const names = (page: Page) => columnTexts(table(page), "Personel");
const assignCard = (page: Page) => cardHeading(page, "Personel ata");
const endBtn = (page: Page, name: string) => dataRows(table(page), name).getByRole("button", { name: "Görevden al", exact: true });

// =============================================================================== müşteri (salt okunur)
test("PRJ-35 Müşteri: Proje personeli kartı, “Aktif” seçili, yalnız aktifler; yönetim yok, adlar bağlantı değil", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto(prjUrl("alfa", "personel"));
  await expect(cardHeading(page, "Proje personeli")).toBeVisible();
  await expect(chipLink(page, "Aktif")).toHaveAttribute("aria-current", "true");
  await expect(chipLink(page, "Tümü")).not.toHaveAttribute("aria-current", "true");
  expect((await names(page)).sort()).toEqual(activeIn("alfa").map((a) => fullName(a.person)).sort());
  await expect(dataRows(table(page))).toHaveCount(activeIn("alfa").length);
  await expect(assignCard(page)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Görevden al" })).toHaveCount(0);
  await expect(main(page).getByRole("link", { name: fullName("ahmet"), exact: true })).toHaveCount(0);
  await expect(table(page).getByRole("columnheader")).toHaveText(["Personel", "Ünvan / görev", "Başlangıç", "Bitiş", "Durum"]);
});

test("PRJ-36 personnel.read yetkisi olmayan kullanıcı → 404", async ({ page }) => {
  // test_musteri_dar: delta'da personnel.read üyelik istisnasıyla engelli
  await loginAs(page, "musteriDar");
  await gotoNotFound(page, prjUrl("delta", "personel"));
});

test("PRJ-37 “Ayrılan” çipi: yalnız bitişi dolu satırlar, rozet “Ayrıldı”", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto(prjUrl("alfa", "personel"));
  await chipLink(page, "Ayrılan").click();
  await expectPath(page, prjUrl("alfa", "personel"), { durum: "ayrildi" });
  await expect(chipLink(page, "Ayrılan")).toHaveAttribute("aria-current", "true");
  const ended = endedIn("alfa");
  await expect(dataRows(table(page))).toHaveCount(ended.length);
  for (const a of ended) {
    const row = dataRows(table(page), fullName(a.person));
    await expect(row.getByText("Ayrıldı", { exact: true })).toBeVisible();
    await expect(row).toContainText(dmy(day(a.endDays!)));
  }
});

test("PRJ-38 “Tümü”: aktifler önce, sonra bitiş tarihi azalan", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto(prjUrl("alfa", "personel"));
  await chipLink(page, "Tümü").click();
  await expectPath(page, prjUrl("alfa", "personel"), { durum: "tumu" });
  const all = [...activeIn("alfa"), ...endedIn("alfa")];
  const expected = all
    .slice()
    .sort((a, b) => {
      if ((a.endDays === null) !== (b.endDays === null)) return a.endDays === null ? -1 : 1;
      if (a.endDays !== b.endDays) return (b.endDays ?? 0) - (a.endDays ?? 0);
      return b.startDays - a.startDays;
    })
    .map((a) => fullName(a.person));
  expect(await names(page)).toEqual(expected);
  const status = await columnTexts(table(page), "Durum");
  expect(status).toEqual(expected.map((_, i) => (i < activeIn("alfa").length ? "Aktif" : "Ayrıldı")));
});

test("PRJ-39 ?durum=xyz → “Aktif” filtresi", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto(`${prjUrl("alfa", "personel")}?durum=xyz`);
  await expect(chipLink(page, "Aktif")).toHaveAttribute("aria-current", "true");
  await expect(dataRows(table(page))).toHaveCount(activeIn("alfa").length);
});

test("PRJ-40 Kart açıklaması toplam sayıları gösterir ve ad aramasıyla değişmez", async ({ page }) => {
  await loginAs(page, "musteri");
  const c = counter(activeIn("alfa").length, endedIn("alfa").length);
  await page.goto(prjUrl("alfa", "personel"));
  await expect(page.getByText(c, { exact: true })).toBeVisible();
  await page.goto(`${prjUrl("alfa", "personel")}?ad=${encodeURIComponent(PER.ahmet.firstName)}`);
  await expect(dataRows(table(page))).toHaveCount(1);
  await expect(page.getByText(c, { exact: true })).toBeVisible();
});

test("PRJ-41 “Ad soyad” araması adrese yazılır; durum çipi aramayı korur", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto(prjUrl("beta", "personel"));
  await field(page, "Ad soyad").fill("ayş");
  await page.getByRole("button", { name: "Filtrele", exact: true }).click();
  await expectPath(page, prjUrl("beta", "personel"), { ad: "ayş", durum: "aktif" });
  expect(await names(page)).toEqual([fullName("ayse")]);
  await chipLink(page, "Tümü").click();
  await expectPath(page, prjUrl("beta", "personel"), { ad: "ayş", durum: "tumu" });
  await expect(field(page, "Ad soyad")).toHaveValue("ayş");
});

test("PRJ-42 Eşleşmeyen ad araması → “Aramaya uyan personel yok”", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto(`${prjUrl("alfa", "personel")}?ad=zzzz`);
  await expect(page.getByText("Aramaya uyan personel yok", { exact: true })).toBeVisible();
  await expect(table(page)).toHaveCount(0);
});

// =============================================================================== merkez (salt okunur)
test("PRJ-46 Merkez “Personel ata” kartı; adaylar yalnız firmanın/firmasız, ayrılmamış ve boştaki personel (Ad — Ünvan)", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(prjUrl("alfa", "personel"));
  await expect(assignCard(page)).toBeVisible();
  await expect(page.getByText("Bu projenin firmasının kadrosundaki (veya henüz bir firmaya bağlanmamış) personeli görevlendirin.")).toBeVisible();
  await expect(field(page, "Görev")).toHaveAttribute("placeholder", "Örn. Güvenlik görevlisi");
  await expect(page.getByText("Boşsa bugün", { exact: true })).toBeVisible();
  // Anadolu'nun tüm personeli görevde ya da ayrılmış; firmasız Emre Şahin (pasif, ayrılmamış) tek aday
  const opts = await comboOptions(page, "Personel");
  expect(opts).toEqual([`${fullName("emre")} — ${PER.emre.title}`]);
});

test("PRJ-47 Başka projede görevli firma personeli “Ad — Proje” listesi; yoksa bilgi metni", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(prjUrl("alfa", "personel"));
  await expect(page.getByText("Bir personel aynı anda yalnızca 1 projede görevli olabilir.")).toBeVisible();
  for (const k of ["ayse", "fatma"] as const) {
    await expect(main(page).getByRole("listitem").filter({ hasText: new RegExp(`^\\s*${esc(fullName(k))}\\s*— ${esc(P.beta.name)}\\s*$`) })).toBeVisible();
  }
  await page.goto(prjUrl("epsilon", "personel"));
  await expect(page.getByText("Bu firmanın kadrosunda başka bir projede görevli personel yok; boştaki kadronun tamamı yukarıdaki listede.")).toBeVisible();
});

test("PRJ-48 Personel seçmeden “Ata” → “Personel seçin”", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(prjUrl("alfa", "personel"));
  await page.getByRole("button", { name: "Ata", exact: true }).click();
  await expect(alertMsg(page, "Personel seçin")).toBeVisible();
  await expect(statusMsg(page, "Personel projeye atandı.")).toHaveCount(0);
});

test("PRJ-54 Merkez görünümünde personel adı /merkez/personel/{id} bağlantısıdır", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(prjUrl("alfa", "personel"));
  const link = dataRows(table(page), fullName("ahmet")).getByRole("link", { name: fullName("ahmet"), exact: true });
  await expect(link).toHaveAttribute("href", `/merkez/personel/${PER.ahmet.id}`);
  await link.click();
  await expectPath(page, `/merkez/personel/${PER.ahmet.id}`);
});

test("PRJ-52 Onay penceresinde “Vazgeç” hiçbir şeyi değiştirmez", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(prjUrl("alfa", "personel"));
  await endBtn(page, fullName("ahmet")).click();
  await expect(confirmDialog(page)).toHaveAccessibleName(`${fullName("ahmet")} adlı personel bu projeden çıkarılsın mı?`);
  await confirmWith(page, "Vazgeç");
  await expect(dataRows(table(page), fullName("ahmet")).getByText("Aktif", { exact: true })).toBeVisible();
  await expect(page.getByText(counter(activeIn("alfa").length, endedIn("alfa").length), { exact: true })).toBeVisible();
});

// =============================================================================== veri değiştirenler
test("PRJ-43 Boş durumlar: aktif yok / ayrılan yok / hiç atama yok", async ({ page }) => {
  await loginAs(page, "admin");
  const { id } = await createProject(page, { org: "anadolu", line: "guvenlik", name: `Boş Proje ${uniq()}` });
  const base = `/projeler/${id}/personel`;
  await page.goto(base);
  await expect(page.getByText("Bu projede aktif personel yok", { exact: true })).toBeVisible();
  await page.goto(`${base}?durum=ayrildi`);
  await expect(page.getByText("Ayrılan personel yok", { exact: true })).toBeVisible();
  await page.goto(`${base}?durum=tumu`);
  await expect(page.getByText("Bu projeye atanmış personel yok", { exact: true })).toBeVisible();
  await expect(page.getByText(counter(0, 0), { exact: true })).toBeVisible();
});

test("PRJ-49 Başlangıç boş atama: “Personel projeye atandı.”, başlangıç bugün, aday listesinden çıkar", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(prjUrl("alfa", "personel"));
  await chooseOption(page, "Personel", `${fullName("emre")} — ${PER.emre.title}`, PER.emre.firstName);
  await page.getByRole("button", { name: "Ata", exact: true }).click();
  await expect(statusMsg(page, "Personel projeye atandı.")).toBeVisible();
  const row = dataRows(table(page), fullName("emre"));
  await expect(row).toHaveCount(1);
  const cells = await cellTexts(row);
  expect(cells[2]).toBe(dmy(today()));
  expect(cells[4]).toBe("Aktif");
  await page.getByRole("combobox", { name: /^Personel/ }).click();
  await expect(page.getByText("Seçenek yok", { exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByText(counter(activeIn("alfa").length + 1, endedIn("alfa").length), { exact: true })).toBeVisible();
});

test("PRJ-45 Görev alanı boşsa personel ünvanı, o da yoksa “—”", async ({ page, browser }) => {
  // Emre Şahin (PRJ-49) Görev boş atandı → ünvanı "Teknisyen"
  await loginAs(page, "admin");
  await page.goto(prjUrl("alfa", "personel"));
  expect((await cellTexts(dataRows(table(page), fullName("emre"))))[1]).toBe(PER.emre.title);
  // ünvanı ve görevi olmayan personel: Excel ile (yalnız Sicil No / Ad / Soyad) eklenir
  const pre = `T${uniq()}`;
  await asAdmin(browser, (admin) => xlsxFile(newPeopleRows(1, pre), "personel.xlsx").then((f) => runImport(admin, "alfa", "personnel", f)));
  await page.reload();
  const row = dataRows(table(page), `Kişi${pre}`);
  expect((await cellTexts(row))[1]).toBe("—");
});

test("PRJ-44 11+ atamada sayfalama “1–10 / N kayıt”; 2. sayfada filtreler korunur", async ({ page }) => {
  await loginAs(page, "admin");
  // PRJ-45/49'dan sonra aktif sayı: seed 3 + Emre + 1; 8 kişi daha eklenir
  const pre = `S${uniq()}`;
  await runImport(page, "alfa", "personnel", await xlsxFile(newPeopleRows(8, pre), "personel-8.xlsx"));
  await page.goto(`${prjUrl("alfa", "personel")}?durum=tumu`);
  const total = activeIn("alfa").length + 2 + 8 + endedIn("alfa").length;
  await expect(pagination(page).getByText(pagingText(1, 10, total))).toBeVisible();
  await expect(dataRows(table(page))).toHaveCount(10);
  await pagination(page).getByRole("link", { name: "Sonraki sayfa" }).click();
  await expectPath(page, prjUrl("alfa", "personel"), { durum: "tumu", sayfa: "2" });
  await expect(pagination(page).getByText(pagingText(11, total, total))).toBeVisible();
  await expect(chipLink(page, "Tümü")).toHaveAttribute("aria-current", "true");
});

test("PRJ-50 Gelecek tarihli görevde “Görevden al” atamayı iptal eder (kayıt silinir)", async ({ page }) => {
  const z = fx.personnel.zeynep;
  await loginAs(page, "admin");
  await page.goto(prjUrl("alfa", "personel"));
  await endBtn(page, fullName("zeynep")).click();
  const dlg = confirmDialog(page);
  await expect(dlg).toHaveAccessibleName(`${fullName("zeynep")} adlı personel bu projeden çıkarılsın mı?`);
  await expect(dlg).toContainText(
    `Görev henüz başlamadı (başlangıç ${dmy(day(z.futureStartDays!))}); atama kaydı iptal edilir (silinir). Personel kendi firmasının başka bir projesine atanabilir.`,
  );
  await expect(dlg.getByRole("button", { name: "Görevden al", exact: true })).toHaveCount(0);
  await confirmWith(page, "Atamayı iptal et");
  // "Aktif" listesinde satır kalkar (bileşen kaldırıldığı için sonuç mesajı da kaybolur — envanterden fark)
  await expect(dataRows(table(page), fullName("zeynep"))).toHaveCount(0);
  await page.goto(`${prjUrl("alfa", "personel")}?durum=tumu`);
  await expect(dataRows(table(page), fullName("zeynep"))).toHaveCount(0);
});

test("PRJ-51 Başlamış görevde “Görevden al”: sonuç mesajı, satır Ayrıldı olur, sayaçlar güncellenir", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(`${prjUrl("alfa", "personel")}?durum=tumu`);
  const before = (await page.getByText(/^\d+ aktif · \d+ ayrılan$/).innerText()).match(/(\d+) aktif · (\d+) ayrılan/)!;
  const [a, l] = [Number(before[1]), Number(before[2])];
  await endBtn(page, fullName("mehmet")).click();
  await expect(confirmDialog(page)).toContainText("Görev bugünün tarihiyle sonlandırılır, kayıt geçmişte “Ayrıldı” olarak kalır. Personel kendi firmasının başka bir projesine atanabilir.");
  await confirmWith(page, "Görevden al");
  await expect(statusMsg(page, `${fullName("mehmet")} ${dmy(today())} itibarıyla görevden alındı. Kendi firmasının başka bir projesine atanabilir.`)).toBeVisible();
  await expect(page.getByText(counter(a - 1, l + 1), { exact: true })).toBeVisible();
  const row = dataRows(table(page), fullName("mehmet"));
  await expect(row.getByText("Ayrıldı", { exact: true })).toBeVisible();
  await expect(row.getByRole("button", { name: "Görevden al" })).toHaveCount(0);
  await page.goto(prjUrl("alfa", "personel"));
  await expect(dataRows(table(page), fullName("mehmet"))).toHaveCount(0);
});

test("PRJ-53 Başka sekmede görevden alınmış atama → “… zaten … tarihinde görevden alınmış. Liste yenilendi.”", async ({ page, browser }) => {
  await loginAs(page, "admin");
  await page.goto(`${prjUrl("alfa", "personel")}?durum=tumu`);
  await expect(endBtn(page, fullName("ahmet"))).toBeVisible();
  // ikinci sekme (ayrı oturum) aynı atamayı sonlandırır
  await asAdmin(browser, async (other) => {
    await other.goto(`${prjUrl("alfa", "personel")}?durum=tumu`);
    await dataRows(tableWith(other, "Ünvan / görev"), fullName("ahmet")).getByRole("button", { name: "Görevden al", exact: true }).click();
    await confirmWith(other, "Görevden al");
    await expect(statusMsg(other, /itibarıyla görevden alındı/)).toBeVisible();
  });
  await endBtn(page, fullName("ahmet")).click();
  await confirmWith(page, "Görevden al");
  await expect(alertMsg(page, `${fullName("ahmet")} bu projeden zaten ${dmy(today())} tarihinde görevden alınmış. Liste yenilendi.`)).toBeVisible();
});
