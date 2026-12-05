/**
 * Merkez alanı yardımcıları. Yalnızca erişilebilir seçiciler (getByRole / getByLabel / getByText / getByPlaceholder).
 */
import type { Locator, Page } from "@playwright/test";
import { expect, fx, loginAs, logout, submitLogin, type UserKey, settled } from "../../lib/harness";

export const YETKI_YOK = "Bu bölüme erişim yetkiniz bulunmuyor.";
export const NOT_FOUND = "Sayfa bulunamadı";

/** RegExp içinde düz metin. */
export const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Alan etiketi eşleyicisi. Bugünkü panelde etiket metni zorunlu alanlarda "*" içerir ve filtre çubuğunda <label>
 * açılır listenin seçeneklerini de kapsar ("DurumTümüAktif…"). Bu desen ikisini de, yeni paneldeki düz
 * aria-label'ı da eşler; "Ad" ile "Adres" / "Ad soyad" karışmaz (etiketten sonra boşluk ya da küçük harf gelmez).
 */
export const L = (label: string) => new RegExp(`^${esc(label)}(?:\\s*\\*)?(?![ a-zçğıöşü0-9])`);

/** Etiketle form/filtre alanı. */
export const field = (scope: Page | Locator, label: string) => scope.getByLabel(L(label));

/** "Projeler (3)" gibi sayaçlı sekme adı: bugünkü panel sayıyı ayrı rozet çizer ("Projeler 3"). */
export const counted = (label: string, n: number) => new RegExp(`^${esc(label)}\\s*\\(?${n}\\)?$`);

/** Sayfa sekme çubuğu (bugün: <nav aria-label="Bölümler"> içinde bağlantılar). */
export const tabBar = (page: Page) => page.getByRole("navigation", { name: "Bölümler" });
export const tab = (page: Page, name: string | RegExp) =>
  tabBar(page).getByRole("link", { name: typeof name === "string" ? new RegExp(`^${esc(name)}(\\s*\\(?\\d+\\)?)?$`) : name });

/** Sol ana menü. */
export const mainMenu = (page: Page) => page.getByRole("navigation", { name: "Ana menü" });

/** Kullanıcıyı değiştirir (çerezleri siler, yeniden girer). */
export async function switchUser(page: Page, key: UserKey) {
  await logout(page);
  await loginAs(page, key);
}

/** Adres açılınca merkez ana sayfasına "yetki yok" uyarısıyla dönülmeli. */
export async function expectNoAccess(page: Page, url: string) {
  await page.goto(url);
  await page.waitForURL((u) => u.pathname === "/merkez" && u.searchParams.get("yetki") === "yok");
  await expect(page.getByText(YETKI_YOK)).toBeVisible();
}

/** 404 sayfası. (Durum kodu yerine ekran: yükleme iskeleti olan sayfalarda yanıt akışla 200 döner.) */
export async function expectNotFound(page: Page, url: string) {
  await page.goto(url);
  await expect(page.getByRole("heading", { name: NOT_FOUND })).toBeVisible();
}

/** Filtre çubuğunu doldurur ve “Filtrele”ye basar. selects: etiket → seçenek metni; texts: etiket → yazı. */
export async function applyFilters(page: Page, f: { selects?: Record<string, string>; texts?: Record<string, string> }) {
  for (const [label, option] of Object.entries(f.selects ?? {})) await field(page, label).selectOption({ label: option });
  for (const [label, text] of Object.entries(f.texts ?? {})) await field(page, label).fill(text);
  const before = page.url();
  await page.getByRole("button", { name: "Filtrele" }).click();
  await page.waitForURL((u) => u.href !== before, { timeout: 5_000 }).catch(() => {}); // aynı süzgeçte adres değişmez
  await page.waitForLoadState("networkidle");
  await settled(page);
}

/**
 * Sayfalar akışla gelir (loading.tsx iskeleti önce görünür, içerik sonra yerleşir). Anlık okuyan tableRows'tan
 * önce tablonun başlık satırı beklenir.
 */
