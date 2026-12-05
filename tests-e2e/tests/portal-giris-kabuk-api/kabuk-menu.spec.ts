// Panel kabuğu (AppShell) ve menü kuralları (src/lib/menu.ts). Masaüstü (varsayılan proje görünümü) + mobil bölüm.
import type { Page } from "@playwright/test";
import { test, expect, fx, freshData, loginAs } from "../../lib/harness";
import {
  addContactMessages, countPolls, expectedCounts, expectMenu, expectPath, expectRedirect, item, mainMenu, menuLinks,
  quickBar, removeContactMessages, setModule, setRolePermission, setStaffOverride, setVisibility, sql, type Counts,
} from "./_helpers";

freshData();

const counts = async (page: Page): Promise<Counts> => (await page.request.get("/api/notifications/count")).json();
const link = (page: Page, label: string) => mainMenu(page).getByRole("link", { name: new RegExp(`^${label}`) });

// ------------------------------------------------------------------------------------------------ menü listeleri
// Beklenen menüler src/lib/menu.ts'ten, seed'in izin ve modül durumuyla türetildi:
// Açık müşteri modülleri: personel_ozluk, personel_egitim, personel_bordro, personel_izin, formlar, personel_kiyafet,
// personel_savunma, puantaj, denetimler, devriye, cari_hesap, risk_analizi, is_planlama, ziyaretci, opsuyon_ai.
// Kapalı: projeler, izin_yonetimi, mesajlar, yaklasan_sozlesme, vardiya, personel_sozlesme.

/** super_admin: staffMenu'nun 21 öğesinin tamamı; İş Planlama rozeti = sorunlu (1) + "personel bitirdi" (1) görev. */
const ADMIN_MENU = [
  "Ana Sayfa", "Projeler", "Personel", "Eğitimler", "Puantaj", "İzin Yönetimi", "Bordrolar", item("İş Planlama", 2), "Formlar",
  "Denetimler", "Devriye Sistemi", "Ziyaretçi Takip", "Risk Analizi", "Cari Hesap", "Mesajlar", "Teklifler",
  // "Yönetim" başlığı altında
  "Firmalar", "Kullanıcılar & hesaplar", "Roller ve yetkiler", "İşlem geçmişi", "İletişim talepleri",
];
/**
 * test_kisitli: rol izinleri organizations.read, personnel.read, projects.read, tasks.read + kişiye özel audit.read.
 * İş Planlama rozeti = 2 (tüm sahadaki sorun / bitirdi) + 1 (kendisine atanmış yanıt bekleyen merkez görevi).
 */
const KISITLI_MENU = ["Ana Sayfa", "Projeler", "Personel", item("İş Planlama", 3), "Firmalar", "İşlem geçmişi"];
/**
 * test_musteri (customer_manager, Alfa + Beta): projeler / izin_yonetimi / mesajlar modülleri kapalı olduğundan
 * Projeler, İzin Yönetimi, Mesajlar yok. İş Planlama rozeti = Alfa'daki sorunlu + bitirdi görevleri (2).
 */
const MUSTERI_MENU = [
  "Ana Sayfa", "Personel", "Eğitimler", "Bordrolar", "Savunmalar ve İhtarlar", item("İş Planlama", 2), "Formlar", "Puantaj",
  "Denetimler", "Devriye Sistemi", "Ziyaretçi Takip", "Risk Analizi", "Cari Hesap",
];
/** test_musteri_dar: projects.read + messages.use (modülleri kapalı); personnel.read Delta üyeliğinde engelli. */
const MUSTERI_DAR_MENU = ["Ana Sayfa"];

