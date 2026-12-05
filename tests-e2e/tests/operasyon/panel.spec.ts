/**
 * Müşteri ana sayfası: /panel. Kaynak: src/app/(app)/panel/page.tsx, src/components/dashboard.tsx, src/components/donut.tsx.
 */
import type { Browser, Page } from "@playwright/test";
import { expect, freshData, fx, loginAs, reseed, test } from "../../lib/harness";
import { asAdmin, expectPath, openAs, pageHeading, setModule, statBox } from "./_helpers";

freshData();

// Hizmet alanı adları (service_lines.name): migration referans verisi.
const LINE_NAMES: Record<string, string> = { guvenlik: "Güvenlik", temizlik: "Temizlik" };
const lineTitle = (code: string) => `${LINE_NAMES[code]} Yönetimi`;

const musteri = fx.users.musteri;
const musteriProjects = (musteri.projects as string[]).map((k) => fx.projects[k as keyof typeof fx.projects]);
const activeProjects = musteriProjects.filter((p) => p.status === "active");
/** Müşterinin projelerinde açık ataması olan personel (gelecekte başlayan atama da sayılır). */
const assignedPeople = Object.values(fx.personnel).filter((p) => p.project && (musteri.projects as string[]).includes(p.project));
const upcoming = activeProjects.filter((p) => p.endDays !== null && p.endDays >= 0 && p.endDays <= 60).length;

/** "Son Mesajlar" kartındaki satır bağlantıları ("<konu>: <metin>" içerir). */
const recentLinks = (page: Page, subject: string) => page.getByRole("link").filter({ hasText: `${subject}:` });

async function removeRolePerms(browser: Browser, roleName: string, labels: string[]) {
  await asAdmin(browser, async (page) => {
    await page.goto("/merkez/yetkiler/musteri-rolleri");
    await page.getByRole("link", { name: roleName, exact: true }).first().click();
    for (const label of labels) await page.getByRole("checkbox", { name: label }).uncheck();
    await page.getByRole("button", { name: "Rolü kaydet" }).click();
    // sunucu yanıtı gelmeden bağlam kapanırsa kayıt yarıda kalır: kesin mesaj beklenir
    await expect(page.getByRole("status").filter({ hasText: "Rol kaydedildi." })).toBeVisible({ timeout: 20_000 });
  });
}

// ------------------------------------------------------------------------------------------------ salt okuma
test("PNL-1 Merkez kullanıcısı /panel → /merkez", async ({ page }) => {
  await openAs(page, "admin", "/panel");
  await expectPath(page, "/merkez");
});

