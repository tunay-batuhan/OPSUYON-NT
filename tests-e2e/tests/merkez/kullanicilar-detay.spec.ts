/**
 * /merkez/kullanicilar/[id] (+ /erisim, /erisim-ver, /yetkiler) — MRK-89 … MRK-114.
 * Sıra: salt okunur → hesap işlemleri → proje erişimleri → kişiye özel yetkiler → kisitli oturumuyla görünüm.
 */
import type { Locator, Page } from "@playwright/test";
import { test, expect, fx, freshData, loginAs, logout, submitLogin, exactLabel } from "../../lib/harness";
import {
  clickOverride, counted, expectNoAccess, expectNotFound, field, loginWithOverrides, permRow, selectedLabel, switchUser, tab,
} from "./_helpers";

freshData();

// Seed referans verisi (seed.sql "sistem rolleri"; fixtures'ta yok)
const ROLE_MUHASEBE = "Muhasebe";
const ROLE_FIRMA_MUHASEBE = "Firma Muhasebe";
// permissions tablosu açıklamaları (migrations): müşteri rollerinde
const P_TASKS = "Görevleri görüntüle ve PDF indir"; // tasks.read: Firma Görüntüleyici'de var, Firma Muhasebe'de yok
const P_INVOICES = "Aylık faturaları görüntüle / indir"; // invoices.read: Firma Görüntüleyici'de yok
const LOGIN_ERROR = "Kullanıcı adı veya parola hatalı.";

const U = fx.users;
const userUrl = (key: keyof typeof fx.users, sub = "") => `/merkez/kullanicilar/${U[key].id}${sub}`;
const P = fx.projects;
const membersOf = (key: keyof typeof fx.users) => ((U[key] as any).projects ?? []) as (keyof typeof fx.projects)[];

/** Proje erişimleri sekmesinde bir üyelik (proje adı bağlantısını içeren liste öğesi). */
function membership(page: Page, projectName: string): Locator {
  return page.getByRole("main").getByRole("listitem").filter({ has: page.getByRole("link", { name: projectName, exact: true }) });
}
/** Üyelikteki bir yetki satırı; “İzinleri ince ayarla” kapalıysa açar. */
async function memberPerm(m: Locator, description: string): Promise<Locator> {
  const row = m.getByRole("listitem").filter({ hasText: description });
  if (!(await row.isVisible())) await m.getByText(/^İzinleri ince ayarla/).click();
  await expect(row).toBeVisible();
  return row;
}
async function expectLoginFails(page: Page, username: string, password: string) {
  await logout(page);
  await submitLogin(page, username, password);
  await expect(page.getByText(LOGIN_ERROR)).toBeVisible();
  expect(new URL(page.url()).pathname).not.toBe("/panel");
}

