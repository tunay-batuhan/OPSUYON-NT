/**
 * Merkez › Firmalar: liste, yeni firma, firma detayı (bilgiler / projeler / hesaplar). Envanter: MRK-13 … MRK-46.
 * Sıra: önce salt okunur denetimler (yönetici, sonra kısıtlı kullanıcı), sonra veri değiştirenler.
 */
import type { Page } from "@playwright/test";
import { test, expect, fx, freshData, loginAs, tableRows, fetchOutput, reseed } from "../../lib/harness";
import { L, field, counted, tab, tabBar, expectNoAccess, expectNotFound, applyFilters, selectedLabel, loginWithOverrides, uniq, tableReady } from "./_helpers";

freshData();

const O = fx.organizations;
const P = fx.projects;
type OrgKey = keyof typeof O;

/** Bugünkü seed'deki hizmet alanı adı (referans tablo service_lines; fixtures'ta yalnızca kod var). */
const LINE_NAME_KURUMSAL_TEDARIK = "Kurumsal Tedarik";

const projectCount = (k: OrgKey) => Object.values(P).filter((p) => p.org === k).length;
const customerAccountCount = (k: OrgKey) =>
  Object.values(fx.users).filter((u) => u.kind === "customer" && "org" in u && u.org === k).length;
const allAccountCount = (k: OrgKey) => Object.values(fx.users).filter((u) => "org" in u && u.org === k).length;

/** Listede (firma tablosu) görünen fixtures firmaları. */
async function listedOrgs(page: Page): Promise<OrgKey[]> {
  await tableReady(page);
  const rows = await tableRows(page);
  return (Object.keys(O) as OrgKey[]).filter((k) => rows.some((r) => r.startsWith(O[k].name)));
}
const row = (page: Page, text: string) => page.getByRole("row").filter({ hasText: text });

// 1×1 PNG (sihirli baytlar sunucuda denetlenir); büyük dosyalar sona sıfır eklenerek yapılır.
const PNG_1PX = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");
const png = (kb: number, name = "logo.png") => ({ name, mimeType: "image/png", buffer: Buffer.concat([PNG_1PX, Buffer.alloc(kb * 1024)]) });
const gif = () => ({ name: "logo.gif", mimeType: "image/gif", buffer: Buffer.from("GIF89a\x01\x00\x01\x00\x00\x00\x00;", "binary") });

let taxSeq = 0;
/** Benzersiz 10 haneli vergi no. */
const newTaxNo = () => `7${String(Date.now() % 1e8).padStart(8, "0")}${taxSeq++ % 10}`;

/** Yeni firma formunu doldurur (gönderilmez). */
async function fillOrgForm(page: Page, o: { name: string; contact?: string; taxNo?: string }) {
  await field(page, "Firma adı").fill(o.name);
  await field(page, "Yetkili adı soyadı").fill(o.contact ?? "Test Yetkili");
  await field(page, "Vergi dairesi").fill("Kadıköy");
  await field(page, "Vergi no / TC").fill(o.taxNo ?? newTaxNo());
  await field(page, "Telefon").fill("0532 111 22 33");
  await field(page, "Adres").fill("Test Caddesi No: 1, Kadıköy / İstanbul");
}

