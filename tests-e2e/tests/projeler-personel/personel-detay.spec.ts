/**
 * Müşteri › Personel detayı (/personel/[id]). Envanter: projeler-personel.md PRS-19…PRS-39.
 * Sıra: salt okunur → müşteri ekranı / rol yetkisi değiştirenler (geri alınır) → personel hesabı işlemleri →
 * personnel.accounts yetkisini kaldıran (dosya sonu).
 */
import type { Page } from "@playwright/test";
import { expect, fetchOutput, freshData, fx, loginAs, test } from "../../lib/harness";
import {
  FILE_SECTIONS, LEAVE_LABEL, LINES, P, PER, SEED, cardHeading, cellTexts, confirmDialog, confirmWith, dataRows, day, dmy, docId,
  esc, expectPath, fullName, gotoNotFound, inThisYear, leaveCard, main, num, pageHeading, pair, pairLabel, setModule, setRolePerms, statusMsg,
  tableWith, tenureLabel, thisYear, type ModuleCode, type PermCode, type PersonKey,
} from "./_helpers";

freshData();

const url = (k: PersonKey, q = "") => `/personel/${PER[k].id}${q}`;
const docsOfPerson = (k: PersonKey, cats: string[]) => SEED.docs.filter((d) => d.person === k && cats.includes(d.cat) && d.visible);
const leaveTable = (page: Page) => tableWith(page, "İzin türü");
const ozlukItem = (page: Page, label: string) => main(page).getByRole("listitem").filter({ hasText: new RegExp(`^\\s*${esc(label)}\\s*(yüklü|yüklenmemiş)\\s*$`) });
const accountHeading = (page: Page) => cardHeading(page, "Personel hesabı");
/**
 * PRS-36/37 PRS-35'in açtığı hesaba dayanır. PRS-35 kırılırsa işçi yeniden başlar, veri sıfırlanır ve hesap yoktur:
 * o durumda hesap burada açılır (PRS-35'in akışı), sonra asıl senaryo çalışır.
 */
async function ensureAccount(page: Page) {
  await expect(accountHeading(page)).toBeVisible();
  const open = page.getByRole("button", { name: "Hesap aç", exact: true });
  if (await open.isVisible()) {
    await open.click();
    await expect(statusMsg(page, "Hesap açıldı.")).toBeVisible({ timeout: 20_000 });
  }
}
const LEAVE_HEADING = () => `Yıllık İzin ${thisYear()}`;
const SECTIONS: { module: ModuleCode; perms: PermCode[]; heading: () => string }[] = [
  { module: "personel_ozluk", perms: ["personnel.files.read", "contracts.read"], heading: () => "Özlük Evrakları" },
  { module: "personel_izin", perms: ["leaves.read"], heading: LEAVE_HEADING },
  { module: "personel_egitim", perms: ["trainings.read"], heading: () => "Eğitimler" },
  { module: "personel_kiyafet", perms: ["uniform.read"], heading: () => "Kıyafet ve Ekipman" },
  { module: "personel_savunma", perms: ["defenses.read"], heading: () => "Savunmalar ve İhtarlar" },
];

// =============================================================================== salt okunur
test("PRS-19 Detay: başlıkta ad, açıklamada görev · hizmet · proje, 6 bilgi alanı, Durum “Aktif”", async ({ page }) => {
  const a = PER.ahmet;
  const hire = day(a.hireDays);
  await loginAs(page, "musteri");
  await page.goto("/personel");
  await main(page).getByRole("link", { name: fullName("ahmet"), exact: true }).click();
  await expectPath(page, url("ahmet"));
  await expect(pageHeading(page, fullName("ahmet"))).toBeVisible();
  await expect(page.getByText(`${a.title} · ${LINES.guvenlik} · ${P.alfa.name}`, { exact: true })).toBeVisible();
  await expect(pair(page, "Görev", a.title)).toBeVisible();
  await expect(pair(page, "Hizmet", LINES.guvenlik)).toBeVisible();
  await expect(pair(page, "Proje", P.alfa.name)).toBeVisible();
  await expect(pair(page, "Durum", "Aktif")).toBeVisible();
  await expect(pair(page, "İşe giriş", dmy(hire))).toBeVisible();
  await expect(pair(page, "Çalışma süresi", tenureLabel(hire))).toBeVisible();
});

