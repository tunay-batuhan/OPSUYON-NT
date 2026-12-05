// Personel portalı: (portal) düzeni ve /gorevlerim. Kullanıcı: test_personel (Ahmet Yılmaz).
// Sıra önemli: görev durumları testler boyunca değişir (aşağıdaki yorumlarda hangi görevin kullanıldığı yazılı).
import { writeFileSync } from "node:fs";
import type { Page } from "@playwright/test";
import { test, expect, fx, freshData, loginAs } from "../../lib/harness";
import {
  TINY_JPEG, ahmetTasks, deviceAs, expectPath, expectRedirect, loginWith, portalTabs, seedX, setProfileFlags, sql, taskCard,
  taskGroup, watchFor, writes,
} from "./_helpers";

freshData();

const T = fx.tasks;
const tabs = (page: Page) => portalTabs(page).getByRole("link");
const dateLabel = (iso: string) =>
  new Intl.DateTimeFormat("tr-TR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));

/** Kartın alt panelini açıp dosya seçer ("Fotoğraf ekle" → dosya seçici). */
async function pickFiles(page: Page, files: { name: string; mimeType: string; buffer: Buffer }[] | string[]) {
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Fotoğraf ekle" }).click();
  await (await chooser).setFiles(files as never);
}

// ------------------------------------------------------------------------------------------------ düzen
test("PRT-1 Merkez ve müşteri hesabı Görevlerim'den kendi ana sayfasına döner", async ({ page }) => {
  await loginAs(page, "admin");
  await expectRedirect(page, "/gorevlerim", fx.users.admin.home);
  await page.context().clearCookies();
  await loginAs(page, "musteri");
  await expectRedirect(page, "/gorevlerim", fx.users.musteri.home);
});

test("PRT-2 Güvenlik projesinde görevli personel 3 sekme görür: Görevlerim, Ziyaretçi, Hesabım", async ({ page }) => {
  await loginAs(page, "personel");
  await expect(tabs(page)).toHaveText(["Görevlerim", "Ziyaretçi", "Hesabım"]);
});

test("PRT-4 Parolasını değiştirmemiş personelde alt sekme çubuğu yok; üst çubuk ve çıkış var", async ({ page }) => {
  await loginAs(page, "personelIlk");
  await expect(page.getByRole("heading", { name: "Parolanızı belirleyin", level: 1 })).toBeVisible();
  await expect(portalTabs(page)).toHaveCount(0);
  const top = page.getByRole("banner");
  await expect(top.getByRole("link", { name: "OPSUYON" })).toHaveAttribute("href", "/gorevlerim");
  await expect(top.getByText(fx.users.personelIlk.fullName, { exact: true })).toBeVisible();
  await expect(top.getByRole("button", { name: "Çıkış yap" })).toBeVisible();
});

test("PRT-5 Üst çubuktaki çıkış ana sayfaya götürür ve oturumu kapatır", async ({ page }) => {
  await loginAs(page, "personel");
  await page.getByRole("banner").getByRole("button", { name: "Çıkış yap" }).click();
  await expectPath(page, "/");
  await expectRedirect(page, "/gorevlerim", "/");
});

test("PRT-6 Etkin sekme aria-current=page taşır", async ({ page }) => {
  await loginAs(page, "personel");
  const bar = portalTabs(page);
  await expect(bar.getByRole("link", { name: "Görevlerim" })).toHaveAttribute("aria-current", "page");
  await expect(bar.getByRole("link", { name: "Hesabım" })).not.toHaveAttribute("aria-current", "page");
  await bar.getByRole("link", { name: "Hesabım" }).click();
  await expectPath(page, "/hesabim");
  await expect(bar.getByRole("link", { name: "Hesabım" })).toHaveAttribute("aria-current", "page");
  await expect(bar.getByRole("link", { name: "Görevlerim" })).not.toHaveAttribute("aria-current", "page");
});

// ------------------------------------------------------------------------------------------------ liste
test("PRT-11 Bekleyen, kabul edilen, sorunlu ve son 30 günde tamamlanan görevler 4 grupta, bu sırada ve adetle", async ({ page }) => {
  const mine = ahmetTasks();
  const n = (f: (t: any) => boolean) => mine.filter(f).length;
  const pending = n((t) => t.status === "pending");
  const accepted = n((t) => t.status === "accepted");
  const issue = n((t) => t.status === "issue");
  const done = n((t) => t.status === "done" && t.completedDays >= -30);

  await loginAs(page, "personel");
  await expect(page.getByRole("heading", { name: "Görevlerim", level: 1 })).toBeVisible();
  await expect(page.getByText(`Merhaba ${fx.personnel.ahmet.firstName}. Size atanan görevler aşağıda.`)).toBeVisible();
  await expect(page.getByRole("main").getByRole("heading", { level: 2 })).toHaveText([
    new RegExp(`^Yanıtınızı bekleyen\\s*${pending}$`),
    new RegExp(`^Yapılacak işlerim\\s*${accepted}$`),
    new RegExp(`^Sorun bildirdiklerim\\s*${issue}$`),
    new RegExp(`^Son tamamlananlar\\s*${done}$`),
  ]);
  for (const [group, hint, count] of [
    ["Yanıtınızı bekleyen", "Kabul edin ya da sorun varsa yazın", pending],
    ["Yapılacak işlerim", "Kabul ettiğiniz görevler", accepted],
    ["Sorun bildirdiklerim", "Müdürünüz inceliyor", issue],
    ["Son tamamlananlar", "Son 30 gün", done],
  ] as const) {
    await expect(taskGroup(page, group).getByText(hint, { exact: true })).toBeVisible();
    await expect(taskGroup(page, group).getByRole("article")).toHaveCount(count);
  }

  // kart ayrıntıları: durum çipi, tarih satırı, sorun notu, "bitirdim" kutusu, dosyalar
  const bekleyen = taskCard(taskGroup(page, "Yanıtınızı bekleyen"), T.bekleyen.title);
  await expect(bekleyen).toContainText("Yanıtınızı bekliyor");
  await expect(bekleyen).toContainText(`${dateLabel(fx.addDays(T.bekleyen.plannedDays))} · ${T.bekleyen.plannedTime}`);
  await expect(bekleyen).toContainText(`${fx.personnel.ahmet.title} · ${fx.projects.alfa.name}`);
  await expect(bekleyen.getByRole("link", { name: new RegExp(seedX.taskFiles.kameraPlani.fileName) })).toBeVisible();
  await expect(bekleyen).toContainText(seedX.taskFiles.kameraPlani.stage);
  await expect(bekleyen.getByRole("button", { name: "Kabul et" })).toBeVisible();
  await expect(bekleyen.getByRole("button", { name: "Sorun var" })).toBeVisible();
  await expect(taskCard(page, T.tarihsiz.title)).toContainText("Tarih henüz verilmedi");

  const sorunlu = taskCard(taskGroup(page, "Sorun bildirdiklerim"), T.sorunlu.title);
  await expect(sorunlu).toContainText("Sorun bildirdiniz");
  await expect(sorunlu).toContainText(`Bildirdiğiniz sorun: ${T.sorunlu.issueNote}`);
  await expect(sorunlu).toContainText("Müdürünüz inceliyor. Düzeltilince görev size yeniden gelir.");
  await expect(sorunlu.getByRole("button", { name: "Kabul et" })).toBeVisible();
  await expect(sorunlu.getByRole("button", { name: "Açıklamayı güncelle" })).toBeVisible();

  const kabul = taskCard(taskGroup(page, "Yapılacak işlerim"), T.kabul.title);
  await expect(kabul).toContainText("Kabul ettiniz");
  await expect(kabul.getByRole("button", { name: "İşi bitirdim" })).toBeVisible();
  await expect(kabul.getByRole("button", { name: "Sorun var" })).toBeVisible();

  const bitirdi = taskCard(taskGroup(page, "Yapılacak işlerim"), T.onayBekleyen.title);
  await expect(bitirdi).toContainText("Onay bekleniyor");
  await expect(bitirdi).toContainText(`İşi bitirdiğinizi bildirdiniz; müdürünüzün onayı bekleniyor. Notunuz: ${T.onayBekleyen.finishNote}`);
  await expect(bitirdi.getByRole("button")).toHaveCount(0);

  const tamam = taskCard(taskGroup(page, "Son tamamlananlar"), T.tamamYeni.title);
  await expect(tamam).toContainText("Tamamlandı");
  await expect(tamam.getByRole("button")).toHaveCount(0);
});

test("PRT-12 31 gün önce tamamlanan ve iptal edilen görev listelenmez", async ({ page }) => {
  await loginAs(page, "personel");
  await expect(page.getByRole("heading", { name: "Görevlerim", level: 1 })).toBeVisible();
  await expect(page.getByRole("heading", { name: T.tamamEski.title })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: T.iptal.title })).toHaveCount(0);
});

