/**
 * Merkez › İletişim talepleri (liste + detay) ve İşlem geçmişi. Envanter: docs/expo-gecis/envanter/merkez.md MRK-47…68.
 * Sıra: önce salt okunur kontroller, sonra durum değiştiren / silen adımlar (dosya başında temiz veri).
 */
import type { Locator, Page } from "@playwright/test";
import { expect, freshData, fx, loginAs, tableRows, test } from "../../lib/harness";
import { applyFilters, esc, expectNoAccess, expectNotFound, field, loginWithOverrides, mainMenu, switchUser, tableReady, uniq } from "./_helpers";

freshData();

const INBOX = "/merkez/iletisim-talepleri";
const AUDIT = "/merkez/islem-gecmisi";
const cm = fx.contactMessages;
type CmKey = keyof typeof cm;

/** Konu ve durum etiketleri (arayüz metni: src/lib/schemas-contact.ts). */
const TOPIC: Record<string, string> = { teklif: "Teklif", demo: "Demo talebi", destek: "Destek", diger: "Diğer" };
const STATUS: Record<string, string> = { yeni: "Yeni", okundu: "Okundu", yanitlandi: "Yanıtlandı" };

const detailUrl = (k: CmKey) => `${INBOX}/${cm[k].id}`;
const cell = (row: string, i: number) => row.split(" | ")[i] ?? "";
const newCount = () => Object.values(cm).filter((m) => m.status === "yeni").length;

/** Listede bir gönderenin satırı. */
const inboxRow = (page: Page, fullName: string) => page.getByRole("row").filter({ has: page.getByRole("link", { name: fullName, exact: true }) });

/** Listedeki "{firma} · {e-posta}" alt satırından firma ve e-posta (seed'de var, fixtures'ta yok). */
async function senderInfo(page: Page, k: CmKey) {
  await page.goto(INBOX);
  const sender = (await inboxRow(page, cm[k].fullName).getByRole("cell").nth(1).innerText()).split("\n").map((s) => s.trim()).filter(Boolean);
  const sub = sender[sender.length - 1];
  const [company, email] = sub.includes(" · ") ? sub.split(" · ") : [null, sub];
  const message = (await inboxRow(page, cm[k].fullName).getByRole("cell").nth(3).innerText()).trim();
  return { company, email, message };
}

/** Detaydaki durum rozeti (aynı adlı düğme yokken). */
const badge = (page: Page, status: string) => page.getByRole("main").getByText(STATUS[status], { exact: true });

/** Mesajı detay sayfasından siler (onay penceresinde “Sil”). */
async function deleteFromDetail(page: Page, k: CmKey) {
  await page.goto(detailUrl(k));
  await page.getByRole("button", { name: "Mesajı sil" }).click();
  const dlg = page.getByRole("alertdialog", { name: `${cm[k].fullName} adlı kişinin mesajı silinsin mi?` });
  await dlg.getByRole("button", { name: "Sil" }).click();
  await page.waitForURL((u) => u.pathname === INBOX);
}

/** İşlem geçmişinin ilk veri satırı. */
const firstAuditRow = (page: Page): Locator => page.getByRole("table").getByRole("row").nth(1);

// =============================================================================== iletişim talepleri — yetki
test("MRK-47 Süper yönetici olmayan merkez kullanıcısı iletişim taleplerine giremez ve menüde öğeyi görmez", async ({ page }) => {
  await loginAs(page, "kisitli");
  await expect(mainMenu(page).getByRole("link", { name: "İletişim talepleri" })).toHaveCount(0);
  await expectNoAccess(page, INBOX);
  await expectNoAccess(page, detailUrl("yeni"));
  // karşılaştırma: süper yönetici menüde görür
  await switchUser(page, "admin");
  await expect(mainMenu(page).getByRole("link", { name: "İletişim talepleri" })).toBeVisible();
});