test("PRS-20 Merkez /personel/{id} → /merkez/personel/{id}; /personel/abc → /merkez/personel", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(url("ahmet"));
  await expectPath(page, `/merkez/personel/${PER.ahmet.id}`);
  await page.goto("/personel/abc");
  await expectPath(page, "/merkez/personel");
});

test("PRS-21 Müşteri: geçersiz id, başka firmanın personeli ve personnel.read yokluğu → 404", async ({ page }) => {
  await loginAs(page, "musteri");
  await gotoNotFound(page, "/personel/abc");
  await gotoNotFound(page, url("can"));
  await page.context().clearCookies();
  await loginAs(page, "musteriDar"); // personnel.read hiçbir projede yok (delta'da istisnayla engelli)
  await gotoNotFound(page, url("can"));
});

test("PRS-22 Ayrılmış personel: Durum “Ayrıldı”, bilgiler son atamadan", async ({ page }) => {
  const last = SEED.assignments.find((x) => x.person === "hasan")!;
  await loginAs(page, "musteri");
  await page.goto(url("hasan"));
  await expect(pageHeading(page, fullName("hasan"))).toBeVisible();
  await expect(pair(page, "Durum", "Ayrıldı")).toBeVisible();
  await expect(pair(page, "Görev", last.position)).toBeVisible();
  await expect(pair(page, "Proje", P[last.project].name)).toBeVisible();
});

test("PRS-23 “Personel” geri bağlantısı liste filtreleriyle döner", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto(url("ahmet", "?hat=guvenlik&ad=ahmet&sayfa=1"));
  const back = main(page).getByRole("link", { name: "Personel", exact: true });
  await expect(back).toHaveAttribute("href", "/personel?hat=guvenlik&ad=ahmet&sayfa=1");
  await page.goto(url("ahmet", "?hat=guvenlik&ad=ahmet"));
  await main(page).getByRole("link", { name: "Personel", exact: true }).click();
  await expectPath(page, "/personel", { hat: "guvenlik", ad: "ahmet" });
});

test("PRS-25 Özlük kartı “x / y evrak türü yüklü”; yüklü / yüklenmemiş işaretleri; “Evrakları aç”", async ({ page }) => {
  const required = FILE_SECTIONS;
  await loginAs(page, "musteri");
  await page.goto(url("mehmet"));
  const have = new Set(docsOfPerson("mehmet", required.map((s) => s.code)).map((d) => d.cat));
  await expect(page.getByText(`${have.size} / ${required.length} evrak türü yüklü`, { exact: true })).toBeVisible();
  for (const s of required) {
    await expect(ozlukItem(page, s.label)).toContainText(have.has(s.code) ? "yüklü" : "yüklenmemiş");
  }
  await main(page).getByRole("link", { name: "Evrakları aç" }).click();
  await expectPath(page, `/personel/ozluk/${PER.mehmet.id}`);

  await page.goto(url("ahmet"));
  await expect(page.getByText(`${required.length} / ${required.length} evrak türü yüklü`, { exact: true })).toBeVisible();
});

test("PRS-27 Bakiyesi ve kaydı olmayan personel: “…henüz girilmemiş.” ve “İzin kaydı ve izin formu yok.”", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto(url("zeynep"));
  await expect(cardHeading(page, LEAVE_HEADING())).toBeVisible();
  await expect(page.getByText("Bu yıl için izin bakiyesi henüz girilmemiş.", { exact: true })).toBeVisible();
  await expect(page.getByText("İzin kaydı ve izin formu yok.", { exact: true })).toBeVisible();
});