async function createOrg(page: Page, name: string) {
  await page.goto("/merkez/firmalar/ekle");
  await fillOrgForm(page, { name });
  await page.getByRole("button", { name: "Firmayı kaydet" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Firma oluşturuldu." })).toBeVisible();
}

/** Listeden firma adına tıklayıp detayına gider; firma kimliğini döner. */
async function openOrgByName(page: Page, name: string): Promise<string> {
  await page.goto(`/merkez/firmalar?durum=tumu&ad=${encodeURIComponent(name)}`);
  await page.getByRole("table").getByRole("link", { name, exact: true }).click();
  await page.waitForURL(/\/merkez\/firmalar\/[0-9a-f-]{36}$/);
  return new URL(page.url()).pathname.split("/").pop()!;
}

// ================================================================================================ salt okunur (yönetici)

test("MRK-14 varsayılan liste yalnız aktif firmalar, Durum Aktif seçili ve açıklama görünür", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/merkez/firmalar");
  await expect(page.getByRole("heading", { level: 1, name: "Firmalar" })).toBeVisible();
  await expect(page.getByText("Askıya alınan firmanın kullanıcıları sisteme erişemez.")).toBeVisible();
  const active = (Object.keys(O) as OrgKey[]).filter((k) => O[k].status === "active");
  await expect(page.getByRole("heading", { name: `${active.length} firma` })).toBeVisible();
  await expect(page.getByText("Askıdaki ve arşivlenen firmalar için Durum filtresini değiştirin.")).toBeVisible();
  expect(await selectedLabel(field(page, "Durum"))).toBe("Aktif");
  expect((await listedOrgs(page)).sort()).toEqual(active.sort());
});

test("MRK-15 Durum filtresi: askıda, arşiv, tümü; geçersiz değer Aktif gibi davranır", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/merkez/firmalar");
  await applyFilters(page, { selects: { Durum: "Askıda" } });
  await expect(page).toHaveURL(/durum=askida/);
  expect(await listedOrgs(page)).toEqual((Object.keys(O) as OrgKey[]).filter((k) => O[k].status === "suspended"));
  await expect(page.getByText("Askıdaki ve arşivlenen firmalar için Durum filtresini değiştirin.")).toHaveCount(0);

  await applyFilters(page, { selects: { Durum: "Arşiv" } });
  await expect(page).toHaveURL(/durum=arsiv/);
  expect(await listedOrgs(page)).toEqual((Object.keys(O) as OrgKey[]).filter((k) => O[k].status === "archived"));

  await applyFilters(page, { selects: { Durum: "Tümü" } });
  await expect(page).toHaveURL(/durum=tumu/);
  expect((await listedOrgs(page)).sort()).toEqual((Object.keys(O) as OrgKey[]).sort());
  await expect(page.getByRole("heading", { name: `${Object.keys(O).length} firma` })).toBeVisible();

  await page.goto("/merkez/firmalar?durum=xyz");
  expect((await listedOrgs(page)).sort()).toEqual((Object.keys(O) as OrgKey[]).filter((k) => O[k].status === "active").sort());
  expect(await selectedLabel(field(page, "Durum"))).toBe("Aktif");
});

test("MRK-16 Firma adı kutusu ad dışındaki alanlarda da arar; özel karakterler yok sayılır", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/merkez/firmalar");
  // yetkili adı ile arama (firma adında geçmiyor)
  await applyFilters(page, { texts: { "Firma adı": O.firat.contactName } });
  await expect(page).toHaveURL(/ad=/);
  expect(await listedOrgs(page)).toEqual(["firat"]);
  // ticari unvanın ad dışındaki parçası
  const legalOnly = O.firat.legalName.split(" ").find((w) => !O.firat.name.includes(w))!;
  await applyFilters(page, { texts: { "Firma adı": legalOnly } });
  expect(await listedOrgs(page)).toEqual(["firat"]);
  await applyFilters(page, { texts: { "Firma adı": `%${O.firat.contactName}%` } });
  expect(await listedOrgs(page)).toEqual(["firat"]);
});

test("MRK-17 filtreye uyan firma yoksa “Filtrelere uyan firma yok”", async ({ page }) => {
  // “Henüz firma yok” (hiç firma olmayan veritabanı) seed'de üretilemez; yalnızca filtreli boş durum denetlenir.
  await loginAs(page, "admin");
  await page.goto("/merkez/firmalar");
  await applyFilters(page, { texts: { "Firma adı": "zzzyokboylefirma" } });
  await expect(page.getByText("Filtrelere uyan firma yok")).toBeVisible();
  await expect(page.getByRole("heading", { name: "0 firma" })).toBeVisible();
  await expect(page.getByText("Henüz firma yok")).toHaveCount(0);
});

test("MRK-19 Projeler sütunu tüm projeleri, Hesaplar yalnızca müşteri hesaplarını sayar", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/merkez/firmalar?durum=tumu");
  await tableReady(page);
  const rows = await tableRows(page);
  for (const k of Object.keys(O) as OrgKey[]) {
    const r = rows.find((x) => x.startsWith(O[k].name));
    expect(r, O[k].name).toBeTruthy();
    const cells = r!.split(" | ");
    expect(cells[1], `${O[k].name} projeler`).toBe(String(projectCount(k)));
    expect(cells[2], `${O[k].name} hesaplar`).toBe(String(customerAccountCount(k)));
  }
});