test("PNL-2 Müşteri: firma adı başlıkta, istatistikler veriyle tutarlı", async ({ page }) => {
  await openAs(page, "musteri", "/panel");
  await expect(pageHeading(page, "Ana Sayfa")).toBeVisible();
  await expect(page.getByText(fx.organizations.anadolu.name, { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Projeleriniz ve operasyonunuzun anlık özeti.")).toBeVisible();
  await expect(statBox(page, "Aktif Proje", activeProjects.length)).toBeVisible();
  await expect(statBox(page, "Personel Sayısı", assignedPeople.length)).toBeVisible();
  await expect(statBox(page, "Okunmamış Mesaj", fx.notificationRpc.musteri.unread_threads)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Proje Bazlı Personel Dağılımı" })).toBeVisible();
  await expect(page.getByLabel(`personel: ${assignedPeople.length}`)).toBeVisible();
  // hizmet alanı kartları: yalnız müşterinin projesi olan aktif hizmet alanları
  for (const p of activeProjects) {
    const card = page.getByRole("link", { name: lineTitle(p.serviceLine) });
    const n = activeProjects.filter((x) => x.serviceLine === p.serviceLine).length;
    await expect(card).toContainText(`${n} aktif proje · `);
    await expect(card).toContainText(p.name);
  }
  await expect(page.getByText("Henüz size atanmış bir hizmet alanı yok")).toHaveCount(0);
});

test("PNL-5 Hizmet kartı → /personel?hat=<kod>", async ({ page }) => {
  await openAs(page, "musteri", "/panel");
  const code = fx.projects.alfa.serviceLine;
  await page.getByRole("link", { name: lineTitle(code) }).click();
  await expectPath(page, "/personel", { hat: code });
});

test("PNL-6 Son mesajlar en çok 4; merkezin yazdığı 'Merkez'; satır konuyu açar", async ({ page }) => {
  await openAs(page, "musteri", "/panel");
  await expect(page.getByRole("heading", { name: "Son Mesajlar" })).toBeVisible();
  const gece = recentLinks(page, fx.threads.geceVardiyasi.subject);
  const malzeme = recentLinks(page, fx.threads.malzeme.subject);
  const total = fx.threads.geceVardiyasi.messages + fx.threads.malzeme.messages;
  expect(total).toBeGreaterThan(4);
  await expect(gece.first()).toBeVisible();
  expect((await gece.count()) + (await malzeme.count())).toBe(4);
  const fromCenter = page.getByRole("link", { name: /^Merkez\b/ });
  await expect(fromCenter.first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Tümü" })).toHaveAttribute("href", "/mesajlar");
  // en yeni merkez mesajı 1. konuda (seed sırası)
  await fromCenter.first().click();
  await expectPath(page, `/mesajlar/${fx.threads.geceVardiyasi.id}`);
});

// ------------------------------------------------------------------------------------------------ yazan testler
test("PNL-8 Okunmamış mesaj sayısı konu açılınca azalır", async ({ page }) => {
  const n = fx.notificationRpc.musteri.unread_threads;
  await openAs(page, "musteri", "/panel");
  await expect(statBox(page, "Okunmamış Mesaj", n)).toBeVisible();
  await page.goto(`/mesajlar/${fx.threads.malzeme.id}`); // müşterinin okumadığı konu
  await expect(pageHeading(page, fx.threads.malzeme.subject)).toBeVisible();
  await page.goto("/panel");
  await expect(statBox(page, "Okunmamış Mesaj", n - 1)).toBeVisible();
});

test("PNL-3 'Yaklaşan Sözleşme' kutusu yalnız yaklasan_sozlesme modülü açıkken", async ({ page, browser }) => {
  await openAs(page, "musteri", "/panel"); // seed: modül kapalı
  await expect(statBox(page, "Aktif Proje", activeProjects.length)).toBeVisible();
  await expect(page.getByText("Yaklaşan Sözleşme", { exact: true })).toHaveCount(0);

  await setModule(browser, "yaklasan_sozlesme", true);
  await page.reload();
  await expect(statBox(page, "Yaklaşan Sözleşme", upcoming, "60 gün içinde biten projeler")).toBeVisible();
  await expect(page.getByText("60 gün içinde biten projeler")).toBeVisible();
  await setModule(browser, "yaklasan_sozlesme", false);
});

test("PNL-7 Mesaj izni olmayan müşteride 'Henüz mesaj yok'", async ({ page, browser }) => {
  await removeRolePerms(browser, fx.roles.musteriDar.name, ["Merkez ile yazış"]);
  await openAs(page, "musteriDar", "/panel");
  await expect(page.getByRole("heading", { name: "Son Mesajlar" })).toBeVisible();
  await expect(page.getByText("Henüz mesaj yok", { exact: true })).toBeVisible();
  await expect(recentLinks(page, fx.threads.ziyaretci.subject)).toHaveCount(0);
});

test("PNL-4 Projesi olmayan müşteri: hizmet alanı ve personel boş durumları", async ({ page, browser }) => {
  // Firma Dar rolünden projects.read ("Proje bilgilerini görüntüle") kaldırılır → hiçbir proje görünmez.
  // Giriş, görünür projesi olmayan müşteriyi "Hesabınıza henüz proje tanımlanmamış" ile reddeder (auth.ts);
  // bu yüzden önce giriş yapılır, yetki oturum açıkken kaldırılır, panel sonra açılır.
  await loginAs(page, "musteriDar");
  await removeRolePerms(browser, fx.roles.musteriDar.name, ["Proje bilgilerini görüntüle"]);
  await page.goto("/panel");
  await expect(page.getByText("Henüz size atanmış bir hizmet alanı yok")).toBeVisible();
  await expect(page.getByText("Merkez projenizi tanımladığında burada görünür.")).toBeVisible();
  await expect(page.getByText("Henüz atanmış personel yok")).toBeVisible();
  await expect(statBox(page, "Aktif Proje", 0)).toBeVisible();
  reseed();
});