// ------------------------------------------------------------------------------------------------ masaüstü kabuk
test("KBK-1 Merkez hesabı: yan menü, Hoş Geldiniz, Merkez Yönetim · <ad>, profil çipinde rol adı", async ({ page }) => {
  await loginAs(page, "admin");
  await expect(mainMenu(page)).toBeVisible();
  await expect(page.getByText("Hoş Geldiniz,", { exact: true })).toBeVisible();
  await expect(page.getByText(`Merkez Yönetim · ${fx.users.admin.fullName}`, { exact: true })).toBeVisible();
  const profile = page.getByRole("link", { name: "Profil", exact: true });
  await expect(profile).toHaveAttribute("href", "/profil");
  await expect(profile).toContainText(fx.users.admin.fullName);
  await expect(profile).toContainText(fx.roles.superAdmin.name);
  await expect(page.getByRole("link", { name: "OPSUYON", exact: true })).toHaveAttribute("href", "/merkez");
  await expect(page.getByRole("button", { name: "Çıkış yap" })).toBeVisible();
  await expect(page.getByRole("link", { name: `Bildirimler (${expectedCounts("admin").total})`, exact: true })).toHaveAttribute("href", "/bildirimler");

  await page.context().clearCookies();
  await loginAs(page, "kisitli");
  await expect(page.getByRole("link", { name: "Profil", exact: true })).toContainText(fx.roles.kisitli.name);
});

test("KBK-2 Müşteri hesabı: Hoş Geldiniz, <ad>; profil çipinde Müşteri; logo /panel'e gider", async ({ page }) => {
  await loginAs(page, "musteri");
  await expect(page.getByText("Hoş Geldiniz,", { exact: true })).toBeVisible();
  await expect(page.getByText(fx.users.musteri.fullName, { exact: true }).first()).toBeVisible();
  await expect(page.getByText(`Merkez Yönetim · ${fx.users.musteri.fullName}`)).toHaveCount(0);
  const profile = page.getByRole("link", { name: "Profil", exact: true });
  await expect(profile).toContainText(fx.users.musteri.fullName);
  await expect(profile).toContainText("Müşteri");
  const logo = page.getByRole("link", { name: "OPSUYON", exact: true });
  await expect(logo).toHaveAttribute("href", "/panel");
  await page.goto("/egitimler");
  await page.getByRole("link", { name: "OPSUYON", exact: true }).click();
  await expectPath(page, "/panel");
});

test("KBK-3 Masaüstü arama kutusuna ab + Enter → /ara?q=ab", async ({ page }) => {
  await loginAs(page, "admin");
  const search = page.getByRole("textbox", { name: "Ara" });
  await expect(search).toHaveAttribute("placeholder", "Proje, personel, belge ara…");
  await search.fill("ab");
  await search.press("Enter");
  await expectPath(page, "/ara", "?q=ab");
});

test("KBK-34 super_admin: 21 menü öğesinin tamamı bu sırayla, son 5'i Yönetim başlığı altında", async ({ page }) => {
  await loginAs(page, "admin");
  await expectMenu(page, ADMIN_MENU);
  await expect(mainMenu(page).getByText("Yönetim", { exact: true })).toBeVisible();
  const hrefs = await menuLinks(page).evaluateAll((els) => els.map((e) => e.getAttribute("href")));
  expect(hrefs).toEqual([
    "/merkez", "/merkez/projeler", "/merkez/personel", "/egitimler", "/puantaj", "/izinler", "/bordrolar", "/is-planlama", "/formlar",
    "/denetimler", "/devriye/rapor", "/ziyaretciler", "/risk-analizi", "/cari-hesap", "/mesajlar", "/teklifler",
    "/merkez/firmalar", "/merkez/kullanicilar", "/merkez/yetkiler", "/merkez/islem-gecmisi", "/merkez/iletisim-talepleri",
  ]);
  await expect(link(page, "Ana Sayfa")).toHaveAttribute("aria-current", "page");
});

test("KBK-10 Sorun bildirilmiş ve bitirildi görevler İş Planlama rozetinde: merkez 2, müşteri 2 (müşteri menüsü tam liste)", async ({ page }) => {
  await loginAs(page, "admin");
  await expect(link(page, "İş Planlama")).toHaveText(item("İş Planlama", 2));
  await page.context().clearCookies();
  await loginAs(page, "musteri");
  await expectMenu(page, MUSTERI_MENU);
});

