/**
 * Portal / giriş / kabuk / API alanının yardımcıları. Yalnızca bu klasördeki spec dosyaları kullanır.
 * Eleman bulma burada da yalnızca erişilebilir yollarla (getByRole / getByLabel / getByText / getByPlaceholder).
 *
 * Veritabanı yardımcıları (`sql`, `setModule`, ...) yalnızca "hazırlık" adımları içindir: senaryonun ön koşulunu
 * (modül kapalı, izin eklendi, hesap kısıtlandı) kurar. İki hedef (Next.js / Expo web) aynı test veritabanını
 * kullandığı için hedeften bağımsızdır. Doğrulama her zaman arayüzden ya da HTTP yanıtından yapılır.
 */
import path from "node:path";
import { pathToFileURL } from "node:url";
import { test, expect, fx, loginAs, E2E_DIR, type UserKey, exactLabel, settled } from "../../lib/harness";
import type { Browser, BrowserContext, BrowserContextOptions, Locator, Page, Request } from "@playwright/test";

// ------------------------------------------------------------------------------------------------ veritabanı
type Row = Record<string, unknown>;

/** Test veritabanında tek sorgu çalıştırır (lib/db.mjs; lib/env.mjs canlı veritabanını reddeder). */
export async function sql<T extends Row = Row>(text: string, params: unknown[] = []): Promise<T[]> {
  const db = await import(pathToFileURL(path.join(E2E_DIR, "lib", "db.mjs")).href);
  return (await db.query(text, params)) as T[];
}

/**
 * Seed kayıtlarının Storage dosyalarını yeniden yükler (seed/files.mjs, upsert). reseed() dosyalara dokunmaz;
 * önceki bir spec bir belgeyi / cari kaydı sildiyse satır geri gelir ama dosyası Storage'da kalmaz
 * (ör. finans SZL-5 dört sözleşmeyi siler). Dosya indirme sözleşmesini sınayan testlerin hazırlık adımıdır.
 */
export async function restoreSeedFiles() {
  const files = await import(pathToFileURL(path.join(E2E_DIR, "seed", "files.mjs")).href);
  await files.uploadSeedFiles(undefined, { log: () => {} });
}

/** Müşteri modülünü açar / kapatır (Merkez → Müşteri ekranları ayarıyla aynı sütun). */
export async function setModule(code: string, enabled: boolean) {
  await sql("update public.app_modules set enabled = $2 where code = $1", [code, enabled]);
}

/** Merkez kullanıcısına kişiye özel izin (allowed=null → istisnayı sil). */
export async function setStaffOverride(user: UserKey, permission: string, allowed: boolean | null) {
  const uid = fx.users[user].id;
  await sql("delete from public.staff_permission_overrides where user_id = $1 and permission_code = $2", [uid, permission]);
  if (allowed !== null) {
    await sql("insert into public.staff_permission_overrides (user_id, permission_code, is_allowed) values ($1, $2, $3)", [uid, permission, allowed]);
  }
}

/** Seed'in açtığı özel role izin ekler / kaldırır. */
export async function setRolePermission(roleId: string, permission: string, present: boolean) {
  await sql("delete from public.role_permissions where role_id = $1 and permission_code = $2", [roleId, permission]);
  if (present) await sql("insert into public.role_permissions (role_id, permission_code) values ($1, $2)", [roleId, permission]);
}

export async function setProfileFlags(user: UserKey, flags: { is_active?: boolean; must_change_password?: boolean }) {
  const uid = fx.users[user].id;
  if (flags.is_active !== undefined) await sql("update public.profiles set is_active = $2 where id = $1", [uid, flags.is_active]);
  if (flags.must_change_password !== undefined) {
    await sql("update public.profiles set must_change_password = $2 where id = $1", [uid, flags.must_change_password]);
  }
}

/** Web sitesi iletişim formundan gelmiş gibi "yeni" talep ekler (Süper Yönetici sayacı). İşaret: full_name. */
export const CONTACT_MARK = "E2E Bildirim Testi";
export async function addContactMessages(n: number) {
  await sql(
    `insert into public.contact_messages (full_name, email, topic, message, status)
     select $1, 'e2e@example.com', 'destek', 'Otomatik test mesajı ' || g, 'yeni' from generate_series(1, $2::int) g`,
    [CONTACT_MARK, n],
  );
}
export async function removeContactMessages() {
  await sql("delete from public.contact_messages where full_name = $1", [CONTACT_MARK]);
}

