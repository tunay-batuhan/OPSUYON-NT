/**
 * Görev sayfası (/is-planlama/[id]), görev PDF'i ve dosyaları. Envanter: operasyon.md §5 (/is-planlama/[id]).
 * Sıra: önce yalnız okuyan testler, sonra durum değiştirenler (her biri farklı seed görevi kullanır).
 */
import type { Locator, Page } from "@playwright/test";
import { expect, freshData, fx, loginAs, logout, test, type UserKey, exactLabel } from "../../lib/harness";
import {
  alertMsg, cardHeading, confirmDialog, confirmWith, day, dmy, expectNotFound, expectPath, expectPdf, hrefOf, pageHeading,
  pickDate, pngFile, statusMsg,
} from "./_helpers";

freshData();

/** Seed personeli (fullName çalışma anında eklenir; tür bildiriminde yok). */
type Person = { id: string; firstName: string; lastName: string; title: string; fullName: string; healthDays: number | null; securityDays: number | null };
const P = fx.personnel as unknown as Record<string, Person>;

// ------------------------------------------------------------------------------------------------ yerel yardımcılar
type Task = { id: string; title: string; status: string; issueNote?: string; finishNote?: string };
const TASKS = fx.tasks as Record<string, Task>;
const taskUrl = (key: string) => `/is-planlama/${TASKS[key].id}`;

async function switchTo(page: Page, user: UserKey) {
  await logout(page);
  await loginAs(page, user);
}

async function pickFiles(page: Page, trigger: Locator, files: { name: string; mimeType: string; buffer: Buffer }[]) {
  const chooser = page.waitForEvent("filechooser");
  await trigger.click();
  await (await chooser).setFiles(files);
}

/** Başlıktaki durum rozeti (aynı metin "Tamamlandı" düğmesinde/alanında da geçebildiği için ilk eşleşme). */
const expectBadge = (page: Page, label: string) => expect(page.getByText(label, { exact: true }).first()).toBeVisible();
/** "İşlemler" kartının açıklaması = aşama ipucu (lib/task-status.ts). */
const expectHint = (page: Page, hint: string) => expect(page.getByText(hint, { exact: true })).toBeVisible();