test("KBK-11 İletişim talepleri menüsü ve sayısı yalnız Süper Yönetici'de", async ({ page }) => {
  await loginAs(page, "admin");
  await expect(link(page, "İletişim talepleri")).toBeVisible();
  const a = await counts(page);
  expect(a.contact_messages).toBe(expectedCounts("admin").contact_messages);
  expect(a.total).toBe(expectedCounts("admin").total);

  await page.context().clearCookies();
  await loginAs(page, "kisitli");
  await expect(link(page, "İletişim talepleri")).toHaveCount(0);
  expect((await counts(page)).contact_messages).toBe(0);
});

test("KBK-41 Yalnız audit.read istisnası olan merkez kullanıcısı: İşlem geçmişi görünür; kaldırılınca menüden düşer, sayfa /merkez?yetki=yok", async ({ page }) => {
  await loginAs(page, "kisitli");
  await expectMenu(page, KISITLI_MENU);
  await setStaffOverride("kisitli", "audit.read", null);
  try {
    await page.goto("/merkez");
    await expectMenu(page, KISITLI_MENU.filter((x) => x !== "İşlem geçmişi"));
    await expectRedirect(page, "/merkez/islem-gecmisi", "/merkez", "?yetki=yok");
    await expect(page.getByText("Bu bölüme erişim yetkiniz bulunmuyor.")).toBeVisible();
  } finally {
    await setStaffOverride("kisitli", "audit.read", true);
  }
});

test("KBK-33 Hiç izni olmayan merkez kullanıcısı: menüde yalnız Ana Sayfa ve İş Planlama", async ({ page }) => {
  // Seed'de rolsüz merkez hesabı yok: test_kisitli'nin rol izinleri ve kişiye özel izni geçici olarak kaldırılır.
  const role = fx.roles.kisitli;
  for (const p of role.permissions) await setRolePermission(role.id, p, false);
  await setStaffOverride("kisitli", "audit.read", null);
  try {
    await loginAs(page, "kisitli");
    // rozet: tasks.read olmadan yalnız kendisine atanmış, yanıt bekleyen merkez görevi (1)
    await expectMenu(page, ["Ana Sayfa", item("İş Planlama", 1)]);
  } finally {
    for (const p of role.permissions) await setRolePermission(role.id, p, true);
    await setStaffOverride("kisitli", "audit.read", true);
  }
});

test("KBK-35 Yalnız patrol.manage (patrol.read yok) merkez kullanıcısında Devriye Sistemi /devriye/noktalar'a gider", async ({ page }) => {
  await setStaffOverride("kisitli", "patrol.manage", true);
  try {
    await loginAs(page, "kisitli");
    await expectMenu(page, ["Ana Sayfa", "Projeler", "Personel", item("İş Planlama", 3), "Devriye Sistemi", "Firmalar", "İşlem geçmişi"]);
    await expect(link(page, "Devriye Sistemi")).toHaveAttribute("href", "/devriye/noktalar");
  } finally {
    await setStaffOverride("kisitli", "patrol.manage", null);
  }
});

test("KBK-37 documents.manage olup payroll.read olmayan merkez kullanıcısında Bordrolar görünür ve /bordrolar'a gider", async ({ page }) => {
  await setStaffOverride("kisitli", "documents.manage", true);
  try {
    await loginAs(page, "kisitli");
    await expectMenu(page, ["Ana Sayfa", "Projeler", "Personel", "Bordrolar", item("İş Planlama", 3), "Firmalar", "İşlem geçmişi"]);
    await expect(link(page, "Bordrolar")).toHaveAttribute("href", "/bordrolar");
  } finally {
    await setStaffOverride("kisitli", "documents.manage", null);
  }
});

test("KBK-36 /merkez/moduller açıkken Roller ve yetkiler, /projeler/<id> açıkken Projeler etkin", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/merkez/moduller");
  // kaynak: /merkez/moduller → /merkez/yetkiler/musteri-ekranlari yönlendirmesi
  await expectPath(page, "/merkez/yetkiler/musteri-ekranlari");
  await expect(link(page, "Roller ve yetkiler")).toHaveAttribute("aria-current", "page");
  await expect(link(page, "Ana Sayfa")).not.toHaveAttribute("aria-current", "page");

  await page.goto(`/projeler/${fx.projects.alfa.id}`);
  await expect(link(page, "Projeler")).toHaveAttribute("aria-current", "page");
  await expect(link(page, "Roller ve yetkiler")).not.toHaveAttribute("aria-current", "page");
});