// ------------------------------------------------------------------------------------------------ seed eki
/**
 * fixtures.mjs'te OLMAYAN seed değerleri (seed/seed.sql'den birebir). fixtures.mjs'e taşınmalı; o zamana kadar
 * tek yer burası. Kimlikler fx.id ile, adlar seed.sql'deki gibi.
 */
export const seedX = {
  /** documents (seed.sql bölüm 6): n → id("50", n) */
  documents: {
    ahmetSozlesme: { id: fx.id("50", 1), project: "alfa", fileName: "is-sozlesmesi.pdf" },
    mehmetGizliSavunma: { id: fx.id("50", 21), project: "alfa", customerVisible: false },
    deltaSozlesme: { id: fx.id("50", 23), project: "delta", fileName: "is-sozlesmesi.pdf" },
    alfaBordroXlsx: { id: fx.id("50", 26), project: "alfa", fileName: "bordro.xlsx" },
  },
  /** work_task_files (seed.sql bölüm 12); hepsi Ahmet'in görevlerinde */
  taskFiles: {
    kameraPlani: { id: fx.id("61", 1), task: "bekleyen", fileName: "kamera-plani.pdf", stage: "Atamada eklendi" },
    bariyer: { id: fx.id("61", 2), task: "sorunlu", fileName: "bariyer.png", stage: "Sorun bildirirken" },
    defter: { id: fx.id("61", 3), task: "onayBekleyen", fileName: "defter.png", stage: "İş bitince" },
  },
  /** payroll_lines: a1..3 Alfa'nın bu ayki TASLAK döneminde (müşteri göremez) */
  payrollLines: { ahmetBuAy: fx.id("a1", 3) },
  /** firm_ledger_entries: Anadolu'nun dosyalı ilk faturası */
  firmLedgerFile: { id: fx.id("b2", 1), org: "anadolu", fileName: "fatura.pdf" },
  /** patrol_points kind='tur' adı (her iki projede aynı) */
  patrolTourLabelName: "Devriye başlat / bitir",
  /** Alfa'nın açık turu (tur 3, Ahmet): seed anında yalnız "B Blok otopark" okutulmuş */
  alfaOpenTour: { person: "ahmet" as keyof typeof fx.personnel, scanned: ["B Blok otopark"] },
  /** visitor_logs (seed.sql bölüm 11), Alfa */
  visitors: {
    ownRecent: { name: "Hakan Yurt", destination: "A Blok Daire 1" }, // Ahmet girdi, 10 dk önce → silinebilir
    ownOld: { name: "Seda Oral", destination: "D Blok Daire 4" }, // Ahmet girdi, 31 dk önce → silinemez
    pendingByCustomer: { name: "Gül Aksu", destination: "B Blok Daire 5" }, // müşteri girdi, onay bekliyor (120 dk)
    cargoWaiting: { destination: "A Blok Daire 3", courier: "Yurtiçi Kargo", packages: 2 },
  },
};

/** Bugün projede aktif görevli personel (devriye PIN'inden sonra listelenen), ada göre. */
export function onDuty(project: string): { id: string; fullName: string }[] {
  return Object.values(fx.personnel as Record<string, any>)
    .filter((p) => p.project === project && p.status === "active" && !p.futureStartDays)
    .map((p) => ({ id: p.id as string, fullName: p.fullName as string }))
    .sort((a, b) => a.fullName.localeCompare(b.fullName, "tr"));
}

/** Ahmet'in görevleri (test_personel). */
export const ahmetTasks = () => Object.values(fx.tasks as Record<string, any>).filter((t) => t.personnel === "ahmet");

/**
 * İş Planlama rozeti / task_alerts: RLS ile görünen "sorun" + "personel bitirdi" görevleri
 * (+ merkez kullanıcısına atanmış, yanıt bekleyen merkez görevleri).
 */
export function taskAlerts(user: "admin" | "kisitli" | "musteri"): number {
  const all = Object.values(fx.tasks as Record<string, any>);
  const watch = all.filter((t) => t.status === "issue" || (t.status === "accepted" && t.finished));
  if (user === "musteri") return watch.filter((t) => fx.users.musteri.projects.includes(t.project)).length;
  // merkez: admin her şeyi, kısıtlı (tasks.read) da tüm görevleri görür (fx.visible.kisitli.work_tasks)
  return watch.length + all.filter((t) => t.assignee === user && t.status === "pending").length;
}

export type Counts = {
  unread_threads: number; upcoming_contracts: number; new_documents: number; contact_messages: number;
  task_alerts: number; expiry_alerts: number; total: number;
};

