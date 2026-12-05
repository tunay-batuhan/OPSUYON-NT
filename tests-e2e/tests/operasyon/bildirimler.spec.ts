/**
 * Bildirimler (/bildirimler). Envanter: operasyon.md §14.
 * Sıra: önce yalnız okuyan testler, sonra uyarı kapatan / görev kabul eden / konu okuyan, en sonda modül açan.
 */
import type { Page } from "@playwright/test";
import { expect, freshData, fx, loginAs, logout, test, type UserKey } from "../../lib/harness";
import { cardHeading, confirmDialog, dmy, esc, expectPdf, pageHeading, setModule, statusMsg } from "./_helpers";

freshData();

/** Seed personeli (fullName çalışma anında eklenir; tür bildiriminde yok). */
type Person = { id: string; firstName: string; lastName: string; title: string; fullName: string; healthDays: number | null; securityDays: number | null };
const P = fx.personnel as unknown as Record<string, Person>;

// ------------------------------------------------------------------------------------------------ yerel yardımcılar
async function switchTo(page: Page, user: UserKey) {
  await logout(page);
  await loginAs(page, user);
}
const openBildirimler = async (page: Page) => {
  await page.goto("/bildirimler");
  await expect(pageHeading(page, "Bildirimler")).toBeVisible();
};

type Alert = { personnel: string; kind: "health_report" | "security_card" };
const LABEL = { health_report: "Sağlık raporu", security_card: "Güvenlik kimlik kartı" } as const;
const daysOf = (a: Alert): number => (a.kind === "health_report" ? P[a.personnel].healthDays : P[a.personnel].securityDays) ?? 0;
const leftText = (d: number) => (d < 0 ? `Süresi ${-d} gün önce doldu` : d === 0 ? "Süresi bugün doluyor" : `${d} gün kaldı`);
/** Süre uyarısı satırı (liste öğesi): "Sağlık raporu: Ad Soyad · unvan" + "Bitiş GG.AA.YYYY · …" + "Kapat". */
const alertRow = (page: Page, a: Alert) =>
  page.getByRole("listitem").filter({ hasText: `${LABEL[a.kind]}: ${P[a.personnel].fullName}` });
const sameAlert = (a: Alert, b: Alert) => a.personnel === b.personnel && a.kind === b.kind;