test("KBK-30 Dar müşteri: yalnız Ana Sayfa; projeler ve mesajlar modülleri açılınca Ana Sayfa, Projeler, Mesajlar", async ({ page }) => {
  await loginAs(page, "musteriDar");
  await expectMenu(page, MUSTERI_DAR_MENU);
  await setModule("projeler", true);
  await setModule("mesajlar", true);
  try {
    await page.goto("/panel");
    await expectMenu(page, ["Ana Sayfa", "Projeler", "Mesajlar"]);
  } finally {
    await setModule("projeler", false);
    await setModule("mesajlar", false);
  }
});

test("KBK-31 Aynı müşteri, projeler modülü kapatılınca Projeler menüden kalkar ve /projeler 404", async ({ page }) => {
  await setModule("projeler", true);
  await setModule("mesajlar", true);
  try {
    await loginAs(page, "musteriDar");
    await expectMenu(page, ["Ana Sayfa", "Projeler", "Mesajlar"]);
    await setModule("projeler", false);
    await page.goto("/panel");
    await expectMenu(page, ["Ana Sayfa", "Mesajlar"]);
    await page.goto("/projeler");
    await expect(page.getByRole("heading", { name: "Sayfa bulunamadı" })).toBeVisible();
  } finally {
    await setModule("projeler", false);
    await setModule("mesajlar", false);
  }
});

test("KBK-32 personnel.read olmayıp leaves.read olan müşteride Personel /personel/izinler'e gider", async ({ page }) => {
  const role = fx.roles.musteriDar;
  await setRolePermission(role.id, "leaves.read", true);
  try {
    await loginAs(page, "musteriDar");
    await expectMenu(page, ["Ana Sayfa", "Personel"]);
    await expect(link(page, "Personel")).toHaveAttribute("href", "/personel/izinler");
  } finally {
    await setRolePermission(role.id, "leaves.read", false);
  }
});

test("KBK-40 Müşteri rolüne müşteriye verilemeyen izin (organizations.read) eklenemez: veritabanı tetikleyicisi reddeder", async () => {
  await expect(
    sql("insert into public.role_permissions (role_id, permission_code) values ($1, 'organizations.read')", [fx.roles.musteriDar.id]),
  ).rejects.toThrow("Bu yetki müşteri rollerine verilemez");
  const rows = await sql("select 1 from public.role_permissions where role_id = $1 and permission_code = 'organizations.read'", [fx.roles.musteriDar.id]);
  expect(rows).toHaveLength(0);
});

// ------------------------------------------------------------------------------------------------ sayaç
test("KBK-14 Müşteride yaklasan_sozlesme modülü kapalıyken yaklaşan sözleşmeler sayaca girmez; açılınca girer", async ({ page }) => {
  await loginAs(page, "musteri");
  const off = await counts(page);
  expect(off).toEqual(expectedCounts("musteri"));
  expect(off.upcoming_contracts).toBe(0);
  await setModule("yaklasan_sozlesme", true);
  try {
    const on = await counts(page);
    expect(on.upcoming_contracts).toBe(fx.notificationRpc.musteri.upcoming_contracts);
    expect(on.total).toBe(off.total + fx.notificationRpc.musteri.upcoming_contracts);
  } finally {
    await setModule("yaklasan_sozlesme", false);
  }
});

test("KBK-9 Sayaç isteği ilk açılışta gitmez; sayfa değişiminden yaklaşık 1.5 sn sonra gider", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/merkez");
  await expect(mainMenu(page)).toBeVisible();
  const polls = countPolls(page);
  await page.waitForTimeout(3_000);
  expect(polls.seen).toHaveLength(0);

  await link(page, "Personel").click();
  await expectPath(page, "/merkez/personel");
  const navAt = Date.now();
  await expect.poll(() => polls.seen.length, { timeout: 6_000 }).toBeGreaterThan(0);
  expect(polls.seen[0].at - navAt).toBeGreaterThanOrEqual(900);
  polls.stop();
});

