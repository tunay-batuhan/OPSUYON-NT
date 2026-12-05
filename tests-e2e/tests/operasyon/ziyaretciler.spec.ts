/**
 * Ziyaretçi Takip (/ziyaretciler) ve günlük rapor (/api/ziyaretciler/rapor). Envanter: operasyon.md §9, ZYR-1…18.
 *
 * Seed'deki ziyaretçi kayıtları dakikaya bağlı (pg_temp.ago) ve fixtures.mjs'te yok: testler kendi girdikleri
 * kayıtlara bakar (adlar ve daireler testin ürettiği veridir, seed değeri değil).
 */
import type { Locator, Page } from "@playwright/test";
import { expect, freshData, fx, loginAs, tableRows, test, exactLabel } from "../../lib/harness";
import {
  alertMsg, asAdmin, confirmDialog, day, expectNotFound, expectPath, expectPdf, hrefOf, openAs, pageHeading,
  setModule, setRolePerms, statusMsg, today, filterSelect,
} from "./_helpers";

freshData();

const alfa = fx.projects.alfa;
const delta = fx.projects.delta;
const deskUrl = (projectId: string, extra = "") => `/ziyaretciler?proje=${projectId}${extra}`;

// ------------------------------------------------------------------------------------------------ yerel yardımcılar
const desk = (page: Page) => page.getByRole("region", { name: "Ziyaretçi defteri" });
const deskRegion = (page: Page, name: string) => page.getByRole("region", { name });
const visitorTab = (page: Page) => page.getByRole("tab", { name: "Ziyaretçi girişi" });
const cargoTab = (page: Page) => page.getByRole("tab", { name: "Kargo / teslimat" });

/** Ziyaretçi formunu doldurup "Girişi kaydet"e basar. */
async function recordVisitor(
  page: Page,
  v: { name: string; dest: string; approval: "Onayladı" | "Ulaşılamadı" | "Reddetti"; phone?: string; plate?: string },
) {
  await visitorTab(page).click();
  const d = desk(page);
  await d.getByLabel("Ad soyad").fill(v.name);
  if (v.phone) await d.getByLabel(exactLabel("Telefon")).fill(v.phone);
  if (v.plate) await d.getByLabel("Araç plakası").fill(v.plate);
  await d.getByLabel("Nereye geldi? (daire / firma)").fill(v.dest);
  await d.getByRole("button", { name: v.approval, exact: true }).click();
  await d.getByRole("button", { name: "Girişi kaydet" }).click();
}

/** Kargo formunu doldurup "Kargoyu kaydet"e basar. */
async function recordCargo(page: Page, c: { courier: string; dest: string; count?: number; deliveredNow?: boolean }) {
  await cargoTab(page).click();
  const d = desk(page);
  await d.getByRole("button", { name: c.courier, exact: true }).click();
  await d.getByLabel("Kime? (daire / firma)").fill(c.dest);
  for (let i = 1; i < (c.count ?? 1); i++) await d.getByRole("button", { name: "Bir artır" }).click();
  if (c.deliveredNow) await d.getByRole("checkbox", { name: /Kurye doğrudan sahibine teslim etti/ }).check();
  await d.getByRole("button", { name: "Kargoyu kaydet" }).click();
}

/** Tıklanabilir sayaç (bağlantı); ipucu metniyle bulunur. */
const counterLink = (page: Page, hint: string) => page.getByRole("link", { name: new RegExp(hint) });
/** Tıklanamayan sayaç ("Ziyaretçi", "Kargo / teslimat"): sayı + etiket + ipucu tek öğede. */
const plainCounter = (page: Page, label: string) => page.getByText(new RegExp(`^\\s*\\d+\\s*${label}\\s*Seçili tarihlerde`));
async function counterValue(el: Locator): Promise<number> {
  const m = (await el.innerText()).match(/\d+/);
  return m ? Number(m[0]) : NaN;
}

/** Kayıtlar tablosunda metni içeren satır. */
const logRow = (page: Page, text: string) => page.getByRole("table").getByRole("row").filter({ hasText: text });