/** /api/notifications/count'un seed sonrası beklenen değeri. */
export function expectedCounts(user: "admin" | "musteri" | "musteriDar"): Counts {
  const rpc = fx.notificationRpc[user];
  const yeni = Object.values(fx.contactMessages as Record<string, any>).filter((c) => c.status === "yeni").length;
  const c =
    user === "admin"
      ? {
          unread_threads: rpc.unread_threads,
          upcoming_contracts: rpc.upcoming_contracts, // merkezde her zaman
          new_documents: 0,
          contact_messages: yeni,
          task_alerts: taskAlerts("admin"),
          expiry_alerts: fx.expiryAlerts.all.length - fx.expiryAlerts.dismissedByAdmin.length,
        }
      : {
          unread_threads: rpc.unread_threads,
          upcoming_contracts: 0, // müşteride yalnız yaklasan_sozlesme modülü açıksa (seed: kapalı)
          new_documents: rpc.new_documents,
          contact_messages: 0,
          task_alerts: user === "musteri" ? taskAlerts("musteri") : 0, // dar müşteride tasks.read yok
          expiry_alerts: 0,
        };
  return { ...c, total: Object.values(c).reduce((a, b) => a + b, 0) };
}

// ------------------------------------------------------------------------------------------------ oturum
/** Proje ayarlarındaki bağlam seçenekleri (baseURL, dil, saat dilimi, cihaz) + ekler. */
export function contextOptions(extra: BrowserContextOptions = {}): BrowserContextOptions {
  const u = test.info().project.use as BrowserContextOptions;
  return {
    baseURL: u.baseURL, locale: u.locale, timezoneId: u.timezoneId, viewport: u.viewport, userAgent: u.userAgent,
    deviceScaleFactor: u.deviceScaleFactor, isMobile: u.isMobile, hasTouch: u.hasTouch, ...extra,
  };
}

/** Ayrı bir "cihaz" (tarayıcı bağlamı); verilen kullanıcıyla giriş yapılmış. */
export async function deviceAs(browser: Browser, user: UserKey, extra: BrowserContextOptions = {}) {
  const context = await browser.newContext(contextOptions(extra));
  const page = await context.newPage();
  await loginAs(page, user);
  return { context, page };
}

/** Oturumu kullanıcı adı + parola ile açar (parolası değiştirilmiş kullanıcı için). Yönlendirmeyi bekler. */
export async function loginWith(page: Page, username: string, password: string, homePath: string) {
  await page.goto("/giris");
  await page.getByLabel("Kullanıcı adı").fill(username);
  await page.getByLabel(exactLabel("Parola")).fill(password);
  await page.getByRole("button", { name: "Giriş yap" }).click();
  await page.waitForURL((url) => url.pathname === homePath, { timeout: 30_000 });
}

// ------------------------------------------------------------------------------------------------ adres
/** Adres yolu (ve istenirse sorgu dizesi) beklenen değere gelene kadar bekler. */
export async function expectPath(page: Page, pathname: string, search?: string) {
  await expect(page).toHaveURL((u) => u.pathname === pathname && (search === undefined || u.search === search), { timeout: 20_000 });
  await settled(page);
}

/** Korumalı bir adrese gidip yönlendirmenin sonunu doğrular. */
export async function expectRedirect(page: Page, from: string, pathname: string, search?: string) {
  await page.goto(from);
  await expectPath(page, pathname, search);
}

// ------------------------------------------------------------------------------------------------ kabuk
/** Panel kabuğundaki ana menü (görünür olan: masaüstünde yan menü, mobilde açık çekmece). */
export const mainMenu = (page: Page) => page.getByRole("navigation", { name: "Ana menü" });
export const menuLinks = (page: Page) => mainMenu(page).getByRole("link");
/** Mobil alt sekme çubuğu (kaynak: nav aria-label "Hızlı erişim"). */
export const quickBar = (page: Page) => page.getByRole("navigation", { name: "Hızlı erişim" });
/** Personel portalının alt sekme çubuğu. */
export const portalTabs = (page: Page) => page.getByRole("navigation", { name: "Personel menüsü" });

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** Menü öğesi metni: etiket + (varsa) rozet. Rozetsiz öğe tam eşleşir. */
export const item = (label: string, badge?: number) =>
  badge ? new RegExp(`^${esc(label)}\\s*${badge > 99 ? "99\\+" : badge}$`) : new RegExp(`^${esc(label)}$`);

