/**
 * İş Planlama listesi (/is-planlama) ve liste PDF'i (/api/is-planlama/rapor). Envanter: operasyon.md §5.
 * Sıra: önce yalnız okuyan testler, sonra görev atayanlar, en sonda yetki / modül değiştirenler.
 */
import type { Locator, Page } from "@playwright/test";
import { expect, freshData, fx, loginAs, logout, reseed, test, type UserKey, exactLabel } from "../../lib/harness";
import {
  alertMsg, cardHeading, chooseOption, dataRows, day, dayButtonName, dmy, docxFile, expectNotFound, expectPath, expectPdf,
  hrefOf, pageHeading, pagination, pdfFile, pngFile, setModule, setRolePerms, statusMsg, tableWith, today,
} from "./_helpers";

freshData();

/** Seed personeli (fullName çalışma anında eklenir; tür bildiriminde yok). */
type Person = { id: string; firstName: string; lastName: string; title: string; fullName: string; healthDays: number | null; securityDays: number | null };
const P = fx.personnel as unknown as Record<string, Person>;

// ------------------------------------------------------------------------------------------------ yerel yardımcılar
type Task = { title: string; status: string; finished?: boolean; plannedDays?: number | null; personnel?: string; assignee?: string; issueNote?: string };
const TASKS = fx.tasks as Record<string, Task>;
const fieldTasks = Object.values(TASKS).filter((t) => t.personnel);
const staffTasksOf = (u: UserKey) => Object.values(TASKS).filter((t) => t.assignee === u);

/** lib/task-data.ts applyStage ile aynı sınıflama (fixture'daki durumdan). */
function stageOf(t: Task): string {
  if (t.status === "pending") return "bekleyen";
  if (t.status === "issue") return "sorun";
  if (t.status === "accepted") return t.finished ? "bitirdi" : t.plannedDays != null ? "planlanan" : "tarih";
  if (t.status === "done") return "tamam";
  return "iptal";
}
const inStage = (list: Task[], stage: string) =>
  list.filter((t) => (stage === "acik" ? ["pending", "issue", "accepted"].includes(t.status) : stageOf(t) === stage));

async function switchTo(page: Page, user: UserKey) {
  await logout(page);
  await loginAs(page, user);
}

/** Sayaç bağlantısı ("5 Onay Bekleyen Personel kabulü bekleniyor"). */
const counter = (page: Page, label: string) => page.getByRole("link", { name: new RegExp(label) });
const expectCounter = (page: Page, label: string, n: number) =>
  expect(counter(page, label)).toHaveAccessibleName(new RegExp(`^${n}\\s*${label}`));

const taskTable = (page: Page) => tableWith(page, "Görev başlığı");
/** Görev başlığı bağlantıları (tablodaki satırlar). */
const titleLink = (scope: Page | Locator, title: string) => scope.getByRole("link", { name: title, exact: true });

/** Görev formundaki "Proje" açılır listesi (süzgeçtekinden "Tüm projeler" seçeneği olmamasıyla ayrılır). */
const formProject = (page: Page) =>
  page.getByRole("combobox", { name: "Proje", exact: true }).filter({ hasNot: page.getByRole("option", { name: "Tüm projeler" }) });

/** Dosya seçiciyi tetikleyen öğeye tıklayıp dosyaları verir. */
async function pickFiles(page: Page, trigger: Locator, files: { name: string; mimeType: string; buffer: Buffer }[]) {
  const chooser = page.waitForEvent("filechooser");
  await trigger.click();
  await (await chooser).setFiles(files);
}

