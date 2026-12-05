/**
 * Müşteri › Personel: sekmeli düzen ve "Tüm Personel" listesi (/personel). Envanter: projeler-personel.md PRS-1…PRS-18.
 * Sıra: salt okunur → müşteri ekranı / rol yetkisi değiştirenler (geri alınır) → Excel ile personel ekleyen →
 * proje kapatan / görevden alan testler.
 */
import type { Page } from "@playwright/test";
import { expect, freshData, fx, loginAs, test } from "../../lib/harness";
import {
  LINES, P, PER, SEED, applyFilters, asAdmin, cardHeading, cellTexts, columnTexts, confirmWith, dataRows, day, dmy, editProject,
  expectNotFound, expectPath, field, fullName, main, musteriActivePeople, newPeopleRows, pageHeading, pagination, pagingText,
  prjUrl, runImport, sectionTabs, selectOptions, setModule, setRolePerms, statusMsg, tableWith, tabNames, tenureLabel, trSort, uniq,
  xlsxFile, type PersonKey,
} from "./_helpers";

freshData();

const DESC = {
  list: "Projelerinizde görevli tüm personel. Kişiye tıklayınca özlük evrakları, eğitimleri, izinleri, kıyafet ve savunmaları tek sayfada açılır.",
  ozluk: "Personel adına tıklayın; evrakları sırayla açılır. Evrak sütunu yüklenen / beklenen evrak türü sayısıdır.",
};
const TABS = ["Tüm Personel", "Özlük Evrakları", "Yıllık İzinler", "Kıyafet ve Ekipman"];
const table = (page: Page) => tableWith(page, "İşe giriş");
const names = (page: Page) => columnTexts(table(page), "Ad soyad");
const activeOf = (p: "alfa" | "beta") => SEED.assignments.filter((a) => a.project === p && a.endDays === null).map((a) => fullName(a.person));

// =============================================================================== düzen
test("PRS-1 Müşteri: “Personel” başlığı, 4 sekme (“Tüm Personel” seçili) ve liste açıklaması", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto("/personel");
  await expect(pageHeading(page, "Personel")).toBeVisible();
  expect(await tabNames(page)).toEqual(TABS);
  await expect(sectionTabs(page).getByRole("link", { name: "Tüm Personel", exact: true })).toHaveAttribute("aria-current", "page");
  await expect(page.getByText(DESC.list, { exact: true })).toBeVisible();
});

test("PRS-3 “Özlük Evrakları” sekmesinde başlık sabit, açıklama Özlük'e döner", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto("/personel");
  await sectionTabs(page).getByRole("link", { name: "Özlük Evrakları", exact: true }).click();
  await expectPath(page, "/personel/ozluk");
  await expect(pageHeading(page, "Personel")).toBeVisible();
  await expect(page.getByText(DESC.ozluk, { exact: true })).toBeVisible();
  await expect(page.getByText(DESC.list, { exact: true })).toHaveCount(0);
  await expect(sectionTabs(page).getByRole("link", { name: "Özlük Evrakları", exact: true })).toHaveAttribute("aria-current", "page");
});

test("PRS-4 Merkez kullanıcısı /personel/ozluk açınca sekme çubuğu yok", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/personel/ozluk");
  await expect(pageHeading(page, "Personel")).toBeVisible();
  await expect(sectionTabs(page)).toHaveCount(0);
});

// =============================================================================== liste (salt okunur)
test("PRS-5 Müşteri /personel: “{N} personel”, yalnız aktif atamalılar, ada göre", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto("/personel");
  const people = musteriActivePeople();
  await expect(cardHeading(page, `${people.length} personel`)).toBeVisible();
  await expect(page.getByText("Ayrıntılar için personele tıklayın.")).toBeVisible();
  await expect(table(page).getByRole("columnheader")).toHaveText(["Ad soyad", "Görev", "Hizmet", "Proje", "İşe giriş", ""]);
  expect(await names(page)).toEqual(people);
  const ahmet = await cellTexts(dataRows(table(page), fullName("ahmet")));
  expect(ahmet.slice(1, 4)).toEqual(["Güvenlik Görevlisi", LINES[P.alfa.serviceLine], P.alfa.name]);
});

test("PRS-6 Merkez /personel → /merkez/personel", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/personel");
  await expectPath(page, "/merkez/personel");
});

test("PRS-9 Oturumsuz /personel → /", async ({ page }) => {
  await page.goto("/personel");
  await expectPath(page, "/");
});

test("PRS-10 “Hizmet” seçenekleri yalnız müşterinin projelerindeki hatlar; seçilince o hattakiler", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto("/personel");
  const lines = [...new Set((fx.users.musteri.projects as ("alfa" | "beta")[]).map((p) => LINES[P[p].serviceLine]))];
  expect(await selectOptions(field(page, "Hizmet"))).toEqual(["Tümü", ...lines]);
  await applyFilters(page, { selects: { Hizmet: LINES.temizlik } });
  await expectPath(page, "/personel", { hat: "temizlik" });
  expect(await names(page)).toEqual(trSort(activeOf("beta")));
});