/** Kayıtlar tablosundaki sütun değerleri (başlığa göre). */
async function column(page: Page, header: string): Promise<string[]> {
  // sayfa akışla gelir (yükleme iskeleti → tablo): anlık okumadan önce başlık satırı beklenir
  await expect(page.getByRole("table").getByRole("columnheader").first()).toBeVisible();
  const heads = await page.getByRole("table").getByRole("columnheader").allInnerTexts();
  const i = heads.findIndex((h) => h.trim().toLocaleLowerCase("tr") === header.toLocaleLowerCase("tr"));
  expect(i, `${header} sütunu`).toBeGreaterThanOrEqual(0);
  return (await tableRows(page)).map((r) => r.split(" | ")[i] ?? "");
}

// Testin ürettiği kayıtlar (seed değeri değil)
const V_OK = { typed: "kemal testoğlu", name: "Kemal Testoğlu", dest: "A Blok 21" };
const V_WAIT = { name: "Selim Bekler", dest: "A Blok 4" };
const V_REJ = { name: "Rana Ret", dest: "C Blok 5" };
const C_WAIT = { courier: "Aras", dest: "B Blok 7" };
const C_NOW = { courier: "MNG", dest: "C Blok 9" };

// ================================================================================================ salt okunur
test("ZYR-2 Kayıt yetkili merkez proje seçmeden mavi bilgiyi, proje seçince defteri görür", async ({ page }) => {
  await openAs(page, "admin", "/ziyaretciler");
  await expect(pageHeading(page, "Ziyaretçi Takip")).toBeVisible();
  await expect(page.getByText(/Deftere kayıt girmek için aşağıdaki süzgeçte bir\s*Proje\s*seçin\./)).toBeVisible();
  await expect(desk(page)).toHaveCount(0);

  await filterSelect(page, "Proje").selectOption({ label: alfa.name });
  await page.getByRole("button", { name: "Filtrele" }).click();
  await expectPath(page, "/ziyaretciler", { proje: alfa.id });
  await expect(page.getByRole("heading", { name: `Ziyaretçi defteri · ${alfa.name}` })).toBeVisible();
  await expect(page.getByText(/Deftere kayıt girmek için/)).toHaveCount(0);
});

test("ZYR-5 Boş ziyaretçi formu: ilk hata form altında, alan hataları ve onay seçimi hatası", async ({ page }) => {
  await openAs(page, "admin", deskUrl(alfa.id));
  const d = desk(page);
  await d.getByRole("button", { name: "Girişi kaydet" }).click();
  // ilk hata hem alan altında hem form altında
  await expect(alertMsg(d, "Ad soyad zorunlu")).toHaveCount(2);
  await expect(alertMsg(d, "Nereye (daire / firma) zorunlu")).toBeVisible();
  await expect(alertMsg(d, "Sakinin onayını seçin")).toBeVisible();

  await d.getByLabel("Ad soyad").fill("Onaysız Kişi");
  await d.getByLabel("Nereye geldi? (daire / firma)").fill("A Blok 1");
  await d.getByRole("button", { name: "Girişi kaydet" }).click();
  await expect(alertMsg(d, "Sakinin onayını seçin").first()).toBeVisible();
  await expect(alertMsg(d, "Ad soyad zorunlu")).toHaveCount(0);
});

test("ZYR-6 Geçersiz telefon uyarısı", async ({ page }) => {
  await openAs(page, "admin", deskUrl(alfa.id));
  const d = desk(page);
  await d.getByLabel("Ad soyad").fill("Telefon Deneme");
  await d.getByLabel(exactLabel("Telefon")).fill("12");
  await d.getByLabel("Nereye geldi? (daire / firma)").fill("A Blok 1");
  await d.getByRole("button", { name: "Onayladı", exact: true }).click();
  await d.getByRole("button", { name: "Girişi kaydet" }).click();
  await expect(alertMsg(d, "Geçerli bir telefon numarası girin (örn. 0532 123 45 67)").first()).toBeVisible();
  await expect(statusMsg(d, /giriş yaptı/)).toHaveCount(0);
});

test("ZYR-7 Plaka yazarken büyük harfe ve boşluksuza çevrilir", async ({ page }) => {
  await openAs(page, "admin", deskUrl(alfa.id));
  const plate = desk(page).getByLabel("Araç plakası");
  await plate.fill("34 abc 123");
  await expect(plate).toHaveValue("34ABC123");
});