test.describe("Salt okunur", () => {
  test.beforeEach(async ({ page }) => {
    await loginAs(page, "admin");
  });

  test("MRK-98 Merkez hedefte Hesap + Kişiye özel yetkiler; müşteri hedefte Hesap + Proje erişimleri (n) + Projeye erişim ver", async ({ page }) => {
    await page.goto(userUrl("kisitli"));
    await expect(page.getByRole("heading", { level: 1, name: U.kisitli.fullName })).toBeVisible();
    await expect(page.getByText(`@${U.kisitli.username} · ${fx.roles.kisitli.name}`)).toBeVisible();
    await expect(tab(page, "Hesap")).toBeVisible();
    await expect(tab(page, counted("Kişiye özel yetkiler", U.kisitli.staffOverrides.length))).toBeVisible();
    await expect(tab(page, "Proje erişimleri")).toHaveCount(0);

    await page.goto(userUrl("musteri"));
    await expect(page.getByText(`@${U.musteri.username} · ${fx.organizations.anadolu.name}`)).toBeVisible();
    await expect(tab(page, "Hesap")).toBeVisible();
    await expect(tab(page, counted("Proje erişimleri", membersOf("musteri").length))).toBeVisible();
    await expect(tab(page, "Projeye erişim ver")).toBeVisible();
    await expect(tab(page, "Kişiye özel yetkiler")).toHaveCount(0);
  });

  test("MRK-89 Personel hesabının profil sayfası personel kartına yönlenir", async ({ page }) => {
    await page.goto(userUrl("personel"));
    await page.waitForURL((u) => u.pathname === `/merkez/personel/${fx.personnel.ahmet.id}`);
  });

  test("MRK-99 MRK-110 Yanlış hedef türünde sekme adresleri 404", async ({ page }) => {
    await expectNotFound(page, userUrl("kisitli", "/erisim"));
    await expectNotFound(page, userUrl("musteri", "/yetkiler"));
  });

  test("MRK-106 Merkez hedefte Projeye erişim ver 404", async ({ page }) => {
    await expectNotFound(page, userUrl("kisitli", "/erisim-ver"));
  });

  test("MRK-111 Hedef süper yöneticiyse yalnızca açıklama görünür, liste yok", async ({ page }) => {
    await page.goto(userUrl("admin", "/yetkiler"));
    await expect(page.getByText("Süper yönetici tüm yetkilere sahiptir; kısıtlanamaz.")).toBeVisible();
    await expect(page.getByRole("main").getByRole("listitem")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "İzin ver" })).toHaveCount(0);
  });

  test("MRK-95 Kendi hesabımda kısıtla düğmesi pasif", async ({ page }) => {
    await page.goto(userUrl("admin"));
    await expect(page.getByRole("button", { name: "Hesabı kısıtla" })).toBeDisabled();
    await expect(page.getByText("Kendi hesabınızı kısıtlayamazsınız.")).toBeVisible();
  });

  test("MRK-93 Kısa yeni parola reddedilir", async ({ page }) => {
    await page.goto(userUrl("musteri"));
    await field(page, "Yeni parola").fill("kisa");
    await page.getByRole("button", { name: "Parolayı sıfırla" }).click();
    await expect(page.getByText("Parola en az 8 karakter olmalı", { exact: true })).toBeVisible();
    await expect(page.getByText(/^Yeni parola: /)).toHaveCount(0);
  });

  test("MRK-97 Süper yönetici kendi rolünü düşüremez", async ({ page }) => {
    await page.goto(userUrl("admin"));
    await field(page, "Merkez rolü (şablon)").selectOption({ label: ROLE_MUHASEBE });
    await page.getByRole("button", { name: "Rolü güncelle" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "Kendi süper yönetici rolünüzü kaldıramazsınız." })).toBeVisible();
  });
});

