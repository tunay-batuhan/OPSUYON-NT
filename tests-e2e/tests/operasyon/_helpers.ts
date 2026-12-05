/**
 * Operasyon alanı yardımcıları. Yalnızca erişilebilir seçiciler (getByRole / getByLabel / getByText / getByPlaceholder)
 * kullanır; eski (Next.js) ve yeni (Expo web) panelde aynı çalışmalıdır.
 */
import type { Browser, Locator, Page } from "@playwright/test";
import { expect, fetchOutput, fx, loginAs, pdfPageCount, type UserKey, exactLabel, settled } from "../../lib/harness";

// ------------------------------------------------------------------------------------------------ referans veri
// Müşteri ekranları (app_modules.name) ve yetki açıklamaları (permissions.description): migration'ların yazdığı
// referans veri (seed.sql @@REFERENCE@@ bloğu / supabase/migrations). Arayüzde bu metinlerle görünürler.
export const MODULES = {
  personel_egitim: "Eğitimler",
  formlar: "Formlar",
  personel_savunma: "Savunmalar ve İhtarlar",
  denetimler: "Denetimler",
  devriye: "Devriye Sistemi (Demo)",
  risk_analizi: "Risk Analizi Raporu",
  is_planlama: "İş Planlama",
  ziyaretci: "Ziyaretçi Takip",
  vardiya: "Vardiya Planı (kaldırıldı)",
  izin_yonetimi: "İzin Yönetimi (kayıt ekranı)",
  mesajlar: "Mesajlar (menü)",
  yaklasan_sozlesme: "Yaklaşan Sözleşme (ana sayfa)",
} as const;
export type ModuleCode = keyof typeof MODULES;

export const PERMS = {
  "patrol.read": "Devriye raporlarını görüntüle ve PDF indir",
  "patrol.manage": "Devriye noktalarını tanımla ve barkod etiketi yazdır",
  "leaves.read": "Yıllık izin durumlarını görüntüle",
  "leaves.manage": "İzin kayıtlarını yönet",
  "risk.read": "Risk analizi raporunu görüntüle",
  "documents.manage": "Belge yükle / sil / görünürlüğünü ayarla",
  "tasks.read": "Görevleri görüntüle ve PDF indir",
  "tasks.assign": "Görev ata, düzenle, tarih ver, tamamla veya iptal et",
  "messages.use": "Merkez ile yazış",
  "messages.manage": "Tüm yazışmaları yönet (merkez)",
  "forms.read": "Form şablonlarını görüntüle ve indir",
  "trainings.read": "Personelin eğitim belgelerini görüntüle ve indir",
  "inspections.read": "Denetim raporlarını görüntüle",
  "defenses.read": "Savunma tutanaklarını görüntüle",
  "visitors.read": "Ziyaretçi ve kargo kayıtlarını görüntüle, günlük rapor (PDF) indir",
  "visitors.record": "Ziyaretçi / kargo kaydı gir, çıkış ve teslim işaretle, kaydı sil",
  "shifts.manage": "Vardiya planını düzenle",
  "timesheets.manage": "Puantaj kayıtlarını yönet",
  "personnel.read": "Proje personel listesini görüntüle",
} as const;
export type PermCode = keyof typeof PERMS;

// ------------------------------------------------------------------------------------------------ tarih
export const today = () => fx.trToday() as string;
export const day = (n: number) => fx.addDays(n) as string;
/** YYYY-MM-DD → GG.AA.YYYY */
export const dmy = (iso: string) => fx.fmtDate(iso) as string;
/** "3 Aralık 2026 Perşembe" (lib/patrol.ts longDate ile aynı biçim). */
export const longDateTR = (iso: string) =>
  new Intl.DateTimeFormat("tr-TR", { timeZone: "Europe/Istanbul", day: "numeric", month: "long", year: "numeric", weekday: "long" })
    .format(new Date(`${iso}T12:00:00+03:00`));
/** Bu ay / yıl (İstanbul). */
export const thisPeriod = () => fx.period(0) as { year: number; month: number };
export const monthName = (m: number) => (fx.TR_MONTHS as string[])[m - 1];

/** Düz metni RegExp içinde güvenle kullanmak için kaçışlar. */
export const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// ------------------------------------------------------------------------------------------------ gezinme
/** Kullanıcıyla giriş yapar ve adresi açar. */
export async function openAs(page: Page, user: UserKey, path: string) {
  await loginAs(page, user);
  await page.goto(path);
}