test("ZYR-12 Paket sayısı 1'in altına ve 99'un üstüne çıkmaz", async ({ page }) => {
  await openAs(page, "admin", deskUrl(alfa.id));
  await cargoTab(page).click();
  const group = desk(page).getByRole("group", { name: "Paket sayısı" });
  const value = group.getByRole("status");
  await expect(value).toHaveText("1");
  await group.getByRole("button", { name: "Bir azalt" }).click();
  await expect(value).toHaveText("1");
  for (let i = 0; i < 100; i++) await group.getByRole("button", { name: "Bir artır" }).click();
  await expect(value).toHaveText("99");
});

test("ZYR-10 Kargo firması boşken (Diğer) hata verir", async ({ page }) => {
  await openAs(page, "admin", deskUrl(alfa.id));
  await cargoTab(page).click();
  const d = desk(page);
  await d.getByRole("button", { name: "Diğer", exact: true }).click();
  await expect(d.getByRole("textbox", { name: "Firma adı" })).toBeVisible();
  await d.getByLabel("Kime? (daire / firma)").fill(C_WAIT.dest);
  await d.getByRole("button", { name: "Kargoyu kaydet" }).click();
  await expect(alertMsg(d, "Kargo firması zorunlu").first()).toBeVisible();
});

test("ZYR-14 Sayaçlar: İçeride tıklanınca durum=iceride, yeniden tıklanınca kalkar; Ziyaretçi ve Kargo tıklanamaz", async ({ page }) => {
  await openAs(page, "admin", deskUrl(alfa.id));
  await counterLink(page, "Çıkışı işaretlenmemiş").click();
  await expectPath(page, "/ziyaretciler", { durum: "iceride" });
  await expect(counterLink(page, "Çıkışı işaretlenmemiş")).toHaveAttribute("aria-current", "true");
  await counterLink(page, "Çıkışı işaretlenmemiş").click();
  await page.waitForURL((u) => u.pathname === "/ziyaretciler" && !u.searchParams.has("durum"));

  await expect(counterLink(page, "Sakine ulaşılamadı")).toBeVisible();
  await expect(counterLink(page, "İçeri alınmadı")).toBeVisible();
  await expect(counterLink(page, "Teslim edilmedi")).toBeVisible();
  await expect(plainCounter(page, "Ziyaretçi")).toBeVisible();
  await expect(plainCounter(page, "Kargo / teslimat")).toBeVisible();
  await expect(page.getByRole("link", { name: /Seçili tarihlerde/ })).toHaveCount(0);
});

// ================================================================================================ defter (yazan)
test("ZYR-8 Onayladı ile giriş içeridekilere eklenir; Çıkış yaptı tabloda Çıkış yaptı olur", async ({ page }) => {
  await openAs(page, "admin", deskUrl(alfa.id));
  const before = await counterValue(plainCounter(page, "Ziyaretçi"));
  await recordVisitor(page, { name: V_OK.typed, dest: V_OK.dest, approval: "Onayladı" });
  await expect(statusMsg(desk(page), `${V_OK.name} giriş yaptı.`)).toBeVisible();
  await expect(desk(page).getByLabel("Ad soyad")).toHaveValue("");

  const inside = deskRegion(page, "İçerideki ziyaretçiler");
  await expect(inside.getByText(V_OK.name)).toBeVisible();
  await expect.poll(() => counterValue(plainCounter(page, "Ziyaretçi"))).toBe(before + 1);
  await expect(logRow(page, V_OK.name)).toContainText("İçeride");

  await inside.getByRole("button", { name: `${V_OK.name} çıkış yaptı` }).click();
  // yavaş test veritabanında sunucu işlemi 5 sn'yi aşabiliyor
  await expect(inside.getByText(V_OK.name)).toHaveCount(0, { timeout: 20_000 });
  await expect(logRow(page, V_OK.name)).toContainText("Çıkış yaptı");
});