test("PRT-13 Başka personelin ve merkezin görevleri görünmez", async ({ page }) => {
  await loginAs(page, "personel");
  await expect(page.getByRole("heading", { name: T.bekleyen.title })).toBeVisible();
  const others = Object.values(T as Record<string, any>).filter((t) => t.personnel !== "ahmet");
  expect(others.length).toBeGreaterThan(0);
  for (const t of others) await expect(page.getByRole("heading", { name: t.title, exact: true })).toHaveCount(0);
});

test("PRT-23 Görev görseli yeni sekmede sığdırılmış görsel sayfası olarak açılır", async ({ page }) => {
  await loginAs(page, "personel");
  const f = seedX.taskFiles.bariyer;
  const card = taskCard(page, T.sorunlu.title);
  await expect(card).toContainText(f.stage);
  const popup = page.waitForEvent("popup");
  await card.getByRole("link", { name: new RegExp(f.fileName) }).click();
  const tab = await popup;
  await tab.waitForLoadState();
  expect(new URL(tab.url()).pathname).toBe(`/api/is-planlama/dosya/${f.id}`);
  expect(new URL(tab.url()).searchParams.get("goster")).toBe("1");
  await expect(tab.getByRole("img", { name: f.fileName })).toBeVisible();
  await tab.close();
});