// =============================================================================== iletişim talepleri — liste (salt okunur)
test("MRK-48 Liste en yeniden eskiye sıralı; yeni mesaj Yeni rozetli", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(INBOX);
  await expect(page.getByRole("heading", { level: 1, name: "İletişim talepleri" })).toBeVisible();
  await expect(
    page.getByText("Web sitesindeki iletişim formundan gelen mesajlar — en yeniden eskiye. Mesajlar 12 ay sonra otomatik silinir. Bu ekranı yalnızca Süper Yönetici görür."),
  ).toBeVisible();
  const all = Object.values(cm);
  await expect(page.getByRole("heading", { name: `${all.length} mesaj` })).toBeVisible();
  const rows = await tableRows(page);
  // seed: yeni dün, okundu 5 gün önce, yanıtlandı 20 gün önce oluşturuldu
  const order = [cm.yeni, cm.okundu, cm.yanitlandi].map((m) => rows.findIndex((r) => cell(r, 1).startsWith(m.fullName)));
  expect(order).toEqual([0, 1, 2]);
  for (const m of all) {
    const r = rows.find((x) => cell(x, 1).startsWith(m.fullName))!;
    expect(cell(r, 2)).toBe(TOPIC[m.topic]);
    expect(cell(r, 4)).toBe(STATUS[m.status]);
  }
  // Yeni satırın mavi zemini / kalın adı yalnızca görsel; rozet metniyle doğrulanır.
});

test("MRK-49 Durum ve konu filtreleri; yeni mesaj sayısı filtreden etkilenmez", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(INBOX);
  await applyFilters(page, { selects: { Durum: STATUS.okundu } });
  await expect(page).toHaveURL(/durum=okundu/);
  let rows = await tableRows(page);
  expect(rows.length).toBe(Object.values(cm).filter((m) => m.status === "okundu").length);
  for (const r of rows) expect(cell(r, 4)).toBe(STATUS.okundu);
  await expect(page.getByText(`${newCount()} yeni mesaj var`)).toBeVisible();

  await page.goto(INBOX);
  await applyFilters(page, { selects: { Konu: TOPIC.demo } });
  await expect(page).toHaveURL(/konu=demo/);
  rows = await tableRows(page);
  expect(rows.length).toBe(Object.values(cm).filter((m) => m.topic === "demo").length);
  for (const r of rows) expect(cell(r, 2)).toBe(TOPIC.demo);
  await expect(page.getByText(`${newCount()} yeni mesaj var`)).toBeVisible();
});

test("MRK-50 Gönderen kutusu e-posta parçası ve firma adıyla arar", async ({ page }) => {
  await loginAs(page, "admin");
  const { company, email } = await senderInfo(page, "yeni");
  expect(company, "seed'de yeni mesajın firması olmalı").toBeTruthy();

  await applyFilters(page, { texts: { Gönderen: email.split("@")[0] } });
  let rows = await tableRows(page);
  expect(rows.length).toBe(1);
  expect(cell(rows[0], 1)).toContain(cm.yeni.fullName);

  await page.goto(INBOX);
  await applyFilters(page, { texts: { Gönderen: company! } });
  rows = await tableRows(page);
  expect(rows.length).toBe(1);
  expect(cell(rows[0], 1)).toContain(cm.yeni.fullName);
});

test("MRK-51 Filtreye uyan mesaj yokken “Filtrelere uyan mesaj yok” (açıklamasız)", async ({ page }) => {
  // İkinci yarı (hiç mesaj yokken “Henüz mesaj yok”) dosyanın sonunda, mesajlar silindikten sonra.
  await loginAs(page, "admin");
  await page.goto(INBOX);
  await applyFilters(page, { texts: { Gönderen: `yok-${uniq()}` } });
  await expect(page.getByText("Filtrelere uyan mesaj yok", { exact: true })).toBeVisible();
  await expect(page.getByText("İletişim sayfasındaki formdan gönderilen mesajlar burada listelenir.")).toHaveCount(0);
  await expect(page.getByRole("table")).toHaveCount(0);
});

// =============================================================================== iletişim talepleri — detay (salt okunur)
test("MRK-53 Geçersiz ya da olmayan kimlikle detay 404", async ({ page }) => {
  await loginAs(page, "admin");
  await expectNotFound(page, `${INBOX}/123`);
  await expectNotFound(page, `${INBOX}/${fx.id("c3", 999)}`);
});

test("MRK-54 Yeni mesajın detayı açılınca durum Yeni kalır; Okundu ve Yanıtlandı var, Yeni yap yok", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(detailUrl("yeni"));
  await expect(page.getByRole("heading", { level: 1, name: cm.yeni.fullName })).toBeVisible();
  await expect(page.getByRole("main").getByRole("link", { name: "İletişim talepleri" })).toBeVisible();
  await expect(badge(page, "yeni")).toBeVisible();
  await expect(page.getByRole("button", { name: "Okundu" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Yanıtlandı" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Yeni yap" })).toHaveCount(0);
  await expect(page.getByText("Yanıtladıktan sonra durumu “Yanıtlandı” yapmayı unutmayın.")).toBeVisible();
  // yeniden açınca da Yeni: açmak durumu değiştirmez
  await page.goto(INBOX);
  await tableReady(page);
  const rows = await tableRows(page);
  expect(cell(rows.find((r) => cell(r, 1).startsWith(cm.yeni.fullName))!, 4)).toBe(STATUS.yeni);
});

