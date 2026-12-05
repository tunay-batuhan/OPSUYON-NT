/**
 * /merkez/kullanicilar (liste), /musteri-ekle, /merkez-ekle — MRK-69 … MRK-88.
 * Sıra: salt okunur liste denetimleri → yetki varyantları (kisitli + kişiye özel izin) → hesap açma → firma arşivleme (en son).
 */
import { test, expect, fx, freshData, loginAs, reseed, tableRows } from "../../lib/harness";
import {
  applyFilters, expectNoAccess, expectNotFound, field, loginRaw, loginWithOverrides, selectedLabel, switchUser, tab, tabBar, tableReady, uniq,
} from "./_helpers";

freshData();

// Seed referans verisindeki sistem rol adları (seed.sql "sistem rolleri"; fixtures'ta yok)
const ROLE_MUHASEBE = "Muhasebe";

const ana = fx.organizations.anadolu;
const firat = fx.organizations.firat;
const anadoluOpenProjects = Object.values(fx.projects).filter((p: any) => p.org === "anadolu" && p.status !== "closed") as any[];
const anadoluClosed = Object.values(fx.projects).filter((p: any) => p.org === "anadolu" && p.status === "closed") as any[];
const users = Object.values(fx.users) as any[];
const activeStaffCustomer = users.filter((u) => u.kind !== "personnel" && u.active);
const restricted = users.filter((u) => u.kind !== "personnel" && !u.active);
const personnelAccounts = users.filter((u) => u.kind === "personnel");

const projectsGroup = (page: import("@playwright/test").Page) => page.getByRole("group", { name: "Erişebileceği projeler" });

