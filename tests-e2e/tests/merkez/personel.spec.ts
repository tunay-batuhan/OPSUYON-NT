/**
 * Merkez › Personel: liste (/merkez/personel) ve yeni personel (/merkez/personel/ekle). Envanter: MRK-117 … MRK-133.
 * Sıra: önce salt okunur denetimler, sonra yetki istisnalı (kısıtlı kullanıcı), en sonda kayıt ekleyen test.
 */
import type { Page } from "@playwright/test";
import { test, expect, fx, freshData, loginAs, tableRows } from "../../lib/harness";
import { field, tab, tabBar, expectNoAccess, applyFilters, loginWithOverrides, switchUser, tableReady } from "./_helpers";

freshData();

const PR = fx.personnel;
type PKey = keyof typeof PR;
const fullName = (k: PKey) => `${PR[k].firstName} ${PR[k].lastName}`;
const keys = Object.keys(PR) as PKey[];
const active = keys.filter((k) => PR[k].status === "active");
const hireYear = (k: PKey) => fx.addDays(PR[k].hireDays).slice(0, 4);

/** Tablodaki adlar (ilk sütun). */
async function listedNames(page: Page) {
  return (await tableRows(page)).map((r) => r.split(" | ")[0]).sort();
}
const names = (ks: PKey[]) => ks.map(fullName).sort();

/** Bugün (TR) - y yıl - m ay; gün 28'i geçmez (ay sonu taşmasın, süre hesabı tam çıksın). */
function yearsMonthsAgo(y: number, m: number) {
  const [Y, M, D] = fx.trToday().split("-").map(Number);
  const dt = new Date(Date.UTC(Y - y, M - 1 - m, Math.min(D, 28)));
  return dt.toISOString().slice(0, 10);
}

// ------------------------------------------------------------------------------------------- liste (salt okunur)
test("MRK-118 Varsayılan liste yalnız aktif personeli gösterir, açıklama Durum: Aktif", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/merkez/personel");
  await expect(page.getByRole("heading", { name: "Personel", level: 1 })).toBeVisible();
  await expect(page.getByText("Müşteri firmaların kadrosundaki personel. Projelere atamalar proje sayfasından yapılır.")).toBeVisible();
  await expect(page.getByRole("heading", { name: `${active.length} personel` })).toBeVisible();
  await expect(page.getByText("Durum: Aktif", { exact: true })).toBeVisible();
  expect(await listedNames(page)).toEqual(names(active));
  // pasif hizmet alanındaki personelin Hizmet alanı "—"
  const rows = await tableRows(page);
  const burak = rows.find((r) => r.startsWith(fullName("burak")))!;
  expect(burak.split(" | ")[3]).toBe("—");
});

test("MRK-119 Durum filtresi: Pasif, Ayrıldı ve Tümü", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/merkez/personel");

  await applyFilters(page, { selects: { Durum: "Pasif" } });
  await expect(page).toHaveURL(/durum=pasif/);
  const passive = keys.filter((k) => PR[k].status === "passive");
  expect(await listedNames(page)).toEqual(names(passive));
  for (const r of await tableRows(page)) expect(r.split(" | ")[5]).toBe("Pasif");
  await expect(page.getByText("Durum: Pasif", { exact: true })).toBeVisible();

  await applyFilters(page, { selects: { Durum: "Ayrıldı" } });
  await expect(page).toHaveURL(/durum=ayrildi/);
  const terminated = keys.filter((k) => PR[k].status === "terminated");
  expect(await listedNames(page)).toEqual(names(terminated));
  for (const r of await tableRows(page)) expect(r.split(" | ")[5]).toBe("Ayrıldı");

  await applyFilters(page, { selects: { Durum: "Tümü" } });
  await expect(page).toHaveURL(/durum=tumu/);
  await expect(page.getByRole("heading", { name: `${keys.length} personel` })).toBeVisible();
  await expect(page.getByText(/^Durum: /)).toHaveCount(0);
  // 11 kişi: 2 sayfa
  await expect(page.getByText(`1–10 / ${keys.length} kayıt`)).toBeVisible();
});

test("MRK-120 Ad soyad ve Ünvan aramaları", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/merkez/personel");
  await applyFilters(page, { texts: { "Ad soyad": "fat" } });
  await expect(page).toHaveURL(/ad=fat/);
  expect(await listedNames(page)).toEqual(names(active.filter((k) => fullName(k).toLocaleLowerCase("tr").includes("fat"))));

  await page.goto("/merkez/personel");
  await applyFilters(page, { texts: { "Ünvan": "güvenlik" } });
  expect(await listedNames(page)).toEqual(names(active.filter((k) => PR[k].title.toLocaleLowerCase("tr").includes("güvenlik"))));
});