export async function tableReady(page: Page) {
  await expect(page.getByRole("table").first().getByRole("columnheader").first()).toBeVisible();
}

/** Seçili seçeneğin metni (açılır liste). */
export async function selectedLabel(select: Locator) {
  return select.evaluate((el) => (el as HTMLSelectElement).selectedOptions[0]?.textContent?.trim() ?? "");
}

/**
 * İstatistik kutusunun sayısı: etiket ile değer aynı kutuda art arda yazılı ("Toplam Müşteri" "3").
 * Kutunun erişilebilir bir adı olmadığı için metinle bulunur: etiket + sayı (+ ipucu) içeren en küçük öğe.
 */
export async function statValue(page: Page, label: string, hint?: string): Promise<number> {
  const re = new RegExp(`^\\s*${esc(label)}\\s*(\\d+)\\s*${hint ? esc(hint) : ""}\\s*$`);
  const el = page.getByRole("main").getByText(re);
  await expect(el).toBeVisible();
  const text = (await el.textContent()) ?? "";
  const m = text.replace(/\s+/g, " ").match(re);
  return Number(m?.[1]);
}

// ------------------------------------------------------------------------------------------------ yetkiler
/**
 * Yetki kodu → `permissions` tablosundaki açıklama (arayüzde görünen metin) ve modül etiketi (PERMISSION_GROUPS).
 * Kaynak: supabase/migrations (foundation + role_management). Fixtures'ta yok.
 */
export const PERM = {
  "organizations.read": { text: "Firmaları görüntüle", group: "Yönetim" },
  "organizations.manage": { text: "Firma oluştur / düzenle / askıya al", group: "Yönetim" },
  "users.read": { text: "Kullanıcıları görüntüle", group: "Yönetim" },
  "users.manage": { text: "Kullanıcı oluştur / yetkilendir / kısıtla", group: "Yönetim" },
  "access.manage": { text: "Müşteri panelindeki ekranları aç / kapat; rol tanımlarını görüntüle", group: "Yönetim" },
  "audit.read": { text: "İşlem geçmişini görüntüle", group: "Yönetim" },
  "projects.read": { text: "Proje bilgilerini görüntüle", group: "Projeler" },
  "projects.manage": { text: "Proje oluştur / düzenle", group: "Projeler" },
  "personnel.read": { text: "Proje personel listesini görüntüle", group: "Personel ve izin" },
  "personnel.manage": { text: "Personel kayıtlarını yönet", group: "Personel ve izin" },
  "personnel.sensitive.read": { text: "TC kimlik, IBAN gibi hassas bilgileri gör", group: "Personel ve izin" },
  "personnel.accounts": { text: "Personel hesaplarını aç, parolasını sıfırla, kapat", group: "Personel ve izin" },
  "leaves.manage": { text: "İzin kayıtlarını yönet", group: "Personel ve izin" },
  "documents.manage": { text: "Belge yükle / sil / görünürlüğünü ayarla", group: "Belgeler" },
  "messages.use": { text: "Merkez ile yazış", group: "Mesajlar" },
  "messages.manage": { text: "Tüm yazışmaları yönet (merkez)", group: "Mesajlar" },
  "finance.manage": { text: "Fatura / ödeme kayıtlarını yönet", group: "Finans ve cari hesap" },
  "ledger.read": { text: "Cari hesap ekstresini görüntüle", group: "Finans ve cari hesap" },
  "invoices.read": { text: "Aylık faturaları görüntüle / indir", group: "Finans ve cari hesap" },
  "payments.read": { text: "Ödemeleri görüntüle", group: "Finans ve cari hesap" },
} as const;
export type PermCode = keyof typeof PERM;
export type OverrideMode = "allow" | "deny" | "default";