/** lib/format.ts slugify kopyası (dosya adı beklentisi için). */
const slug = (s: string) =>
  s.replaceAll("İ", "i").replaceAll("I", "ı").toLocaleLowerCase("tr-TR").replaceAll("ı", "i").replaceAll("ğ", "g").replaceAll("ü", "u")
    .replaceAll("ş", "s").replaceAll("ö", "o").replaceAll("ç", "c").replace(/[^a-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "");

const NEW_FIELD_TITLE = "E2E saha görevi";
const NEW_STAFF_TITLE = "E2E merkez görevi";
const NEW_FILES_TITLE = "E2E dosyalı görev";

// ================================================================================================ yalnız okuyan
test("ISP-1 Merkez (tasks.read + tasks.assign): atama formu, 3 sekme, 4 sayaç ve liste; varsayılan Saha görevleri", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/is-planlama");
  await expect(pageHeading(page, "İş Planlama")).toBeVisible();
  await expect(page.getByText("Saha personeline ya da merkez kullanıcısına görev atayın; görevi alan kabul eder ya da sorun bildirir. Kabul edilen göreve tarih/saat verin, iş bitince Tamamlandı ile kapatın.")).toBeVisible();
  await expect(cardHeading(page, "Yeni Görev Atama")).toBeVisible();
  await expect(page.getByRole("button", { name: "Görevi ata" })).toBeVisible();

  const tabs = page.getByRole("navigation", { name: "Görev türü" });
  await expect(tabs.getByRole("link")).toHaveCount(3);
  await expect(tabs.getByRole("link", { name: "Saha görevleri" })).toHaveAttribute("aria-current", "page");
  await expect(tabs.getByRole("link", { name: /^Merkez görevleri/ })).toBeVisible();
  await expect(tabs.getByRole("link", { name: /^Bana atananlar/ })).toBeVisible();
  await expect(cardHeading(page, "Saha görevleri")).toBeVisible();

  await expectCounter(page, "Onay Bekleyen", inStage(fieldTasks, "bekleyen").length);
  await expectCounter(page, "Planlanan", inStage(fieldTasks, "planlanan").length);
  await expectCounter(page, "Sorun Bildirilen", inStage(fieldTasks, "sorun").length);
  await expectCounter(page, "Tamamlanan", inStage(fieldTasks, "tamam").length);

  const table = taskTable(page);
  for (const col of ["#", "Personel adı soyadı", "Görevi", "Görev başlığı", "Proje", "Görev tarihi", "Saat", "Durum"]) {
    await expect(table.getByRole("columnheader", { name: col, exact: true })).toBeVisible();
  }
  await expect(dataRows(table)).toHaveCount(Math.min(10, fieldTasks.length));
  await expect(pagination(page)).toContainText(`1–10 / ${fieldTasks.length} kayıt`);
  await expect(page.getByText("Görev tarihi verilmemiş görevlerde tarih süzgeci atama tarihine bakar.")).toBeVisible();
});

test("ISP-12 Sayaç 'Sorun Bildirilen' tıklanınca ?durum=sorun, yeniden tıklanınca süzgeç kalkar", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/is-planlama");
  await counter(page, "Sorun Bildirilen").click();
  await expectPath(page, "/is-planlama", { durum: "sorun" });
  await expect(counter(page, "Sorun Bildirilen")).toHaveAttribute("aria-current", "true");
  await expect(dataRows(taskTable(page))).toHaveCount(inStage(fieldTasks, "sorun").length);
  await counter(page, "Sorun Bildirilen").click();
  await page.waitForURL((u) => u.pathname === "/is-planlama" && !u.searchParams.has("durum"));
  await expect(counter(page, "Sorun Bildirilen")).not.toHaveAttribute("aria-current", "true");
});

test("ISP-13 Durum süzgecinin her değeri doğru alt kümeyi listeler (acik / bekleyen / tarih / planlanan / sorun / bitirdi / tamam / iptal)", async ({ page }) => {
  await loginAs(page, "admin");
  for (const stage of ["acik", "bekleyen", "tarih", "planlanan", "sorun", "bitirdi", "tamam", "iptal"]) {
    const expected = inStage(fieldTasks, stage);
    await page.goto(`/is-planlama?durum=${stage}`);
    if (expected.length === 0) {
      await expect(page.getByText("Süzgece uyan görev yok", { exact: true })).toBeVisible();
      continue;
    }
    const table = taskTable(page);
    await expect(dataRows(table), `durum=${stage}`).toHaveCount(expected.length);
    for (const t of expected) await expect(titleLink(table, t.title)).toBeVisible();
  }
  // merkez görevlerinde "tarih" (kabul edilmiş, tarihsiz) ve "bitirdi"
  await page.goto("/is-planlama?tur=merkez&durum=tarih");
  for (const t of inStage(staffTasksOf("kisitli"), "tarih")) await expect(titleLink(taskTable(page), t.title)).toBeVisible();
});