test("KBK-8 Sekme arka plandayken sayaç yoklaması durur; öne gelince hemen bir istek gider", async ({ page }) => {
  test.setTimeout(90_000);
  await loginAs(page, "admin");
  await setVisibility(page, "hidden");
  const polls = countPolls(page);
  await page.waitForTimeout(30_000); // yoklama aralığı 25 sn
  expect(polls.seen).toHaveLength(0);
  await setVisibility(page, "visible");
  await expect.poll(() => polls.seen.length, { timeout: 3_000 }).toBeGreaterThan(0);
  polls.stop();
});

test("KBK-7 Yeni bildirim gelince sayfa değişmeden ≤ 25 sn içinde zil sayısı artar ve ekran okuyucuya duyurulur", async ({ page }) => {
  test.setTimeout(90_000);
  const before = expectedCounts("admin").total;
  await loginAs(page, "admin");
  await expect(page.getByRole("link", { name: `Bildirimler (${before})`, exact: true })).toBeVisible();
  const url = page.url();
  // başka biri web sitesinden iletişim talebi gönderdi (Süper Yönetici sayacına girer)
  await addContactMessages(1);
  try {
    await expect(page.getByRole("link", { name: `Bildirimler (${before + 1})`, exact: true })).toBeVisible({ timeout: 35_000 });
    await expect(page.getByRole("status").filter({ hasText: `Yeni bildirim var. Toplam ${before + 1} bildirim.` })).toBeAttached();
    expect(page.url()).toBe(url);
  } finally {
    await removeContactMessages();
  }
});

test("KBK-12 Sağlık raporu 5 ay sonra biten personel sayaca girer; Kapat → Hayır, sadece kapat sonrası bugün görünmez, sayaç düşer", async ({ page }) => {
  const ahmet = fx.personnel.ahmet;
  await loginAs(page, "admin");
  const before = await counts(page);
  expect(before.expiry_alerts).toBe(expectedCounts("admin").expiry_alerts);
  await page.goto("/bildirimler");
  const rowLink = page.getByRole("link", { name: `Sağlık raporu: ${ahmet.fullName} · ${ahmet.title}` });
  await expect(rowLink).toHaveAttribute("href", `/merkez/personel/${ahmet.id}`);
  const row = page.getByRole("listitem").filter({ has: rowLink });
  await expect(row).toContainText(`Bitiş ${fx.fmtDate(fx.addDays(ahmet.healthDays))} · ${ahmet.healthDays} gün kaldı`);

  await row.getByRole("button", { name: "Kapat" }).click();
  const dialog = page.getByRole("alertdialog", { name: "Personele bildirim evrakı basılsın mı?" });
  await expect(dialog).toContainText(ahmet.fullName);
  await dialog.getByRole("button", { name: "Hayır, sadece kapat" }).click();
  await expect(dialog).toBeHidden();
  await expect(rowLink).toHaveCount(0);
  const after = await counts(page);
  expect(after.expiry_alerts).toBe(before.expiry_alerts - 1);
  expect(after.total).toBe(before.total - 1);
  await page.reload();
  await expect(page.getByRole("link", { name: `Sağlık raporu: ${ahmet.fullName} · ${ahmet.title}` })).toHaveCount(0);
});

test("KBK-13 Evet, bas: bildirim PDF'i yeni sekmede istenir ve uyarı kapanır", async ({ page, context }) => {
  const mehmet = fx.personnel.mehmet;
  await loginAs(page, "admin");
  await page.goto("/bildirimler");
  const rowLink = page.getByRole("link", { name: `Sağlık raporu: ${mehmet.fullName} · ${mehmet.title}` });
  const row = page.getByRole("listitem").filter({ has: rowLink });
  await expect(row).toContainText("Süresi bugün doluyor");
  await row.getByRole("button", { name: "Kapat" }).click();
  // noopener ile açılan sekme: bağlam düzeyinde yeni sayfa ve PDF isteği beklenir
  const pdfUrl = `/api/personel/${mehmet.id}/form/saglik-raporu`;
  const requested = context.waitForEvent("request", { predicate: (r) => r.url().endsWith(pdfUrl), timeout: 15_000 });
  await page.getByRole("alertdialog").getByRole("button", { name: "Evet, bas" }).click();
  const req = await requested;
  const res = await req.response();
  expect(res?.status()).toBe(200);
  expect((await res?.allHeaders())?.["content-type"]).toContain("application/pdf");
  await expect(rowLink).toHaveCount(0);
});