test("MRK-121 Firma, hizmet alanı ve işe giriş yılı filtreleri", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/merkez/personel");
  await applyFilters(page, { selects: { "Çalıştığı firma": fx.organizations.bogazici.name } });
  await expect(page).toHaveURL(new RegExp(`firma=${fx.organizations.bogazici.id}`));
  expect(await listedNames(page)).toEqual(names(active.filter((k) => PR[k].org === "bogazici")));

  await page.goto("/merkez/personel");
  // Hizmet alanı seçeneği referans tablodaki ad ("Temizlik"); kod URL'de
  await applyFilters(page, { selects: { "Hizmet alanı": "Temizlik" } });
  await expect(page).toHaveURL(/hat=temizlik/);
  expect(await listedNames(page)).toEqual(names(active.filter((k) => PR[k].serviceLine === "temizlik")));

  const year = hireYear("ahmet");
  await page.goto("/merkez/personel");
  await applyFilters(page, { selects: { "İşe giriş yılı": year } });
  await expect(page).toHaveURL(new RegExp(`yil=${year}`));
  expect(await listedNames(page)).toEqual(names(active.filter((k) => hireYear(k) === year)));
});

test("MRK-122 Sonuç yokken boş durum metni ve Personel ekle düğmesi", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/merkez/personel?ad=zzzqqq");
  await expect(page.getByText("Personel bulunamadı", { exact: true })).toBeVisible();
  await expect(page.getByText("Pasif veya ayrılan personeli görmek için Durum filtresini değiştirin.")).toBeVisible();
  // sekmedeki "Personel ekle"ye ek olarak boş durumda da bağlantı var
  const links = page.getByRole("main").getByRole("link", { name: "Personel ekle", exact: true });
  await expect(links).toHaveCount(2);
  await page.goto("/merkez/personel?ad=zzzqqq&durum=tumu");
  await expect(page.getByText("Filtreleri değiştirip tekrar deneyin.")).toBeVisible();
});

test("MRK-123 Boş sayfa numarası 1. sayfaya yönlenir", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/merkez/personel?sayfa=99");
  await page.waitForURL((u) => u.pathname === "/merkez/personel" && !u.searchParams.has("sayfa"));
  await expect(page.getByRole("heading", { name: `${active.length} personel` })).toBeVisible();
});

// ------------------------------------------------------------------------------------------- ekle (salt okunur doğrulamalar)
test("MRK-126 Ad ve Soyad boşken kaydet: zorunlu hataları", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/merkez/personel/ekle");
  await expect(page.getByRole("heading", { name: "Yeni personel" })).toBeVisible();
  await page.getByRole("button", { name: "Personeli kaydet" }).click();
  await expect(page.getByRole("alert").filter({ hasText: /^\s*Ad zorunlu$/ })).toBeVisible();
  await expect(page.getByRole("alert").filter({ hasText: /^\s*Soyad zorunlu$/ })).toBeVisible();
  await expect(page.getByText("Personel eklendi.")).toHaveCount(0);
});

test("MRK-127 Doğum tarihi gelecekte olamaz; işe giriş doğumdan sonra olmalı", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/merkez/personel/ekle");
  await field(page, "Doğum tarihi").fill(fx.addDays(1));
  await field(page, "Doğum yeri").focus();
  await expect(page.getByRole("alert").filter({ hasText: "Doğum tarihi bugünden sonra olamaz" })).toBeVisible();

  await field(page, "Ad").fill("Deneme");
  await field(page, "Soyad").fill("Kişi");
  await field(page, "Doğum tarihi").fill("2000-01-01");
  await field(page, "İşe giriş").fill("1999-01-01");
  await page.getByRole("button", { name: "Personeli kaydet" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "İşe giriş tarihi doğum tarihinden sonra olmalı" })).toBeVisible();
});

test("MRK-128 Geçersiz TC kimlik no ve IBAN", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/merkez/personel/ekle");
  await field(page, "TC kimlik no").fill("12345678901");
  await field(page, "IBAN").fill("TR00 1234 5678");
  await field(page, "Medeni hali").focus();
  await expect(page.getByRole("alert").filter({ hasText: "Geçerli bir 11 haneli TC kimlik no girin" })).toBeVisible();
  await expect(page.getByRole("alert").filter({ hasText: "Geçerli bir IBAN girin (TR ile başlayan 26 karakter)" })).toBeVisible();
});

test("MRK-130 Boy alt sınırı (99 → hata); alan 3 karakterle sınırlı", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/merkez/personel/ekle");
  await field(page, "Boy").fill("99");
  await field(page, "Kilo").focus();
  await expect(page.getByRole("alert").filter({ hasText: "Boy en az 100 olmalı" })).toBeVisible();
  // Kaynak: Boy kutusu maxLength=3; "170.5" yazılamaz, "170" kalır ("tam sayı" hatası arayüzden üretilemiyor)
  await field(page, "Boy").fill("170.5");
  await expect(field(page, "Boy")).toHaveValue("170");
  await field(page, "Kilo").focus();
  await expect(page.getByRole("alert").filter({ hasText: /^\s*Boy / })).toHaveCount(0);
});