test.describe("Hesap işlemleri", () => {
  test("MRK-92 Boş parolayla sıfırlama: yeni parola bir kez gösterilir, eski parola geçmez", async ({ page }) => {
    await loginAs(page, "admin");
    await page.goto(userUrl("musteri"));
    await page.getByRole("button", { name: "Parolayı sıfırla" }).click();
    const status = page.getByRole("status").filter({ hasText: /^Yeni parola: / });
    await expect(status).toBeVisible();
    const m = (await status.innerText()).match(/^Yeni parola: (\S+) \(bir daha gösterilmez\)\.$/);
    expect(m).not.toBeNull();
    const fresh = m![1];
    expect(fresh).toHaveLength(12);

    await expectLoginFails(page, U.musteri.username, U.musteri.password);
    await logout(page);
    await submitLogin(page, U.musteri.username, fresh);
    await page.waitForURL((u) => u.pathname === "/panel");

    // sonraki testler için ortak parolaya geri al
    await switchUser(page, "admin");
    await page.goto(userUrl("musteri"));
    await field(page, "Yeni parola").fill(U.musteri.password);
    await page.getByRole("button", { name: "Parolayı sıfırla" }).click();
    await expect(page.getByRole("status").filter({ hasText: /^Yeni parola: / })).toBeVisible();
  });

  test("MRK-94 Hesabı kısıtla: rozet Kısıtlı, düğme Hesabı aktifleştir, kullanıcı giremez", async ({ page }) => {
    await loginAs(page, "admin");
    await page.goto(userUrl("musteriDar"));
    await expect(page.getByText("Kısıtlandığında kullanıcı anında sisteme giremez.")).toBeVisible();
    await page.getByRole("button", { name: "Hesabı kısıtla" }).click();
    await expect(page.getByRole("button", { name: "Hesabı aktifleştir" })).toBeVisible();
    await expect(page.getByRole("main").getByText("Kısıtlı", { exact: true })).toBeVisible();
    await expect(page.getByText("Hesap kısıtlı; yeniden aktifleştirebilirsiniz.")).toBeVisible();

    await expectLoginFails(page, U.musteriDar.username, U.musteriDar.password);

    // geri aç
    await switchUser(page, "admin");
    await page.goto(userUrl("musteriDar"));
    await page.getByRole("button", { name: "Hesabı aktifleştir" }).click();
    await expect(page.getByRole("button", { name: "Hesabı kısıtla" })).toBeVisible();
    await expect(page.getByRole("main").getByText("Aktif", { exact: true })).toBeVisible();
  });

  test("MRK-96 Süper yönetici merkez hesabının rolünü değiştirir", async ({ page }) => {
    await loginAs(page, "admin");
    await page.goto(userUrl("kisitli"));
    await field(page, "Merkez rolü (şablon)").selectOption({ label: ROLE_MUHASEBE });
    await page.getByRole("button", { name: "Rolü güncelle" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Rol güncellendi." })).toBeVisible();
    await expect(page.getByText(`@${U.kisitli.username} · ${ROLE_MUHASEBE}`)).toBeVisible();

    // geri al
    await field(page, "Merkez rolü (şablon)").selectOption({ label: fx.roles.kisitli.name });
    await page.getByRole("button", { name: "Rolü güncelle" }).click();
    await expect(page.getByText(`@${U.kisitli.username} · ${fx.roles.kisitli.name}`)).toBeVisible();
  });
});

test.describe("Proje erişimleri", () => {
  test.beforeEach(async ({ page }) => {
    await loginAs(page, "admin");
  });

  test("MRK-102 Rolde olmayan yetkiye İzin ver ve Rol (yok) ile geri al", async ({ page }) => {
    const project = P[membersOf("pasif")[0]].name;
    await page.goto(userUrl("pasif", "/erisim"));
    await expect(page.getByRole("heading", { name: "Proje erişimleri" })).toBeVisible();
    const m = membership(page, project);
    let row = await memberPerm(m, P_INVOICES);
    await expect(row).toContainText("• erişemez");
    await expect(row.getByRole("button", { name: "Rol (yok)", pressed: true })).toBeVisible();

    await row.getByRole("button", { name: "İzin ver" }).click();
    row = await memberPerm(m, P_INVOICES);
    await expect(row.getByRole("button", { name: "İzin ver", pressed: true })).toBeVisible();
    await expect(row).toContainText("• erişebilir");
    await expect(m.getByText(/^İzinleri ince ayarla\s*\(1 istisna\)$/)).toBeVisible();

    await row.getByRole("button", { name: "Rol (yok)" }).click();
    row = await memberPerm(m, P_INVOICES);
    await expect(row.getByRole("button", { name: "Rol (yok)", pressed: true })).toBeVisible();
    await expect(row).toContainText("• erişemez");
    await expect(m.getByText(/^İzinleri ince ayarla\s*\(0 istisna\)$/)).toBeVisible();
  });

  test("MRK-101 Rolü değiştir: seçili rol ve etkin izinler yeni role göre", async ({ page }) => {
    const project = P[membersOf("pasif")[0]].name;
    await page.goto(userUrl("pasif", "/erisim"));
    const m = membership(page, project);
    expect(await selectedLabel(m.getByLabel(exactLabel("Rol")))).toBe(fx.roles.customerViewer.name);
    await expect(await memberPerm(m, P_TASKS)).toContainText("• erişebilir");

    await m.getByLabel(exactLabel("Rol")).selectOption({ label: ROLE_FIRMA_MUHASEBE });
    await m.getByRole("button", { name: "Rolü değiştir" }).click();
    await page.reload();
    const m2 = membership(page, project);
    await expect.poll(() => selectedLabel(m2.getByLabel(exactLabel("Rol")))).toBe(ROLE_FIRMA_MUHASEBE);
    await expect(await memberPerm(m2, P_TASKS)).toContainText("• erişemez");
    await expect(await memberPerm(m2, P_INVOICES)).toContainText("• erişebilir");
  });

  test("MRK-104 MRK-100 Erişimi kaldır onaysız uygulanır; projesiz hesapta boş durum", async ({ page }) => {
    const projects = membersOf("pasif");
    await page.goto(userUrl("pasif", "/erisim"));
    await expect(tab(page, counted("Proje erişimleri", projects.length))).toBeVisible();
    await membership(page, P[projects[0]].name).getByRole("button", { name: "Erişimi kaldır" }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.getByRole("main").getByRole("link", { name: P[projects[0]].name, exact: true })).toHaveCount(0);
    await expect(tab(page, counted("Proje erişimleri", projects.length - 1))).toBeVisible();
    // pasif hesabın tek projesi vardı → artık hiçbir projeye erişimi yok
    await expect(page.getByText("Henüz hiçbir projeye erişimi yok", { exact: true })).toBeVisible();
    await expect(page.getByText("Projeye erişim ver sekmesinden bir proje ekleyin.")).toBeVisible();
  });

  test("MRK-103 Rolde olan yetkiye Engelle: erişemez; müşteri menüsünde ekran kalkar", async ({ page }) => {
    await page.goto(userUrl("musteri", "/erisim"));
    for (const key of membersOf("musteri")) {
      const m = membership(page, P[key].name);
      const row = await memberPerm(m, P_TASKS);
      await row.getByRole("button", { name: "Engelle" }).click();
      const after = await memberPerm(membership(page, P[key].name), P_TASKS);
      await expect(after.getByRole("button", { name: "Engelle", pressed: true })).toBeVisible();
      await expect(after).toContainText("• erişemez");
    }
    await switchUser(page, "musteri");
    await page.goto("/panel");
    await expect(page.getByRole("navigation", { name: "Ana menü" }).getByRole("link", { name: "İş Planlama" })).toHaveCount(0);
  });

  test("MRK-108 Proje seçmeden Erişim ver: Proje seçin", async ({ page }) => {
    await page.goto(userUrl("musteri", "/erisim-ver"));
    await expect(page.getByRole("heading", { name: "Projeye erişim ver" })).toBeVisible();
    await page.getByRole("button", { name: "Erişim ver" }).click();
    await expect(page.getByText("Proje seçin", { exact: true })).toBeVisible();
  });

  test("MRK-109 MRK-107 Varsayılan rolle erişim ver; sonra eklenecek proje kalmaz", async ({ page }) => {
    const owned = new Set(membersOf("musteri"));
    const rest = (Object.entries(P) as [string, any][]).filter(([k, p]) => p.org === "anadolu" && !owned.has(k as any)).map(([, p]) => p);
    expect(rest.length).toBe(1); // seed: Anadolu'nun kapalı projesi (gama) hesapta yok
    await page.goto(userUrl("musteri", "/erisim-ver"));
    expect(await selectedLabel(field(page, "Rol"))).toBe(fx.roles.customerViewer.name);
    await field(page, "Proje").selectOption({ label: rest[0].name });
    await page.getByRole("button", { name: "Erişim ver" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Proje erişimi verildi." })).toBeVisible();
    await expect(page.getByText("Eklenecek proje yok", { exact: true })).toBeVisible();
    await expect(page.getByText("Kullanıcı, firmasının tüm projelerine zaten erişebiliyor.")).toBeVisible();

    await tab(page, "Proje erişimleri").click();
    await expect(page.getByRole("main").getByRole("link", { name: rest[0].name, exact: true })).toBeVisible();
    await expect(tab(page, counted("Proje erişimleri", owned.size + 1))).toBeVisible();
  });
});

test.describe("Kişiye özel yetkiler", () => {
  test("MRK-113 Rolünde audit.read olmayan merkez kullanıcısına İzin ver: yapabilir, sekme sayacı, sayfa açılır", async ({ page }) => {
    await loginAs(page, "admin");
    const url = userUrl("kisitli", "/yetkiler");
    await page.goto(url);
    // seed'deki kişiye özel audit.read iznini önce kaldır (rolünde yok)
    let row = await clickOverride(page, "audit.read", "Rol (yok)");
    await expect(row).toContainText("• yapamaz");
    await expect(tab(page, /^Kişiye özel yetkiler$/)).toBeVisible();
    await switchUser(page, "kisitli");
    await expectNoAccess(page, "/merkez/islem-gecmisi");

    await switchUser(page, "admin");
    await page.goto(url);
    row = await clickOverride(page, "audit.read", "İzin ver");
    await expect(row.getByRole("button", { name: "İzin ver", pressed: true })).toBeVisible();
    await expect(row).toContainText("• yapabilir");
    await expect(tab(page, counted("Kişiye özel yetkiler", 1))).toBeVisible();
    await expect(page.getByText("1 kişiye özel ayar", { exact: true })).toBeVisible();

    await switchUser(page, "kisitli");
    await page.goto("/merkez/islem-gecmisi");
    await expect(page.getByRole("heading", { level: 1, name: "İşlem geçmişi" })).toBeVisible();
  });

  test("MRK-114 Rolünde olan yetkiye Engelle: yapamaz ve erişim kalkar; Rol (var) ile geri gelir", async ({ page }) => {
    await loginAs(page, "admin");
    const url = userUrl("kisitli", "/yetkiler");
    await page.goto(url);
    let row = await permRow(page, "organizations.read");
    await expect(row).toContainText("• yapabilir");
    row = await clickOverride(page, "organizations.read", "Engelle");
    await expect(row.getByRole("button", { name: "Engelle", pressed: true })).toBeVisible();
    await expect(row).toContainText("• yapamaz");
    await switchUser(page, "kisitli");
    await expectNoAccess(page, "/merkez/firmalar");

    await switchUser(page, "admin");
    await page.goto(url);
    row = await clickOverride(page, "organizations.read", "Rol (var)");
    await expect(row.getByRole("button", { name: "Rol (var)", pressed: true })).toBeVisible();
    await switchUser(page, "kisitli");
    await page.goto("/merkez/firmalar");
    await expect(page.getByRole("heading", { level: 1, name: "Firmalar" })).toBeVisible();
  });
});

test.describe("Yönetme yetkisi olmayan izleyici", () => {
  test("MRK-90 MRK-112 users.read olup users.manage olmayan: Hesap sekmesinde uyarı, yetkiler salt okunur", async ({ page }) => {
    await loginWithOverrides(page, "kisitli", { "users.read": "allow" });
    await page.goto(userUrl("musteri"));
    await expect(page.getByText("Kullanıcıları yönetme yetkiniz yok.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Parolayı sıfırla" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Hesabı kısıtla" })).toHaveCount(0);
    await expect(tab(page, "Projeye erişim ver")).toHaveCount(0);

    await page.goto(userUrl("kisitli", "/yetkiler"));
    await expect(page.getByText("Rol bir şablondur. Aşağıdan bu kişi için tek tek izin verebilir veya engelleyebilirsiniz.")).toBeVisible();
    const row = await permRow(page, "organizations.read");
    await expect(row).toContainText("• yapabilir");
    await expect(page.getByRole("button", { name: "İzin ver" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Engelle" })).toHaveCount(0);
    await expect(page.getByText("Kişiye özel yetkiyi yalnızca süper yönetici değiştirebilir.")).toBeVisible();
  });

  test("MRK-105 MRK-106 users.manage olmayan: proje erişimleri salt okunur, Projeye erişim ver 404", async ({ page }) => {
    await loginWithOverrides(page, "kisitli", { "users.read": "allow" });
    await page.goto(userUrl("musteriDar", "/erisim"));
    const project = P[membersOf("musteriDar")[0]].name;
    const m = membership(page, project);
    await expect(m).toBeVisible();
    // seed: dar müşteride bu üyelikte personnel.read engelli, messages.use rolden gelir
    await expect(m.getByText(/^İzinleri ince ayarla\s*\(1 istisna\)$/)).toBeVisible();
    await expect(await memberPerm(m, "Merkez ile yazış")).toContainText("• erişebilir");
    await expect(await memberPerm(m, "Proje personel listesini görüntüle")).toContainText("• erişemez");
    await expect(page.getByLabel(exactLabel("Rol"))).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Rolü değiştir" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Erişimi kaldır" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "İzin ver" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Engelle" })).toHaveCount(0);

    await expectNotFound(page, userUrl("musteriDar", "/erisim-ver"));
  });

  test("MRK-91 users.manage olan süper yönetici olmayan: merkez hesabını yönetemez, müşteri hesabını yönetir", async ({ page }) => {
    await loginWithOverrides(page, "kisitli", { "users.read": "allow", "users.manage": "allow" });
    await page.goto(userUrl("admin"));
    await expect(page.getByText("Kullanıcıları yönetme yetkiniz yok.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Parolayı sıfırla" })).toHaveCount(0);

    await page.goto(userUrl("musteriDar"));
    await expect(page.getByRole("button", { name: "Parolayı sıfırla" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Hesabı kısıtla" })).toBeVisible();
    await expect(page.getByText("Kullanıcıları yönetme yetkiniz yok.")).toHaveCount(0);
    await expect(tab(page, "Projeye erişim ver")).toBeVisible();
  });
});

