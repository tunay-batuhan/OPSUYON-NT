/**
 * Mesajlar: /mesajlar (konu listesi + yeni konu) ve /mesajlar/[id] (sohbet).
 * Kaynak: src/app/(app)/mesajlar/**, src/components/forms/ops-forms.tsx, src/app/actions/messages.ts.
 */
import type { Browser, Page } from "@playwright/test";
import { expect, freshData, fx, loginAs, reseed, test, exactLabel } from "../../lib/harness";
import { asAdmin, bellCount, bellLink, esc, expectNotFound, expectPath, openAs, pageHeading } from "./_helpers";

freshData();

const T = fx.threads;
const subjectLink = (page: Page, subject: string) => page.getByRole("link", { name: subject });
/** Sohbetteki mesaj balonları (main içindeki liste öğeleri), eskiden yeniye. */
const bubbles = (page: Page) => page.getByRole("main").getByRole("listitem");
const projectOption = (key: keyof typeof fx.projects) => {
  const p = fx.projects[key];
  return `${fx.organizations[p.org as keyof typeof fx.organizations].name} — ${p.name}`;
};

/** Rol yetkilerini yetki açıklamasıyla değiştirir (PERMS'te olmayan "Proje bilgilerini görüntüle" için). */
async function setRolePermsByLabel(browser: Browser, roleName: string, scope: "staff" | "customer", remove: string[]) {
  await asAdmin(browser, async (page) => {
    await page.goto(scope === "staff" ? "/merkez/yetkiler/merkez-rolleri" : "/merkez/yetkiler/musteri-rolleri");
    await page.getByRole("link", { name: roleName, exact: true }).first().click();
    for (const label of remove) await page.getByRole("checkbox", { name: label }).uncheck();
    await page.getByRole("button", { name: "Rolü kaydet" }).click();
    // sayfada başka bir status da var; kaydın bittiği kesin mesajla anlaşılır (bağlam erken kapanırsa kayıt yarıda kalır)
    await expect(page.getByRole("status").filter({ hasText: "Rol kaydedildi." })).toBeVisible({ timeout: 20_000 });
  });
}

// ------------------------------------------------------------------------------------------------ salt okuma
test("MSJ-1 Merkezde 'Yazışmalar', müşteride 'Merkez ile yazışma' başlığı", async ({ page }) => {
  await openAs(page, "admin", "/mesajlar");
  await expect(pageHeading(page, "Yazışmalar")).toBeVisible();
  await expect(page.getByText("Müşterilerin gönderdiği konular ve yanıtlarınız.")).toBeVisible();

  await page.context().clearCookies();
  await openAs(page, "musteri", "/mesajlar");
  await expect(pageHeading(page, "Merkez ile yazışma")).toBeVisible();
  await expect(page.getByText("Sorularınızı ve taleplerinizi merkeze iletin.")).toBeVisible();
});

test("MSJ-3 Kapalı konuda 'Kapalı' rozeti", async ({ page }) => {
  await openAs(page, "musteri", "/mesajlar");
  await expect(subjectLink(page, T.malzeme.subject).getByText("Kapalı", { exact: true })).toBeVisible();
  await expect(subjectLink(page, T.geceVardiyasi.subject).getByText("Kapalı", { exact: true })).toHaveCount(0);
});

test("MSJ-4 Konu görmeyen kullanıcıda 'Henüz yazışma yok'", async ({ page }) => {
  // test_kisitli: mesaj yetkisi yok, RLS hiçbir konuyu göstermez (fx.visible.kisitli.threads = 0)
  expect(fx.visible.kisitli.threads).toBe(0);
  await openAs(page, "kisitli", "/mesajlar");
  await expect(page.getByText("Henüz yazışma yok", { exact: true })).toBeVisible();
  await expect(page.getByText("Yan taraftaki formdan yeni bir konu başlatabilirsiniz.")).toBeVisible();
});