test("ISP-14 Tarih aralığı: tarihli görev görev tarihine göre süzülür; takvimde yarın seçilemez", async ({ page }) => {
  await loginAs(page, "admin");
  // görev tarihi yarın olanlar (adres parametresiyle: süzgeç tarihi sınırlamaz, takvim sınırlar)
  const tomorrow = day(1);
  await page.goto(`/is-planlama?bas=${tomorrow}&bit=${tomorrow}`);
  const expected = fieldTasks.filter((t) => t.plannedDays === 1);
  const table = taskTable(page);
  await expect(dataRows(table)).toHaveCount(expected.length);
  for (const t of expected) await expect(titleLink(table, t.title)).toBeVisible();

  // takvim: bugünden sonrası seçilemez
  await page.goto(`/is-planlama?bas=${today()}&bit=${today()}`);
  await page.getByRole("button", { name: dmy(today()), exact: true }).click();
  const cal = page.getByRole("dialog", { name: "Tarih aralığı seçin" });
  await expect(cal).toBeVisible();
  await expect(cal.getByText("Başlangıç gününe, sonra bitiş gününe tıklayın.")).toBeVisible();
  const tomorrowBtn = cal.getByRole("button", { name: dayButtonName(tomorrow) });
  if (tomorrow.slice(0, 7) === today().slice(0, 7)) await expect(tomorrowBtn).toBeDisabled();
  else await expect(tomorrowBtn).toHaveCount(0); // ay sonu: sonraki ay hiç gösterilmez
  await expect(cal.getByRole("button", { name: dayButtonName(today()) })).toBeEnabled();
});

test("ISP-15 'Görevi' ve ad süzgeçleri; 'Süzgeci temizle' sekmeyi korur", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/is-planlama");
  // Görevi: seed'de iş adı personelin unvanıyla aynı
  const job = P.ayse.title as string;
  await page.getByRole("combobox", { name: "Görevi", exact: true }).selectOption({ label: job });
  await page.getByRole("button", { name: "Filtrele" }).click();
  await expectPath(page, "/is-planlama", { gorev: job });
  const byJob = fieldTasks.filter((t) => P[t.personnel!].title === job);
  await expect(dataRows(taskTable(page))).toHaveCount(byJob.length);
  for (const t of byJob) await expect(titleLink(taskTable(page), t.title)).toBeVisible();

  // ad süzgeci
  await page.goto("/is-planlama");
  await page.getByRole("searchbox", { name: "Personel adı soyadı" }).fill(P.mehmet.firstName);
  await page.getByRole("button", { name: "Filtrele" }).click();
  await expectPath(page, "/is-planlama", { ad: P.mehmet.firstName });
  const byName = fieldTasks.filter((t) => t.personnel === "mehmet");
  await expect(dataRows(taskTable(page))).toHaveCount(byName.length);
  await expect(titleLink(taskTable(page), TASKS.mehmetBekleyen.title)).toBeVisible();

  // merkez sekmesinde "Kullanıcı adı soyadı"; "Süzgeci temizle" tur=merkez'i korur
  await page.goto("/is-planlama?tur=merkez&durum=tamam");
  await expect(page.getByRole("searchbox", { name: "Kullanıcı adı soyadı" })).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Görevi", exact: true })).toHaveCount(0);
  await page.getByRole("link", { name: "Süzgeci temizle" }).click();
  await page.waitForURL((u) => u.pathname === "/is-planlama" && u.searchParams.get("tur") === "merkez" && !u.searchParams.has("durum"));
  await expect(page.getByRole("link", { name: "Süzgeci temizle" })).toHaveCount(0);
});