test("ZYR-9 Ulaşılamadı onay bekleyenlere düşer; Onayladı içeri alır, Reddetti satırı Reddedildi yapar", async ({ page }) => {
  await openAs(page, "admin", deskUrl(alfa.id));
  await recordVisitor(page, { name: V_WAIT.name, dest: V_WAIT.dest, approval: "Ulaşılamadı" });
  await expect(statusMsg(desk(page), `${V_WAIT.name} kaydedildi, sakin onayı bekleniyor.`)).toBeVisible();
  const pending = deskRegion(page, "Sakin onayı bekleyen");
  await expect(pending.getByText(V_WAIT.name)).toBeVisible();
  await pending.getByRole("button", { name: `${V_WAIT.name} onaylandı` }).click();
  await expect(deskRegion(page, "İçerideki ziyaretçiler").getByText(V_WAIT.name)).toBeVisible();
  await expect(logRow(page, V_WAIT.name)).toContainText("İçeride");

  await recordVisitor(page, { name: V_REJ.name, dest: V_REJ.dest, approval: "Ulaşılamadı" });
  await expect(statusMsg(desk(page), `${V_REJ.name} kaydedildi, sakin onayı bekleniyor.`)).toBeVisible();
  await deskRegion(page, "Sakin onayı bekleyen").getByRole("button", { name: `${V_REJ.name} reddedildi` }).click();
  await expect(logRow(page, V_REJ.name)).toContainText("Reddedildi");
  await expect(deskRegion(page, "İçerideki ziyaretçiler").getByText(V_REJ.name)).toHaveCount(0);
});

test("ZYR-10 Kargo kulübede bekler; Teslim et ile teslim alan adıyla teslim edilir", async ({ page }) => {
  await openAs(page, "admin", deskUrl(alfa.id));
  await recordCargo(page, { courier: C_WAIT.courier, dest: C_WAIT.dest, count: 3 });
  await expect(statusMsg(desk(page), "Kargo kaydedildi; kulübede bekliyor.")).toBeVisible();

  const waiting = deskRegion(page, "Kulübede bekleyen kargolar");
  await expect(waiting.getByText(`${C_WAIT.courier} · 3 paket`, { exact: false })).toBeVisible();
  await waiting.getByRole("button", { name: `${C_WAIT.dest} kargosunu teslim et` }).click();
  await waiting.getByLabel("Teslim alan").fill("Ayşe");
  await waiting.getByRole("button", { name: "Teslim edildi" }).click();
  await expect(waiting.getByRole("button", { name: `${C_WAIT.dest} kargosunu teslim et` })).toHaveCount(0);

  const row = logRow(page, C_WAIT.dest);
  await expect(row).toContainText("Teslim edildi");
  await expect(row).toContainText("Ayşe");
  await expect(row).toContainText(/\d{2}:\d{2}/);
});

test("ZYR-11 Kurye doğrudan teslim etti işaretliyse kargo teslim edilmiş ve 'Sahibine teslim' kaydedilir", async ({ page }) => {
  await openAs(page, "admin", deskUrl(alfa.id));
  await recordCargo(page, { courier: C_NOW.courier, dest: C_NOW.dest, deliveredNow: true });
  await expect(statusMsg(desk(page), "Kargo kaydedildi ve teslim edildi.")).toBeVisible();
  const row = logRow(page, C_NOW.dest);
  await expect(row).toContainText("Teslim edildi");
  await expect(row).toContainText("Sahibine teslim");
});

test("ZYR-13 Bugünün defterinde çöp kutusu: onay penceresinde kayıt maddesi, onayla kayıt silinir", async ({ page }) => {
  const who = { name: "Silinecek Kişi", dest: "D Blok 2" };
  await openAs(page, "admin", deskUrl(alfa.id));
  await recordVisitor(page, { name: who.name, dest: who.dest, approval: "Onayladı" });
  await expect(statusMsg(desk(page), `${who.name} giriş yaptı.`)).toBeVisible();

  const todayBook = deskRegion(page, "Bugünün defteri");
  await todayBook.getByRole("button", { name: `${who.name} kaydını sil` }).click();
  const dlg = confirmDialog(page);
  await expect(dlg.getByText("Kayıt silinsin mi?")).toBeVisible();
  await expect(dlg.getByText("Yanlış girilen kaydı siler. Silme işlemi işlem geçmişinde kalır.")).toBeVisible();
  await expect(dlg.getByText(new RegExp(`^\\d{2}:\\d{2} · ${who.name} · ${who.dest}$`))).toBeVisible();
  // önce vazgeç: kayıt kalır
  await dlg.getByRole("button", { name: "Vazgeç" }).click();
  await expect(todayBook.getByRole("button", { name: `${who.name} kaydını sil` })).toBeVisible();

  await todayBook.getByRole("button", { name: `${who.name} kaydını sil` }).click();
  await confirmDialog(page).getByRole("button", { name: "Sil", exact: true }).click();
  await expect(todayBook.getByRole("button", { name: `${who.name} kaydını sil` })).toHaveCount(0);
  await expect(logRow(page, who.name)).toHaveCount(0);
});