/** Kişiye özel yetkiler sekmesindeki bir yetkinin satırı (grubu kapalıysa açar). */
export async function permRow(page: Page, perm: PermCode): Promise<Locator> {
  const row = page.getByRole("main").getByRole("listitem").filter({ hasText: PERM[perm].text });
  const group = page.getByRole("main").getByText(new RegExp(`^${esc(PERM[perm].group)}\\d*$`));
  // sayfa akışla gelir (yükleme iskeleti): grup başlığı görünmeden satırın açık/kapalı durumuna bakılmaz
  await expect(group).toBeVisible();
  if (!(await row.isVisible())) await group.click();
  await expect(row).toBeVisible();
  return row;
}

/**
 * Yetki satırında bir düğmeye ("Rol (var|yok)" / "İzin ver" / "Engelle") basar, kaydın sayfaya yansımasını bekler
 * ve satırı (gerekirse grubu yeniden açarak) döner. Grup yalnızca içinde kişiye özel ayar varsa açık gelir
 * (details open); son istisna kaldırılınca sayfa yenilenip grup kapanır. Bu yüzden düğmenin yeni durumu gizli
 * öğeler dahil aranır.
 */
export async function clickOverride(page: Page, perm: PermCode, name: string | RegExp): Promise<Locator> {
  const row = await permRow(page, perm);
  await row.getByRole("button", { name }).click();
  const anyRow = page.getByRole("main").getByRole("listitem", { includeHidden: true }).filter({ hasText: PERM[perm].text });
  await expect(anyRow.getByRole("button", { name, pressed: true, includeHidden: true })).toHaveCount(1);
  return permRow(page, perm);
}

/**
 * Süper yönetici oturumunda: bir merkez kullanıcısına kişiye özel izin verir / engeller / istisnayı kaldırır.
 * (/merkez/kullanicilar/{id}/yetkiler ekranı üzerinden.)
 */
export async function setStaffOverride(page: Page, userId: string, perm: PermCode, mode: OverrideMode) {
  await page.goto(`/merkez/kullanicilar/${userId}/yetkiler`);
  const name = mode === "allow" ? "İzin ver" : mode === "deny" ? "Engelle" : /^Rol \((var|yok)\)$/;
  const row = await clickOverride(page, perm, name);
  await expect(row.getByRole("button", { name, pressed: true })).toBeVisible();
}

/**
 * Bir test kullanıcısına (çoğunlukla `kisitli`) yönetici oturumuyla kişiye özel yetkiler tanımlar, sonra o
 * kullanıcıyla girer. İstisnalar dosyanın başındaki reseed ile temizlenir.
 */
export async function loginWithOverrides(page: Page, key: UserKey, overrides: Partial<Record<PermCode, OverrideMode>>) {
  await switchUser(page, "admin");
  for (const [perm, mode] of Object.entries(overrides)) await setStaffOverride(page, fx.users[key].id, perm as PermCode, mode!);
  await switchUser(page, key);
}

// ------------------------------------------------------------------------------------------------ hesaplar
/** Süper yönetici oturumunda merkez hesabı açar (Kullanıcılar › Merkez personeli ekle); kullanıcı adını döner. */
export async function createStaffAccount(page: Page, o: { fullName: string; username: string; role: string; password: string }) {
  await page.goto("/merkez/kullanicilar/merkez-ekle");
  await field(page, "Ad soyad").fill(o.fullName);
  await field(page, "Kullanıcı adı").fill(o.username);
  await field(page, "Başlangıç rolü (şablon)").selectOption({ label: o.role });
  await field(page, "Parola").fill(o.password);
  await page.getByRole("button", { name: "Merkez kullanıcısını oluştur" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Hesap oluşturuldu." })).toBeVisible();
  return o.username;
}

/** fixtures dışı (testte açılmış) bir hesapla giriş. */
export async function loginRaw(page: Page, username: string, password: string) {
  await logout(page);
  await submitLogin(page, username, password);
}

/** Benzersiz ek (testte açılan kayıtlar için). */
export const uniq = () => Date.now().toString(36).slice(-5);