// ------------------------------------------------------------------------------------------------ yanıtlar
// Kullanılan görevler: bekleyen (Otopark…) → PRT-19, 15, 14, 18 · tarihsiz (Yangın tüpü…) → PRT-22
// kabul (Gece devriye…) → PRT-16 · sorunlu (Bariyer…) → PRT-17, 20, 21

test("PRT-19 Yedi fotoğraf seçilince listede altısı kalır, her biri çıkarılabilir", async ({ page }) => {
  await loginAs(page, "personel");
  const card = taskCard(page, T.bekleyen.title);
  await card.getByRole("button", { name: "Sorun var" }).click();
  const files = Array.from({ length: 7 }, (_, i) => ({ name: `foto-${i + 1}.jpg`, mimeType: "image/jpeg", buffer: TINY_JPEG }));
  await pickFiles(page, files);
  await expect(card.getByRole("button", { name: /çıkar$/ })).toHaveCount(6);
  await expect(card.getByRole("button", { name: "foto-7.jpg çıkar" })).toHaveCount(0);
  await card.getByRole("button", { name: "foto-1.jpg çıkar" }).click();
  await expect(card.getByRole("button", { name: /çıkar$/ })).toHaveCount(5);
  await card.getByRole("button", { name: "Vazgeç" }).click();
  await expect(card.getByRole("button", { name: "Kabul et" })).toBeVisible();
});

test("PRT-15 Sorun notu boş ya da 2 karakterse uyarı verir, istek gitmez", async ({ page }) => {
  await loginAs(page, "personel");
  const card = taskCard(page, T.bekleyen.title);
  await card.getByRole("button", { name: "Sorun var" }).click();
  await expect(card.getByLabel("Sorun nedir?")).toBeFocused();
  await expect(card.getByPlaceholder("Örn. Asansör arızalı, giriş kapalı.")).toBeVisible();
  const w = writes(page);
  await card.getByRole("button", { name: "Sorunu gönder" }).click();
  await expect(card.getByRole("alert")).toHaveText("Lütfen sorunu kısaca yazın.");
  await card.getByLabel("Sorun nedir?").fill("ab");
  await card.getByRole("button", { name: "Sorunu gönder" }).click();
  await expect(card.getByRole("alert")).toHaveText("Lütfen sorunu kısaca yazın.");
  await page.waitForTimeout(500);
  expect(w.seen).toEqual([]);
  await card.getByRole("button", { name: "Vazgeç" }).click();
  await expect(card.getByRole("alert")).toHaveCount(0);
});