test("PRS-11 2+ projeli müşteride “Proje” filtresi “Tüm projeler” varsayılanıyla görünür", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto("/personel");
  const proje = field(page, "Proje");
  await expect(proje).toBeVisible();
  expect(await selectOptions(proje)).toEqual(["Tüm projeler", P.alfa.name, P.beta.name]);
  await expect(proje.getByRole("option", { name: "Tüm projeler", selected: true })).toHaveCount(1);
});

test("PRS-12 ?proje={uuid} yalnız o projenin personeli; ?proje=abc yok sayılır", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto(`/personel?proje=${P.beta.id}`);
  expect(await names(page)).toEqual(trSort(activeOf("beta")));
  await page.goto("/personel?proje=abc");
  expect(await names(page)).toEqual(musteriActivePeople());
});

test("PRS-13 “ozturk” Öztürk'ü bulur; çok kelimeli aramada tüm kelimeler eşleşmeli", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto("/personel");
  await applyFilters(page, { texts: { "Ad soyad": "ozturk" } });
  await expect(async () => expect(await names(page)).toEqual([fullName("mehmet")])).toPass();
  await page.goto(`/personel?ad=${encodeURIComponent("ahmet yil")}`);
  await expect(async () => expect(await names(page)).toEqual([fullName("ahmet")])).toPass();
  await page.goto(`/personel?ad=${encodeURIComponent("ayse yil")}`); // "Ayşe Demir" ikinci kelimeyi içermez
  await expect(page.getByText("Personel bulunamadı", { exact: true })).toBeVisible();
});

test("PRS-14 Boş durumlar: arama ve hizmet seçimi", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto("/personel?ad=zzqq");
  await expect(page.getByText("Personel bulunamadı", { exact: true })).toBeVisible();
  await expect(page.getByText("Aramanıza uyan personel yok.", { exact: true })).toBeVisible();
  await page.goto("/personel?hat=danisma_tesis");
  await expect(page.getByText("Seçiminize uyan aktif personel yok.", { exact: true })).toBeVisible();
});

test("PRS-15 “İşe giriş” altında kıdem etiketi", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto("/personel");
  for (const k of ["ahmet", "fatma", "zeynep"] as PersonKey[]) {
    const hire = day(PER[k].hireDays);
    const cell = (await cellTexts(dataRows(table(page), fullName(k))))[4];
    expect(cell).toBe(`${dmy(hire)} ${tenureLabel(hire)}`);
  }
});

test("PRS-17 Kişiye tıklanınca liste parametreleri detaya taşınır", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto(`/personel?hat=guvenlik&ad=${PER.ahmet.firstName.toLowerCase()}`);
  await main(page).getByRole("link", { name: fullName("ahmet"), exact: true }).click();
  await expectPath(page, `/personel/${PER.ahmet.id}`, { hat: "guvenlik", ad: PER.ahmet.firstName.toLowerCase() });
  await page.goto(`/personel?proje=${P.beta.id}`);
  await dataRows(table(page), fullName("fatma")).getByRole("link", { name: "Detay" }).click();
  await expectPath(page, `/personel/${PER.fatma.id}`, { proje: P.beta.id });
});

test("PRS-18 Ayrılmış (aktif ataması olmayan) personel listede yok", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto("/personel");
  expect(await names(page)).not.toContain(fullName("hasan"));
  await page.goto(`/personel?ad=${encodeURIComponent(PER.hasan.lastName)}`);
  await expect(page.getByText("Aramanıza uyan personel yok.", { exact: true })).toBeVisible();
});

// =============================================================================== ekran / yetki değiştirenler
test("PRS-2 Yalnız personnel.read (diğer personel ekranları kapalı) → sekme çubuğu yok", async ({ page, browser }) => {
  for (const m of ["personel_ozluk", "personel_izin", "personel_kiyafet"] as const) await setModule(browser, m, false);
  try {
    await loginAs(page, "musteri");
    await page.goto("/personel");
    await expect(pageHeading(page, "Personel")).toBeVisible();
    await expect(sectionTabs(page)).toHaveCount(0);
  } finally {
    for (const m of ["personel_ozluk", "personel_izin", "personel_kiyafet"] as const) await setModule(browser, m, true);
  }
});