test("MRK-131 Canlı özet: çalışma süresi, yasal izin hakkı ve biriken izin", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/merkez/personel/ekle");
  const summary = page.getByRole("status").filter({ hasText: "Yasal yıllık izin hakkı" });
  await expect(summary).toContainText("—");
  await field(page, "Doğum tarihi").fill(yearsMonthsAgo(30, 0));
  await field(page, "İşe giriş").fill(yearsMonthsAgo(3, 2));
  await expect(summary).toContainText(/Yaş\s*30/);
  await expect(summary).toContainText(/Çalışma süresi\s*3 yıl 2 ay/);
  await expect(summary).toContainText("14 gün / yıl");
  await expect(summary).toContainText("1–5 yıl kıdem: 14 gün");
  await expect(summary).toContainText("İşe girişten bu yana: 42 gün (3 yıl × 14 gün)");
});

test("MRK-133 Ad alanı alandan çıkınca baş harfi büyür", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/merkez/personel/ekle");
  await field(page, "Ad").fill("mehmet");
  await field(page, "Soyad").focus();
  await expect(field(page, "Ad")).toHaveValue("Mehmet");
});

// ------------------------------------------------------------------------------------------- yetkiler
test("MRK-117 personnel.read olmayan merkez kullanıcısı yönlendirilir", async ({ page }) => {
  await loginWithOverrides(page, "kisitli", { "personnel.read": "deny" });
  await expectNoAccess(page, "/merkez/personel");
  // istisnayı kaldır (sonraki testler kısıtlı kullanıcıyı personel görür hâlde kullanır)
  await loginWithOverrides(page, "kisitli", { "personnel.read": "default" });
});

test("MRK-125 personnel.manage olmayan kullanıcı ekle sayfasına giremez", async ({ page }) => {
  await loginAs(page, "kisitli");
  await page.goto("/merkez/personel");
  // yalnızca liste sekmesi: sekme çubuğu yok
  await expect(tabBar(page)).toHaveCount(0);
  await expectNoAccess(page, "/merkez/personel/ekle");
});

test("MRK-124 MRK-129 personnel.manage var, documents.manage ve hassas yetki yok: sekmeler ve TC/IBAN alanları", async ({ page }) => {
  await loginWithOverrides(page, "kisitli", { "personnel.manage": "allow" });
  await page.goto("/merkez/personel");
  await expect(tab(page, "Personel listesi")).toBeVisible();
  await expect(tab(page, "Personel ekle")).toBeVisible();
  await expect(tab(page, "Evrak ekle")).toHaveCount(0);
  await page.goto("/merkez/personel/ekle");
  await expect(page.getByRole("heading", { name: "Yeni personel" })).toBeVisible();
  await expect(field(page, "Ad")).toBeVisible();
  await expect(field(page, "TC kimlik no")).toHaveCount(0);
  await expect(field(page, "IBAN")).toHaveCount(0);
  // leaves.manage yok: izin bakiyesi açıklaması yok
  await expect(page.getByText(/İşe giriş tarihi girilirse bu yılın yasal yıllık izin hakkı/)).toHaveCount(0);
});

// ------------------------------------------------------------------------------------------- kayıt (veri değiştirir)
test("MRK-132 Geçerli kayıt: Personel eklendi, listede Aktif görünür", async ({ page }) => {
  await switchUser(page, "admin");
  await page.goto("/merkez/personel/ekle");
  // leaves.manage sahibi (süper yönetici): izin bakiyesinin otomatik yazılacağı söylenir
  await expect(page.getByText("İşe giriş tarihi girilirse bu yılın yasal yıllık izin hakkı (İş Kanunu md. 53) izin bakiyesine otomatik yazılır.")).toBeVisible();
  await field(page, "Ad").fill("kemal");
  await field(page, "Soyad").fill("deneme");
  await field(page, "Ünvan").fill("güvenlik görevlisi");
  await field(page, "Hizmet alanı").selectOption({ label: "Güvenlik" });
  await field(page, "Çalıştığı firma").selectOption({ label: fx.organizations.firat.name });
  await field(page, "İşe giriş").fill(yearsMonthsAgo(2, 0));
  await page.getByRole("button", { name: "Personeli kaydet" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Personel eklendi." })).toBeVisible();
  // form temizlenir
  await expect(field(page, "Ad")).toHaveValue("");

  await page.goto("/merkez/personel?ad=Kemal");
  await tableReady(page);
  const rows = await tableRows(page);
  expect(rows).toHaveLength(1);
  expect(rows[0]).toBe(`Kemal Deneme | ${fx.organizations.firat.name} | Güvenlik Görevlisi | Güvenlik | ${fx.fmtDate(yearsMonthsAgo(2, 0))} | Aktif`);
});
