/**
 * VARDİYA PLANI — /vardiya (envanter §10). Sayfa hiçbir menüde yok; adresle açılır.
 * Sıra: salt okunur → boyama (veri değiştirir) → yetki değiştiren testler.
 */
import type { Page } from "@playwright/test";
import { expect, freshData, fx, loginAs, test, exactLabel } from "../../lib/harness";
import { alertMsg, expectNotFound, pageHeading, setModule, setRolePerms, statusMsg, today, filterSelect, esc } from "./_helpers";

freshData();

// ------------------------------------------------------------------------------------------------ yerel yardımcılar
/** Vardiya türleri: migration referans verisi (seed.sql @@REFERENCE@@ shift_types). */
const SHIFT = {
  G: { name: "Gündüz (8 saat)", off: false },
  N: { name: "Gece (8 saat)", off: false },
  H: { name: "Haftalık izin", off: true },
} as const;
/** seed.sql §7: bugünden itibaren 7 günlük plan (alfa: Ahmet "GGAANHH", Mehmet "NNHGGAA"). fixtures.mjs'te yok. */
const SEEDED_SHIFT_DAYS = 7;
const SEEDED_ALFA_PEOPLE = ["ahmet", "mehmet"] as const;

type PKey = keyof typeof fx.personnel;
const fullName = (k: PKey) => (fx.personnel[k] as unknown as { fullName: string }).fullName;
const ymd = () => today().split("-").map(Number) as [number, number, number];
const daysInMonth = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();
const iso = (y: number, m: number, d: number) => `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
const seeded = (isoDay: string) => isoDay >= today() && isoDay <= fx.addDays(SEEDED_SHIFT_DAYS - 1);

/** Bu ayda seed planının dokunmadığı ilk gün. */
function freeDay(): number {
  const [y, m] = ymd();
  for (let d = 1; d <= daysInMonth(y, m); d++) if (!seeded(iso(y, m, d))) return d;
  throw new Error("boş gün bulunamadı");
}

/** Personel satırı (satır başlığı kişinin adıyla başlar). */
const personRow = (page: Page, k: PKey) =>
  page.getByRole("row").filter({ has: page.getByRole("rowheader", { name: new RegExp(`^${fullName(k)}`) }) });
/** Hücre düğmesi: "Ad Soyad, 5. gün, Gündüz (8 saat)" / "…, boş". */
const cell = (page: Page, k: PKey, d: number) => page.getByRole("button", { name: new RegExp(`^${fullName(k)}, ${d}\\. gün,`) });
const cellName = (k: PKey, d: number, shift?: string) => `${fullName(k)}, ${d}. gün, ${shift ?? "boş"}`;
/** Satırdaki "Gün" sayısı (son hücre). */
const workedCount = (page: Page, k: PKey) => personRow(page, k).getByRole("cell").last();
const brushes = (page: Page) => page.getByRole("group", { name: "Vardiya fırçası" });
const brush = (page: Page, code: keyof typeof SHIFT | "Sil") =>
  code === "Sil" ? brushes(page).getByRole("button", { name: "Sil", exact: true }) : brushes(page).getByRole("button", { name: new RegExp(`^${code}\\s*${esc(SHIFT[code].name)}`) });

async function openAlfa(page: Page) {
  const [y, m] = ymd();
  await page.goto(`/vardiya?proje=${fx.projects.alfa.id}&ay=${m}&yil=${y}`);
  await expect(pageHeading(page, "Vardiya Planı")).toBeVisible();
}

// ------------------------------------------------------------------------------------------------ salt okunur
test("VRD-1 Merkez (shifts.manage) açar: ilk proje, bu ay; fırça paleti görünür", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/vardiya");
  await expect(pageHeading(page, "Vardiya Planı")).toBeVisible();
  await expect(page.getByText("Personelin aylık vardiya çizelgesi.")).toBeVisible();
  const [y, m] = ymd();
  // ilk proje: kapalı olmayanlar içinde ada göre ilk (Anadolu Plaza Güvenlik)
  await expect(filterSelect(page, "Proje")).toHaveValue(fx.projects.alfa.id);
  await expect(filterSelect(page, "Ay")).toHaveValue(String(m));
  await expect(filterSelect(page, "Yıl")).toHaveValue(String(y));
  await expect(brushes(page)).toBeVisible();
  await expect(page.getByText("Fırça:")).toBeVisible();
  // varsayılan fırça: ilk çalışma türü
  await expect(brush(page, "G")).toHaveAttribute("aria-pressed", "true");
  await expect(brush(page, "Sil")).toHaveAttribute("aria-pressed", "false");
  for (const k of SEEDED_ALFA_PEOPLE) await expect(personRow(page, k)).toHaveCount(1);
  await expect(page.getByRole("columnheader", { name: "Gün", exact: true })).toBeVisible();
});

test("VRD-9 ?proje=<başka>&ay=<geçmiş ay>: o ayın sütunları ve gün kısaltmaları", async ({ page }) => {
  // Seed'de delta atamaları proje başlangıcında (fx.projects.delta.startDays, bugüne göre) başlar; sabit Şubat bu
  // pencerenin dışında kalıp boş ızgara (sütunsuz) verebiliyordu. Bu aydan geriye, başı atama penceresinde olan
  // en yakın ay seçilir (bu ay değil: "ay" parametresinin varsayılandan farklı bir ayı açtığı görülsün).
  const firstAssigned = fx.addDays(fx.projects.delta.startDays);
  let p: { year: number; month: number } | undefined;
  for (let k = -1; k >= -24; k--) {
    const c = fx.period(k) as { year: number; month: number };
    if (iso(c.year, c.month, 1) >= firstAssigned) p = c;
    else break;
  }
  if (!p) throw new Error("delta'da tümü atama penceresinde kalan geçmiş ay yok (seed startDays değişti mi?)");
  const { year: y, month: m } = p;
  await loginAs(page, "admin");
  await page.goto(`/vardiya?proje=${fx.projects.delta.id}&ay=${m}&yil=${y}`);
  await expect(filterSelect(page, "Proje")).toHaveValue(fx.projects.delta.id);
  await expect(filterSelect(page, "Ay")).toHaveValue(String(m));
  const n = daysInMonth(y, m);
  // Personel + n gün + "Gün"
  await expect(page.getByRole("columnheader")).toHaveCount(n + 2);
  const abbr = ["Pz", "Pt", "Sa", "Ça", "Pe", "Cu", "Ct"];
  for (const d of [1, n]) {
    const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
    await expect(page.getByRole("columnheader", { name: new RegExp(`^${abbr[dow]}\\s*${d}$`) })).toBeVisible();
  }
  await expect(page.getByRole("columnheader", { name: new RegExp(`^\\D+\\s*${n + 1}$`) })).toHaveCount(0);
});

test("VRD-10 Personeli olmayan proje/ay: \"Bu projede bu ay görevli personel yok\"", async ({ page }) => {
  // Çamlıca (epsilon) ataması 90 gün önce başladı; 6 ay önce görevli yok
  const p = fx.period(-6) as { year: number; month: number };
  await loginAs(page, "admin");
  await page.goto(`/vardiya?proje=${fx.projects.epsilon.id}&ay=${p.month}&yil=${p.year}`);
  await expect(page.getByText("Bu projede bu ay görevli personel yok")).toBeVisible();
  await expect(page.getByText("Personeli proje sayfasından atayın.")).toBeVisible();
});

test("VRD-2 Müşteri: vardiya modülü kapalı → 404; açık → yalnız lejant, hücreler tıklanmaz", async ({ page, browser }) => {
  await loginAs(page, "musteri");
  await page.goto("/vardiya");
  await expectNotFound(page);

  await setModule(browser, "vardiya", true);
  await page.goto("/vardiya");
  await expect(pageHeading(page, "Vardiya Planı")).toBeVisible();
  await expect(brushes(page)).toHaveCount(0);
  await expect(page.getByText(SHIFT.G.name).first()).toBeVisible(); // lejant
  await expect(page.getByRole("button", { name: "Tüm ay" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Planı puantaja aktar" })).toHaveCount(0);
  const [, , d] = ymd();
  await expect(cell(page, "ahmet", d)).toBeDisabled();
});

// ------------------------------------------------------------------------------------------------ boyama (veri değiştirir)
test("VRD-3 Hücreye tıklayınca fırçanın kodu yazılır ve \"Gün\" artar; yeniden tıklayınca silinir", async ({ page }) => {
  await loginAs(page, "admin");
  await openAlfa(page);
  const d = freeDay();
  await expect(cell(page, "ahmet", d)).toHaveAccessibleName(cellName("ahmet", d));
  const before = Number(await workedCount(page, "ahmet").innerText());

  await cell(page, "ahmet", d).click();
  await expect(cell(page, "ahmet", d)).toHaveAccessibleName(cellName("ahmet", d, SHIFT.G.name));
  await expect(cell(page, "ahmet", d)).toHaveText("G");
  await expect(workedCount(page, "ahmet")).toHaveText(String(before + 1));
  // kalıcı mı: yenileyince de duruyor
  await page.reload();
  await expect(cell(page, "ahmet", d)).toHaveAccessibleName(cellName("ahmet", d, SHIFT.G.name));

  await cell(page, "ahmet", d).click();
  await expect(cell(page, "ahmet", d)).toHaveAccessibleName(cellName("ahmet", d));
  await expect(workedCount(page, "ahmet")).toHaveText(String(before));
});

test("VRD-4 \"Sil\" fırçasıyla dolu hücre boşalır", async ({ page }) => {
  await loginAs(page, "admin");
  await openAlfa(page);
  const d = ymd()[2]; // bugün: seed planında dolu
  await expect(cell(page, "ahmet", d)).not.toHaveAccessibleName(cellName("ahmet", d));
  await brush(page, "Sil").click();
  await expect(brush(page, "Sil")).toHaveAttribute("aria-pressed", "true");
  await cell(page, "ahmet", d).click();
  await expect(cell(page, "ahmet", d)).toHaveAccessibleName(cellName("ahmet", d));
  await page.reload();
  await expect(cell(page, "ahmet", d)).toHaveAccessibleName(cellName("ahmet", d));
});

test("VRD-6 İzin türü (Haftalık izin) \"Gün\" sayısına eklenmez", async ({ page }) => {
  await loginAs(page, "admin");
  await openAlfa(page);
  const d = freeDay();
  const before = Number(await workedCount(page, "mehmet").innerText());
  await brush(page, "H").click();
  await cell(page, "mehmet", d).click();
  await expect(cell(page, "mehmet", d)).toHaveAccessibleName(cellName("mehmet", d, SHIFT.H.name));
  await expect(workedCount(page, "mehmet")).toHaveText(String(before));
});

test("VRD-5 \"Tüm ay\": satırın tüm günleri seçili kodla dolar", async ({ page }) => {
  await loginAs(page, "admin");
  await openAlfa(page);
  const [y, m] = ymd();
  const n = daysInMonth(y, m);
  await brush(page, "N").click();
  await personRow(page, "mehmet").getByRole("button", { name: "Tüm ay" }).click();
  for (const d of [1, Math.ceil(n / 2), n]) await expect(cell(page, "mehmet", d)).toHaveAccessibleName(cellName("mehmet", d, SHIFT.N.name));
  await expect(workedCount(page, "mehmet")).toHaveText(String(n));
  await page.reload();
  await expect(cell(page, "mehmet", n)).toHaveAccessibleName(cellName("mehmet", n, SHIFT.N.name));
});

test("VRD-8 \"Planı puantaja aktar\": N personelin puantajı güncellenir; boş ayda uyarı", async ({ page }) => {
  await loginAs(page, "admin");
  await openAlfa(page);
  await page.getByRole("button", { name: "Planı puantaja aktar" }).click();
  // bu ay planı olanlar: seed'deki Ahmet ve Mehmet (önceki testler yalnız onların satırlarını boyadı)
  await expect(statusMsg(page, `${SEEDED_ALFA_PEOPLE.length} personelin puantajı vardiya planından güncellendi.`)).toBeVisible();

  const p = fx.period(-3) as { year: number; month: number };
  await page.goto(`/vardiya?proje=${fx.projects.alfa.id}&ay=${p.month}&yil=${p.year}`);
  await page.getByRole("button", { name: "Planı puantaja aktar" }).click();
  await expect(alertMsg(page, "Bu ay için vardiya planı boş.")).toBeVisible();
});

// ------------------------------------------------------------------------------------------------ yetki değiştirenler
test("VRD-8 timesheets.manage olmayan düzenleyicide \"Planı puantaja aktar\" yok", async ({ page, browser }) => {
  await setRolePerms(browser, { scope: "staff", roleName: fx.roles.kisitli.name, add: ["shifts.manage"] });
  await loginAs(page, "kisitli");
  await openAlfa(page);
  await expect(brushes(page)).toBeVisible();
  await expect(page.getByRole("button", { name: "Planı puantaja aktar" })).toHaveCount(0);
});

test("VRD-7 Sunucu hatasında hücre eski hâline döner ve kırmızı mesaj çıkar", async ({ page, browser }) => {
  // Önceki testte kısıtlı role shifts.manage verildi; sayfa açıkken yetki geri alınır → setShifts "yetkiniz yok" döner
  await loginAs(page, "kisitli");
  await openAlfa(page);
  await expect(brushes(page)).toBeVisible();
  await setRolePerms(browser, { scope: "staff", roleName: fx.roles.kisitli.name, remove: ["shifts.manage"] });
  const d = freeDay();
  await cell(page, "ahmet", d).click();
  await expect(alertMsg(page, "Bu işlem için yetkiniz yok.")).toBeVisible();
  await expect(cell(page, "ahmet", d)).toHaveAccessibleName(cellName("ahmet", d));
});