test("PRS-28 Hak edilen / Kullanılan / Kalan hesabı (yalnız yıllık izin düşer)", async ({ page }) => {
  await loginAs(page, "musteri");
  for (const k of ["ahmet", "mehmet"] as PersonKey[]) {
    const n = leaveCard(k)!;
    await page.goto(url(k));
    await expect(page.getByText("Yalnızca yıllık izin bakiyeden düşer; babalık, evlilik gibi yasal izinler düşmez.")).toBeVisible();
    await expect(pair(page, "Hak edilen", `${num(n.entitled)} gün`)).toBeVisible();
    await expect(pair(page, "Kullanılan", `${num(n.used)} gün`)).toBeVisible();
    await expect(pair(page, "Kalan", `${num(n.remaining)} gün`)).toBeVisible();
  }
  // Not: kalanın < 0 iken kırmızı olması yalnız renk; değer (negatif) denetlenir (Mehmet Öztürk).
  expect(leaveCard("mehmet")!.remaining).toBeLessThan(0);
});

test("PRS-29 Babalık izni “Babalık İzni” + “Yıllık izinden düşmez”", async ({ page }) => {
  const rec = SEED.leaveRecords.find((r) => r.person === "ahmet" && r.type === "babalik")!;
  test.skip(!inThisYear(day(rec.start)), "Kayıt geçen yıla düşüyor (yıl başı)");
  await loginAs(page, "musteri");
  await page.goto(url("ahmet"));
  const row = dataRows(leaveTable(page), LEAVE_LABEL.babalik);
  await expect(row).toContainText("Yıllık izinden düşmez");
  expect((await cellTexts(row))[2]).toBe(num(rec.days));
  const yillik = dataRows(leaveTable(page), LEAVE_LABEL.yillik);
  await expect(yillik).not.toContainText("Yıllık izinden düşmez");
});

test("PRS-30 Tek günlük izinde tek tarih; çok günlükte “başlangıç – bitiş”", async ({ page }) => {
  const one = SEED.leaveRecords.find((r) => r.person === "mehmet" && r.type === "raporlu")!;
  const multi = SEED.leaveRecords.find((r) => r.person === "ahmet" && r.type === "yillik")!;
  test.skip(!inThisYear(day(one.start)) || !inThisYear(day(multi.start)), "Kayıt geçen yıla düşüyor (yıl başı)");
  await loginAs(page, "musteri");
  await page.goto(url("mehmet"));
  expect((await cellTexts(dataRows(leaveTable(page), LEAVE_LABEL.raporlu)))[1]).toBe(dmy(day(one.start)));
  await page.goto(url("ahmet"));
  expect((await cellTexts(dataRows(leaveTable(page), LEAVE_LABEL.yillik)))[1]).toBe(`${dmy(day(multi.start))} – ${dmy(day(multi.end))}`);
});

test("PRS-31 Eğitimler: “n belge” + “Eğitim sayfası”; belgesizde bağlantı yok ve boş metin", async ({ page }) => {
  const n = docsOfPerson("ahmet", ["egitim"]).length;
  await loginAs(page, "musteri");
  await page.goto(url("ahmet"));
  await expect(cardHeading(page, "Eğitimler")).toBeVisible();
  await expect(page.getByText(`${n} belge`, { exact: true }).first()).toBeVisible();
  const link = main(page).getByRole("link", { name: "Eğitim sayfası" });
  await expect(link).toHaveAttribute("href", `/egitimler/${PER.ahmet.id}`);
  await page.goto(url("zeynep"));
  await expect(page.getByText("Bu personel için yüklenmiş eğitim belgesi yok.", { exact: true })).toBeVisible();
  await expect(main(page).getByRole("link", { name: "Eğitim sayfası" })).toHaveCount(0);
});

test("PRS-32 Belge satırında “PDF indir” indirir, “Görüntüle” sayfa altında açar", async ({ page }) => {
  const doc = docsOfPerson("ahmet", ["kiyafet_ekipman"])[0];
  await loginAs(page, "musteri");
  await page.goto(url("ahmet"));
  const item = main(page).getByRole("listitem").filter({ hasText: doc.title });
  await expect(item.getByRole("link", { name: "PDF indir" })).toHaveAttribute("href", `/api/documents/${docId(doc.n)}`);
  const out = await fetchOutput(page.request, `/api/documents/${docId(doc.n)}`);
  expect([302, 303, 307]).toContain(out.status);
  await item.getByRole("button", { name: `${doc.title} — görüntüle` }).click();
  await expect(page.getByRole("button", { name: "Görüntüleyiciyi kapat" })).toBeVisible();
  await expect(item.getByRole("button", { name: `${doc.title} — görüntüle` })).toHaveAttribute("aria-pressed", "true");
});