test("ISP-16 'PDF indir' süzgeçlerle is-planlama-<bugün>.pdf indirir", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/is-planlama?durum=sorun");
  const link = page.getByRole("link", { name: "PDF indir" });
  const url = await hrefOf(link);
  expect(url.pathname).toBe("/api/is-planlama/rapor");
  expect(url.searchParams.get("durum")).toBe("sorun");
  // süzgeç özeti PDF metninde: metin çıkarılamadığı için yalnız biçim, ad ve sayfa doğrulanır
  await expectPdf(page, url.pathname + url.search, { filename: `is-planlama-${today()}.pdf` });
  const inline = await expectPdf(page, `${url.pathname}${url.search}&goster=1`, { filename: `is-planlama-${today()}.pdf` });
  expect(inline.pages).toBeGreaterThan(0);
});

test("ISP-17 Satırdaki PDF simgesi gorev-<başlık>.pdf indirir", async ({ page }) => {
  await loginAs(page, "admin");
  const t = TASKS.bekleyen;
  await page.goto("/is-planlama?durum=bekleyen");
  const link = page.getByRole("link", { name: `${t.title} — PDF` });
  const url = await hrefOf(link);
  await expectPdf(page, url.pathname, { filename: `gorev-${slug(t.title).slice(0, 40)}.pdf` });
  // oturumsuz → 401
  await logout(page);
  const res = await page.request.get(url.pathname, { maxRedirects: 0 });
  expect(res.status()).toBe(401);
});

test("ISP-18 /is-planlama?silindi=1 → 'Görev silindi.' kutusu", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/is-planlama?silindi=1");
  await expect(statusMsg(page, "Görev silindi.")).toBeVisible();
  await page.goto("/is-planlama");
  await expect(page.getByText("Görev silindi.")).toHaveCount(0);
});

test("ISP-19 'Bana atananlar' sekmesinde yanıt bekleyen görev sayısı rozette", async ({ page }) => {
  await loginAs(page, "kisitli");
  await page.goto("/is-planlama");
  const pending = staffTasksOf("kisitli").filter((t) => t.status === "pending").length;
  const tab = page.getByRole("navigation", { name: "Görev türü" }).getByRole("link", { name: /^Bana atananlar/ });
  await expect(tab).toHaveAccessibleName(new RegExp(`^Bana atananlar\\s*${pending}$`));
  await tab.click();
  await expectPath(page, "/is-planlama", { tur: "bana" });
  await expect(cardHeading(page, "Bana atananlar")).toBeVisible();
  await expectCounter(page, "Onay Bekleyen", pending);
  await expect(counter(page, "Onay Bekleyen")).toHaveAccessibleName(/Yanıtınız bekleniyor/);
  for (const t of staffTasksOf("kisitli")) await expect(titleLink(taskTable(page), t.title)).toBeVisible();

  // yönetici: kendisine atanmış görev yok → rozet yok, boş durum
  await switchTo(page, "admin");
  await page.goto("/is-planlama?tur=bana");
  await expect(page.getByRole("navigation", { name: "Görev türü" }).getByRole("link", { name: "Bana atananlar", exact: true })).toBeVisible();
  await expect(page.getByText("Size atanmış görev yok", { exact: true })).toBeVisible();
  await expect(page.getByText("Size görev atandığında burada ve zilde görünür.")).toBeVisible();
});

test("ISP-20 Sorunlu satırda sorun notu tırnak içinde ve 'Sorun bildirildi'; bitirilen satırda 'Personel bitirdi'", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/is-planlama?durum=sorun");
  const issueRow = dataRows(taskTable(page), TASKS.sorunlu.title);
  await expect(issueRow).toContainText(`“${TASKS.sorunlu.issueNote}”`);
  await expect(issueRow).toContainText("Sorun bildirildi");
  // satır zemin rengi (açık kırmızı / açık yeşil) erişilebilir ağaçta yok; metin ve rozet doğrulanır
  await page.goto("/is-planlama?durum=bitirdi");
  await expect(dataRows(taskTable(page), TASKS.onayBekleyen.title)).toContainText("Personel bitirdi");
});

