/**
 * Ortak test altyapısı. Senaryolar YALNIZCA buradaki yardımcıları ve erişilebilir seçicileri kullanır
 * (getByRole / getByLabel / getByText), böylece aynı dosya eski (Next.js) ve yeni (Expo web) panelde koşar.
 * Sınıf adı, CSS seçicisi, data-* özniteliği, HTML etiket adı KULLANILMAZ.
 */
import { test as base, expect, type Page, type Locator, type APIRequestContext } from "@playwright/test";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as fx from "./fixtures.mjs";

export const E2E_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export { expect, fx };
export type UserKey = keyof typeof fx.users;

/** Veritabanını seed'deki hâline döndürür (Storage dosyalarına dokunmaz; onlar koşu başında yüklenir). */
export function reseed() {
  // Uzak test veritabanında seed ara sıra "statement timeout" / "deadlock" / ağ hatasıyla düşer (işlem geri alınır);
  // iki kez daha denenir. Başka hatalar hemen bildirilir.
  for (let attempt = 1; ; attempt++) {
    try {
      execFileSync("node", ["scripts/seed.mjs", "--no-files", "--quiet"], { cwd: E2E_DIR, stdio: "pipe" });
      return;
    } catch (e) {
      const out = `${(e as { stderr?: Buffer }).stderr ?? ""}${(e as { stdout?: Buffer }).stdout ?? ""}`;
      if (attempt >= 3 || !/statement timeout|deadlock|fetch failed|ECONNRESET|ETIMEDOUT/i.test(out)) throw e;
    }
  }
}

/**
 * Her spec dosyasının başında çağrılır: dosya temiz veriyle başlar.
 * Bir dosyadaki testler veri değiştirebilir; sıra bağımlılığı varsa testin başlığında belirtilmeli.
 */
export function freshData() {
  // workers=1: dosyadaki testler sırayla koşar. "serial" kullanılmaz: bir test kırılınca kalanlar yine koşsun
  // (kırılmadan sonra işçi yeniden başlar ve veri yeniden yüklenir).
  base.beforeAll(() => reseed());
}

/**
 * Etiketle tam eşleşme. Zorunlu alanların etiketinde ekran okuyucudan gizli bir "*" vardır ("Parola*");
 * getByLabel(..., { exact: true }) bunu kaçırır. Bu desen "Parola" ve "Parola*" ikisini de tutar.
 */
export function exactLabel(text: string): RegExp {
  return new RegExp(`^\\s*${text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\*?\\s*$`);
}

/** Giriş formunu doldurup gönderir (yönlendirmeyi beklemez). */
export async function submitLogin(page: Page, username: string, password: string) {
  await page.goto("/giris");
  await page.getByLabel(exactLabel("Kullanıcı adı")).fill(username);
  await page.getByLabel(exactLabel("Parola")).fill(password);
  await page.getByRole("button", { name: "Giriş yap" }).click();
}

/** Koşu boyunca kullanıcı başına giriş çerezleri (reseed sabit hesapların oturumlarını silmez). */
const sessionCache = new Map<string, Awaited<ReturnType<import("@playwright/test").BrowserContext["cookies"]>>>();

/**
 * Verilen test kullanıcısıyla giriş yapar ve ana sayfasının açıldığını doğrular.
 * Önce bu koşuda alınmış oturumu dener (formu doldurmak her testte saniyeler alıyor); oturum geçersizse
 * (çıkış, parola değişimi, kısıtlama) formla girer. Giriş akışının kendisi giriş testlerinde submitLogin ile sınanır.
 */