/** Adres yolu (ve isteğe bağlı sorgu parametreleri) beklenen değere gelene kadar bekler. */
export async function expectPath(page: Page, pathname: string, query: Record<string, string> = {}) {
  await page.waitForURL(
    (u) => u.pathname === pathname && Object.entries(query).every(([k, v]) => u.searchParams.get(k) === v),
    { timeout: 30_000 },
  );
  await settled(page);
}

/** 404 sayfası (src/app/not-found.tsx). */
export async function expectNotFound(page: Page) {
  await expect(page.getByRole("heading", { name: "Sayfa bulunamadı" })).toBeVisible();
  await expect(page.getByText("Aradığınız sayfa yok ya da bu hesapta kullanıma açık değil.")).toBeVisible();
}

/** İzinsiz merkez kullanıcısının düştüğü adres: /merkez?yetki=yok */
export const expectNoPermission = (page: Page) => expectPath(page, "/merkez", { yetki: "yok" });

/** Sayfa başlığı (h1). */
export const pageHeading = (page: Page, name: string | RegExp) => page.getByRole("heading", { level: 1, name });
/** Kart başlığı (h2). */
export const cardHeading = (page: Page | Locator, name: string | RegExp) => page.getByRole("heading", { level: 2, name });

/**
 * Süzgeç çubuğundaki (FilterBar) açılır liste. Bugünkü panelde <label> <select>'i sarar; etiket metnine seçeneklerin
 * metni de eklendiği için getByLabel(exactLabel(...)) eşleşmez. Erişilebilir adı yalnız etiket metnidir ("Ay").
 */
export const filterSelect = (page: Page | Locator, label: string) => page.getByRole("combobox", { name: label, exact: true });

/** Bölüm sekmeleri (nav "Bölümler"). */
export const sectionTabs = (page: Page) => page.getByRole("navigation", { name: "Bölümler" });

/** Sayfalama (nav "Sayfalama"). */
export const pagination = (page: Page) => page.getByRole("navigation", { name: "Sayfalama" });

/** Başlık satırında verilen sütun adı bulunan tablo. */
export const tableWith = (scope: Page | Locator, column: string) => {
  // `has` iç seçicisi tablo öğesine göre aranır: kapsamdan değil, sayfa kökünden kurulmalı.
  const root = typeof (scope as Locator).page === "function" ? (scope as Locator).page() : (scope as Page);
  return scope.getByRole("table").filter({ has: root.getByRole("columnheader", { name: column, exact: true }) });
};

/** Tablodaki (başlık hariç) veri satırları; metin süzgeci isteğe bağlı. */
export const dataRows = (table: Locator, hasText?: string | RegExp) => {
  const rows = table.getByRole("row").filter({ has: table.page().getByRole("cell") });
  return hasText ? rows.filter({ hasText }) : rows;
};

/**
 * İstatistik kutusu: etiket ve değer ayrı paragraflarda durur; erişilebilir ad yoktur. Etiket + değer metnini
 * birlikte içeren en küçük öğe bulunur ("Tur sayısı" + "3"). Kutunun ipucu rakamla başlıyorsa ("0 eksik · …",
 * "01.12.2026 – …", "60 gün …") değer ipucuyla bitişik okunur ("00 eksik"); o zaman ipucunun başı `hint` ile verilir.
 */
export const statBox = (page: Page | Locator, label: string, value: string | number, hint?: string) =>
  page
    .getByText(new RegExp(`^\\s*${esc(label)}\\s*${esc(String(value))}${hint === undefined ? "(?!\\d)" : `\\s*${esc(hint)}`}`))
    .first();

/** Onay penceresi (Radix AlertDialog). */
export const confirmDialog = (page: Page) => page.getByRole("alertdialog");

/** Onay penceresini verilen düğmeyle onaylar. */
export async function confirmWith(page: Page, label: string) {
  const dlg = confirmDialog(page);
  await expect(dlg).toBeVisible();
  await dlg.getByRole("button", { name: label, exact: true }).click();
  await expect(dlg).toBeHidden();
}

/** Formun başarı kutusu (role=status) ya da hata kutusu (role=alert) metni. */
export const statusMsg = (scope: Page | Locator, text: string | RegExp) => scope.getByRole("status").filter({ hasText: text });
export const alertMsg = (scope: Page | Locator, text: string | RegExp) => scope.getByRole("alert").filter({ hasText: text });

