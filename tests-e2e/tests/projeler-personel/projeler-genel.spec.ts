/**
 * Proje sayfası düzeni + Genel sekmesi + Yazışma yönlendirmesi (/projeler/[id], /projeler/[id]/mesajlar).
 * Envanter: docs/expo-gecis/envanter/projeler-personel.md PRJ-14…PRJ-34, PRJ-125, PRJ-126.
 * Ön koşul: "Projeler" müşteri ekranı seed'de KAPALI; dosya başında açılır.
 * Sıra: salt okunur (müşteri, kısıtlı merkez, yönetici) → form doğrulamaları (kaydetmeyen) → veri değiştirenler.
 */
import type { Page } from "@playwright/test";
import { expect, freshData, fx, loginAs, logout, test } from "../../lib/harness";
import {
  LINES, P, SEED, STATUS, STATUS_OPTION, activeIn, alertMsg, cardHeading, day, docsOf, dmy, editProject, esc, expectNotFound,
  expectPath, expectSelected, field, gotoNotFound, lineOf, main, money, orgOf, pageHeading, pair, period, periodLabel,
  prjUrl, sectionTabs, setModule, setRolePerms, statusMsg, tabNames,
} from "./_helpers";

freshData();
test.beforeAll(async ({ browser }) => {
  await setModule(browser, "projeler", true);
});

const STATS = ["Aktif personel", "Son puantaj dönemi", "Erişilebilir belge", "Cari bakiye"] as const;
const statLabel = (page: Page, label: string) => main(page).getByText(label, { exact: true });
const erisimNotice = (n: number) =>
  `Proje oluşturuldu. Firmanın ${n} “Firma Yöneticisi” hesabına bu projeye erişim otomatik verildi; diğer hesaplara Kullanıcılar sayfasından erişim verebilirsiniz.`;
const save = (page: Page) => page.getByRole("button", { name: "Kaydet", exact: true }).click();

// =============================================================================== müşteri (salt okunur)
test("PRJ-14 Müşteri Genel sekmesi: 4 istatistik + Proje bilgileri; düzenleme kartı yok", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto(prjUrl("alfa"));
  await expect(pair(page, "Aktif personel", activeIn("alfa").length)).toBeVisible();
  await expect(pair(page, "Son puantaj dönemi", periodLabel(period(0)))).toBeVisible();
  await expect(pair(page, "Erişilebilir belge", docsOf("alfa", { customer: true }).length)).toBeVisible();
  await expect(pair(page, "Cari bakiye", money(fx.projectLedger.alfa.closing))).toBeVisible();
  await expect(cardHeading(page, "Proje bilgileri")).toBeVisible();
  await expect(pair(page, "Firma", orgOf("alfa").name)).toBeVisible();
  await expect(pair(page, "Proje kodu", P.alfa.code)).toBeVisible();
  await expect(pair(page, "Başlangıç", dmy(day(P.alfa.startDays)))).toBeVisible();
  await expect(pair(page, "Bitiş", dmy(day(P.alfa.endDays!)))).toBeVisible();
  await expect(pair(page, "Adres", SEED.projects.alfa.address)).toBeVisible();
  await expect(cardHeading(page, "Projeyi düzenle")).toHaveCount(0);
  await expect(page.getByText("Yalnızca merkez yetkilileri görür.")).toHaveCount(0);
});