test("PRT-22 Görev başka cihazda kabul edilmişken bu cihazda Kabul et: Bu görev artık onay beklemiyor.", async ({ page, browser }) => {
  await loginAs(page, "personel");
  const stale = taskCard(page, T.tarihsiz.title);
  await expect(stale.getByRole("button", { name: "Kabul et" })).toBeVisible();

  const other = await deviceAs(browser, "personel");
  try {
    await taskCard(other.page, T.tarihsiz.title).getByRole("button", { name: "Kabul et" }).click();
    await expect(taskCard(taskGroup(other.page, "Yapılacak işlerim"), T.tarihsiz.title)).toBeVisible();
  } finally {
    await other.context.close();
  }

  await stale.getByRole("button", { name: "Kabul et" }).click();
  await expect(stale.getByRole("alert")).toHaveText("Bu görev artık onay beklemiyor.");
});

test("PRT-14 Bekleyen görevde Kabul et: mesaj, kart Yapılacak işlerim grubunda, çip Kabul ettiniz", async ({ page }) => {
  await loginAs(page, "personel");
  const card = taskCard(taskGroup(page, "Yanıtınızı bekleyen"), T.bekleyen.title);
  const seen = watchFor(page.getByText("Görevi kabul ettiniz."));
  await card.getByRole("button", { name: "Kabul et" }).click();
  await seen;
  const moved = taskCard(taskGroup(page, "Yapılacak işlerim"), T.bekleyen.title);
  await expect(moved).toBeVisible();
  await expect(moved).toContainText("Kabul ettiniz");
  await expect(taskCard(taskGroup(page, "Yanıtınızı bekleyen"), T.bekleyen.title)).toHaveCount(0);
});

test("PRT-16 Sorun var + not + JPG: mesaj, kart Sorun bildirdiklerim'de, not ve fotoğraf Sorun bildirirken etiketiyle", async ({ page }) => {
  const note = "Rota haritası eksik, güncel kat planı gerekiyor.";
  await loginAs(page, "personel");
  const card = taskCard(page, T.kabul.title);
  await card.getByRole("button", { name: "Sorun var" }).click();
  await card.getByLabel("Sorun nedir?").fill(note);
  await pickFiles(page, [{ name: "rota.jpg", mimeType: "image/jpeg", buffer: TINY_JPEG }]);
  await expect(card.getByRole("button", { name: "rota.jpg çıkar" })).toBeVisible();
  const seen = watchFor(page.getByText("Sorun bildirildi; müdürünüz görecek."));
  await card.getByRole("button", { name: "Sorunu gönder" }).click();
  await seen;
  const moved = taskCard(taskGroup(page, "Sorun bildirdiklerim"), T.kabul.title);
  await expect(moved).toContainText(`Bildirdiğiniz sorun: ${note}`);
  await expect(moved).toContainText("Sorun bildirdiniz");
  await expect(moved.getByRole("link", { name: /rota\.jpg/ })).toBeVisible();
  await expect(moved).toContainText("Sorun bildirirken");
});

test("PRT-17 Sorunlu görevde Açıklamayı güncelle: yeni not kaydedilir, olay geçmişine ikinci sorun kaydı yazılır", async ({ page }) => {
  const note = "Yedek kumanda da arızalı, teknik servis çağrıldı.";
  await loginAs(page, "personel");
  const card = taskCard(page, T.sorunlu.title);
  await card.getByRole("button", { name: "Açıklamayı güncelle" }).click();
  await card.getByLabel("Sorun nedir?").fill(note);
  await card.getByRole("button", { name: "Sorunu gönder" }).click();
  await expect(card.getByRole("status")).toHaveText("Sorun bildirildi; müdürünüz görecek.");
  await expect(card).toContainText(`Bildirdiğiniz sorun: ${note}`);
  const [{ n }] = await sql<{ n: number }>(
    "select count(*)::int as n from public.work_task_events where task_id = $1 and kind = 'issue'",
    [T.sorunlu.id],
  );
  expect(n).toBe(2);
});