test("MRK-57 “E-posta ile yanıtla” mailto: alıcı, konu ve alıntılı gövde", async ({ page }) => {
  await loginAs(page, "admin");
  const { email, message } = await senderInfo(page, "yeni");
  await page.goto(detailUrl("yeni"));
  const link = page.getByRole("link", { name: "E-posta ile yanıtla" });
  const href = (await link.getAttribute("href")) ?? "";
  const [addr, query] = href.replace(/^mailto:/, "").split("?");
  expect(addr).toBe(email);
  const params = new URLSearchParams(query.replace(/\+/g, "%2B"));
  expect(params.get("subject")).toBe(`OPSUYON — ${TOPIC[cm.yeni.topic]} talebiniz`);
  const body = params.get("body") ?? "";
  expect(body.startsWith(`Merhaba ${cm.yeni.fullName},`)).toBe(true);
  expect(body).toContain("tarihli mesajınız:\n");
  expect(body).toContain(`> ${message.split("\n")[0]}`);
  // telefonlu mesajda Ara bağlantısı tel: ile
  await expect(page.getByRole("link", { name: "Ara" })).toHaveAttribute("href", /^tel:\+?\d+$/);
});

test("MRK-58 Telefonu olmayan mesajda Ara düğmesi ve Telefon satırı yok", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(detailUrl("okundu"));
  await expect(page.getByRole("heading", { level: 1, name: cm.okundu.fullName })).toBeVisible();
  await expect(page.getByRole("link", { name: "Ara" })).toHaveCount(0);
  await expect(page.getByRole("main").getByText("Telefon", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("main").getByText("E-posta", { exact: true })).toBeVisible();
});

// =============================================================================== iletişim talepleri — durum değişikliği
test("MRK-55 MRK-52 “Okundu” → rozet Okundu, son durum değişikliği benim adımla; yeni mesaj kalmayınca “Yeni mesaj yok”", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(detailUrl("yeni"));
  await page.getByRole("button", { name: "Okundu" }).click();
  await expect(badge(page, "okundu")).toBeVisible();
  await expect(page.getByRole("button", { name: "Okundu" })).toHaveCount(0);
  await expect(page.getByText("Son durum değişikliği", { exact: true })).toBeVisible();
  await expect(page.getByRole("main").getByText(new RegExp(` · ${esc(fx.users.admin.fullName)}$`))).toBeVisible();
  await expect(page.getByRole("button", { name: "Yanıtlandı" })).toBeVisible(); // birincil (dolu) görünüm yalnızca görsel
  await expect(page.getByRole("button", { name: "Yeni yap" })).toBeVisible();

  // MRK-52: başka “yeni” mesaj yok → kart açıklaması
  expect(newCount()).toBe(1);
  await page.goto(INBOX);
  await expect(page.getByText("Yeni mesaj yok", { exact: true })).toBeVisible();
});

test("MRK-56 “Yeni yap” → rozet Yeni, son durum değişikliği satırı kalkar", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(detailUrl("yeni")); // MRK-55'te okundu yapıldı
  await expect(badge(page, "okundu")).toBeVisible();
  await page.getByRole("button", { name: "Yeni yap" }).click();
  await expect(badge(page, "yeni")).toBeVisible();
  await expect(page.getByText("Son durum değişikliği", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Yeni yap" })).toHaveCount(0);
});

test("MRK-59 Mesajı sil: Vazgeç kaydı korur, Sil siler ve listeye döner", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(detailUrl("yeni"));
  await page.getByRole("button", { name: "Mesajı sil" }).click();
  const dlg = page.getByRole("alertdialog", { name: `${cm.yeni.fullName} adlı kişinin mesajı silinsin mi?` });
  await expect(dlg).toBeVisible();
  await expect(dlg.getByText("Mesaj kalıcı olarak silinir ve geri alınamaz.")).toBeVisible();
  await expect(dlg.getByText(new RegExp(`^${esc(TOPIC[cm.yeni.topic])} · `))).toBeVisible();
  await dlg.getByRole("button", { name: "Vazgeç" }).click();
  await expect(dlg).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: cm.yeni.fullName })).toBeVisible();

  await deleteFromDetail(page, "yeni");
  await expect(page.getByRole("heading", { level: 1, name: "İletişim talepleri" })).toBeVisible();
  await expect(page.getByRole("link", { name: cm.yeni.fullName, exact: true })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: `${Object.keys(cm).length - 1} mesaj` })).toBeVisible();
});