test("PRJ-15 Kartlar yetkiye göre gizlenir; “Erişilebilir belge” her zaman görünür", async ({ page }) => {
  // test_kisitli: projects.read + personnel.read (timesheets.read / ledger.read yok)
  await loginAs(page, "kisitli");
  await page.goto(prjUrl("alfa"));
  await expect(pageHeading(page, P.alfa.name)).toBeVisible();
  await expect(pair(page, "Aktif personel", activeIn("alfa").length)).toBeVisible();
  await expect(statLabel(page, "Erişilebilir belge")).toBeVisible();
  await expect(statLabel(page, "Son puantaj dönemi")).toHaveCount(0);
  await expect(statLabel(page, "Cari bakiye")).toHaveCount(0);

  // test_musteri_dar: delta'da personnel.read üyelik istisnasıyla engelli
  await logout(page);
  await loginAs(page, "musteriDar");
  await page.goto(prjUrl("delta"));
  await expect(pageHeading(page, P.delta.name)).toBeVisible();
  await expect(statLabel(page, "Erişilebilir belge")).toBeVisible();
  for (const s of ["Aktif personel", "Son puantaj dönemi", "Cari bakiye"]) await expect(statLabel(page, s)).toHaveCount(0);
});

test("PRJ-17 Cari bakiye ipucu: pozitif “Ödenecek tutar”, sıfır “Bakiye yok” (₺0,00)", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto(prjUrl("alfa"));
  await expect(pair(page, "Cari bakiye", money(fx.projectLedger.alfa.closing), "Ödenecek tutar")).toBeVisible();
  await page.goto(prjUrl("beta")); // beta'nın ekstresi yok
  await expect(pair(page, "Cari bakiye", money(0), "Bakiye yok")).toBeVisible();
  expect(money(0)).toBe("₺0,00");
});

test("PRJ-18 Notu olmayan projede “Notlar” satırı yok; notu olanda var", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto(prjUrl("beta"));
  await expect(cardHeading(page, "Proje bilgileri")).toBeVisible();
  await expect(main(page).getByText("Notlar", { exact: true })).toHaveCount(0);
  await page.goto(prjUrl("alfa"));
  await expect(pair(page, "Notlar", SEED.projects.alfa.notes!)).toBeVisible();
});

test("PRJ-19 ?erisim=2 bildirimi gösterir; ?erisim=0 ve ?erisim=abc göstermez", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto(`${prjUrl("alfa")}?erisim=2`);
  await expect(statusMsg(page, erisimNotice(2))).toBeVisible();
  for (const v of ["0", "abc"]) {
    await page.goto(`${prjUrl("alfa")}?erisim=${v}`);
    await expect(pageHeading(page, P.alfa.name)).toBeVisible();
    await expect(page.getByText(/^Proje oluşturuldu\./)).toHaveCount(0);
  }
});

test("PRJ-20 Geçersiz proje kimliği → 404", async ({ page }) => {
  await loginAs(page, "musteri");
  await gotoNotFound(page, "/projeler/abc");
});

test("PRJ-21 Müşterinin üyesi olmadığı proje → 404", async ({ page }) => {
  await loginAs(page, "musteri");
  await gotoNotFound(page, prjUrl("delta"));
});

test("PRJ-23 Geri bağlantı: merkezde “Projeler” → /merkez/projeler, müşteride “Projelerim” → /panel; firma adı", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(prjUrl("alfa"));
  await expect(main(page).getByText(orgOf("alfa").name, { exact: true }).first()).toBeVisible();
  await main(page).getByRole("link", { name: "Projeler", exact: true }).click();
  await expectPath(page, "/merkez/projeler");

  await logout(page);
  await loginAs(page, "musteri");
  await page.goto(prjUrl("alfa"));
  await expect(main(page).getByText(orgOf("alfa").name, { exact: true }).first()).toBeVisible();
  await expect(main(page).getByRole("link", { name: "Projeler", exact: true })).toHaveCount(0);
  await main(page).getByRole("link", { name: "Projelerim", exact: true }).click();
  await expectPath(page, "/panel");
});