test("MRK-22 arşivdeki firmada yalnızca “Aktifleştir” görünür", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/merkez/firmalar?durum=arsiv");
  const r = row(page, O.ege.name);
  await expect(r.getByText("Arşiv", { exact: true })).toBeVisible();
  await expect(r.getByRole("button", { name: "Aktifleştir" })).toBeVisible();
  await expect(r.getByRole("button", { name: "Arşivle" })).toHaveCount(0);
  await expect(r.getByRole("button", { name: "Askıya al" })).toHaveCount(0);
});

test("MRK-23 “+ Proje” firma seçili proje formunu, “+ Hesap aç” firma ve açık projeleri seçili hesap formunu açar", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/merkez/firmalar");
  await row(page, O.anadolu.name).getByRole("link", { name: "+ Proje" }).click();
  await page.waitForURL((u) => u.pathname === "/merkez/projeler/ekle" && u.searchParams.get("firma") === O.anadolu.id);
  expect(await selectedLabel(field(page, "Firma"))).toBe(O.anadolu.name);

  await page.goto("/merkez/firmalar");
  await row(page, O.anadolu.name).getByRole("link", { name: "+ Hesap aç" }).click();
  await page.waitForURL((u) => u.pathname === "/merkez/kullanicilar/musteri-ekle" && u.searchParams.get("firma") === O.anadolu.id);
  expect(await selectedLabel(field(page, "Firma"))).toBe(O.anadolu.name);
  const own = Object.values(P).filter((p) => p.org === "anadolu");
  for (const p of own.filter((x) => x.status !== "closed")) await expect(page.getByRole("checkbox", { name: p.name })).toBeChecked();
  // kapalı proje listelenmez
  for (const p of own.filter((x) => x.status === "closed")) await expect(page.getByRole("checkbox", { name: p.name })).toHaveCount(0);
});

test("MRK-25 zorunlu alanlar boşken “Firmayı kaydet” alan hatalarını gösterir, kayıt olmaz", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/merkez/firmalar/ekle");
  await expect(page.getByRole("heading", { name: "Yeni firma" })).toBeVisible();
  await page.getByRole("button", { name: "Firmayı kaydet" }).click();
  for (const msg of ["Firma adı zorunlu", "Yetkili adı soyadı zorunlu", "Vergi dairesi zorunlu", "Vergi no zorunlu", "Telefon zorunlu", "Adres zorunlu"]) {
    await expect(page.getByText(msg, { exact: true })).toBeVisible();
  }
  await expect(page.getByText("Firma oluşturuldu.")).toHaveCount(0);
});

test("MRK-26 Vergi no: 5 hane reddedilir, 10 hane kabul, geçersiz 11 haneli TCKN reddedilir", async ({ page }) => {
  const msg = "Vergi no 10 haneli (veya geçerli TC kimlik no) olmalı";
  await loginAs(page, "admin");
  await page.goto("/merkez/firmalar/ekle");
  const tax = field(page, "Vergi no / TC");
  await tax.fill("12345");
  await tax.blur();
  await expect(page.getByText(msg, { exact: true })).toBeVisible();
  await tax.fill("1234567890");
  await tax.blur();
  await expect(page.getByText(msg, { exact: true })).toHaveCount(0);
  await tax.fill("12345678901");
  await tax.blur();
  await expect(page.getByText(msg, { exact: true })).toBeVisible();
});

test("MRK-27 geçersiz telefon ve e-posta hataları", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/merkez/firmalar/ekle");
  await field(page, "Telefon").fill("abc");
  await field(page, "Telefon").blur();
  await expect(page.getByText("Geçerli bir telefon numarası girin (örn. 0532 123 45 67)", { exact: true })).toBeVisible();
  await field(page, "E-posta").fill("a@b");
  await field(page, "E-posta").blur();
  await expect(page.getByText("Geçerli bir e-posta adresi girin", { exact: true })).toBeVisible();
});