test("PRS-7 PRS-8 personnel.read yoksa açık ilk personel ekranına yönlenir (hat korunur); hiçbiri açık değilse 404", async ({ page, browser }) => {
  await setRolePerms(browser, { scope: "customer", roleName: fx.roles.customerManager.name, remove: ["personnel.read"] });
  try {
    await loginAs(page, "musteri");
    await page.goto("/personel?hat=guvenlik");
    await expectPath(page, "/personel/ozluk", { hat: "guvenlik" });

    await setModule(browser, "personel_ozluk", false);
    await page.goto("/personel");
    await expectPath(page, "/personel/izinler");

    await setModule(browser, "personel_izin", false);
    await setModule(browser, "personel_kiyafet", false);
    await page.goto("/personel");
    await expectNotFound(page);
  } finally {
    for (const m of ["personel_ozluk", "personel_izin", "personel_kiyafet"] as const) await setModule(browser, m, true);
    await setRolePerms(browser, { scope: "customer", roleName: fx.roles.customerManager.name, add: ["personnel.read"] });
  }
});

// =============================================================================== veri değiştirenler
test("PRS-15 İşe giriş tarihi olmayan personelde “—”, kıdem satırı yok", async ({ page, browser }) => {
  const pre = `K${uniq()}`;
  await asAdmin(browser, async (admin) => runImport(admin, "alfa", "personnel", await xlsxFile(newPeopleRows(1, pre), "personel-1.xlsx")));
  await loginAs(page, "musteri");
  await page.goto(`/personel?ad=${encodeURIComponent(`Kişi${pre}`)}`);
  const row = dataRows(table(page), `Kişi${pre}`);
  await expect(row).toHaveCount(1);
  expect((await cellTexts(row))[4]).toBe("—");
});

test("PRS-16 11+ personelde sayfalama; ?sayfa=99 filtreler korunarak sayfasız adrese döner", async ({ page, browser }) => {
  // PRS-15'ten sonra Güvenlik hattında 3 + 1 kişi var; 8 kişi daha eklenir → Güvenlik 12, toplam 14
  const pre = `L${uniq()}`;
  await asAdmin(browser, async (admin) => runImport(admin, "alfa", "personnel", await xlsxFile(newPeopleRows(8, pre), "personel-8.xlsx")));
  await loginAs(page, "musteri");
  await page.goto("/personel?hat=guvenlik");
  const total = activeOf("alfa").length + 1 + 8;
  await expect(cardHeading(page, `${total} personel`)).toBeVisible();
  await expect(pagination(page).getByText(pagingText(1, 10, total))).toBeVisible();
  await pagination(page).getByRole("link", { name: "Sonraki sayfa" }).click();
  await expectPath(page, "/personel", { hat: "guvenlik", sayfa: "2" });
  await expect(dataRows(table(page))).toHaveCount(total - 10);

  // PRS-17: sayfa parametresi de detaya taşınır
  await dataRows(table(page)).first().getByRole("link", { name: "Detay" }).click();
  await page.waitForURL((u) => /^\/personel\/[0-9a-f-]{36}$/.test(u.pathname));
  const u = new URL(page.url());
  expect([u.searchParams.get("hat"), u.searchParams.get("sayfa")]).toEqual(["guvenlik", "2"]);

  await page.goto("/personel?hat=guvenlik&sayfa=99");
  await expectPath(page, "/personel", { hat: "guvenlik", sayfa: null });
});

test("PRS-11 Tek projesi kalan müşteride “Proje” filtresi görünmez", async ({ page, browser }) => {
  await asAdmin(browser, (admin) => editProject(admin, "beta", { status: "closed" }));
  await loginAs(page, "musteri");
  await page.goto("/personel");
  await expect(field(page, "Hizmet")).toBeVisible();
  await expect(field(page, "Proje")).toHaveCount(0);
});

test("PRS-14 Hiç aktif personel yoksa “Projelerinizde aktif personel yok.”", async ({ page, browser }) => {
  // beta PRS-11'de kapatıldı; alfa'daki tüm aktif atamalar sonlandırılır
  await asAdmin(browser, async (admin) => {
    await admin.goto(prjUrl("alfa", "personel"));
    const t = tableWith(admin, "Ünvan / görev");
    const empty = admin.getByText("Bu projede aktif personel yok", { exact: true });
    // sayfa akışla gelir: tablo (ya da boş durum) yerleşmeden düğme sayılırsa döngü hemen biter
    await expect(t.or(empty).first()).toBeVisible();
    for (let i = 0; i < 40; i++) {
      const btn = t.getByRole("button", { name: "Görevden al", exact: true }).first();
      if ((await btn.count()) === 0) break;
      await btn.click();
      const dlg = admin.getByRole("alertdialog");
      const confirm = (await dlg.getByRole("button", { name: "Atamayı iptal et" }).count()) ? "Atamayı iptal et" : "Görevden al";
      await confirmWith(admin, confirm);
      await expect(admin.getByRole("alertdialog")).toHaveCount(0);
      await admin.waitForLoadState("networkidle");
    }
    await expect(empty).toBeVisible({ timeout: 20_000 });
  });
  await loginAs(page, "musteri");
  await page.goto("/personel");
  await expect(page.getByText("Personel bulunamadı", { exact: true })).toBeVisible();
  await expect(page.getByText("Projelerinizde aktif personel yok.", { exact: true })).toBeVisible();
  void statusMsg;
});