/** Aranabilir seçim kutusu (SelectField searchable, role=combobox): yazar ve seçeneği seçer. */
export async function chooseOption(scope: Page | Locator, label: string, option: string | RegExp, typed?: string) {
  const page = typeof (scope as Locator).page === "function" ? (scope as Locator).page() : (scope as Page);
  const box = scope.getByRole("combobox", { name: label });
  await box.click();
  if (typed ?? (typeof option === "string" ? option : undefined)) await box.fill(typed ?? (option as string));
  await page.getByRole("listbox", { name: "Seçenekler" }).getByRole("option", { name: option }).first().click();
}

/** Takvimli tek tarih alanı (DateField): etiketle açılır, gün düğmesi uzun tarih adıyla seçilir. */
export async function pickDate(page: Page, label: string, iso: string) {
  await page.getByLabel(exactLabel(label)).click();
  const dlg = page.getByRole("dialog", { name: "Tarih seçin" });
  await goToMonth(dlg, iso);
  await dlg.getByRole("button", { name: dayButtonName(iso) }).click();
}

/** react-day-picker gün düğmesinin adı "4 Aralık 2026 Cuma" biçimini içerir. */
export const dayButtonName = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new RegExp(`(^|\\s)${d} ${monthName(m)} ${y}\\b`);
};

/** Takvimde iso'nun ayı görünene kadar ileri/geri gider. */
export async function goToMonth(calendar: Locator, iso: string) {
  const [y, m] = iso.split("-").map(Number);
  const caption = new RegExp(`${monthName(m)} ${y}`);
  for (let i = 0; i < 24; i++) {
    if (await calendar.getByText(caption).first().isVisible().catch(() => false)) return;
    const shown = await calendar.getByText(new RegExp(`(${(fx.TR_MONTHS as string[]).join("|")}) \\d{4}`)).first().innerText();
    const [mn, yy] = shown.trim().split(/\s+/);
    const cur = Number(yy) * 12 + (fx.TR_MONTHS as string[]).indexOf(mn);
    const want = y * 12 + (m - 1);
    await calendar.getByRole("button", { name: want > cur ? /next|sonraki/i : /previous|önceki/i }).click();
  }
}

// ------------------------------------------------------------------------------------------------ kabuk
/** Üst çubuktaki zil bağlantısı ("Bildirimler (N)"). */
export const bellLink = (page: Page) => page.getByRole("link", { name: /^Bildirimler( \(\d+\))?$/ }).first();
/** Zil rozetindeki sayı (yoksa 0). */
export async function bellCount(page: Page): Promise<number> {
  const name = (await bellLink(page).getAttribute("aria-label")) ?? (await bellLink(page).innerText());
  const m = name.match(/\((\d+)\)/);
  return m ? Number(m[1]) : 0;
}

// ------------------------------------------------------------------------------------------------ yönetici işlemleri
/** Ayrı bir tarayıcı bağlamında yönetici (test_admin) olarak iş yapar; testin kendi oturumuna dokunmaz. */
export async function asAdmin<T>(browser: Browser, fn: (page: Page) => Promise<T>): Promise<T> {
  const ctx = await browser.newContext({ locale: "tr-TR", timezoneId: "Europe/Istanbul" });
  const page = await ctx.newPage();
  try {
    await loginAs(page, "admin");
    return await fn(page);
  } finally {
    await ctx.close();
  }
}

/**
 * Müşteri ekranını (app_modules) açar/kapatır: Roller ve yetkiler › Müşteri ekranları. reseed() eski hâline döndürür.
 */
export async function setModule(browser: Browser, code: ModuleCode, enabled: boolean) {
  await asAdmin(browser, async (page) => {
    await page.goto("/merkez/yetkiler/musteri-ekranlari");
    const name = MODULES[code];
    const toggle = page.getByRole("switch", { name: new RegExp(`^${esc(name)} (aç|kapat)$`) });
    if ((await toggle.getAttribute("aria-checked")) !== String(enabled)) {
      await toggle.click();
      await expect(page.getByRole("switch", { name: `${name} ${enabled ? "kapat" : "aç"}` })).toBeVisible({ timeout: 20_000 });
    }
  });
}

/**
 * Bir rolün yetkilerini değiştirir (Roller ve yetkiler › Merkez/Müşteri rolleri › rol). reseed() eski hâline döndürür.
 * roleName: fx.roles.*.name (ör. "Kısıtlı Merkez (Test)", "Firma Yöneticisi").
 */