test("ISP-6 Personel seçilince 'Görevi' pozisyonla dolar; proje değişince personel temizlenir", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/is-planlama");
  await expect(page.getByRole("radio", { name: /^Saha personeli/ })).toHaveAttribute("aria-checked", "true");
  await expect(page.getByRole("combobox", { name: "Personel seçimi" })).toHaveAttribute("placeholder", "Önce projeyi seçin");
  await formProject(page).selectOption({ label: fx.projects.alfa.name });
  const job = page.getByRole("textbox", { name: "Görevi", exact: true });
  await expect(job).toHaveValue("");
  await chooseOption(page, "Personel seçimi", P.ahmet.fullName);
  await expect(page.getByRole("combobox", { name: "Personel seçimi" })).toHaveValue(P.ahmet.fullName);
  await expect(job).toHaveValue(P.ahmet.title); // atama pozisyonu (seed'de unvanla aynı)
  await formProject(page).selectOption({ label: fx.projects.beta.name });
  await expect(page.getByRole("combobox", { name: "Personel seçimi" })).toHaveValue("");
});

test("ISP-7 Başlık boş → 'Görev başlığı zorunlu'; 'A' → en az 2 karakter; personelsiz → 'Personel seçin'", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/is-planlama");
  await page.getByRole("button", { name: "Görevi ata" }).click();
  await expect(alertMsg(page, "Görev başlığı zorunlu")).toBeVisible();
  await expect(alertMsg(page, "Proje seçin")).toBeVisible();
  await expect(alertMsg(page, "Personel seçin")).toBeVisible();
  await page.getByRole("textbox", { name: "Görev başlığı" }).fill("A");
  await page.getByRole("button", { name: "Görevi ata" }).click();
  await expect(alertMsg(page, "Görev başlığı en az 2 karakter olmalı")).toBeVisible();
});

test("ISP-8 Saat girilip tarih boşsa 'Saat verdiyseniz tarihi de seçin'", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/is-planlama");
  await formProject(page).selectOption({ label: fx.projects.alfa.name });
  await chooseOption(page, "Personel seçimi", P.ahmet.fullName);
  await page.getByRole("textbox", { name: "Görev başlığı" }).fill(NEW_FIELD_TITLE);
  await page.getByLabel(exactLabel("Saat")).fill("09:00");
  await page.getByRole("button", { name: "Görevi ata" }).click();
  await expect(alertMsg(page, "Saat verdiyseniz tarihi de seçin")).toBeVisible();
  await expect(statusMsg(page, "Görev atandı.")).toHaveCount(0);
});

test("ISP-11 En fazla 10 dosya eklenir; ✕ ile dosya listeden çıkarılır", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/is-planlama");
  const files = Array.from({ length: 11 }, (_, i) => pngFile(`foto-${i + 1}.png`));
  await pickFiles(page, page.getByText("Fotoğraf ekle", { exact: true }), files);
  const removers = page.getByRole("button", { name: /dosyasını çıkar$/ });
  await expect(removers).toHaveCount(10);
  await expect(page.getByText("foto-11.png")).toHaveCount(0);
  await page.getByRole("button", { name: "foto-3.png dosyasını çıkar" }).click();
  await expect(removers).toHaveCount(9);
  await expect(page.getByText("foto-3.png", { exact: true })).toHaveCount(0);
});

// ================================================================================================ görev atayan
test("ISP-5 Saha görevi atama → yeşil mesaj, listede 'Onay bekliyor'", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/is-planlama");
  await formProject(page).selectOption({ label: fx.projects.alfa.name });
  await chooseOption(page, "Personel seçimi", P.ahmet.fullName);
  await page.getByRole("textbox", { name: "Görev başlığı" }).fill(NEW_FIELD_TITLE);
  await page.getByRole("button", { name: "Görevi ata" }).click();
  await expect(statusMsg(page, "Görev atandı. Personel telefonunda görüp kabul edecek.")).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Görev başlığı" })).toHaveValue("");
  const row = dataRows(taskTable(page), NEW_FIELD_TITLE);
  await expect(row).toHaveCount(1);
  await expect(row).toContainText("Onay bekliyor");
  await expect(row).toContainText(P.ahmet.fullName);
});