test("PRT-20 Desteklenmeyen dosya (.docx) yüklenmez; yanıt yine gönderilir ve yüklenemedi uyarısı çıkar", async ({ page }) => {
  await loginAs(page, "personel");
  const card = taskCard(page, T.sorunlu.title);
  await card.getByRole("button", { name: "Açıklamayı güncelle" }).click();
  await card.getByLabel("Sorun nedir?").fill("Arıza raporu ektedir.");
  await pickFiles(page, [{ name: "rapor.docx", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", buffer: Buffer.from("PK test") }]);
  await card.getByRole("button", { name: "Sorunu gönder" }).click();
  await expect(card.getByRole("status")).toHaveText("Sorun bildirildi; müdürünüz görecek.");
  await expect(card.getByRole("alert")).toHaveText(
    "Bazı fotoğraflar yüklenemedi: rapor.docx: yalnızca fotoğraf (JPG, PNG, WEBP, HEIC) ya da PDF eklenebilir",
  );
  await expect(card).toContainText("Bildirdiğiniz sorun: Arıza raporu ektedir.");
});

test("PRT-21 50 MB'tan büyük fotoğraf yüklenmez: dosya 50 MB'tan büyük olamaz", async ({ page }, testInfo) => {
  // Playwright bellekten 50 MB üstü dosya veremez: geçici dosyaya yazılır
  const big = testInfo.outputPath("buyuk.jpg");
  writeFileSync(big, Buffer.alloc(51 * 1024 * 1024, 0));
  await loginAs(page, "personel");
  const card = taskCard(page, T.sorunlu.title);
  await card.getByRole("button", { name: "Açıklamayı güncelle" }).click();
  await card.getByLabel("Sorun nedir?").fill("Büyük fotoğraf denemesi.");
  await pickFiles(page, [big]);
  await card.getByRole("button", { name: "Sorunu gönder" }).click();
  await expect(card.getByRole("status")).toHaveText("Sorun bildirildi; müdürünüz görecek.");
  await expect(card.getByRole("alert")).toContainText("buyuk.jpg: dosya 50 MB'tan büyük olamaz");
});

test("PRT-18 Kabul edilen görevde İşi bitirdim (notsuz): mesaj, çip Onay bekleniyor, düğmeler kalkar, yeşil kutu", async ({ page }) => {
  await loginAs(page, "personel");
  const card = taskCard(taskGroup(page, "Yapılacak işlerim"), T.bekleyen.title); // PRT-14'te kabul edildi
  await card.getByRole("button", { name: "İşi bitirdim" }).click();
  await expect(card.getByLabel("Not (isteğe bağlı)")).toBeVisible();
  await expect(card.getByPlaceholder("Örn. Temizlik bitti, fotoğraf ekledim.")).toBeVisible();
  await card.getByRole("button", { name: "İşi bitirdim" }).click();
  await expect(card.getByRole("status")).toHaveText("İşi bitirdiniz; müdürünüz onaylayacak.");
  await expect(card).toContainText("Onay bekleniyor");
  await expect(card).toContainText("İşi bitirdiğinizi bildirdiniz; müdürünüzün onayı bekleniyor.");
  await expect(card.getByRole("button", { name: "İşi bitirdim" })).toHaveCount(0);
  await expect(card.getByRole("button", { name: "Sorun var" })).toHaveCount(0);
});

// ------------------------------------------------------------------------------------------------ temizlik personeli
// test_personel_ilk (Ayşe Demir, temizlik): parola zorunluluğu kaldırılarak portala alınır (dosyanın sonunda).
test("PRT-3 Temizlik projesindeki personel 2 sekme görür: Görevlerim, Hesabım", async ({ page }) => {
  await setProfileFlags("personelIlk", { must_change_password: false });
  const u = fx.users.personelIlk;
  await loginWith(page, u.username, u.password, "/gorevlerim");
  await expect(tabs(page)).toHaveText(["Görevlerim", "Hesabım"]);
  await expect(page.getByRole("heading", { name: T.ayseBekleyen.title, exact: true })).toBeVisible();
});

test("PRT-10 Görevi olmayan personel boş durumu görür", async ({ page }) => {
  // Ayşe'nin tek görevi iptal edilir (iptal edilen görev listede görünmez); parola zorunluluğu PRT-3'te kaldırıldı
  await sql("update public.work_tasks set status = 'cancelled' where id = $1", [T.ayseBekleyen.id]);
  await setProfileFlags("personelIlk", { must_change_password: false });
  const u = fx.users.personelIlk;
  await loginWith(page, u.username, u.password, "/gorevlerim");
  await expect(page.getByText("Şu an size atanmış görev yok")).toBeVisible();
  await expect(page.getByText("Yeni görev atandığında burada görünür.")).toBeVisible();
  await expect(page.getByRole("article")).toHaveCount(0);
  await expect(page.getByRole("main").getByRole("heading", { level: 2 })).toHaveCount(0);
});