const slug = (s: string) =>
  s.replaceAll("İ", "i").replaceAll("I", "ı").toLocaleLowerCase("tr-TR").replaceAll("ı", "i").replaceAll("ğ", "g").replaceAll("ü", "u")
    .replaceAll("ş", "s").replaceAll("ö", "o").replaceAll("ç", "c").replace(/[^a-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "");

// ================================================================================================ yalnız okuyan
test("ISP-21 Yönetici bekleyen saha görevini açar: rozet, Düzenle, Tarih ve saat, İşlemler, Geçmiş", async ({ page }) => {
  await loginAs(page, "admin");
  const t = TASKS.bekleyen;
  await page.goto(taskUrl("bekleyen"));
  await expect(pageHeading(page, t.title)).toBeVisible();
  await expect(page.getByRole("link", { name: "İş Planlama", exact: true }).first()).toBeVisible();
  await expect(page.getByText([P.ahmet.fullName, P.ahmet.title, fx.projects.alfa.name].join(" · "), { exact: true })).toBeVisible();
  await expectBadge(page, "Onay bekliyor");
  await expect(page.getByRole("link", { name: "PDF", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Düzenle", exact: true })).toBeVisible();

  await expect(cardHeading(page, "Görev bilgileri")).toBeVisible();
  await expect(page.getByText(`${fx.projects.alfa.name} · ${fx.organizations.anadolu.name}`, { exact: true })).toBeVisible();
  await expect(page.getByText(new RegExp(`^${fx.users.admin.fullName} · `))).toBeVisible(); // Atayan

  await expect(cardHeading(page, "Tarih ve saat")).toBeVisible();
  await expect(page.getByText("Kabulden önce de verebilirsiniz; personel görür.")).toBeVisible();
  await expect(cardHeading(page, "İşlemler")).toBeVisible();
  await expectHint(page, "Personel henüz kabul etmedi");
  await expect(page.getByRole("button", { name: "Tamamlandı" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Görevi iptal et" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Sil", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Yeniden onaya gönder" })).toHaveCount(0);
  await expect(cardHeading(page, "Geçmiş")).toBeVisible();
  await expect(page.getByText("Görev atandı", { exact: true })).toBeVisible();
  await expect(statusMsg(page, "Bu görevi görüntüleyebilirsiniz; değişiklik yetkiniz yok.")).toHaveCount(0);
});

test("ISP-22 Atama yetkisi olmayan izleyici (merkez, yalnız tasks.read) yalnız bilgileri görür", async ({ page }) => {
  // müşteri izleyici varyantı is-planlama.spec.ts → "ISP-4 ISP-22" testinde
  await loginAs(page, "kisitli");
  await page.goto(taskUrl("bekleyen"));
  await expect(pageHeading(page, TASKS.bekleyen.title)).toBeVisible();
  await expect(statusMsg(page, "Bu görevi görüntüleyebilirsiniz; değişiklik yetkiniz yok.")).toBeVisible();
  await expect(cardHeading(page, "İşlemler")).toHaveCount(0);
  await expect(cardHeading(page, "Tarih ve saat")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Düzenle", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Fotoğraf / belge ekle" })).toHaveCount(0);
  await expect(cardHeading(page, "Görev bilgileri")).toBeVisible();
  await expect(cardHeading(page, "Geçmiş")).toBeVisible();
});

test("ISP-23 Geçersiz id ve görünmeyen görev → 404", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/is-planlama/abc");
  await expectNotFound(page);
  await switchTo(page, "musteri");
  await page.goto(taskUrl("canBekleyen")); // başka firmanın projesi
  await expectNotFound(page);
  const res = await page.request.get(`/api/is-planlama/${TASKS.canBekleyen.id}/pdf`, { maxRedirects: 0 });
  expect(res.status()).toBe(404);
});

test("ISP-30 ?duzenle=1 tamamlanmış görevde düzenleme formu açmaz", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(`${taskUrl("tamamYeni")}?duzenle=1`);
  await expect(pageHeading(page, TASKS.tamamYeni.title)).toBeVisible();
  await expectHint(page, "İş kapatıldı");
  await expect(cardHeading(page, "Görevi düzenle")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Düzenle", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^Kaydet/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Geri al (yeniden aç)" })).toBeVisible();
});

test("ISP-35 'PDF' → gorev-<slug>.pdf (görev formu + fotoğraflar)", async ({ page }) => {
  await loginAs(page, "admin");
  const t = TASKS.onayBekleyen; // iş bitiminde eklenmiş bir PNG'si var
  await page.goto(taskUrl("onayBekleyen"));
  const url = await hrefOf(page.getByRole("link", { name: "PDF", exact: true }));
  expect(url.pathname).toBe(`/api/is-planlama/${t.id}/pdf`);
  const pdf = await expectPdf(page, url.pathname, { filename: `gorev-${slug(t.title).slice(0, 40)}.pdf` });
  expect(pdf.pages).toBeGreaterThanOrEqual(1);
  const inline = await expectPdf(page, `${url.pathname}?goster=1`, { filename: `gorev-${slug(t.title).slice(0, 40)}.pdf` });
  expect(inline.pages).toBe(pdf.pages);
  await logout(page);
  expect((await page.request.get(url.pathname, { maxRedirects: 0 })).status()).toBe(401);
});

// ================================================================================================ değiştiren
test("ISP-24 Tarih + saat kaydı → mesaj, bilgi alanı, 'Tarihi güncelle'; tarihi temizleyince 'Tarih kaldırıldı.'", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(taskUrl("tarihsiz"));
  await expect(page.getByText("Henüz verilmedi", { exact: true })).toBeVisible();
  const when = day(3);
  await pickDate(page, "Tarih", when);
  await page.getByLabel(exactLabel("Saat")).fill("10:30");
  await page.getByRole("button", { name: "Tarih ve saati kaydet" }).click();
  await expect(statusMsg(page, "Tarih ve saat kaydedildi.")).toBeVisible();
  await expect(page.getByText(`${dmy(when)} · 10:30`, { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Tarihi güncelle" })).toBeVisible();

  await page.getByRole("button", { name: "Tarihi temizle" }).click();
  await page.getByLabel(exactLabel("Saat")).fill("");
  await page.getByRole("button", { name: "Tarihi güncelle" }).click();
  await expect(statusMsg(page, "Tarih kaldırıldı.")).toBeVisible();
  await expect(page.getByText("Henüz verilmedi", { exact: true })).toBeVisible();
});

test("ISP-31 'Fotoğraf / belge ekle' ile görsel → küçük resim 'Atamada eklendi'; tıklayınca yeni sekmede açılır", async ({ page, context }) => {
  await loginAs(page, "admin");
  await page.goto(taskUrl("bekleyen"));
  const before = await page.getByRole("heading", { level: 2, name: /^Fotoğraf ve belgeler \(\d+\)$/ }).innerText();
  const n = Number(before.match(/\((\d+)\)/)![1]);
  await pickFiles(page, page.getByRole("button", { name: "Fotoğraf / belge ekle" }), [pngFile("kontrol.png")]);
  await expect(cardHeading(page, `Fotoğraf ve belgeler (${n + 1})`)).toBeVisible();
  await expect(page.getByRole("img", { name: "kontrol.png" })).toBeVisible();
  const thumb = page.getByRole("link", { name: /kontrol\.png/ });
  await expect(thumb).toContainText("Atamada eklendi");
  const popup = context.waitForEvent("page");
  await thumb.click();
  const tab = await popup;
  await tab.waitForLoadState();
  const u = new URL(tab.url());
  expect(u.pathname).toMatch(/^\/api\/is-planlama\/dosya\/[0-9a-f-]{36}$/);
  expect(u.searchParams.get("goster")).toBe("1");
  await tab.close();
});

test("ISP-25 'Tamamlandı' → rozet, Düzenle/Tarih kartı kalkar, 'Geri al'; geri alınca kabul edilmişte 'Planlandı', hiç kabul edilmemişte 'Onay bekliyor'", async ({ page }) => {
  await loginAs(page, "admin");
  // kabul edilmiş + tarihli görev
  await page.goto(taskUrl("kabul"));
  await expectBadge(page, "Planlandı");
  await page.getByRole("button", { name: "Tamamlandı" }).click();
  await expectHint(page, "İş kapatıldı");
  await expectBadge(page, "Tamamlandı");
  await expect(page.getByRole("link", { name: "Düzenle", exact: true })).toHaveCount(0);
  await expect(cardHeading(page, "Tarih ve saat")).toHaveCount(0);
  await page.getByRole("button", { name: "Geri al (yeniden aç)" }).click();
  await expectHint(page, "Tarih ve saat belli");
  await expectBadge(page, "Planlandı");

  // hiç kabul edilmemiş görev
  await page.goto(taskUrl("bekleyen"));
  await page.getByRole("button", { name: "Tamamlandı" }).click();
  await expectHint(page, "İş kapatıldı");
  await page.getByRole("button", { name: "Geri al (yeniden aç)" }).click();
  await expectHint(page, "Personel henüz kabul etmedi");
  await expectBadge(page, "Onay bekliyor");
});

test("ISP-26 'Görevi iptal et' onayı → 'İptal'; dosya ekleme gizlenir; geri al → 'Onay bekliyor'", async ({ page }) => {
  await loginAs(page, "admin");
  const t = TASKS.mehmetBekleyen;
  await page.goto(taskUrl("mehmetBekleyen"));
  await page.getByRole("button", { name: "Görevi iptal et" }).click();
  const dlg = confirmDialog(page);
  await expect(dlg.getByRole("heading", { name: `“${t.title}” görevi iptal edilsin mi?` })).toBeVisible();
  await expect(dlg.getByText("Görev personelin listesinden kalkar; kayıt ve geçmişi silinmez. İsterseniz sonra geri alabilirsiniz.")).toBeVisible();
  await confirmWith(page, "İptal et");
  await expectHint(page, "Görev iptal edildi");
  await expectBadge(page, "İptal");
  await expect(page.getByRole("button", { name: "Fotoğraf / belge ekle" })).toHaveCount(0);
  await expect(page.getByText("İptal edildi", { exact: true })).toBeVisible(); // geçmiş
  await page.getByRole("button", { name: "Geri al (yeniden aç)" }).click();
  await expectHint(page, "Personel henüz kabul etmedi");
  await expectBadge(page, "Onay bekliyor");
  await expect(page.getByRole("button", { name: "Fotoğraf / belge ekle" })).toBeVisible();
});

test("ISP-27 ISP-18 'Sil': 'Vazgeç' silmez; onay → /is-planlama?silindi=1 ve 'Görev silindi.'", async ({ page }) => {
  await loginAs(page, "admin");
  const t = TASKS.canBekleyen;
  await page.goto(taskUrl("canBekleyen"));
  await page.getByRole("button", { name: "Sil", exact: true }).click();
  const dlg = confirmDialog(page);
  await expect(dlg.getByRole("heading", { name: `“${t.title}” görevi silinsin mi?` })).toBeVisible();
  await expect(dlg.getByText("Görev, geçmişi ve eklenen dosyalar kalıcı olarak silinir. Yalnızca yanlış açılan görevler için kullanın; diğerlerini iptal edin.")).toBeVisible();
  await dlg.getByRole("button", { name: "Vazgeç" }).click();
  await expect(dlg).toBeHidden();
  await page.reload();
  await expect(pageHeading(page, t.title)).toBeVisible();

  await page.getByRole("button", { name: "Sil", exact: true }).click();
  await confirmWith(page, "Kalıcı olarak sil");
  await expectPath(page, "/is-planlama", { silindi: "1" });
  await expect(statusMsg(page, "Görev silindi.")).toBeVisible();
  await page.goto(taskUrl("canBekleyen"));
  await expectNotFound(page);
});

test("ISP-28 Sorunlu görev: kırmızı kutu; 'düzenleyip kaydedin' → 'Kaydet ve yeniden gönder' → 'Onay bekliyor'", async ({ page }) => {
  await loginAs(page, "admin");
  const t = TASKS.sorunlu;
  await page.goto(taskUrl("sorunlu"));
  await expect(page.getByText(/^\s*Personel sorun bildirdi · /)).toBeVisible();
  await expect(page.getByText(t.issueNote!, { exact: true }).first()).toBeVisible();
  await expectHint(page, "Personel açıklama yazdı; düzeltip yeniden gönderin");
  await page.getByRole("link", { name: "düzenleyip kaydedin" }).click();
  await expectPath(page, taskUrl("sorunlu"), { duzenle: "1" });
  await expect(cardHeading(page, "Görevi düzenle")).toBeVisible();
  await expect(page.getByText("Kaydedince görev personele yeniden onaya gönderilir.")).toBeVisible();
  await expect(page.getByRole("radio")).toHaveCount(0); // hedef değiştirilemez
  await page.getByRole("button", { name: "Kaydet ve yeniden gönder" }).click();
  // başarı mesajı ("Görev güncellendi ve yeniden onaya gönderildi (personel yeniden kabul edecek).") görev sayfasına
  // dönülürken düzenleme kartıyla birlikte kalkar; kalıcı sonuç doğrulanır
  await page.waitForURL((u) => u.pathname === taskUrl("sorunlu") && !u.searchParams.has("duzenle"));
  await expectHint(page, "Personel henüz kabul etmedi");
  await expectBadge(page, "Onay bekliyor");
});

test("ISP-29 Kabul edilmiş görev: yalnız başlık değişirse durum aynı kalır; personel değişince yeniden onaya gider", async ({ page }) => {
  await loginAs(page, "admin");
  const t = TASKS.fatmaKabul;
  const renamed = `${t.title} (güncel)`;
  await page.goto(taskUrl("fatmaKabul"));
  await page.getByRole("link", { name: "Düzenle", exact: true }).click();
  await expect(page.getByText("Personeli değiştirirseniz görev yeni personelin onayına gider.")).toBeVisible();
  await page.getByRole("textbox", { name: "Görev başlığı" }).fill(renamed);
  await page.getByRole("button", { name: "Kaydet", exact: true }).click();
  await page.waitForURL((u) => u.pathname === taskUrl("fatmaKabul") && !u.searchParams.has("duzenle"));
  await expect(pageHeading(page, renamed)).toBeVisible();
  await expectBadge(page, "Planlandı");

  await page.getByRole("link", { name: "Düzenle", exact: true }).click();
  const person = page.getByRole("combobox", { name: "Personel seçimi" });
  await person.fill(P.ayse.firstName);
  await page.getByRole("listbox", { name: "Seçenekler" }).getByRole("option", { name: P.ayse.fullName }).click();
  await page.getByRole("button", { name: "Kaydet", exact: true }).click();
  await page.waitForURL((u) => u.pathname === taskUrl("fatmaKabul") && !u.searchParams.has("duzenle"));
  await expectBadge(page, "Onay bekliyor");
  await expect(page.getByText(new RegExp(`^${P.ayse.fullName} · `))).toBeVisible();
});

test("ISP-32 Merkez görevinin atananı 'Kabul et' → 'Görevi kabul ettiniz.', geçmişte 'Görevli kabul etti'", async ({ page }) => {
  await loginAs(page, "kisitli");
  await page.goto(taskUrl("merkezBekleyen"));
  await expect(cardHeading(page, "Yanıtınız")).toBeVisible();
  await expect(page.getByText("Bu görev size atandı. Kabul edin ya da sorun varsa yazın.")).toBeVisible();
  await expect(page.getByText(`${fx.users.kisitli.fullName} · Merkez görevi`, { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Kabul et" }).click();
  await expect(statusMsg(page, "Görevi kabul ettiniz.")).toBeVisible();
  await expect(page.getByText("Görevli kabul etti", { exact: true })).toBeVisible();
  await expect(page.getByText("Görevi kabul ettiniz. İş bitince bildirin.")).toBeVisible();
});

test("ISP-33 Atanan 'Sorun var': 2 karakter → uyarı; geçerli not + foto → 'Sorun bildirildi; görevi veren görecek.', 'Sorun bildirdiniz'", async ({ page }) => {
  await loginAs(page, "kisitli");
  await page.goto(taskUrl("merkezKabul"));
  await page.getByRole("button", { name: "Sorun var" }).click();
  const note = page.getByRole("textbox", { name: "Sorun nedir?" });
  await note.fill("ab");
  await page.getByRole("button", { name: "Sorunu gönder" }).click();
  await expect(alertMsg(page, "Lütfen sorunu kısaca yazın.")).toBeVisible();
  await note.fill("Firma yetkilisine ulaşılamadı.");
  await pickFiles(page, page.getByRole("button", { name: "Fotoğraf / PDF ekle" }), [pngFile("sorun.png")]);
  await expect(page.getByRole("button", { name: "sorun.png dosyasını çıkar" })).toBeVisible();
  await page.getByRole("button", { name: "Sorunu gönder" }).click();
  await expect(statusMsg(page, "Sorun bildirildi; görevi veren görecek.")).toBeVisible();
  await expect(page.getByText(/^\s*Sorun bildirdiniz · /)).toBeVisible();
  await expect(page.getByText("Firma yetkilisine ulaşılamadı.").first()).toBeVisible();
  await expect(page.getByRole("img", { name: "sorun.png" })).toBeVisible();
  await expect(page.getByRole("link", { name: /sorun\.png/ })).toContainText("Sorun bildirirken");
  await expect(page.getByRole("button", { name: "Açıklamayı güncelle" })).toBeVisible();
});

test("ISP-34 Atanan 'İşi bitirdim' (notlu) → mesaj ve yeşil kutu; yönetici 'Tamamlandı' ile kapatır", async ({ page }) => {
  // ISP-32'de kabul edilen görev. Önceki bir hata işçiyi yeniden başlatıp veriyi sıfırladıysa görev yine
  // "Onay bekliyor"dadır: önce kabul edilir (ISP-32'nin akışı), sonra asıl senaryo çalışır.
  await loginAs(page, "kisitli");
  await page.goto(taskUrl("merkezBekleyen"));
  await expect(cardHeading(page, "Yanıtınız")).toBeVisible();
  const accept = page.getByRole("button", { name: "Kabul et" });
  if (await accept.isVisible()) {
    await accept.click();
    await expect(statusMsg(page, "Görevi kabul ettiniz.")).toBeVisible();
  }
  await page.getByRole("button", { name: "İşi bitirdim" }).click();
  await page.getByRole("textbox", { name: "Not (isteğe bağlı)" }).fill("Rapor hazırlandı.");
  await page.getByRole("button", { name: "İşi bitirdim" }).click();
  await expect(statusMsg(page, "İşi bitirdiniz; görevi veren onaylayacak.")).toBeVisible();
  await expect(page.getByText(/^\s*İşi bitirdiğinizi bildirdiniz · /)).toBeVisible();
  await expect(page.getByText("İşi bitirdiğinizi bildirdiniz; görevi verenin onayı bekleniyor.")).toBeVisible();

  await switchTo(page, "admin");
  await page.goto(taskUrl("merkezBekleyen"));
  await expect(page.getByText(/^\s*Görevli işi bitirdiğini bildirdi · /)).toBeVisible();
  await expect(page.getByText("Kontrol ettikten sonra “Tamamlandı” ile kapatın.")).toBeVisible();
  await expectBadge(page, "Görevli bitirdi");
  await page.getByRole("button", { name: "Tamamlandı" }).click();
  await expectHint(page, "İş kapatıldı");
  await expect(page.getByText("Tamamlandı olarak kapatıldı", { exact: true })).toBeVisible();
});