test("ISP-14 Tarihsiz görev tarih süzgecinde atama tarihine göre bulunur (ISP-5'te bugün atanan görev)", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(`/is-planlama?bas=${today()}&bit=${today()}`);
  await expect(titleLink(taskTable(page), NEW_FIELD_TITLE)).toBeVisible();
  // görev tarihi yarın olan görev bugünün aralığına girmez
  await expect(titleLink(taskTable(page), TASKS.bekleyen.title)).toHaveCount(0);
});

test("ISP-9 Merkez kullanıcısına görev → merkez mesajı; atananın 'Bana atananlar' sekmesinde ve rozetinde görünür", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/is-planlama");
  await page.getByRole("radio", { name: /^Merkez kullanıcısı/ }).click();
  await expect(page.getByText("Görev, seçtiğiniz merkez kullanıcısının zilinde ve İş Planlama'da “Bana atananlar” altında görünür.")).toBeVisible();
  await chooseOption(page, "Merkez kullanıcısı", `${fx.users.kisitli.fullName} · ${fx.roles.kisitli.name}`, fx.users.kisitli.fullName);
  await page.getByRole("textbox", { name: "Görev başlığı" }).fill(NEW_STAFF_TITLE);
  await page.getByRole("button", { name: "Görevi ata" }).click();
  await expect(statusMsg(page, "Görev atandı. Kullanıcı İş Planlama'da “Bana atananlar” altında görüp kabul edecek.")).toBeVisible();

  await switchTo(page, "kisitli");
  await page.goto("/is-planlama?tur=bana");
  const pending = staffTasksOf("kisitli").filter((t) => t.status === "pending").length + 1;
  await expect(page.getByRole("navigation", { name: "Görev türü" }).getByRole("link", { name: /^Bana atananlar/ }))
    .toHaveAccessibleName(new RegExp(`^Bana atananlar\\s*${pending}$`));
  await expect(dataRows(taskTable(page), NEW_STAFF_TITLE)).toContainText("Onay bekliyor");
});

test("ISP-10 3 fotoğraf + 1 PDF ile atama → görev sayfasında 4 dosya; .docx eklenemez uyarısı", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/is-planlama");
  await formProject(page).selectOption({ label: fx.projects.alfa.name });
  await chooseOption(page, "Personel seçimi", P.mehmet.fullName);
  await page.getByRole("textbox", { name: "Görev başlığı" }).fill(NEW_FILES_TITLE);
  await pickFiles(page, page.getByText("Fotoğraf ekle", { exact: true }), [pngFile("a.png"), pngFile("b.png"), pngFile("c.png"), pdfFile("plan.pdf")]);
  await page.getByRole("button", { name: "Görevi ata" }).click();
  await expect(statusMsg(page, "Görev atandı. Personel telefonunda görüp kabul edecek.")).toBeVisible({ timeout: 20_000 });
  await titleLink(taskTable(page), NEW_FILES_TITLE).click();
  await expect(cardHeading(page, "Fotoğraf ve belgeler (4)")).toBeVisible();
  await expect(page.getByText("Atamada eklendi")).toHaveCount(4);
  for (const n of ["a.png", "b.png", "c.png"]) await expect(page.getByRole("img", { name: n })).toBeVisible();
  await expect(page.getByRole("link", { name: /plan\.pdf/ })).toBeVisible();

  // .docx: görev kaydedilir ama dosya eklenemez
  await page.goto("/is-planlama");
  await formProject(page).selectOption({ label: fx.projects.alfa.name });
  await chooseOption(page, "Personel seçimi", P.mehmet.fullName);
  await page.getByRole("textbox", { name: "Görev başlığı" }).fill(`${NEW_FILES_TITLE} 2`);
  await pickFiles(page, page.getByText("Fotoğraf ekle", { exact: true }), [docxFile("talimat.docx")]);
  await page.getByRole("button", { name: "Görevi ata" }).click();
  await expect(alertMsg(page, "Görev kaydedildi ama bazı dosyalar eklenemedi: talimat.docx: yalnızca fotoğraf (JPG, PNG, WEBP, HEIC) ya da PDF eklenebilir")).toBeVisible({ timeout: 20_000 });
});