// ------------------------------------------------------------------------------------------------ asistan, görüntüleyici
test("KBK-16 Asistan: anahtar boşken düğme yok, API 503; opsuyon_ai kapalıyken API 404 Asistan kapalı.", async ({ page }) => {
  await loginAs(page, "musteri");
  // test ortamında CLAUDE_API_KEY boş: modül açık olsa da kabuk asistanı göstermez
  await expect(page.getByRole("button", { name: "Opsuyon AI'ya sor" })).toHaveCount(0);
  const body = { messages: [{ role: "user", content: "Puantaj nerede?" }] };
  const noKey = await page.request.post("/api/assistant", { data: body });
  expect(noKey.status()).toBe(503);
  expect(await noKey.json()).toEqual({ error: "Asistan henüz yapılandırılmamış." });

  await setModule("opsuyon_ai", false);
  try {
    const off = await page.request.post("/api/assistant", { data: body });
    expect(off.status()).toBe(404);
    expect(await off.json()).toEqual({ error: "Asistan kapalı." });
    await page.goto("/panel");
    await expect(page.getByRole("button", { name: "Opsuyon AI'ya sor" })).toHaveCount(0);
  } finally {
    await setModule("opsuyon_ai", true);
  }
});

test("KBK-18 Belge Görüntüle: sayfa altında görüntüleyici açılır; başka sayfaya geçince kapanır", async ({ page }) => {
  const form = fx.formTemplates.izin;
  await loginAs(page, "musteri");
  await link(page, "Formlar").click();
  await expectPath(page, "/formlar");
  const view = page.getByRole("button", { name: `${form.title} — görüntüle` });
  await expect(view).toHaveAttribute("aria-pressed", "false");
  await view.click();
  await expect(view).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("link", { name: "PDF indir" })).toHaveAttribute("href", `/api/forms/${form.id}`);
  const close = page.getByRole("button", { name: "Görüntüleyiciyi kapat" });
  await expect(close).toBeVisible();
  await close.click();
  await expect(close).toHaveCount(0);

  await view.click();
  await expect(close).toBeVisible();
  await link(page, "Ana Sayfa").click();
  await expectPath(page, "/panel");
  await expect(page.getByRole("button", { name: "Görüntüleyiciyi kapat" })).toHaveCount(0);
});

test("KBK-19 Personel /ara açınca Görevlerim'e döner (panel kabuğu yok)", async ({ page }) => {
  await loginAs(page, "personel");
  await expectRedirect(page, "/ara", "/gorevlerim");
  await expect(mainMenu(page)).toHaveCount(0);
  await expect(page.getByRole("navigation", { name: "Personel menüsü" })).toBeVisible();
});