test("PRS-34 personnel.accounts yetkili müşteri: hesapsız personelde “Bu personelin henüz hesabı yok.” + “Hesap aç”", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto(url("mehmet"));
  await expect(accountHeading(page)).toBeVisible();
  await expect(page.getByText("Bu personelin henüz hesabı yok.", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Hesap aç", exact: true })).toBeVisible();
});

test("PRS-38 Ayrılmış personelde “Hesap aç” yok", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto(url("hasan"));
  await expect(pageHeading(page, fullName("hasan"))).toBeVisible();
  await expect(page.getByRole("button", { name: "Hesap aç" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Hesabı yeniden aç" })).toHaveCount(0);
  // Kaynakta müşteri için yönetim yetkisi personelin AKTİF projesine bağlı; ayrılmış ve hesapsız personelde kart hiç
  // çizilmez, "Ayrılmış personele hesap açılmaz." metni görünmez (envanterden fark).
  await expect(accountHeading(page)).toHaveCount(0);
});

// =============================================================================== ekran / yetki değiştirenler
test("PRS-24 Bölüm kartları: ekran kapalıysa ya da yetki yoksa görünmez", async ({ page, browser }) => {
  // her setModule / setRolePerms ayrı bir yönetici oturumu açar (~5 sn): 60 sn yetmiyor
  test.setTimeout(180_000);
  await loginAs(page, "musteri");
  await page.goto(url("ahmet"));
  for (const s of SECTIONS) await expect(cardHeading(page, s.heading())).toBeVisible();

  for (const s of SECTIONS) await setModule(browser, s.module, false);
  await page.reload();
  await expect(pageHeading(page, fullName("ahmet"))).toBeVisible();
  for (const s of SECTIONS) await expect(cardHeading(page, s.heading())).toHaveCount(0);
  for (const s of SECTIONS) await setModule(browser, s.module, true);

  const perms = SECTIONS.flatMap((s) => s.perms);
  await setRolePerms(browser, { scope: "customer", roleName: fx.roles.customerManager.name, remove: perms });
  try {
    await page.reload();
    await expect(pageHeading(page, fullName("ahmet"))).toBeVisible();
    for (const s of SECTIONS) await expect(cardHeading(page, s.heading())).toHaveCount(0);
  } finally {
    await setRolePerms(browser, { scope: "customer", roleName: fx.roles.customerManager.name, add: perms });
  }
});

// =============================================================================== personel hesabı
test("PRS-35 “Hesap aç”: kullanıcı adı + geçici parola, rozet, WhatsApp bağlantısı, “Mesajı kopyala”", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await loginAs(page, "musteri");
  await page.goto(url("mehmet"));
  await page.getByRole("button", { name: "Hesap aç", exact: true }).click();
  const box = statusMsg(page, "Hesap açıldı. Bilgileri personele iletin; ilk girişte kendi parolasını belirleyecek.");
  await expect(box).toBeVisible({ timeout: 20_000 }); // yavaş test veritabanında hesap açma 5 sn'yi aşabiliyor
  const username = "mehmet.ozturk";
  await expect(pair(box, "Kullanıcı adı", username)).toBeVisible();
  const pwText = (await box.getByText(/^\s*Geçici parola\s*\S+/).first().innerText()).replace(/\s+/g, " ").trim();
  const password = pwText.replace(/^Geçici parola\s*/, "");
  expect(password).toMatch(/^[a-z]{4}\d{4}$/i);
  await expect(box.getByText("Parola yalnızca şimdi gösterilir. Kaybolursa “Parolayı sıfırla” ile yenisini oluşturun.")).toBeVisible();
  await expect(page.getByText("İlk giriş bekleniyor", { exact: true })).toBeVisible();

  const wa = box.getByRole("link", { name: "WhatsApp’ta gönder" });
  await expect(wa).toHaveAttribute("target", "_blank");
  const href = (await wa.getAttribute("href"))!;
  expect(href.startsWith("https://wa.me/?text=")).toBe(true);
  const text = decodeURIComponent(href.slice("https://wa.me/?text=".length));
  expect(text).toContain(`Merhaba ${fullName("mehmet")}, OPSUYON personel hesabınız açıldı.\nKullanıcı adı: ${username}\nGeçici parola: ${password}\nGiriş: `);
  expect(text).toContain("İlk girişte kendi parolanızı belirleyeceksiniz. Görevlerinizi ve bordrolarınızı buradan görebilirsiniz.");

  await box.getByRole("button", { name: "Mesajı kopyala" }).click();
  await expect(box.getByRole("button", { name: "Kopyalandı" })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(text);
});

test("PRS-36 “Parolayı sıfırla”: “Vazgeç” değiştirmez; onay yeni geçici parola üretir", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto(url("mehmet"));
  await ensureAccount(page);
  await page.getByRole("button", { name: "Parolayı sıfırla", exact: true }).click();
  const dlg = confirmDialog(page);
  await expect(dlg).toHaveAccessibleName(`${fullName("mehmet")} için yeni geçici parola oluşturulsun mu?`);
  await expect(dlg).toContainText("Eski parola hemen geçersiz olur. Personel yeni geçici parolayla girip kendi parolasını belirler.");
  await confirmWith(page, "Vazgeç");
  await expect(page.getByRole("status").filter({ hasText: "Yeni geçici parola" })).toHaveCount(0);

  await page.getByRole("button", { name: "Parolayı sıfırla", exact: true }).click();
  await confirmWith(page, "Parolayı sıfırla");
  const box = statusMsg(page, "Yeni geçici parola oluşturuldu. Personel girişte kendi parolasını belirleyecek.");
  await expect(box).toBeVisible();
  await expect(box.getByText(/^\s*Geçici parola\s*[a-z]{4}\d{4}\s*$/i)).toBeVisible();
});

test("PRS-37 “Hesabı kapat” → Kapalı, sıfırlama pasif, “Hesabı yeniden aç” → yeniden açılır", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto(url("mehmet"));
  await ensureAccount(page);
  await page.getByRole("button", { name: "Hesabı kapat", exact: true }).click();
  const dlg = confirmDialog(page);
  await expect(dlg).toHaveAccessibleName(`${fullName("mehmet")} hesabı kapatılsın mı?`);
  await expect(dlg).toContainText("Personel artık giriş yapamaz; görev ve bordro kayıtları silinmez. Hesabı istediğiniz zaman yeniden açabilirsiniz.");
  await confirmWith(page, "Hesabı kapat");
  await expect(statusMsg(page, "Hesap kapatıldı; personel artık giriş yapamaz.")).toBeVisible();
  await expect(page.getByText("Kapalı", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Parolayı sıfırla", exact: true })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Hesabı kapat", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Hesabı yeniden aç", exact: true }).click();
  await expect(statusMsg(page, "Hesap yeniden açıldı.")).toBeVisible();
  await expect(page.getByText("Kapalı", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Parolayı sıfırla", exact: true })).toBeEnabled();
});

test("PRS-33 PRS-39 personnel.accounts yoksa: hesapsız personelde kart yok; hesabı olanda yalnız bilgi", async ({ page, browser }) => {
  await setRolePerms(browser, { scope: "customer", roleName: fx.roles.customerManager.name, remove: ["personnel.accounts"] });
  await loginAs(page, "musteri");
  await page.goto(url("fatma")); // hesabı yok
  await expect(pageHeading(page, fullName("fatma"))).toBeVisible();
  await expect(accountHeading(page)).toHaveCount(0);

  await page.goto(url("ahmet")); // test_personel hesabı var
  await expect(accountHeading(page)).toBeVisible();
  await expect(pair(page, "Kullanıcı adı", fx.users.personel.username)).toBeVisible();
  await expect(pairLabel(page, "Son giriş")).toBeVisible();
  for (const b of ["Hesap aç", "Parolayı sıfırla", "Hesabı kapat", "Hesabı yeniden aç"]) {
    await expect(page.getByRole("button", { name: b, exact: true })).toHaveCount(0);
  }
});