// ================================================================================================ yetki / modül değiştiren
test("ISP-2 Merkez kullanıcısı (tasks.read yok) → yalnız 'Bana atananlar', sekme çubuğu ve ad süzgeci yok", async ({ page, browser }) => {
  await setRolePerms(browser, { scope: "staff", roleName: fx.roles.kisitli.name, remove: ["tasks.read"] });
  await loginAs(page, "kisitli");
  await page.goto("/is-planlama");
  await expect(page.getByRole("navigation", { name: "Görev türü" })).toHaveCount(0);
  await expect(cardHeading(page, "Bana atananlar")).toBeVisible();
  await expect(page.getByRole("searchbox", { name: "Personel adı soyadı" })).toHaveCount(0);
  await expect(page.getByRole("searchbox", { name: "Kullanıcı adı soyadı" })).toHaveCount(0);
  await expect(cardHeading(page, "Yeni Görev Atama")).toHaveCount(0);
  for (const t of staffTasksOf("kisitli")) await expect(titleLink(taskTable(page), t.title)).toBeVisible();
  await expect(titleLink(page, TASKS.bekleyen.title)).toHaveCount(0);
  reseed();
});

test("ISP-3 Müşteri: tasks.read yok → 404; is_planlama modülü kapalı → 404", async ({ page, browser }) => {
  await loginAs(page, "musteriDar");
  await page.goto("/is-planlama");
  await expectNotFound(page);

  await setModule(browser, "is_planlama", false);
  await switchTo(page, "musteri");
  await page.goto("/is-planlama");
  await expectNotFound(page);
  const res = await page.request.get("/api/is-planlama/rapor", { maxRedirects: 0 });
  expect(res.status()).toBe(404);
  await setModule(browser, "is_planlama", true);
});

test("ISP-4 ISP-22 Müşteri (tasks.read var, tasks.assign yok) → form yok, liste var; boş sonuçta açıklama yok; görev sayfasında yalnız görüntüleme", async ({ page, browser }) => {
  await setRolePerms(browser, { scope: "customer", roleName: fx.roles.customerManager.name, remove: ["tasks.assign"] });
  await loginAs(page, "musteri");
  await page.goto("/is-planlama");
  await expect(page.getByText("Personele görev atayın; personel telefonundan kabul eder ya da sorun bildirir. Kabul edilen göreve tarih/saat verin, iş bitince Tamamlandı ile kapatın.")).toBeVisible();
  await expect(cardHeading(page, "Yeni Görev Atama")).toHaveCount(0);
  await expect(page.getByRole("navigation", { name: "Görev türü" })).toHaveCount(0);
  await expect(cardHeading(page, "Görevler")).toBeVisible();
  await expect(titleLink(taskTable(page), TASKS.ayseBekleyen.title)).toBeVisible();

  // boş durum açıklaması yalnız atama yapabilene gösterilir (seed'de görevsiz müşteri yok: süzgeçli boş liste)
  await page.goto("/is-planlama?ad=zzzqqq");
  await expect(page.getByText("Süzgece uyan görev yok", { exact: true })).toBeVisible();
  await expect(page.getByText("Yukarıdaki “Yeni Görev Atama” ile ilk görevi atayın.")).toHaveCount(0);

  // ISP-22: atama yetkisi olmayan müşteri izleyicisi
  await page.goto(`/is-planlama/${fx.tasks.ayseBekleyen.id}`);
  await expect(statusMsg(page, "Bu görevi görüntüleyebilirsiniz; değişiklik yetkiniz yok.")).toBeVisible();
  await expect(cardHeading(page, "İşlemler")).toHaveCount(0);
  await expect(cardHeading(page, "Tarih ve saat")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Düzenle", exact: true })).toHaveCount(0);
  await expect(cardHeading(page, "Görev bilgileri")).toBeVisible();
  reseed();
});