test("PRJ-24 Hat çipi ve durum rozeti; pasif hattaki projede hat çipi yok", async ({ page }) => {
  // test_kisitli: proje düzenleme formu yok (Durum seçenekleri rozetle karışmaz)
  await loginAs(page, "kisitli");
  const cases: { p: "alfa" | "gama" | "epsilon"; status: keyof typeof STATUS }[] = [
    { p: "alfa", status: "active" }, { p: "gama", status: "closed" }, { p: "epsilon", status: "paused" },
  ];
  for (const c of cases) {
    await page.goto(prjUrl(c.p));
    await expect(pageHeading(page, P[c.p].name)).toBeVisible();
    await expect(main(page).getByText(lineOf(c.p), { exact: true }).first()).toBeVisible();
    await expect(main(page).getByText(STATUS[c.status], { exact: true }).first()).toBeVisible();
  }
  await page.goto(prjUrl("zeta")); // Kurumsal Tedarik pasif hat
  await expect(pageHeading(page, P.zeta.name)).toBeVisible();
  await expect(main(page).getByText(LINES.kurumsal_tedarik, { exact: true })).toHaveCount(0);
  await expect(main(page).getByText(STATUS.active, { exact: true }).first()).toBeVisible();
  // Not: çip rengi (lineColor) ve rozet tonu görsel; erişilebilir olarak denetlenmez.
});

test("PRJ-26 Alt sayfada ilgili sekme aria-current=page; “Genel” yalnız tam adreste", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto(prjUrl("alfa"));
  const tabs = sectionTabs(page);
  await expect(tabs.getByRole("link", { name: "Genel", exact: true })).toHaveAttribute("aria-current", "page");
  for (const [name, sub] of [["Personel", "personel"], ["Puantaj", "puantaj"], ["Yıllık izin", "izinler"], ["Belgeler", "belgeler"], ["Cari hesap", "finans"]]) {
    await tabs.getByRole("link", { name, exact: true }).click();
    await expectPath(page, prjUrl("alfa", sub));
    await expect(tabs.getByRole("link", { name, exact: true })).toHaveAttribute("aria-current", "page");
    await expect(tabs.getByRole("link", { name: "Genel", exact: true })).not.toHaveAttribute("aria-current", "page");
  }
});

test("PRJ-125 “Yazışma” sekmesi /mesajlar?proje={id} adresini açar", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto(prjUrl("alfa"));
  await sectionTabs(page).getByRole("link", { name: "Yazışma", exact: true }).click();
  await expectPath(page, "/mesajlar", { proje: P.alfa.id });
});

test("PRJ-126 Görülemeyen / geçersiz projenin Yazışma adresi o projenin içeriğini göstermez", async ({ page }) => {
  await loginAs(page, "musteri");
  // geçersiz kimlik
  await page.goto("/projeler/abc/mesajlar");
  await page.waitForLoadState("networkidle");
  if (new URL(page.url()).pathname.startsWith("/projeler/")) await expectNotFound(page);
  // başka firmanın projesi (delta): 404 ya da /mesajlar'a yönlendirme; delta yazışması görünmez
  await page.goto(prjUrl("delta", "mesajlar"));
  await page.waitForLoadState("networkidle");
  const path = new URL(page.url()).pathname;
  if (path.startsWith("/projeler/")) await expectNotFound(page);
  else expect(path).toBe("/mesajlar");
  await expect(page.getByText(fx.threads.ziyaretci.subject)).toHaveCount(0);
});

// =============================================================================== merkez (salt okunur)
test("PRJ-16 Puantajı olmayan projede “Son puantaj dönemi” “—”", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(prjUrl("zeta"));
  await expect(pair(page, "Son puantaj dönemi", "—")).toBeVisible();
});

test("PRJ-17 Negatif cari bakiye ipucu “Alacak”", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(prjUrl("delta"));
  await expect(pair(page, "Cari bakiye", money(fx.projectLedger.delta.closing), "Alacak")).toBeVisible();
});