test("ZYR-15 Süzgeçler: tür, 6 durum, boşluklu plaka araması, çok günlü aralıkta tarihli Giriş (ZYR-8…11 kayıtlarıyla)", async ({ page }) => {
  await openAs(page, "admin", deskUrl(alfa.id));
  // bu testin kendi kayıtları: onay bekleyen, kulübede kargo, plakalı ziyaretçi
  await recordVisitor(page, { name: "Bekleyen Kişi", dest: "E Blok 3", approval: "Ulaşılamadı" });
  await expect(statusMsg(desk(page), /Bekleyen Kişi kaydedildi/)).toBeVisible();
  await recordCargo(page, { courier: "Yurtiçi", dest: "F Blok 1" });
  await expect(statusMsg(desk(page), "Kargo kaydedildi; kulübede bekliyor.")).toBeVisible();
  await recordVisitor(page, { name: "Plakalı Kişi", dest: "G Blok 8", approval: "Onayladı", plate: "06 e2e 99" });
  await expect(statusMsg(desk(page), "Plakalı Kişi giriş yaptı.")).toBeVisible();

  // Tür (arayüzden)
  await filterSelect(page, "Tür").selectOption({ label: "Kargo / teslimat" });
  await page.getByRole("button", { name: "Filtrele" }).click();
  await expectPath(page, "/ziyaretciler", { tur: "kargo" });
  const kinds = await column(page, "Tür");
  expect(kinds.length).toBeGreaterThan(0);
  for (const k of kinds) expect(k).toBe("Kargo");

  // Durum: her değer yalnız o durumdaki kayıtları getirir
  const statuses: [string, string][] = [
    ["iceride", "İçeride"], ["cikti", "Çıkış yaptı"], ["bekliyor", "Onay bekliyor"],
    ["reddedildi", "Reddedildi"], ["kargo_bekliyor", "Kulübede bekliyor"], ["teslim", "Teslim edildi"],
  ];
  for (const [value, label] of statuses) {
    await page.goto(deskUrl(alfa.id, `&durum=${value}`));
    const s = await column(page, "Durum");
    expect(s.length, `durum=${value}`).toBeGreaterThan(0);
    for (const x of s) expect(x, `durum=${value}`).toBe(label);
  }

  // Ara: plaka boşluklu yazılsa da bulunur
  await page.goto(`/ziyaretciler?proje=${alfa.id}&ara=${encodeURIComponent("06 E2E 99")}`);
  await expect(logRow(page, "Plakalı Kişi")).toHaveCount(1);
  expect((await tableRows(page)).length).toBe(1);

  // Çok günlü aralık: Giriş sütunu tarih + saat
  await page.goto(`/ziyaretciler?proje=${alfa.id}&bas=${day(-6)}&bit=${today()}`);
  const entries = await column(page, "Giriş");
  expect(entries.length).toBeGreaterThan(0);
  for (const e of entries) expect(e).toMatch(/^\d{2}\.\d{2}\.\d{4} \d{2}:\d{2}$/);
  // tek gün: yalnız saat
  await page.goto(deskUrl(alfa.id));
  for (const e of await column(page, "Giriş")) expect(e).toMatch(/^\d{2}:\d{2}$/);
});