export async function loginAs(page: Page, key: UserKey) {
  const u = fx.users[key];
  const homePath = u.home ? String(u.home).split("?")[0] : null;
  const cached = sessionCache.get(key);
  if (cached && homePath && !("mustChangePassword" in u && u.mustChangePassword)) {
    await page.context().clearCookies();
    await page.context().addCookies(cached);
    // Oturum gerçekten geçerli mi: sunucuya sor. (Yeni panel tek sayfa uygulama; /panel gibi adresler oturum
    // düşmüş olsa da 200 döner, adres kontrolü yetmez.) Oturumsuz istekte loader "/"e yönlendirir.
    const r = await page.request.get("/api/v1/veri/kabuk");
    const body = (await r.json().catch(() => null)) as { veri?: unknown; yonlendir?: string } | null;
    const valid = r.ok() && !!body && (body.veri !== undefined || (!!body.yonlendir && body.yonlendir !== "/"));
    if (valid) {
      await page.goto(String(u.home));
      if (new URL(page.url()).pathname === homePath) {
        sessionCache.set(key, await page.context().cookies()); // yenilenmiş jetonları sakla
        return;
      }
    }
    sessionCache.delete(key);
  }
  await submitLogin(page, u.username, u.password);
  if (homePath) {
    await page.waitForURL((url) => url.pathname === homePath, { timeout: 30_000 });
    sessionCache.set(key, await page.context().cookies());
  }
}

export async function logout(page: Page) {
  await page.context().clearCookies();
}

/**
 * Tablo satırlarının görünen metni (başlık satırı hariç). Yeni panel tabloları role="table"/"row"/"cell" ile işaretler.
 * Hücreler " | " ile birleştirilir, boşluklar sadeleştirilir.
 */
export async function tableRows(scope: Page | Locator, opts: { name?: string | RegExp } = {}): Promise<string[]> {
  const table = opts.name ? scope.getByRole("table", { name: opts.name }) : scope.getByRole("table").first();
  const rows = table.getByRole("row");
  const n = await rows.count();
  const out: string[] = [];
  for (let i = 0; i < n; i++) {
    const row = rows.nth(i);
    if ((await row.getByRole("columnheader").count()) > 0) continue;
    const cells = row.getByRole("cell");
    const c = await cells.count();
    const parts: string[] = [];
    for (let j = 0; j < c; j++) parts.push(((await cells.nth(j).innerText()) || "").replace(/\s+/g, " ").trim());
    out.push(parts.join(" | "));
  }
  return out;
}

/** Bir indirme/çıktı adresini oturumlu olarak ister; durum, içerik türü ve dosya adını döner. */
export async function fetchOutput(request: APIRequestContext, url: string) {
  const res = await request.get(url, { maxRedirects: 0 });
  const headers = res.headers();
  const disp = headers["content-disposition"] ?? "";
  const m = disp.match(/filename\*=UTF-8''([^;]+)|filename="?([^";]+)"?/i);
  const filename = m ? decodeURIComponent(m[1] ?? m[2]) : null;
  return { status: res.status(), contentType: headers["content-type"] ?? "", filename, location: headers["location"] ?? null, body: res.status() === 200 ? await res.body() : null };
}

/** PDF sayfa sayısı (pdf-lib kökteki node_modules'tan). */
export async function pdfPageCount(buf: Buffer): Promise<number> {
  const { PDFDocument } = await import(path.join(E2E_DIR, "..", "node_modules", "pdf-lib", "cjs", "index.js"));
  const doc = await PDFDocument.load(buf);
  return doc.getPageCount();
}

/**
 * Ekran verisi yerleşene kadar bekler: iki panelde de yükleme iskeleti role="status" + "Yükleniyor" adını taşır.
 * Eski panelde adres veri gelince değişir; yeni panelde (tek sayfa uygulama) adres önce değişir, veri sonra gelir.
 * Anlık okuyan yardımcılar (tableRows, sayaçlar) bundan sonra çağrılmalı. İskelet hiç yoksa hemen döner.
 */
export async function settled(page: Page, timeout = 20_000) {
  // React'in yeni adresi işleyip iskeleti çizmesi için iki kare beklenir
  await page.evaluate(() => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())))).catch(() => {});
  await expect(page.getByRole("status", { name: "Yükleniyor" })).toHaveCount(0, { timeout }).catch(() => {});
}

/** page.goto sonrası ekran verisi yerleşene kadar bekler (bkz. settled). */
export const test = base.extend({
  page: async ({ page }, use) => {
    const goto = page.goto.bind(page);
    page.goto = (async (url: string, opts?: Parameters<Page["goto"]>[1]) => {
      const res = await goto(url, opts);
      await settled(page);
      return res;
    }) as Page["goto"];
    await use(page);
  },
});