test.describe("Hesaplar listesi", () => {
  test.beforeEach(async ({ page }) => {
    await loginAs(page, "admin");
  });

  test("MRK-70 Varsayılan liste yalnızca aktif merkez ve müşteri hesaplarını içerir", async ({ page }) => {
    await page.goto("/merkez/kullanicilar");
    await expect(page.getByRole("heading", { level: 1, name: "Kullanıcılar & hesaplar" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Mevcut hesaplar" })).toBeVisible();
    await expect(page.getByText(`${activeStaffCustomer.length} kullanıcı`, { exact: true })).toBeVisible();
    expect(await selectedLabel(field(page, "Durum"))).toBe("Aktif");
    const rows = await tableRows(page);
    expect(rows).toHaveLength(activeStaffCustomer.length);
    for (const u of activeStaffCustomer) expect(rows.some((r) => r.includes(`@${u.username}`))).toBe(true);
    for (const u of [...restricted, ...personnelAccounts]) expect(rows.some((r) => r.includes(`@${u.username}`))).toBe(false);
  });

  test("MRK-71 Tür=Personel hesapları yalnızca personel hesaplarını gösterir; ad personel kartına gider", async ({ page }) => {
    await page.goto("/merkez/kullanicilar");
    await applyFilters(page, { selects: { "Tür": "Personel hesapları" } });
    await expect(page).toHaveURL(/tur=personel/);
    const rows = await tableRows(page);
    expect(rows).toHaveLength(personnelAccounts.filter((u) => u.active).length);
    for (const r of rows) {
      expect(r).toContain("Personel kartından yönetilir");
      expect(r).toContain("Personel");
    }
    const u = fx.users.personel;
    await page.getByRole("table").getByRole("link", { name: u.fullName, exact: true }).click();
    await page.waitForURL((url) => url.pathname === `/merkez/personel/${fx.personnel[u.personnel as "ahmet"].id}`);
  });

  test("MRK-72 Durum=Kısıtlı yalnızca kısıtlı hesapları, Tümü ikisini birden listeler", async ({ page }) => {
    await page.goto("/merkez/kullanicilar");
    await applyFilters(page, { selects: { "Durum": "Kısıtlı" } });
    await expect(page).toHaveURL(/durum=kisitli/);
    let rows = await tableRows(page);
    expect(rows).toHaveLength(restricted.length);
    for (const r of rows) expect(r).toMatch(/\| Kısıtlı$/);
    expect(rows.some((r) => r.includes(`@${fx.users.pasif.username}`))).toBe(true);

    await applyFilters(page, { selects: { "Durum": "Tümü" } });
    await expect(page).toHaveURL(/durum=tumu/);
    rows = await tableRows(page);
    expect(rows).toHaveLength(activeStaffCustomer.length + restricted.length);
    expect(rows.some((r) => r.endsWith("| Aktif"))).toBe(true);
    expect(rows.some((r) => r.endsWith("| Kısıtlı"))).toBe(true);
  });

  test("MRK-73 Firma ve Merkez rolü filtreleri", async ({ page }) => {
    await page.goto("/merkez/kullanicilar");
    await applyFilters(page, { selects: { "Firma": ana.name } });
    await expect(page).toHaveURL(new RegExp(`firma=${ana.id}`));
    let rows = await tableRows(page);
    const expected = activeStaffCustomer.filter((u) => u.org === "anadolu");
    expect(rows).toHaveLength(expected.length);
    for (const u of expected) expect(rows.some((r) => r.includes(`@${u.username}`) && r.includes(ana.name))).toBe(true);

    await page.goto("/merkez/kullanicilar");
    await applyFilters(page, { selects: { "Merkez rolü": fx.roles.kisitli.name } });
    await expect(page).toHaveURL(new RegExp(`rol=${fx.roles.kisitli.id}`));
    rows = await tableRows(page);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toContain(`@${fx.users.kisitli.username}`);
    expect(rows[0]).toContain("Merkez");
    expect(rows[0]).toContain(fx.roles.kisitli.name);
  });

  test("MRK-74 Kullanıcı adının bir parçasıyla arama", async ({ page }) => {
    const part = fx.users.musteriDar.username.split("_").pop()!; // "_" filtrede silinir; alt çizgisiz parça
    await page.goto("/merkez/kullanicilar");
    await applyFilters(page, { texts: { "Ad / kullanıcı adı": part } });
    const rows = await tableRows(page);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toContain(`@${fx.users.musteriDar.username}`);
  });

  test("MRK-76 Filtreye uyan hesap yoksa boş durum", async ({ page }) => {
    await page.goto("/merkez/kullanicilar");
    await applyFilters(page, { texts: { "Ad / kullanıcı adı": "zzqxw" } });
    await expect(page.getByText("Filtrelere uyan kullanıcı yok", { exact: true })).toBeVisible();
    await expect(page.getByRole("table")).toHaveCount(0);
  });
});

test.describe("Yetki varyantları", () => {
  test("MRK-69 users.read olmayan merkez kullanıcısı yetki yok uyarısına döner", async ({ page }) => {
    await loginAs(page, "kisitli");
    await expectNoAccess(page, "/merkez/kullanicilar");
  });

  test("MRK-75 MRK-77 users.read olup users.manage olmayan: sekme çubuğu yok, Müşteri hesabı aç yasak", async ({ page }) => {
    await loginWithOverrides(page, "kisitli", { "users.read": "allow" });
    await page.goto("/merkez/kullanicilar");
    await expect(page.getByRole("heading", { name: "Mevcut hesaplar" })).toBeVisible();
    await expect(tabBar(page)).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Müşteri hesabı aç" })).toHaveCount(0);
    await expectNoAccess(page, "/merkez/kullanicilar/musteri-ekle");
  });

  test("MRK-75 MRK-86 users.manage olan süper yönetici olmayan: iki sekme; Merkez personeli ekle 404", async ({ page }) => {
    await loginWithOverrides(page, "kisitli", { "users.read": "allow", "users.manage": "allow" });
    await page.goto("/merkez/kullanicilar");
    await expect(tab(page, "Hesaplar")).toBeVisible();
    await expect(tab(page, "Müşteri hesabı aç")).toBeVisible();
    await expect(tab(page, "Merkez personeli ekle")).toHaveCount(0);
    await expectNotFound(page, "/merkez/kullanicilar/merkez-ekle");
  });

  test("MRK-75 Süper yönetici üç sekmeyi görür", async ({ page }) => {
    await switchUser(page, "admin");
    await page.goto("/merkez/kullanicilar");
    await expect(tab(page, "Hesaplar")).toBeVisible();
    await expect(tab(page, "Müşteri hesabı aç")).toBeVisible();
    await expect(tab(page, "Merkez personeli ekle")).toBeVisible();
  });
});

test.describe("Müşteri hesabı aç", () => {
  test.beforeEach(async ({ page }) => {
    await loginAs(page, "admin");
  });

  test("MRK-79 Boş gönderimde Ad soyad ve Firma hataları", async ({ page }) => {
    await page.goto("/merkez/kullanicilar/musteri-ekle");
    await expect(page.getByRole("heading", { name: "Müşteri hesabı aç" })).toBeVisible();
    await expect(projectsGroup(page).getByText("Önce firmayı seçin.")).toBeVisible();
    await page.getByRole("button", { name: "Müşteri hesabını oluştur" }).click();
    await expect(page.getByText("Ad soyad zorunlu", { exact: true })).toBeVisible();
    await expect(page.getByText("Firma seçin", { exact: true })).toBeVisible();
    await expect(page.getByText(/^Hesap oluşturuldu/)).toHaveCount(0);
  });

  test("MRK-80 Firma seçilince kapalı olmayan projeleri işaretli gelir; projesiz firmada açıklama", async ({ page }) => {
    await page.goto("/merkez/kullanicilar/musteri-ekle");
    await field(page, "Firma").selectOption({ label: ana.name });
    const group = projectsGroup(page);
    await expect(group.getByRole("checkbox")).toHaveCount(anadoluOpenProjects.length);
    for (const p of anadoluOpenProjects) await expect(group.getByRole("checkbox", { name: p.name })).toBeChecked();
    for (const p of anadoluClosed) await expect(group.getByRole("checkbox", { name: p.name })).toHaveCount(0);

    await field(page, "Firma").selectOption({ label: firat.name });
    await expect(group.getByRole("checkbox")).toHaveCount(0);
    await expect(
      group.getByText("Bu firmaya ait proje yok. Önce Projeler sayfasından proje ekleyin; hesabı projesiz de açabilirsiniz."),
    ).toBeVisible();
  });

  test("MRK-81 ?firma= ile firma seçili, projeler işaretli, Yetki düzeyi Firma Yöneticisi", async ({ page }) => {
    await page.goto(`/merkez/kullanicilar/musteri-ekle?firma=${ana.id}`);
    expect(await selectedLabel(field(page, "Firma"))).toBe(ana.name);
    for (const p of anadoluOpenProjects) await expect(projectsGroup(page).getByRole("checkbox", { name: p.name })).toBeChecked();
    expect(await selectedLabel(field(page, "Yetki düzeyi"))).toBe(fx.roles.customerManager.name);
  });

  test("MRK-82 Kullanıcı adı ve parola doğrulaması", async ({ page }) => {
    await page.goto("/merkez/kullanicilar/musteri-ekle");
    await field(page, "Ad soyad").fill("Deneme Kişi");
    await field(page, "Firma").selectOption({ label: ana.name });
    await field(page, "Kullanıcı adı").fill("AB");
    await field(page, "Parola").fill("1234567");
    await page.getByRole("button", { name: "Müşteri hesabını oluştur" }).click();
    await expect(page.getByText("3-32 karakter; küçük harf, rakam, nokta, tire veya alt çizgi kullanın", { exact: true })).toBeVisible();
    await expect(page.getByText("Parola en az 8 karakter olmalı", { exact: true })).toBeVisible();
  });

  test("MRK-83 Boş kullanıcı adı ve parolayla hesap: addan kullanıcı adı, 12 karakter parola, giriş /panel", async ({ page }) => {
    await page.goto(`/merkez/kullanicilar/musteri-ekle?firma=${ana.id}`);
    await field(page, "Ad soyad").fill("Mehmet Yılmaz");
    await page.getByRole("button", { name: "Müşteri hesabını oluştur" }).click();
    const status = page.getByRole("status").filter({ hasText: "Hesap oluşturuldu." });
    await expect(status).toBeVisible();
    const text = (await status.innerText()).replace(/\r/g, "");
    expect(text).toContain("Hesap oluşturuldu. Bilgileri iletin (parola bir daha gösterilmez):");
    expect(text).toContain("Kullanıcı adı: mehmet-yilmaz");
    expect(text).toContain(`Giriş: opsuyon.com → Giriş Yap · ${anadoluOpenProjects.length} projeye erişim verildi`);
    const password = text.match(/Parola: (\S+)/)?.[1] ?? "";
    expect(password).toHaveLength(12);
    // form temizlenir, mesaj kalır
    await expect(field(page, "Ad soyad")).toHaveValue("");

    await loginRaw(page, "mehmet-yilmaz", password);
    await page.waitForURL((u) => u.pathname === "/panel");
  });

  test("MRK-84 Var olan kullanıcı adıyla hesap açılamaz", async ({ page }) => {
    await page.goto("/merkez/kullanicilar/musteri-ekle");
    await field(page, "Ad soyad").fill("Çift Hesap");
    await field(page, "Kullanıcı adı").fill(fx.users.musteri.username);
    await field(page, "Firma").selectOption({ label: ana.name });
    await page.getByRole("button", { name: "Müşteri hesabını oluştur" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "Bu kullanıcı adı zaten kullanımda." })).toBeVisible();
    await expect(page.getByText("Bu kullanıcı adı zaten kullanımda", { exact: true })).toBeVisible();
  });

  test("MRK-85 Projesiz açılan hesabın mesajı henüz projeye erişimi yok ile biter", async ({ page }) => {
    const username = `projesiz-${uniq()}`;
    await page.goto("/merkez/kullanicilar/musteri-ekle");
    await field(page, "Ad soyad").fill("Projesiz Müşteri");
    await field(page, "Kullanıcı adı").fill(username);
    await field(page, "Firma").selectOption({ label: firat.name });
    await page.getByRole("button", { name: "Müşteri hesabını oluştur" }).click();
    const status = page.getByRole("status").filter({ hasText: "Hesap oluşturuldu." });
    await expect(status).toBeVisible();
    const text = await status.innerText();
    expect(text).toContain(`Kullanıcı adı: ${username}`);
    expect(text.trim()).toMatch(/Giriş: opsuyon\.com → Giriş Yap · henüz projeye erişimi yok$/);
  });
});

test.describe("Merkez personeli ekle", () => {
  test.beforeEach(async ({ page }) => {
    await loginAs(page, "admin");
  });

  test("MRK-87 Rol seçilmeden gönderimde Merkez rolü seçin hatası", async ({ page }) => {
    await page.goto("/merkez/kullanicilar/merkez-ekle");
    await expect(page.getByRole("heading", { name: "Merkez personeli ekle" })).toBeVisible();
    await field(page, "Ad soyad").fill("Rolsüz Kişi");
    await page.getByRole("button", { name: "Merkez kullanıcısını oluştur" }).click();
    await expect(page.getByText("Merkez rolü seçin", { exact: true })).toBeVisible();
  });

  test("MRK-88 Geçerli formla merkez hesabı açılır ve listede Merkez rozeti + rol adıyla görünür", async ({ page }) => {
    const username = `merkez-${uniq()}`;
    await page.goto("/merkez/kullanicilar/merkez-ekle");
    await field(page, "Ad soyad").fill("Yeni Merkez Çalışanı");
    await field(page, "Kullanıcı adı").fill(username);
    await field(page, "Başlangıç rolü (şablon)").selectOption({ label: ROLE_MUHASEBE });
    await page.getByRole("button", { name: "Merkez kullanıcısını oluştur" }).click();
    const status = page.getByRole("status").filter({ hasText: "Hesap oluşturuldu." });
    await expect(status).toBeVisible();
    const text = (await status.innerText()).trim();
    expect(text).toContain(`Kullanıcı adı: ${username}`);
    expect(text).toMatch(/Parola: \S+/);
    expect(text).toMatch(/Giriş: opsuyon\.com → Giriş Yap$/);

    await page.goto(`/merkez/kullanicilar?ad=${username}`);
    await tableReady(page);
    const rows = await tableRows(page);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toContain(`@${username}`);
    expect(rows[0]).toContain("Merkez");
    expect(rows[0]).toContain(ROLE_MUHASEBE);
  });
});

test.describe("Firma yokken", () => {
  test("MRK-78 Arşivlenmemiş firma yokken uyarı ve Firma ekle bağlantısı, form yok", async ({ page }) => {
    await loginAs(page, "admin");
    // Tüm firmaları arşivle (Firmalar listesi, Durum: Tümü)
    await page.goto("/merkez/firmalar?durum=tumu");
    // sayfa akışla gelir: düğmeler sayılmadan önce tablo yerleşmiş olmalı
    await expect(page.getByRole("row").filter({ hasText: fx.organizations.anadolu.name })).toBeVisible();
    for (const o of Object.values(fx.organizations) as any[]) {
      const btn = page.getByRole("row").filter({ hasText: o.name }).getByRole("button", { name: "Arşivle" });
      if (await btn.count()) {
        await btn.click();
        await expect(btn).toHaveCount(0);
      }
    }
    await page.goto("/merkez/kullanicilar/musteri-ekle");
    await expect(page.getByText("Müşteri hesabı açmadan önce bir firma eklemelisiniz.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Müşteri hesabını oluştur" })).toHaveCount(0);
    await page.getByRole("main").getByRole("link", { name: "Firma ekle", exact: true }).click();
    await page.waitForURL((u) => u.pathname === "/merkez/firmalar/ekle");
    reseed();
  });
});