test("MSJ-5 ?proje= süzgeci yalnız o projenin konularını gösterir, formda proje seçili; 'Filtreyi kaldır'", async ({ page }) => {
  await openAs(page, "admin", `/mesajlar?proje=${fx.projects.alfa.id}`);
  await expect(page.getByText("Seçili projeye göre filtrelendi.")).toBeVisible();
  await expect(subjectLink(page, T.geceVardiyasi.subject)).toBeVisible();
  await expect(subjectLink(page, T.malzeme.subject)).toHaveCount(0);
  await expect(subjectLink(page, T.ziyaretci.subject)).toHaveCount(0);
  await expect(page.getByLabel(exactLabel("Proje"))).toHaveValue(fx.projects.alfa.id);

  await page.getByRole("link", { name: "Filtreyi kaldır" }).click();
  await expectPath(page, "/mesajlar");
  await expect(page.getByText("Seçili projeye göre filtrelendi.")).toHaveCount(0);
  for (const t of [T.geceVardiyasi, T.malzeme, T.ziyaretci]) await expect(subjectLink(page, t.subject)).toBeVisible();
});

test("MSJ-6 Boş yeni konu formu: 'Proje seçin', 'Konu zorunlu', 'Mesaj zorunlu'", async ({ page }) => {
  await openAs(page, "admin", "/mesajlar");
  await page.getByRole("button", { name: "Gönder" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Proje seçin" })).toBeVisible();
  await expect(page.getByRole("alert").filter({ hasText: "Konu zorunlu" })).toBeVisible();
  await expect(page.getByRole("alert").filter({ hasText: "Mesaj zorunlu" })).toBeVisible();
  await expectPath(page, "/mesajlar");
});

test("MSJ-7 Konu kutusu 140 karakterden fazlasını almaz (141. karakter yazılmaz)", async ({ page }) => {
  // Kaynak: TextField maxLength={140}; şemadaki "Konu en fazla 140 karakter olabilir" arayüzden tetiklenemez.
  await openAs(page, "admin", "/mesajlar");
  const subject = page.getByLabel(exactLabel("Konu"));
  await subject.fill("k".repeat(141));
  await expect(subject).toHaveValue("k".repeat(140));
  await page.getByLabel(exactLabel("Mesaj")).click();
  await expect(page.getByText("Konu en fazla 140 karakter olabilir")).toHaveCount(0);
});

// MSJ-11/12 konuyu (geceVardiyasi) merkez olarak da açar → okundu yazılır; MSJ-2 ondan önce koşmalı.
test("MSJ-2 Okunmamış konu işaretli; konuya girip dönünce işaret kalkar", async ({ page }) => {
  // admin: yalnız 1. konu okunmamış (fx.notificationRpc.admin.unread_threads = 1)
  expect(fx.notificationRpc.admin.unread_threads).toBe(1);
  await openAs(page, "admin", "/mesajlar");
  await expect(subjectLink(page, T.geceVardiyasi.subject).getByLabel("Okunmamış")).toBeVisible();
  await expect(subjectLink(page, T.malzeme.subject).getByLabel("Okunmamış")).toHaveCount(0);
  await expect(subjectLink(page, T.ziyaretci.subject).getByLabel("Okunmamış")).toHaveCount(0);

  await subjectLink(page, T.geceVardiyasi.subject).click();
  await expect(pageHeading(page, T.geceVardiyasi.subject)).toBeVisible();
  await page.getByRole("link", { name: "Tüm konular" }).click();
  await expectPath(page, "/mesajlar");
  await expect(subjectLink(page, T.geceVardiyasi.subject)).toBeVisible();
  await expect(subjectLink(page, T.geceVardiyasi.subject).getByLabel("Okunmamış")).toHaveCount(0);
});

test("MSJ-11 Konu mesajları eskiden yeniye; kendi mesajı 'Siz · …' ve sağda", async ({ page }) => {
  await openAs(page, "musteri", `/mesajlar/${T.geceVardiyasi.id}`);
  await expect(pageHeading(page, T.geceVardiyasi.subject)).toBeVisible();
  await expect(page.getByText(`${fx.organizations.anadolu.name} · ${fx.projects.alfa.name}`)).toBeVisible();
  const b = bubbles(page);
  await expect(b).toHaveCount(T.geceVardiyasi.messages);
  // seed: müşteri → merkez → müşteri
  await expect(b.nth(0)).toContainText(/^\s*Siz · /);
  await expect(b.nth(1)).toContainText(new RegExp(`^\\s*Merkez · ${esc(fx.users.admin.fullName)} · `));
  await expect(b.nth(2)).toContainText(/^\s*Siz · /);
  const mine = await b.nth(0).getByText(/^Siz · /).boundingBox();
  const theirs = await b.nth(1).getByText(/^Merkez · /).boundingBox();
  expect(mine!.x).toBeGreaterThan(theirs!.x);
});

test("MSJ-12 Müşteri merkez mesajında 'Merkez · Ad', merkez müşteri mesajında gönderen adını görür", async ({ page }) => {
  await openAs(page, "musteri", `/mesajlar/${T.geceVardiyasi.id}`);
  await expect(bubbles(page).nth(1)).toContainText(`Merkez · ${fx.users.admin.fullName}`);

  await page.context().clearCookies();
  await openAs(page, "admin", `/mesajlar/${T.geceVardiyasi.id}`);
  const b = bubbles(page);
  await expect(b.nth(0)).toContainText(new RegExp(`^\\s*${esc(fx.users.musteri.fullName)} · `));
  await expect(b.nth(1)).toContainText(/^\s*Siz · /);
  await expect(b.nth(0)).not.toContainText("Merkez ·");
});

test("MSJ-15 Müşteri 'Konuyu kapat' düğmesini görmez", async ({ page }) => {
  await openAs(page, "musteri", `/mesajlar/${T.geceVardiyasi.id}`);
  await expect(pageHeading(page, T.geceVardiyasi.subject)).toBeVisible();
  await expect(page.getByRole("button", { name: "Konuyu kapat" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Yeniden aç" })).toHaveCount(0);
});

test("MSJ-16 Geçersiz id ve başka firmanın konusu → 404", async ({ page }) => {
  await openAs(page, "musteri", "/mesajlar/abc");
  await expectNotFound(page);
  await page.goto(`/mesajlar/${T.ziyaretci.id}`); // Boğaziçi (delta) konusu
  await expectNotFound(page);
});

// ------------------------------------------------------------------------------------------------ okundu bilgisi yazar
test("MSJ-17 Konu açılınca zil sayısı azalır (25 sn yoklama, saat ileri alınarak)", async ({ page }) => {
  // test_musteri_dar: 1 okunmamış konu (ziyaretçi), başka bildirimi yok
  await page.clock.install();
  await loginAs(page, "musteriDar");
  await page.goto("/mesajlar");
  await expect(bellLink(page)).toBeVisible();
  const before = await bellCount(page);
  expect(before).toBeGreaterThanOrEqual(fx.notificationRpc.musteriDar.unread_threads);

  await subjectLink(page, T.ziyaretci.subject).click();
  await expect(pageHeading(page, T.ziyaretci.subject)).toBeVisible();
  await page.clock.runFor(26_000);
  const after = before - fx.notificationRpc.musteriDar.unread_threads;
  await expect(page.getByRole("link", { name: after ? `Bildirimler (${after})` : "Bildirimler", exact: true }).first()).toBeVisible();
});

// ------------------------------------------------------------------------------------------------ yazan testler
test("MSJ-13 Boş yanıt 'Mesaj zorunlu'; geçerli yanıt listeye eklenir, kutu boşalır", async ({ page }) => {
  await openAs(page, "musteri", `/mesajlar/${T.geceVardiyasi.id}`);
  await page.getByRole("button", { name: "Gönder" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Mesaj zorunlu" })).toBeVisible();

  const body = `E2E yanıt ${Date.now()}`;
  await page.getByLabel(exactLabel("Yanıtınız")).fill(body);
  await page.getByRole("button", { name: "Gönder" }).click();
  await expect(bubbles(page)).toHaveCount(T.geceVardiyasi.messages + 1);
  await expect(bubbles(page).last()).toContainText(body);
  await expect(bubbles(page).last()).toContainText(/^\s*Siz · /);
  await expect(page.getByLabel(exactLabel("Yanıtınız"))).toHaveValue("");
});

test("MSJ-14 Merkez 'Konuyu kapat' → Kapalı + form gizli; 'Yeniden aç' formu geri getirir", async ({ page }) => {
  await openAs(page, "admin", `/mesajlar/${T.geceVardiyasi.id}`);
  await expect(page.getByLabel(exactLabel("Yanıtınız"))).toBeVisible();
  await page.getByRole("button", { name: "Konuyu kapat" }).click();
  await expect(page.getByText("Kapalı", { exact: true })).toBeVisible();
  await expect(page.getByText("Bu konu kapatılmış. Yeni bir konu başlatabilirsiniz.")).toBeVisible();
  await expect(page.getByLabel(exactLabel("Yanıtınız"))).toHaveCount(0);

  await page.getByRole("button", { name: "Yeniden aç" }).click();
  await expect(page.getByLabel(exactLabel("Yanıtınız"))).toBeVisible();
  await expect(page.getByText("Kapalı", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Konuyu kapat" })).toBeVisible();
});

test("MSJ-8 Geçerli yeni konu → konu sayfasına gidilir, ilk mesaj 'Siz' etiketli", async ({ page }) => {
  await openAs(page, "musteri", "/mesajlar");
  const subject = `E2E konu ${Date.now()}`;
  await page.getByLabel(exactLabel("Proje")).selectOption({ label: projectOption("alfa") });
  await page.getByLabel(exactLabel("Konu")).fill(subject);
  await page.getByLabel(exactLabel("Mesaj")).fill("E2E ilk mesaj");
  await page.getByRole("button", { name: "Gönder" }).click();
  await page.waitForURL((u) => /^\/mesajlar\/[0-9a-f-]{36}$/i.test(u.pathname));
  await expect(pageHeading(page, subject)).toBeVisible();
  await expect(bubbles(page)).toHaveCount(1);
  await expect(bubbles(page).first()).toContainText(/^\s*Siz · /);
  await expect(bubbles(page).first()).toContainText("E2E ilk mesaj");
});

test("MSJ-9 messages.use olmayan müşteri konu açamaz: 'Bu işlem için yetkiniz yok.'", async ({ page, browser }) => {
  await setRolePermsByLabel(browser, fx.roles.musteriDar.name, "customer", ["Merkez ile yazış"]);
  await openAs(page, "musteriDar", "/mesajlar");
  await page.getByLabel(exactLabel("Proje")).selectOption({ label: projectOption("delta") });
  await page.getByLabel(exactLabel("Konu")).fill("E2E yetkisiz konu");
  await page.getByLabel(exactLabel("Mesaj")).fill("E2E");
  await page.getByRole("button", { name: "Gönder" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Bu işlem için yetkiniz yok." })).toBeVisible();
  await expectPath(page, "/mesajlar");
});

test("MSJ-10 Görebildiği aktif proje olmayan kullanıcı: 'Yazışma başlatabileceğiniz proje yok'", async ({ page, browser }) => {
  // Firma Dar rolünden "Proje bilgilerini görüntüle" (projects.read) kaldırılır → RLS hiçbir projeyi göstermez
  await setRolePermsByLabel(browser, fx.roles.musteriDar.name, "customer", ["Proje bilgilerini görüntüle"]);
  await openAs(page, "musteriDar", "/mesajlar");
  await expect(page.getByText("Yazışma başlatabileceğiniz proje yok", { exact: true })).toBeVisible();
  await expect(page.getByLabel(exactLabel("Konu"))).toHaveCount(0);
  reseed();
});