/** Menüde tam olarak bu öğeler, bu sırayla. */
export async function expectMenu(page: Page, expected: (string | RegExp)[]) {
  await expect(menuLinks(page)).toHaveText(expected.map((e) => (typeof e === "string" ? item(e) : e)));
}

/** Sekme görünürlüğünü taklit eder (document.visibilityState + visibilitychange). RN-web AppState de bunu dinler. */
export async function setVisibility(page: Page, state: "visible" | "hidden") {
  await page.evaluate((s) => {
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => s });
    Object.defineProperty(document, "hidden", { configurable: true, get: () => s === "hidden" });
    document.dispatchEvent(new Event("visibilitychange"));
  }, state);
}

/** Sayfanın yaptığı istekleri kaydeder. */
export function recordRequests(page: Page, pred: (r: Request) => boolean) {
  const seen: { url: string; method: string; at: number }[] = [];
  const on = (r: Request) => {
    if (pred(r)) seen.push({ url: r.url(), method: r.method(), at: Date.now() });
  };
  page.on("request", on);
  return { seen, stop: () => page.off("request", on) };
}
/** Uygulamanın kendi sunucusuna giden veri değiştiren (GET dışı) istekler: server action / API çağrısı. */
export const writes = (page: Page) => {
  const origin = new URL(String(contextOptions().baseURL)).origin;
  return recordRequests(page, (r) => r.method() !== "GET" && r.url().startsWith(origin));
};
export const countPolls = (page: Page) => recordRequests(page, (r) => /\/notifications\/count/.test(r.url()));

/**
 * Kısa süre görünüp kaybolan metin (ör. kart başka gruba taşınınca silinen başarı mesajı). Bekleme, tetikleyiciden
 * ÖNCE başlatılır; locator.waitFor her karede denetler, böylece kısa süreli metin de yakalanır.
 */
export function watchFor(locator: Locator, timeout = 15_000) {
  return locator.waitFor({ state: "attached", timeout });
}

// ------------------------------------------------------------------------------------------------ portal
/** Görevlerim'de bir görev kartı (article, başlığı görev adı). */
export const taskCard = (scope: Page | Locator, title: string) => {
  // `has` iç seçicisi kartın İÇİNDE aranır: kapsam bir bölüm (Locator) olsa bile sayfa kökünden kurulmalı,
  // yoksa "bölüm >> başlık" kartın içinde aranır ve hiçbir şey bulunmaz
  const root = typeof (scope as Locator).page === "function" ? (scope as Locator).page() : (scope as Page);
  return scope.getByRole("article").filter({ has: root.getByRole("heading", { name: title, exact: true }) });
};
/** Görevlerim grubu (section aria-label = grup adı). */
export const taskGroup = (page: Page, title: string) => page.getByRole("main").getByRole("region", { name: title, exact: true });

/** Ziyaretçi defteri bölümü. */
export const deskSection = (page: Page, title: string) => page.getByRole("region", { name: title, exact: true });

/** 1x1 JPEG (görev fotoğrafı yükleme). */
export const TINY_JPEG = Buffer.from(
  "/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=",
  "base64",
);

// ------------------------------------------------------------------------------------------------ devriye
/** GPS'li "telefon" bağlamı (konum izni verilmiş). */
export async function phoneContext(browser: Browser, coords?: { latitude: number; longitude: number }): Promise<BrowserContext> {
  return browser.newContext(
    contextOptions(
      coords
        ? { geolocation: { ...coords, accuracy: 8 }, permissions: ["geolocation"], viewport: { width: 390, height: 844 } }
        : { viewport: { width: 390, height: 844 } },
    ),
  );
}
/** Seed'deki koordinatlar (patrol_points.lat/lng). */
export const COORDS = {
  deltaGate: { latitude: 41.0431, longitude: 29.0062 },
  alfaGate: { latitude: 40.99231, longitude: 29.12445 },
};
export const pinField = (page: Page) => page.getByLabel("Proje PIN kodu");

// ------------------------------------------------------------------------------------------------ dosya üretimi
/** Bellekte .xlsx üretir (exceljs kökteki node_modules'tan; içe aktarma API testleri için). */
export async function makeXlsx(rows: (string | number)[][]): Promise<Buffer> {
  const mod = await import(path.join(E2E_DIR, "..", "node_modules", "exceljs", "excel.js"));
  const ExcelJS = mod.default ?? mod;
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Sayfa1");
  for (const r of rows) ws.addRow(r);
  return Buffer.from(await wb.xlsx.writeBuffer());
}