test("MRK-31 600 KB PNG ve GIF logo reddedilir, önizleme değişmez", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/merkez/firmalar/ekle");
  await expect(page.getByText("Logo yok")).toBeVisible();
  await page.getByLabel(L("Logo seç")).setInputFiles(png(600));
  await expect(page.getByText("Logo en fazla 500 KB olabilir", { exact: true })).toBeVisible();
  await expect(page.getByText("Logo yok")).toBeVisible();
  await expect(page.getByRole("img", { name: "Firma logosu önizleme" })).toHaveCount(0);
  await page.getByLabel(L("Logo seç")).setInputFiles(gif());
  await expect(page.getByText("Logo PNG veya JPG olmalı", { exact: true })).toBeVisible();
  await expect(page.getByText("Logo yok")).toBeVisible();
});

test("MRK-33 geçersiz ya da olmayan firma kimliği 404", async ({ page }) => {
  await loginAs(page, "admin");
  await expectNotFound(page, "/merkez/firmalar/abc");
  await expectNotFound(page, `/merkez/firmalar/${fx.id("20", 999)}`);
});

test("MRK-35 sekme etiketleri firmanın proje ve hesap sayılarını gösterir", async ({ page }) => {
  await loginAs(page, "admin");
  for (const k of ["anadolu", "bogazici"] as OrgKey[]) {
    await page.goto(`/merkez/firmalar/${O[k].id}`);
    await expect(page.getByRole("heading", { level: 1, name: O[k].name })).toBeVisible();
    await expect(tab(page, "Firma bilgileri")).toBeVisible();
    await expect(tabBar(page).getByRole("link", { name: counted("Projeler", projectCount(k)) })).toBeVisible();
    // detaydaki sekme, türden bağımsız tüm firmaya bağlı hesapları sayar
    await expect(tabBar(page).getByRole("link", { name: counted("Hesaplar", allAccountCount(k)) })).toBeVisible();
  }
});

test("MRK-41 projesi olmayan firmada “Bu firmanın projesi yok” ve “0 proje”", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(`/merkez/firmalar/${O.firat.id}/projeler`);
  await expect(page.getByRole("heading", { name: "Projeler" })).toBeVisible();
  await expect(page.getByText("0 proje", { exact: true })).toBeVisible();
  await expect(page.getByText("Bu firmanın projesi yok")).toBeVisible();
});

test("MRK-42 duraklatılmış proje “Duraklatıldı”, kapalı proje “Pasif”; pasif hattaki proje hat adıyla listelenir", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(`/merkez/firmalar/${O.anadolu.id}/projeler`);
  await expect(page.getByText(`${projectCount("anadolu")} proje`, { exact: true })).toBeVisible();
  await expect(row(page, P.gama.name).getByText("Pasif", { exact: true })).toBeVisible();
  await expect(row(page, P.alfa.name).getByText("Aktif", { exact: true })).toBeVisible();

  await page.goto(`/merkez/firmalar/${O.camlica.id}/projeler`);
  await expect(row(page, P.epsilon.name).getByText("Duraklatıldı", { exact: true })).toBeVisible();

  await page.goto(`/merkez/firmalar/${O.bogazici.id}/projeler`);
  await expect(row(page, P.zeta.name).getByRole("cell", { name: LINE_NAME_KURUMSAL_TEDARIK, exact: true })).toBeVisible();
});

test("MRK-43 proje adına tıklayınca proje sayfası açılır", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(`/merkez/firmalar/${O.anadolu.id}/projeler`);
  await page.getByRole("table").getByRole("link", { name: P.alfa.name }).click();
  await page.waitForURL((u) => u.pathname === `/projeler/${P.alfa.id}`);
});

test("MRK-44 hesabı olmayan firmada “Bu firmaya ait hesap yok”", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(`/merkez/firmalar/${O.firat.id}/hesaplar`);
  await expect(page.getByRole("heading", { name: "Hesaplar" })).toBeVisible();
  await expect(page.getByText("0 kullanıcı", { exact: true })).toBeVisible();
  await expect(page.getByText("Bu firmaya ait hesap yok")).toBeVisible();
});