test("MRK-51 Hiç mesaj kalmayınca “Henüz mesaj yok” ve açıklaması", async ({ page }) => {
  await loginAs(page, "admin");
  await deleteFromDetail(page, "okundu");
  await deleteFromDetail(page, "yanitlandi");
  await page.goto(INBOX);
  await expect(page.getByText("Henüz mesaj yok", { exact: true })).toBeVisible();
  await expect(page.getByText("İletişim sayfasındaki formdan gönderilen mesajlar burada listelenir.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "0 mesaj" })).toBeVisible();
  await expect(page.getByText("Yeni mesaj yok", { exact: true })).toBeVisible();
});

// =============================================================================== işlem geçmişi
test("MRK-60 audit.read olmayan merkez kullanıcısı işlem geçmişine giremez", async ({ page }) => {
  // kisitli'nin işlem geçmişi izni rolünden değil kişiye özel istisnadan gelir: istisna kaldırılınca erişim kalkar
  await loginWithOverrides(page, "kisitli", { "audit.read": "default" });
  await expect(mainMenu(page).getByRole("link", { name: "İşlem geçmişi" })).toHaveCount(0);
  await expectNoAccess(page, AUDIT);
});

test("MRK-62 Kayıt türü ve işlem filtreleri", async ({ page }) => {
  // Seed'de personel işlem kaydı yok; aynı davranış “Proje” türüyle doğrulanır.
  await loginAs(page, "admin");
  await page.goto(AUDIT);
  await expect(page.getByRole("heading", { level: 1, name: "İşlem geçmişi" })).toBeVisible();
  await expect(
    page.getByText("Kim, neyi, ne zaman değiştirdi — en yeniden eskiye. Kayıtlar elle silinemez ve değiştirilemez; 1 aydan eskiler otomatik temizlenir."),
  ).toBeVisible();

  await applyFilters(page, { selects: { "Kayıt türü": "Proje" } });
  await expect(page).toHaveURL(/tablo=projects/);
  let rows = await tableRows(page);
  expect(rows.length).toBeGreaterThan(0);
  for (const r of rows) expect(cell(r, 3)).toBe("Proje");

  await page.goto(AUDIT);
  await applyFilters(page, { selects: { İşlem: "Silindi" } });
  await expect(page).toHaveURL(/islem=DELETE/);
  rows = await tableRows(page);
  expect(rows.length).toBeGreaterThan(0);
  for (const r of rows) expect(cell(r, 2)).toBe("Silindi");
  // silinmiş hesabın işlemi
  expect(rows.some((r) => cell(r, 1).includes("@silinmiş hesap"))).toBe(true);
});

test("MRK-63 Kişi kutusuna firma adı yazılınca o firmanın hesaplarının işlemleri listelenir", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(AUDIT);
  const org = fx.organizations[fx.users.musteri.org as keyof typeof fx.organizations];
  await applyFilters(page, { texts: { Kişi: org.name } });
  const rows = await tableRows(page);
  expect(rows.length).toBeGreaterThan(0);
  for (const r of rows) expect(cell(r, 1)).toContain(` · ${org.name}`);
  expect(rows.some((r) => cell(r, 1).includes(`@${fx.users.musteri.username}`))).toBe(true);
});

test("MRK-64 Kişi = “sis” otomatik (Sistem) kayıtları da getirir", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(AUDIT);
  await applyFilters(page, { texts: { Kişi: "sis" } });
  const rows = await tableRows(page);
  expect(rows.some((r) => cell(r, 1) === "Sistem Otomatik / veritabanı")).toBe(true);
});

test("MRK-65 Yalnızca ay seçilince yıl bu yıl olur ve sonuçlar o ayla sınırlıdır", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(AUDIT);
  await applyFilters(page, { selects: { Ay: "Mart" } });
  await expect(page).toHaveURL(/ay=3/);
  const year = fx.trToday().slice(0, 4);
  await expect(field(page, "Yıl").getByRole("option", { name: year, exact: true, selected: true })).toHaveCount(1);
  await expect(field(page, "Ay").getByRole("option", { name: "Mart", exact: true, selected: true })).toHaveCount(1);
  const rows = await tableRows(page);
  if (rows.length === 0) await expect(page.getByText("Filtrelere uyan kayıt yok", { exact: true })).toBeVisible();
  for (const r of rows) expect(cell(r, 0)).toMatch(new RegExp(`^\\d{2}\\.03\\.${year}`));
});