test("PRJ-27 Merkez “Projeyi düzenle” kartını mevcut değerlerle görür", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(prjUrl("alfa"));
  await expect(cardHeading(page, "Projeyi düzenle")).toBeVisible();
  await expect(page.getByText("Yalnızca merkez yetkilileri görür.")).toBeVisible();
  await expect(field(page, "Proje adı")).toHaveValue(P.alfa.name);
  await expect(field(page, "Proje kodu")).toHaveValue(P.alfa.code);
  await expectSelected(field(page, "Durum"), STATUS_OPTION.active);
  await expect(field(page, "Durum").getByRole("option")).toHaveText([STATUS_OPTION.active, STATUS_OPTION.paused, STATUS_OPTION.closed]);
  await expect(field(page, "Adres")).toHaveValue(SEED.projects.alfa.address);
  await expect(field(page, "Başlangıç")).toHaveValue(day(P.alfa.startDays));
  await expect(field(page, "Bitiş")).toHaveValue(day(P.alfa.endDays!));
  await expect(field(page, "Notlar")).toHaveValue(SEED.projects.alfa.notes!);
  // 4 istatistik de merkezde görünür
  for (const s of STATS) await expect(statLabel(page, s)).toBeVisible();
});

test("PRJ-28 Proje adı boşken “Proje adı zorunlu”, kayıt yapılmaz", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(prjUrl("zeta"));
  await field(page, "Proje adı").fill("");
  await save(page);
  await expect(alertMsg(page, "Proje adı zorunlu")).toBeVisible();
  await expect(statusMsg(page, "Proje güncellendi.")).toHaveCount(0);
  await page.reload();
  await expect(pageHeading(page, P.zeta.name)).toBeVisible();
});

test("PRJ-29 Bitiş < Başlangıç → “Bitiş tarihi başlangıçtan önce olamaz”", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(prjUrl("zeta"));
  await field(page, "Başlangıç").fill(day(10));
  await field(page, "Bitiş").fill(day(5));
  await save(page);
  await expect(alertMsg(page, "Bitiş tarihi başlangıçtan önce olamaz")).toBeVisible();
  await expect(statusMsg(page, "Proje güncellendi.")).toHaveCount(0);
});

test("PRJ-30 Geçmiş bitiş tarihinde anında uyarı; ileri tarihte uyarı yok", async ({ page }) => {
  const warning = "Bitiş tarihi geçmişte. Bu proje kaydedilince (ve her gece) otomatik Pasif olur; müşteri hesapları projeyi göremez. Yeni bir dönem için bitiş tarihini ileri bir tarih yapın.";
  await loginAs(page, "admin");
  await page.goto(prjUrl("zeta"));
  await expect(page.getByText(warning)).toHaveCount(0);
  await field(page, "Bitiş").fill(day(-1));
  await expect(statusMsg(page, warning)).toBeVisible();
  await field(page, "Bitiş").fill(day(1));
  await expect(page.getByText(warning)).toHaveCount(0);
});

test("PRJ-33 Proje adı alandan çıkınca baş harfleri büyütülür", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(prjUrl("zeta"));
  await field(page, "Proje adı").fill("proje adı");
  await field(page, "Proje kodu").focus();
  await expect(field(page, "Proje adı")).toHaveValue("Proje Adı");
});

test("PRJ-32 Başka projenin kodu → “Bu proje kodu zaten kullanılıyor.” ve alan hatası", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(prjUrl("zeta"));
  await field(page, "Proje kodu").fill(P.alfa.code);
  await save(page);
  await expect(alertMsg(page, /^Bu proje kodu zaten kullanılıyor\.$/)).toBeVisible();
  // alan hatası simgeyle başlar (`<Simge /> {hata}`): metnin başında bir boşluk düğümü var
  await expect(alertMsg(page, /^\s*Bu proje kodu zaten kullanılıyor$/)).toBeVisible();
  await page.reload();
  await expect(field(page, "Proje kodu")).toHaveValue(P.zeta.code);
});