test("MRK-46 kullanıcı adına tıklayınca kullanıcı sayfası açılır", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(`/merkez/firmalar/${O.anadolu.id}/hesaplar`);
  await expect(row(page, fx.users.musteri.fullName).getByText(`@${fx.users.musteri.username}`)).toBeVisible();
  await page.getByRole("table").getByRole("link", { name: fx.users.musteri.fullName }).click();
  await page.waitForURL((u) => u.pathname === `/merkez/kullanicilar/${fx.users.musteri.id}`);
});

// ================================================================================================ kısıtlı merkez kullanıcısı

test("MRK-20 organizations.manage yoksa İşlemler sütunu ve “Yeni firma ekle” sekmesi (ve sekme çubuğu) yok", async ({ page }) => {
  await loginAs(page, "kisitli");
  await page.goto("/merkez/firmalar");
  await expect(page.getByRole("columnheader", { name: "Firma" })).toBeVisible();
  await expect(page.getByRole("columnheader", { name: "İşlemler" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Yeni firma ekle" })).toHaveCount(0);
  await expect(tabBar(page)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Askıya al" })).toHaveCount(0);
});

test("MRK-24 organizations.read olup manage olmayan kullanıcı /merkez/firmalar/ekle açınca yetki yok", async ({ page }) => {
  await loginAs(page, "kisitli");
  await expectNoAccess(page, "/merkez/firmalar/ekle");
});

test("MRK-34 manage olmayan kullanıcı firma detayında salt okunur bilgileri görür", async ({ page }) => {
  await loginAs(page, "kisitli");
  await page.goto(`/merkez/firmalar/${O.anadolu.id}`);
  await expect(page.getByRole("heading", { name: "Firma bilgileri" })).toBeVisible();
  for (const term of ["Yetkili", "Vergi dairesi", "Vergi no", "Telefon", "E-posta", "Adres"]) {
    await expect(page.getByRole("main").getByText(term, { exact: true })).toBeVisible();
  }
  await expect(page.getByText(O.anadolu.contactName, { exact: true })).toBeVisible();
  await expect(page.getByText(O.anadolu.taxNo, { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Değişiklikleri kaydet" })).toHaveCount(0);
  // üst çubuktaki genel "Ara" kutusu her sayfada var; denetim sayfa içeriğiyle sınırlı
  await expect(page.getByRole("main").getByRole("textbox")).toHaveCount(0);
  for (const b of ["Aktifleştir", "Askıya al", "Arşivle"]) await expect(page.getByRole("button", { name: b })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "+ Proje" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "+ Hesap aç" })).toHaveCount(0);
});

test("MRK-13 organizations.read olmayan merkez kullanıcısı /merkez/firmalar açınca yetki yok", async ({ page }) => {
  await loginWithOverrides(page, "kisitli", { "organizations.read": "deny" });
  await expectNoAccess(page, "/merkez/firmalar");
});

// ================================================================================================ veri değiştirenler (yönetici)

test("MRK-28 MRK-29 yetkili adı title-case olur; geçerli form “Firma oluşturuldu.” ve liste “Aktif” gösterir", async ({ page }) => {
  await loginAs(page, "admin");
  const name = `Test Firma ${uniq()}`;
  await page.goto("/merkez/firmalar/ekle");
  await fillOrgForm(page, { name, contact: "ahmet YILMAZ" });
  await field(page, "Yetkili adı soyadı").blur();
  await expect(field(page, "Yetkili adı soyadı")).toHaveValue("Ahmet Yılmaz");
  await page.getByRole("button", { name: "Firmayı kaydet" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Firma oluşturuldu." })).toBeVisible();
  await expect(field(page, "Firma adı")).toHaveValue("");
  await expect(field(page, "Yetkili adı soyadı")).toHaveValue("");

  await page.goto(`/merkez/firmalar?ad=${encodeURIComponent(name)}`);
  const r = row(page, name);
  await expect(r.getByText("Aktif", { exact: true })).toBeVisible();
  await expect(r.getByText("Ahmet Yılmaz", { exact: true })).toBeVisible();
});

test("MRK-30 var olan vergi numarasıyla kayıt reddedilir", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/merkez/firmalar/ekle");
  await fillOrgForm(page, { name: `Kopya Firma ${uniq()}`, taxNo: O.bogazici.taxNo });
  await page.getByRole("button", { name: "Firmayı kaydet" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Bu vergi numarasıyla kayıtlı bir firma var." })).toBeVisible();
  await expect(page.getByText("Bu vergi numarası zaten kayıtlı", { exact: true })).toBeVisible();
});

const LOGO_ORG = `Logolu Firma ${uniq()}`;

test("MRK-32 geçerli PNG önizlenir, kaldırılabilir; logolu kayıttan sonra firma sayfasında logo görünür", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/merkez/firmalar/ekle");
  await page.getByLabel(L("Logo seç")).setInputFiles(png(100));
  await expect(page.getByRole("img", { name: "Firma logosu önizleme" })).toBeVisible();
  await expect(page.getByText("Logoyu değiştir")).toBeVisible();
  await page.getByRole("button", { name: "Logoyu kaldır" }).click();
  await expect(page.getByText("Logo yok")).toBeVisible();
  await expect(page.getByRole("img", { name: "Firma logosu önizleme" })).toHaveCount(0);

  await page.getByLabel(L("Logo seç")).setInputFiles(png(100));
  await expect(page.getByRole("img", { name: "Firma logosu önizleme" })).toBeVisible();
  await fillOrgForm(page, { name: LOGO_ORG });
  await page.getByRole("button", { name: "Firmayı kaydet" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Firma oluşturuldu." })).toBeVisible();

  const id = await openOrgByName(page, LOGO_ORG);
  await expect(page.getByRole("img", { name: "Firma logosu önizleme" })).toBeVisible();
  const out = await fetchOutput(page.request, `/api/firma-logo/${id}`);
  expect(out.status).toBe(200);
  expect(out.contentType).toContain("image/png");
});

test("MRK-40 logolu firmada “Logoyu kaldır” + kaydet → “Logo yok”, logo adresi 404 (MRK-32'nin firması)", async ({ page }) => {
  await loginAs(page, "admin");
  const id = await openOrgByName(page, LOGO_ORG);
  await expect(page.getByRole("img", { name: "Firma logosu önizleme" })).toBeVisible();
  await page.getByRole("button", { name: "Logoyu kaldır" }).click();
  await page.getByRole("button", { name: "Değişiklikleri kaydet" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Firma bilgileri güncellendi." })).toBeVisible();
  await page.reload();
  await expect(page.getByText("Logo yok")).toBeVisible();
  const out = await fetchOutput(page.request, `/api/firma-logo/${id}`);
  expect(out.status).toBe(404);
});

test("MRK-36 telefon değiştirilip kaydedilince “Firma bilgileri güncellendi.”, değerler korunur", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(`/merkez/firmalar/${O.bogazici.id}`);
  await expect(page.getByText("Yetkili, vergi dairesi, vergi no, adres ve telefon zorunludur.")).toBeVisible();
  await expect(field(page, "Firma adı")).toHaveValue(O.bogazici.name);
  await field(page, "Telefon").fill("0212 999 88 77");
  await page.getByRole("button", { name: "Değişiklikleri kaydet" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Firma bilgileri güncellendi." })).toBeVisible();
  await expect(field(page, "Telefon")).toHaveValue("0212 999 88 77");
  await expect(field(page, "Firma adı")).toHaveValue(O.bogazici.name);
  await page.reload();
  await expect(field(page, "Telefon")).toHaveValue("0212 999 88 77");
});

test("MRK-37 vergi dairesi boşaltılıp kaydedilince “Vergi dairesi zorunlu”", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(`/merkez/firmalar/${O.bogazici.id}`);
  await field(page, "Vergi dairesi").fill("");
  await page.getByRole("button", { name: "Değişiklikleri kaydet" }).click();
  await expect(page.getByText("Vergi dairesi zorunlu", { exact: true })).toBeVisible();
  await expect(page.getByText("Firma bilgileri güncellendi.")).toHaveCount(0);
});

test("MRK-38 başka firmanın vergi numarası girilince “…kayıtlı başka bir firma var.”", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(`/merkez/firmalar/${O.bogazici.id}`);
  await field(page, "Vergi no / TC").fill(O.anadolu.taxNo);
  await page.getByRole("button", { name: "Değişiklikleri kaydet" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Bu vergi numarasıyla kayıtlı başka bir firma var." })).toBeVisible();
  await expect(page.getByText("Bu vergi numarası zaten kayıtlı", { exact: true })).toBeVisible();
});

test("MRK-39 detayda “Askıya al” → başlık rozeti “Askıda”, düğmeler “Aktifleştir” ve “Arşivle”", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(`/merkez/firmalar/${O.bogazici.id}`);
  await expect(page.getByText("Aktif", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Askıya al" }).click();
  await expect(page.getByText("Askıda", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Aktifleştir" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Arşivle" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Askıya al" })).toHaveCount(0);
});

test("MRK-21 listede “Askıya al” onaysız uygular; firma Aktif listeden çıkar, Askıda listesinde görünür", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/merkez/firmalar");
  await row(page, O.firat.name).getByRole("button", { name: "Askıya al" }).click();
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
  await expect(row(page, O.firat.name)).toHaveCount(0);

  await page.goto("/merkez/firmalar?durum=askida");
  const r = row(page, O.firat.name);
  await expect(r.getByText("Askıda", { exact: true })).toBeVisible();
  await expect(r.getByRole("button", { name: "Aktifleştir" })).toBeVisible();
  await expect(r.getByRole("button", { name: "Arşivle" })).toBeVisible();
  await expect(r.getByRole("button", { name: "Askıya al" })).toHaveCount(0);
});

test("MRK-45 kısıtlı müşteri hesabı “Kısıtlı”; hiç giriş yapmamış hesapta Son giriş “—”", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(`/merkez/firmalar/${O.anadolu.id}/hesaplar`);
  await expect(row(page, fx.users.pasif.fullName).getByText("Kısıtlı", { exact: true })).toBeVisible();
  await expect(row(page, fx.users.musteri.fullName).getByText("Aktif", { exact: true })).toBeVisible();

  // hiç giriş yapmamış hesap: arayüzden yeni müşteri hesabı açılır
  const name = `Yeni Hesap 1${uniq()}`; // rakamla başlar: "Ad soyad" alanı kelime başını büyütür (v8yrh → V8yrh)
  await page.goto("/merkez/kullanicilar/musteri-ekle");
  await field(page, "Ad soyad").fill(name);
  await field(page, "Firma").selectOption({ label: O.firat.name });
  await page.getByRole("button", { name: "Müşteri hesabını oluştur" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Hesap oluşturuldu." })).toBeVisible();

  await page.goto(`/merkez/firmalar/${O.firat.id}/hesaplar`);
  await expect(row(page, name)).toBeVisible();
  const cells = (await tableRows(page)).find((r) => r.startsWith(name))!.split(" | ");
  expect(cells[1]).toBe("—");
  expect(cells[2]).toBe("Aktif");
});

test("MRK-18 11 aktif firmada 2 sayfa ve “1–10 / 11 kayıt”; boş sayfa son sayfaya yönlenir", async ({ page }) => {
  reseed();
  await loginAs(page, "admin");
  const active = Object.values(O).filter((o) => o.status === "active").length;
  for (let i = 0; i < 11 - active; i++) await createOrg(page, `Sayfa Firma ${String(i).padStart(2, "0")} ${uniq()}`);
  await page.goto("/merkez/firmalar");
  await expect(page.getByRole("heading", { name: "11 firma" })).toBeVisible();
  const nav = page.getByRole("navigation", { name: "Sayfalama" });
  await expect(nav.getByText("1–10 / 11 kayıt")).toBeVisible();
  expect(await tableRows(page)).toHaveLength(10);
  await expect(nav.getByRole("link", { name: "2", exact: true })).toBeVisible();
  await page.goto("/merkez/firmalar?sayfa=5");
  await page.waitForURL((u) => u.searchParams.get("sayfa") === "2");
  await expect(nav.getByText("11–11 / 11 kayıt")).toBeVisible();
  expect(await tableRows(page)).toHaveLength(1);
});