test("MRK-66 Beşten fazla alanı değişen güncellemede 3 alan görünür; “+2 alan daha” açılır, “Daha az göster” olur", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(AUDIT);
  // seed: Alfa projesinin ad, kod, adres, not ve durumu değişti (5 alan)
  const row = page.getByRole("row").filter({ hasText: fx.projects.alfa.code }).filter({ hasText: "Güncellendi" });
  await expect(row).toHaveCount(1);
  const more = row.getByText("+2 alan daha", { exact: true });
  const less = row.getByText("Daha az göster", { exact: true });
  await expect(more).toBeVisible();
  await expect(less).toBeHidden();
  await more.click();
  await expect(less).toBeVisible();
  await expect(more).toBeHidden();
  for (const f of ["Ad:", "Kod:", "Adres:", "Durum:"]) await expect(row.getByText(f, { exact: true })).toBeVisible();
  await expect(row.getByText(fx.projects.alfa.name, { exact: true }).first()).toBeVisible();
});

test("MRK-67 Filtreye uyan kayıt yoksa “Filtrelere uyan kayıt yok”", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(AUDIT);
  await applyFilters(page, { texts: { Kişi: `yok${uniq()}` } });
  await expect(page.getByText("Filtrelere uyan kayıt yok", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "0 kayıt" })).toBeVisible();
});

test("MRK-61 Firma telefonu değişince en üstte Güncellendi / Firma / Telefon: eski → yeni ve kullanıcım", async ({ page }) => {
  await loginAs(page, "admin");
  const org = fx.organizations.bogazici;
  await page.goto(`/merkez/firmalar/${org.id}`);
  const phone = field(page, "Telefon");
  const old = await phone.inputValue();
  const next = old.endsWith("7") ? "0212 555 44 38" : "0212 555 44 37";
  await phone.fill(next);
  await page.getByRole("button", { name: "Değişiklikleri kaydet" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Firma bilgileri güncellendi." })).toBeVisible();

  await page.goto(AUDIT);
  const top = firstAuditRow(page);
  await expect(top.getByRole("cell").nth(2)).toHaveText("Güncellendi");
  await expect(top.getByRole("cell").nth(3)).toHaveText("Firma");
  await expect(top.getByRole("cell").nth(4)).toContainText(org.name);
  await expect(top.getByRole("cell").nth(1)).toContainText(`@${fx.users.admin.username}`);
  await expect(top.getByRole("cell").nth(1)).toContainText(`${fx.users.admin.fullName} · Merkez`);
  await expect(top.getByRole("cell").nth(5)).toContainText(`Telefon: ${old} → ${next}`);
});

test("MRK-68 Gizli alanlar (kimlik, oluşturma zamanı) gösterilmez; UUID değerler 8 karaktere kısalır", async ({ page }) => {
  // Kaynakta personnel_private (TC/IBAN) tablosuna işlem geçmişi tetikleyicisi bağlı değil; aynı biçimleme kuralları
  // gizli alanı (id, created_at) ve UUID alanları olan bir kayıtla (müşteriye proje erişimi) doğrulanır.
  await loginAs(page, "admin");
  const u = fx.users.musteri;
  const extra = fx.projects.gama; // müşterinin firmasında olup erişimi olmayan proje
  await page.goto(`/merkez/kullanicilar/${u.id}/erisim-ver`);
  await field(page, "Proje").selectOption({ label: extra.name });
  await page.getByRole("button", { name: "Erişim ver" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Proje erişimi verildi." })).toBeVisible();

  await page.goto(AUDIT);
  await applyFilters(page, { selects: { "Kayıt türü": "Proje erişimi" } });
  const top = firstAuditRow(page);
  await expect(top.getByRole("cell").nth(2)).toHaveText("Eklendi");
  const changes = top.getByRole("cell").nth(5);
  await expect(changes).toContainText(`Proje: ${extra.id.slice(0, 8)}`);
  await expect(changes).toContainText(`user id: ${u.id.slice(0, 8)}`);
  await expect(changes).not.toContainText(extra.id);
  await expect(changes).not.toContainText(u.id);
  await expect(changes).not.toContainText("created at");
  await expect(changes).not.toContainText(/(^|[^ ])id: /);
});