// =============================================================================== veri değiştirenler
test("PRJ-31 Geçerli düzenleme: “Proje güncellendi.”, başlık ve rozet güncellenir, değerler korunur", async ({ page }) => {
  const newName = `${P.zeta.name} Yeni`;
  await loginAs(page, "admin");
  await page.goto(prjUrl("zeta"));
  await field(page, "Proje adı").fill(newName);
  await field(page, "Durum").selectOption({ label: STATUS_OPTION.paused });
  await save(page);
  await expect(statusMsg(page, "Proje güncellendi.")).toBeVisible();
  await expect(pageHeading(page, newName)).toBeVisible();
  await expect(field(page, "Proje adı")).toHaveValue(newName);
  await expectSelected(field(page, "Durum"), STATUS_OPTION.paused);

  // rozet: düzenleme formu olmayan kullanıcıyla (Durum seçenekleri rozetle karışmasın)
  await logout(page);
  await loginAs(page, "kisitli");
  await page.goto(prjUrl("zeta"));
  await expect(pageHeading(page, newName)).toBeVisible();
  await expect(main(page).getByText(STATUS.paused, { exact: true }).first()).toBeVisible();
});

test("PRJ-18 Kodu olmayan projede “Proje kodu” “—”", async ({ page }) => {
  await loginAs(page, "admin");
  await editProject(page, "zeta", { code: "" });
  await page.reload();
  await expect(pair(page, "Proje kodu", "—")).toBeVisible();
});

test("PRJ-19 Yeni proje oluşturulunca ?erisim=N bildirimi görünür", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/merkez/projeler/ekle");
  const name = `Erişim Deneme ${Date.now().toString(36).slice(-5)}`;
  await field(page, "Firma").selectOption({ label: fx.organizations.anadolu.name });
  await field(page, "Hizmet alanı").selectOption({ label: LINES.guvenlik });
  await field(page, "Proje adı").fill(name);
  await page.getByRole("button", { name: "Projeyi oluştur" }).click();
  await page.waitForURL((u) => /^\/projeler\/[0-9a-f-]{36}$/.test(u.pathname));
  const n = Number(new URL(page.url()).searchParams.get("erisim"));
  expect(n).toBeGreaterThan(0); // test_musteri (Firma Yöneticisi)
  await expect(statusMsg(page, erisimNotice(n))).toBeVisible();
});

test("PRJ-25 Sekmeler yetkiye göre eklenir", async ({ page, browser }) => {
  // test_musteri_dar (delta): projects.read + messages.use (personnel.read istisnayla engelli)
  await loginAs(page, "musteriDar");
  await page.goto(prjUrl("delta"));
  expect(await tabNames(page)).toEqual(["Genel", "Yazışma"]);

  await setRolePerms(browser, {
    scope: "customer", roleName: fx.roles.musteriDar.name, add: ["timesheets.read", "leaves.read", "ledger.read", "payroll.read"],
  });
  await page.reload();
  expect(await tabNames(page)).toEqual(["Genel", "Puantaj", "Yıllık izin", "Belgeler", "Cari hesap", "Yazışma"]);
  // imports.manage müşteriye verilemez: "Excel aktar" yalnız merkezde
  await logout(page);
  await loginAs(page, "admin");
  await page.goto(prjUrl("delta"));
  expect(await tabNames(page)).toEqual(["Genel", "Personel", "Puantaj", "Yıllık izin", "Belgeler", "Cari hesap", "Excel aktar", "Yazışma"]);
});

test("PRJ-22 Projeler ekranı kapalıyken müşteri /projeler/{id} → 404", async ({ page, browser }) => {
  await setModule(browser, "projeler", false);
  try {
    await loginAs(page, "musteri");
    await gotoNotFound(page, prjUrl("alfa"));
  } finally {
    await setModule(browser, "projeler", true);
  }
});

test("PRJ-34 Durum “Pasif” yapılınca müşteri projeyi listede ve detayda göremez", async ({ page, browser }) => {
  void browser;
  await loginAs(page, "admin");
  await editProject(page, "beta", { status: "closed" });
  await logout(page);
  await loginAs(page, "musteri");
  await page.goto("/projeler");
  await expect(main(page).getByRole("link", { name: new RegExp(esc(P.beta.name)) })).toHaveCount(0);
  await gotoNotFound(page, prjUrl("beta"));
});