// ------------------------------------------------------------------------------------------------ mobil
test.describe("mobil kabuk", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("KBK-3 Mobil üst çubuktaki arama simgesi /ara'ya gider", async ({ page }) => {
    await loginAs(page, "admin");
    await expect(mainMenu(page)).toHaveCount(0); // yan menü gizli, çekmece kapalı
    await page.getByRole("link", { name: "Ara", exact: true }).click();
    await expectPath(page, "/ara");
  });

  test("KBK-4 Hamburger çekmeceyi açar, sayfa kaymaz; Escape, X, arka plan ve menü bağlantısı ayrı ayrı kapatır", async ({ page }) => {
    await loginAs(page, "admin");
    const burger = page.getByRole("button", { name: "Menüyü aç" });
    const drawer = page.getByRole("dialog", { name: "Menü" });
    const bodyOverflow = () => page.evaluate(() => document.body.style.overflow);
    const open = async () => {
      await burger.click();
      await expect(drawer).toBeVisible();
      await expect(burger).toHaveAttribute("aria-expanded", "true");
      await expect(drawer.getByRole("navigation", { name: "Ana menü" })).toBeVisible();
      expect(await bodyOverflow()).toBe("hidden");
    };
    const closed = async () => {
      await expect(drawer).toBeHidden();
      await expect(burger).toHaveAttribute("aria-expanded", "false");
      expect(await bodyOverflow()).toBe("");
    };

    await expect(burger).toHaveAttribute("aria-expanded", "false");
    await open();
    await page.keyboard.press("Escape");
    await closed();

    await open();
    await drawer.getByRole("button", { name: "Menüyü kapat" }).click();
    await closed();

    await open();
    // arka plan: çekmecenin (en çok 85vw = 331 px) sağındaki karartılmış alan
    await page.mouse.click(370, 420);
    await closed();

    await open();
    await drawer.getByRole("link", { name: /^Personel/ }).click();
    await expectPath(page, "/merkez/personel");
    await closed();
  });

  test("KBK-5 Mobil alt çubuk: merkezde Mesajlar / Bildirimler / Profil, müşteride Ana Sayfa / Bildirimler / Profil", async ({ page }) => {
    await loginAs(page, "admin");
    const tabs = quickBar(page).getByRole("link");
    await expect(tabs).toHaveCount(3);
    await expect(tabs.nth(0)).toHaveAttribute("href", "/mesajlar");
    await expect(tabs.nth(0)).toContainText("Mesajlar");
    await expect(tabs.nth(1)).toHaveAttribute("href", "/bildirimler");
    await expect(tabs.nth(1)).toContainText("Bildirimler");
    await expect(tabs.nth(2)).toHaveAccessibleName("Profil");
    await tabs.nth(2).click();
    await expectPath(page, "/profil");
    await expect(quickBar(page).getByRole("link", { name: "Profil", exact: true })).toHaveAttribute("aria-current", "page");

    await page.context().clearCookies();
    await loginAs(page, "musteri");
    await expect(tabs).toHaveCount(3);
    await expect(tabs.nth(0)).toHaveAttribute("href", "/panel");
    await expect(tabs.nth(0)).toContainText("Ana Sayfa");
    await expect(tabs.nth(0)).toHaveAttribute("aria-current", "page");
    await expect(tabs.nth(1)).toContainText("Bildirimler");
    await expect(tabs.nth(2)).toHaveAccessibleName("Profil");
  });

  test("KBK-6 Mobil rozetler: okunmamış konu sayısı Mesajlar / Ana Sayfa'da; toplam 99'u aşınca 99+", async ({ page }) => {
    // seed: okunmamış konu admin 1, müşteri 1 (envanterdeki "3" örnek değerdir)
    // KBK-12 ve KBK-13 iki süre uyarısını kalıcı olarak kapatır: toplam seed değerinden düşüktür, canlı sayaçtan alınır
    // (sayacın kendisi KBK-11 / API-T3'te seed'e karşı denetlenir). Okunmamış konu sayısı değişmez.
    await loginAs(page, "admin");
    const admin = await counts(page);
    expect(admin.unread_threads).toBe(expectedCounts("admin").unread_threads);
    await expect(quickBar(page).getByRole("link", { name: `Mesajlar (${admin.unread_threads})`, exact: true })).toBeVisible();
    await expect(quickBar(page).getByRole("link", { name: `Bildirimler (${admin.total})`, exact: true })).toBeVisible();

    await addContactMessages(100);
    try {
      await page.goto("/merkez");
      const bell = quickBar(page).getByRole("link", { name: `Bildirimler (${admin.total + 100})`, exact: true });
      await expect(bell).toBeVisible();
      await expect(bell.getByText("99+", { exact: true })).toBeVisible();
    } finally {
      await removeContactMessages();
    }

    const musteri = expectedCounts("musteri");
    await page.context().clearCookies();
    await loginAs(page, "musteri");
    await expect(quickBar(page).getByRole("link", { name: `Ana Sayfa (${musteri.unread_threads})`, exact: true })).toBeVisible();
    await expect(quickBar(page).getByRole("link", { name: `Bildirimler (${musteri.total})`, exact: true })).toBeVisible();
  });
});