export async function setRolePerms(
  browser: Browser,
  opts: { scope: "staff" | "customer"; roleName: string; add?: PermCode[]; remove?: PermCode[] },
) {
  await asAdmin(browser, async (page) => {
    await page.goto(opts.scope === "staff" ? "/merkez/yetkiler/merkez-rolleri" : "/merkez/yetkiler/musteri-rolleri");
    await page.getByRole("link", { name: opts.roleName, exact: true }).first().click();
    for (const code of opts.add ?? []) await page.getByRole("checkbox", { name: PERMS[code] }).check();
    for (const code of opts.remove ?? []) await page.getByRole("checkbox", { name: PERMS[code] }).uncheck();
    await page.getByRole("button", { name: "Rolü kaydet" }).click();
    // sayfada başka bir status da var; kaydın bittiği kesin mesajla anlaşılır (bağlam erken kapanırsa kayıt yarıda kalır)
    await expect(page.getByRole("status").filter({ hasText: "Rol kaydedildi." })).toBeVisible({ timeout: 20_000 });
  });
}

// ------------------------------------------------------------------------------------------------ dosyalar
export type UploadFile = { name: string; mimeType: string; buffer: Buffer };

/** En küçük geçerli PDF (1 sayfa). */
export function pdfFile(name = "test.pdf"): UploadFile {
  const objs = [
    "<</Type/Catalog/Pages 2 0 R>>",
    "<</Type/Pages/Kids[3 0 R]/Count 1>>",
    "<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>",
  ];
  let body = "%PDF-1.4\n";
  const offsets: number[] = [];
  objs.forEach((o, i) => {
    offsets.push(body.length);
    body += `${i + 1} 0 obj${o}endobj\n`;
  });
  const xref = body.length;
  body += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  for (const off of offsets) body += `${String(off).padStart(10, "0")} 00000 n \n`;
  body += `trailer<</Size ${objs.length + 1}/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF\n`;
  return { name, mimeType: "application/pdf", buffer: Buffer.from(body, "latin1") };
}

/** 1×1 PNG. */
export function pngFile(name = "foto.png"): UploadFile {
  const b64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==";
  return { name, mimeType: "image/png", buffer: Buffer.from(b64, "base64") };
}

/**
 * Belirli boyutta (MB) dosya; boyut sınırı denetimleri için (içerik sıfır).
 * Not: Playwright setInputFiles bellek içi tamponu 50 MB'ta keser; daha büyüğü için dosyayı diske yazıp yolunu verin.
 */
export function sizedFile(mb: number, name = "buyuk.pdf", mimeType = "application/pdf"): UploadFile {
  return { name, mimeType, buffer: Buffer.alloc(Math.ceil(mb * 1024 * 1024)) };
}

/** Küçük .docx yer tutucusu (içerik denetlenmez; tür/ad için). */
export function docxFile(name = "form.docx"): UploadFile {
  return {
    name,
    mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    buffer: Buffer.from("PK\u0003\u0004test", "latin1"),
  };
}

// ------------------------------------------------------------------------------------------------ çıktı
/** PDF çıktısını oturumla ister ve temel özelliklerini doğrular; sayfa sayısını döner. */
export async function expectPdf(page: Page, url: string, opts: { filename?: string | RegExp; inline?: boolean } = {}) {
  const out = await fetchOutput(page.request, url);
  expect(out.status, `${url} durum kodu`).toBe(200);
  expect(out.contentType).toContain("application/pdf");
  if (opts.filename) {
    if (typeof opts.filename === "string") expect(out.filename).toBe(opts.filename);
    else expect(out.filename ?? "").toMatch(opts.filename);
  }
  const pages = await pdfPageCount(out.body!);
  expect(pages).toBeGreaterThan(0);
  return { ...out, pages };
}

/** Bağlantının href'ini (göreli) URL olarak döner. */
export async function hrefOf(link: Locator): Promise<URL> {
  const href = await link.getAttribute("href");
  expect(href, "bağlantının adresi").toBeTruthy();
  return new URL(href!, "http://x");
}

// ------------------------------------------------------------------------------------------------ yazdırma
/** window.print'i saya çevirir (sayfa yüklenmeden önce çağrılır). */
export async function stubPrint(page: Page) {
  await page.addInitScript(() => {
    (window as unknown as { __printCalls: number }).__printCalls = 0;
    window.print = () => {
      (window as unknown as { __printCalls: number }).__printCalls++;
    };
  });
}
export const printCalls = (page: Page) => page.evaluate(() => (window as unknown as { __printCalls?: number }).__printCalls ?? 0);
