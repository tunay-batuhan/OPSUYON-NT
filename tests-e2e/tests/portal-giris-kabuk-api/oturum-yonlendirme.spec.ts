// Oturum ve yönlendirme kuralları (envanter: "Oturum ve yönlendirme kuralları", "/giris/[hat]").
import { test, expect, fx, freshData, loginAs } from "../../lib/harness";
import { deviceAs, expectPath, expectRedirect, mainMenu, setModule, setProfileFlags } from "./_helpers";

freshData();

test("GIR-1 Oturumsuz korumalı adresler tanıtım ana sayfasına, sorgu dizesi silinerek yönlenir", async ({ page }) => {
  for (const from of ["/merkez", "/panel", "/gorevlerim", "/hesabim", "/ziyaretci-defteri", "/ara?q=x"]) {
    await expectRedirect(page, from, "/", "");
  }
});

test("GIR-2 Oturumsuz devriye, eğitimler ve formlar sayfaları sayfa korumasıyla ana sayfaya yönlenir", async ({ page }) => {
  for (const from of ["/devriye/rapor", "/egitimler", "/formlar"]) {
    await expectRedirect(page, from, "/");
  }
});

test("GIR-3 Merkez hesabı müşteri ve personel ekranlarından, müşteri hesabı merkez ve personel ekranlarından kendi ana sayfasına döner", async ({ page }) => {
  await loginAs(page, "admin");
  await expectRedirect(page, "/panel", fx.users.admin.home);
  await expectRedirect(page, "/gorevlerim", fx.users.admin.home);

  await page.context().clearCookies();
  await loginAs(page, "musteri");
  await expectRedirect(page, "/merkez", fx.users.musteri.home);
  await expectRedirect(page, "/hesabim", fx.users.musteri.home);
});

test("GIR-4 Personel hesabı panel ekranlarından Görevlerim'e döner", async ({ page }) => {
  await loginAs(page, "personel");
  for (const from of ["/merkez", "/panel", "/profil", "/bildirimler"]) {
    await expectRedirect(page, from, fx.users.personel.home);
  }
});

test("GIR-5 Parolasını değiştirmemiş personel önce Hesabım ilk giriş ekranına yönlenir", async ({ page }) => {
  await loginAs(page, "personelIlk");
  for (const from of ["/gorevlerim", "/ziyaretci-defteri", "/bordrolarim"]) {
    await expectRedirect(page, from, "/hesabim", "?ilk=1");
  }
});

test("GIR-6 İzni olmayan merkez kullanıcısı izinli sayfadan merkeze yönlenir ve uyarıyı görür", async ({ page }) => {
  // test_kisitli rolünde users.read yok; /merkez/kullanicilar requireStaff("users.read")
  await loginAs(page, "kisitli");
  await expectRedirect(page, "/merkez/kullanicilar", "/merkez", "?yetki=yok");
  await expect(page.getByText("Bu bölüme erişim yetkiniz bulunmuyor.")).toBeVisible();
});

test("GIR-7 Müşteri, kapalı modülün sayfasına gidince 404 sayfasını görür", async ({ page }) => {
  await setModule("puantaj", false);
  try {
    await loginAs(page, "musteri");
    await page.goto("/puantaj");
    await expect(page.getByRole("heading", { name: "Sayfa bulunamadı" })).toBeVisible();
    await expect(page.getByText("Aradığınız sayfa yok ya da bu hesapta kullanıma açık değil.")).toBeVisible();
    await expect(page.getByRole("link", { name: "Ana sayfaya dön" })).toHaveAttribute("href", "/");
  } finally {
    await setModule("puantaj", true);
  }
});

test("GIR-8 Oturum açıkken hesap kısıtlanırsa (Auth yasağı olmadan) sonraki istek ana sayfaya gider, giriş formu görünür", async ({ page }) => {
  await loginAs(page, "musteri");
  await setProfileFlags("musteri", { is_active: false });
  try {
    await expectRedirect(page, "/panel", "/");
    await page.goto("/giris");
    await expectPath(page, "/giris");
    await expect(page.getByRole("heading", { name: "Panele giriş", level: 1 })).toBeVisible();
    await expect(page.getByLabel("Kullanıcı adı")).toBeVisible();
  } finally {
    await setProfileFlags("musteri", { is_active: true });
  }
});

test("GIR-10 İki cihazda aynı kullanıcı: birinde çıkış yapılınca diğerinin oturumu da kapanır", async ({ page, browser }) => {
  await loginAs(page, "admin");
  const b = await deviceAs(browser, "admin");
  try {
    await page.getByRole("button", { name: "Çıkış yap" }).click();
    await expectPath(page, "/");
    // B cihazı: bir sonraki istekte oturum doğrulanamaz
    await b.page.goto("/merkez");
    await expectPath(b.page, "/");
    await b.page.goto("/giris");
    await expect(b.page.getByRole("heading", { name: "Panele giriş", level: 1 })).toBeVisible();
  } finally {
    await b.context.close();
  }
});

test("GIR-11 Çıkıştan sonra adres ana sayfa; geri tuşu panel sayfasını açmaz", async ({ page }) => {
  await loginAs(page, "admin");
  await expect(mainMenu(page)).toBeVisible();
  await page.getByRole("button", { name: "Çıkış yap" }).click();
  await expectPath(page, "/");
  await page.goBack();
  await expectPath(page, "/");
  // ana sayfanın (tanıtım sitesi) üst çubuğunda da "Ana menü" adlı bir gezinme var; panelin menüsü yönetim
  // bağlantıları ve "Çıkış yap" düğmesiyle ayırt edilir
  await expect(mainMenu(page).getByRole("link", { name: "Firmalar", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Çıkış yap" })).toHaveCount(0);
});

test("GIR-30 Oturum açıkken giriş sayfası rolün ana sayfasına yönlenir", async ({ page }) => {
  for (const key of ["admin", "musteri", "personel"] as const) {
    await page.context().clearCookies();
    await loginAs(page, key);
    await expectRedirect(page, "/giris", fx.users[key].home);
  }
});

test("GIR-40 Eski hat bazlı giriş adresleri tek giriş sayfasına, oturumluyken ana sayfaya yönlenir", async ({ page }) => {
  for (const hat of ["guvenlik", "merkez", "xyz"]) {
    await expectRedirect(page, `/giris/${hat}`, "/giris");
    await expect(page.getByRole("heading", { name: "Panele giriş", level: 1 })).toBeVisible();
  }
  await loginAs(page, "musteri");
  await expectRedirect(page, "/giris/guvenlik", fx.users.musteri.home);
});