test("ZYR-16 Rapor (PDF) süzgeçlerle ziyaretci-raporu-<bas>_<bit>.pdf indirir", async ({ page }) => {
  const bas = day(-6);
  const bit = today();
  await openAs(page, "admin", `/ziyaretciler?proje=${alfa.id}&bas=${bas}&bit=${bit}&tur=ziyaretci`);
  const link = page.getByRole("link", { name: "Rapor (PDF)" });
  const url = await hrefOf(link);
  expect(url.pathname).toBe("/api/ziyaretciler/rapor");
  expect(url.searchParams.get("proje")).toBe(alfa.id);
  expect(url.searchParams.get("bas")).toBe(bas);
  expect(url.searchParams.get("bit")).toBe(bit);
  expect(url.searchParams.get("tur")).toBe("ziyaretci");
  await expectPdf(page, url.pathname + url.search, { filename: `ziyaretci-raporu-${bas}_${bit}.pdf` });

  // tek gün: dosya adında tek tarih
  await expectPdf(page, `/api/ziyaretciler/rapor?proje=${alfa.id}&bas=${bit}&bit=${bit}`, { filename: `ziyaretci-raporu-${bit}.pdf` });
});

test("ZYR-17 Başka cihazdan girilen kayıt 60 sn içinde defterde görünür (saat ileri alınarak)", async ({ page, browser }) => {
  const who = { name: "Uzaktan Gelen", dest: "H Blok 6" };
  await loginAs(page, "admin");
  await page.clock.install();
  await page.goto(deskUrl(alfa.id));
  const todayBook = deskRegion(page, "Bugünün defteri");
  await expect(todayBook).toBeVisible();
  await expect(todayBook.getByText(who.name)).toHaveCount(0);

  // ikinci cihaz (ayrı oturum) aynı deftere kayıt girer
  await asAdmin(browser, async (other) => {
    await other.goto(deskUrl(alfa.id));
    await recordVisitor(other, { name: who.name, dest: who.dest, approval: "Onayladı" });
    await expect(statusMsg(desk(other), `${who.name} giriş yaptı.`)).toBeVisible();
  });

  await expect(todayBook.getByText(who.name)).toHaveCount(0);
  await page.clock.runFor(60_000);
  await expect(todayBook.getByText(who.name)).toBeVisible();
});

// ================================================================================================ erişim (veri değiştirir)
test("ZYR-3 visitors.read yok ya da modül kapalı → 404 (sayfa ve rapor)", async ({ page, browser }) => {
  await openAs(page, "musteriDar", "/ziyaretciler");
  await expectNotFound(page);
  await page.context().clearCookies();
  await openAs(page, "kisitli", "/ziyaretciler");
  await expectNotFound(page);
  expect((await page.request.get("/api/ziyaretciler/rapor", { maxRedirects: 0 })).status()).toBe(404);
  await page.context().clearCookies();

  await setModule(browser, "ziyaretci", false);
  try {
    await openAs(page, "musteri", "/ziyaretciler");
    await expectNotFound(page);
    expect((await page.request.get("/api/ziyaretciler/rapor", { maxRedirects: 0 })).status()).toBe(404);
  } finally {
    await setModule(browser, "ziyaretci", true);
  }
});

test("ZYR-4 Yalnız visitors.read olan kullanıcı defteri ve mavi bilgiyi görmez, kayıtları görür", async ({ page, browser }) => {
  await setRolePerms(browser, { scope: "staff", roleName: fx.roles.kisitli.name, add: ["visitors.read"] });
  await openAs(page, "kisitli", "/ziyaretciler");
  await expect(pageHeading(page, "Ziyaretçi Takip")).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "Kayıtlar" })).toBeVisible();
  await expect(desk(page)).toHaveCount(0);
  await expect(page.getByText(/Deftere kayıt girmek için/)).toHaveCount(0);
  await page.goto(deskUrl(alfa.id));
  await expect(desk(page)).toHaveCount(0);
});

test("ZYR-1 Tek projede kayıt yetkili müşteride defter kendiliğinden açık", async ({ page, browser }) => {
  await setRolePerms(browser, { scope: "customer", roleName: fx.roles.musteriDar.name, add: ["visitors.read", "visitors.record"] });
  await openAs(page, "musteriDar", "/ziyaretciler");
  await expect(page.getByRole("heading", { name: `Ziyaretçi defteri · ${delta.name}` })).toBeVisible();
  await expect(visitorTab(page)).toBeVisible();
  // tek projeli müşteride Proje süzgeci yok
  await expect(filterSelect(page, "Proje")).toHaveCount(0);
});