const slug = (s: string) =>
  s.replaceAll("İ", "i").replaceAll("I", "ı").toLocaleLowerCase("tr-TR").replaceAll("ı", "i").replaceAll("ğ", "g").replaceAll("ü", "u")
    .replaceAll("ş", "s").replaceAll("ö", "o").replaceAll("ç", "c").replace(/[^a-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "");

const ALL = fx.expiryAlerts.all as Alert[];
const DISMISSED_BY_ADMIN = fx.expiryAlerts.dismissedByAdmin as Alert[];
const adminAlerts = ALL.filter((a) => !DISMISSED_BY_ADMIN.some((d) => sameAlert(a, d)));

// ================================================================================================ yalnız okuyan
test("BLD-2 Süresi yaklaşan belgeler: 'n gün kaldı', bugün biten 'Süresi bugün doluyor', geçmiş 'Süresi n gün önce doldu'", async ({ page }) => {
  // kısıtlı merkez kullanıcısı (personnel.read) hiçbir uyarıyı kapatmamış: tüm uyarıları görür
  await loginAs(page, "kisitli");
  await openBildirimler(page);
  await expect(cardHeading(page, "Süresi yaklaşan belgeler")).toBeVisible();
  for (const a of ALL) {
    const p = P[a.personnel];
    const row = alertRow(page, a);
    await expect(row).toHaveCount(1);
    await expect(row.getByRole("link", { name: new RegExp(`^${esc(LABEL[a.kind])}: ${esc(p.fullName)}`) })).toBeVisible();
    await expect(row).toContainText(`Bitiş ${dmy(fx.addDays(daysOf(a)))} · ${leftText(daysOf(a))}`);
    await expect(row.getByRole("button", { name: "Kapat" })).toBeVisible();
  }
  // 6 aydan uzak bitiş (Fatma Kaya) ve ayrılan personel (Hasan Çelik) listede yok
  await expect(page.getByRole("listitem").filter({ hasText: P.fatma.fullName })).toHaveCount(0);
  await expect(page.getByRole("listitem").filter({ hasText: P.hasan.fullName })).toHaveCount(0);

  // yönetici bugün kapattığı uyarıyı görmez
  await switchTo(page, "admin");
  await openBildirimler(page);
  for (const a of DISMISSED_BY_ADMIN) await expect(alertRow(page, a)).toHaveCount(0);
  for (const a of adminAlerts) await expect(alertRow(page, a)).toHaveCount(1);
});

test("BLD-6 Süper yönetici dışındaki merkezde 'Yeni iletişim talepleri' yok; süper yönetici yalnız 'yeni' talepleri görür", async ({ page }) => {
  await loginAs(page, "kisitli");
  await openBildirimler(page);
  await expect(cardHeading(page, "Yeni iletişim talepleri")).toHaveCount(0);

  await switchTo(page, "admin");
  await openBildirimler(page);
  await expect(cardHeading(page, "Yeni iletişim talepleri")).toBeVisible();
  await expect(page.getByText("Web sitesindeki iletişim formundan")).toBeVisible();
  await expect(page.getByRole("link", { name: new RegExp(`^${esc(fx.contactMessages.yeni.fullName)} · Teklif`) })).toBeVisible();
  await expect(page.getByRole("link", { name: new RegExp(esc(fx.contactMessages.okundu.fullName)) })).toHaveCount(0);
  await expect(page.getByRole("link", { name: new RegExp(esc(fx.contactMessages.yanitlandi.fullName)) })).toHaveCount(0);
});

test("BLD-8 Görevi alan sorun bildirdi → 'Sorun bildirildi: …' ve not; bitirdi → 'Personel işi bitirdi: …'", async ({ page }) => {
  await loginAs(page, "admin");
  await openBildirimler(page);
  await expect(cardHeading(page, "İş Planlama: ilgilenmeniz gereken görevler")).toBeVisible();
  await expect(page.getByText("Görevi alanın sorun bildirdiği ya da bitirdiğini söylediği görevler")).toBeVisible();
  const issue = page.getByRole("link", { name: new RegExp(`^Sorun bildirildi: ${esc(fx.tasks.sorunlu.title)}`) });
  await expect(issue).toBeVisible();
  await expect(issue).toContainText(`${P.ahmet.fullName} · ${fx.projects.alfa.name}`);
  await expect(issue).toContainText(`“${fx.tasks.sorunlu.issueNote}”`);
  await expect(page.getByRole("link", { name: new RegExp(`^Personel işi bitirdi: ${esc(fx.tasks.onayBekleyen.title)}`) })).toBeVisible();
  await issue.click();
  await page.waitForURL((u) => u.pathname === `/is-planlama/${fx.tasks.sorunlu.id}`);
});

test("BLD-10 Müşteride son 7 günde paylaşılan belgeler 'Yeni belgeler'de; merkezde bu bölüm yok", async ({ page }) => {
  await loginAs(page, "musteri");
  await openBildirimler(page);
  await expect(cardHeading(page, "Yeni belgeler")).toBeVisible();
  await expect(page.getByText("Son 7 günde paylaşılanlar")).toBeVisible();
  // belge satırları proje belgeleri sayfasına gider
  const target = `/projeler/${fx.projects.alfa.id}/belgeler`;
  const links = page.getByRole("link", { name: new RegExp(`· ${esc(fx.projects.alfa.name)}`) });
  let docLinks = 0;
  for (let i = 0; i < (await links.count()); i++) if ((await links.nth(i).getAttribute("href")) === target) docLinks++;
  expect(docLinks).toBe(fx.notificationRpc.musteri.new_documents);

  await switchTo(page, "admin");
  await openBildirimler(page);
  await expect(cardHeading(page, "Yeni belgeler")).toHaveCount(0);
});

test("BLD-11 'yaklasan_sozlesme' kapalı müşteride 'Yaklaşan sözleşmeler' yok; merkezde var", async ({ page }) => {
  await loginAs(page, "musteri"); // seed'de modül kapalı
  await openBildirimler(page);
  await expect(cardHeading(page, "Yaklaşan sözleşmeler")).toHaveCount(0);

  await switchTo(page, "admin");
  await openBildirimler(page);
  await expect(cardHeading(page, "Yaklaşan sözleşmeler")).toBeVisible();
  await expect(page.getByText("60 gün içinde biten aktif projeler")).toBeVisible();
  const alfa = page.getByRole("link", { name: new RegExp(`^${esc(fx.projects.alfa.name)} · ${esc(fx.organizations.anadolu.name)}`) });
  await expect(alfa).toContainText(dmy(fx.addDays(fx.projects.alfa.endDays)));
  await expect(page.getByRole("link", { name: new RegExp(`^${esc(fx.projects.delta.name)} · `) })).toHaveCount(0); // 61 gün
});

test("BLD-5 'Kapat' → 'Vazgeç' hiçbir şeyi değiştirmez", async ({ page }) => {
  await loginAs(page, "admin");
  await openBildirimler(page);
  const a = adminAlerts.find((x) => daysOf(x) > 0)!;
  const p = P[a.personnel];
  await alertRow(page, a).getByRole("button", { name: "Kapat" }).click();
  const dlg = confirmDialog(page);
  await expect(dlg.getByRole("heading", { name: "Personele bildirim evrakı basılsın mı?" })).toBeVisible();
  await expect(dlg).toContainText(`${p.fullName} — ${LABEL[a.kind].toLocaleLowerCase("tr-TR")} ${dmy(fx.addDays(daysOf(a)))} tarihinde doluyor.`);
  await expect(dlg).toContainText("Uyarı bugün için kapanır, yarın yeniden çıkar. Evet derseniz imzalı tebliğ için bildirim yazısı yeni sekmede açılır.");
  await expect(dlg.getByRole("button", { name: "Hayır, sadece kapat" })).toBeVisible();
  await expect(dlg.getByRole("button", { name: "Evet, bas" })).toBeVisible();
  await dlg.getByRole("button", { name: "Vazgeç" }).click();
  await expect(dlg).toBeHidden();
  await page.reload();
  await expect(alertRow(page, a)).toHaveCount(1);
});

// ================================================================================================ değiştiren
test("BLD-3 'Kapat' → 'Hayır, sadece kapat' → satır kalkar (bugün için, yalnız bu kullanıcıda)", async ({ page }) => {
  // "ertesi gün yeniden çıkar" kısmı: sunucu "bugün"ü kendi saatinden alır, tarayıcı saati (page.clock) etkilemez
  await loginAs(page, "admin");
  await openBildirimler(page);
  const a = adminAlerts.find((x) => x.personnel === "ahmet")!;
  await alertRow(page, a).getByRole("button", { name: "Kapat" }).click();
  await confirmDialog(page).getByRole("button", { name: "Hayır, sadece kapat" }).click();
  await expect(confirmDialog(page)).toBeHidden();
  await expect(alertRow(page, a)).toHaveCount(0);
  await page.reload();
  await expect(alertRow(page, a)).toHaveCount(0);

  await switchTo(page, "kisitli");
  await openBildirimler(page);
  await expect(alertRow(page, a)).toHaveCount(1);
});

test("BLD-4 'Evet, bas' → yeni sekmede bildirim yazısı PDF'i, satır kalkar", async ({ page, context }) => {
  await loginAs(page, "admin");
  await openBildirimler(page);
  const a = adminAlerts.find((x) => x.personnel === "mehmet" && x.kind === "health_report")!;
  const p = P[a.personnel];
  await alertRow(page, a).getByRole("button", { name: "Kapat" }).click();
  const path = `/api/personel/${p.id}/form/saglik-raporu`;
  const popup = context.waitForEvent("page");
  // Yeni sekmenin adresi değil isteği denetlenir: başsız Chromium PDF'i sekmede göstermez (indirir), sekmenin
  // adresi boş kalabilir.
  const requested = context.waitForEvent("request", (r) => new URL(r.url()).pathname === path);
  await confirmDialog(page).getByRole("button", { name: "Evet, bas" }).click();
  const tab = await popup;
  await requested;
  await tab.close();
  await expectPdf(page, path, { filename: `saglik-raporu-bildirimi-${slug(p.fullName)}.pdf` });
  await expect(alertRow(page, a)).toHaveCount(0);
  await page.reload();
  await expect(alertRow(page, a)).toHaveCount(0);
});

test("BLD-7 Merkeze atanmış bekleyen görev 'İş Planlama: size atanan görevler'de; kabul edince listeden çıkar", async ({ page }) => {
  await loginAs(page, "kisitli");
  await openBildirimler(page);
  const t = fx.tasks.merkezBekleyen;
  await expect(cardHeading(page, "İş Planlama: size atanan görevler")).toBeVisible();
  await expect(page.getByText("Yanıtınızı bekliyor: kabul edin ya da sorun varsa yazın")).toBeVisible();
  const link = page.getByRole("link", { name: new RegExp(`^${esc(t.title)}`) });
  await expect(link).toContainText(`Görev tarihi ${dmy(fx.addDays(t.plannedDays))}`);
  await link.click();
  await page.waitForURL((u) => u.pathname === `/is-planlama/${t.id}`);
  await page.getByRole("button", { name: "Kabul et" }).click();
  await expect(statusMsg(page, "Görevi kabul ettiniz.")).toBeVisible();
  await openBildirimler(page);
  await expect(page.getByRole("link", { name: new RegExp(`^${esc(t.title)}`) })).toHaveCount(0);
  await expect(cardHeading(page, "İş Planlama: size atanan görevler")).toHaveCount(0); // başka bekleyen görevi yok
});

test("BLD-9 Okunmamış mesaj bölümde; konu açılınca kalkar", async ({ page }) => {
  await loginAs(page, "admin");
  await openBildirimler(page);
  const th = fx.threads.geceVardiyasi;
  await expect(cardHeading(page, "Okunmamış mesajlar")).toBeVisible();
  const link = page.getByRole("link", { name: new RegExp(`^${esc(th.subject)} · ${esc(fx.projects.alfa.name)}`) });
  await expect(link).toContainText(`${fx.users.musteri.fullName}: `);
  await link.click();
  await page.waitForURL((u) => u.pathname === `/mesajlar/${th.id}`);
  // Konu ekranda görünene kadar bekle (okundu işareti konuyu yükleyen istekte konur; yeni panelde sayfa yüklendikten sonra gider)
  await expect(pageHeading(page, th.subject)).toBeVisible();
  await openBildirimler(page);
  await expect(page.getByRole("link", { name: new RegExp(`^${esc(th.subject)}`) })).toHaveCount(0);
  await expect(cardHeading(page, "Okunmamış mesajlar")).toHaveCount(0); // yöneticinin başka okunmamış konusu yok
});

test("BLD-1 Hiç bildirimi olmayan müşteri → 'Yeni bildirim yok'", async ({ page }) => {
  // dar müşterinin tek bildirimi okunmamış konusu: konu açılınca hiç bildirimi kalmaz
  await loginAs(page, "musteriDar");
  await openBildirimler(page);
  await expect(cardHeading(page, "Okunmamış mesajlar")).toBeVisible();
  await page.goto(`/mesajlar/${fx.threads.ziyaretci.id}`);
  await expect(pageHeading(page, fx.threads.ziyaretci.subject)).toBeVisible(); // konu ekranda (okundu işareti konmuş)
  await openBildirimler(page);
  await expect(page.getByText("Yeni bildirim yok", { exact: true })).toBeVisible();
  await expect(page.getByText("Mesaj, belge ve yaklaşan sözleşme bildirimleri burada görünür.")).toBeVisible();
  await expect(cardHeading(page, "Okunmamış mesajlar")).toHaveCount(0);
});

test("BLD-11 'yaklasan_sozlesme' açılınca müşteri 'Yaklaşan sözleşmeler'i görür", async ({ page, browser }) => {
  await setModule(browser, "yaklasan_sozlesme", true);
  await loginAs(page, "musteri");
  await openBildirimler(page);
  await expect(cardHeading(page, "Yaklaşan sözleşmeler")).toBeVisible();
  await expect(page.getByRole("link", { name: new RegExp(`^${esc(fx.projects.alfa.name)} · `) })).toBeVisible();
  await setModule(browser, "yaklasan_sozlesme", false);
});
