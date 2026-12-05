/**
 * Finans alanı (teklifler, bordrolar, cari hesap, faturalar, puantaj, sözleşmeler) için yardımcılar.
 * Yalnızca erişilebilir seçiciler (getByRole / getByLabel / getByText / getByPlaceholder) kullanılır.
 */
import { openSync, closeSync, ftruncateSync } from "node:fs";
import type { APIRequestContext, Locator, Page, TestInfo } from "@playwright/test";
import { expect, fetchOutput, fx, loginAs, logout, pdfPageCount, exactLabel, settled } from "../../lib/harness";

// ---------------------------------------------------------------- biçimler (src/lib/format.ts ile aynı)
export const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** formatMoney: tr-TR TRY. 260000 → "₺260.000,00", -5700 → "-₺5.700,00" */
export const money = (n: number) => new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" }).format(n);
/** formatNumber: tr-TR, en fazla 2 ondalık. 7500 → "7.500", 66.7 → "66,7" */
export const num = (n: number) => new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 2 }).format(n);
/** formatPeriod / periodLabel: "Kasım 2026" */
export const periodLabel = (p: { year: number; month: number }) => `${fx.TR_MONTHS[p.month - 1]} ${p.year}`;
/** Bu yılın 4 haneli değeri (Türkiye saatiyle). */
export const thisYear = () => Number(fx.trToday().slice(0, 4));

// ---------------------------------------------------------------- sayfa iskeleti
/** Bölüm başlığı (PageHeader / SectionHeader): seviye 1 başlık. */
export const pageTitle = (page: Page, name: string) => page.getByRole("heading", { level: 1, name, exact: true });
/** Kart başlığı (CardHeader): seviye 2 başlık. */
export const cardTitle = (scope: Page | Locator, name: string | RegExp) =>
  scope.getByRole("heading", { level: 2, name, ...(typeof name === "string" ? { exact: true } : {}) });
/** Bölüm sekmeleri: "Bölümler" adlı gezinme alanındaki bağlantılar. */
export const tabNav = (page: Page) => page.getByRole("navigation", { name: "Bölümler" });

/** Sekme çubuğu tam olarak bu sekmeleri (bu sırayla) gösterir; `null` → sekme çubuğu yok. */
export async function expectTabs(page: Page, labels: string[] | null) {
  if (labels === null) {
    await expect(tabNav(page)).toHaveCount(0);
    return;
  }
  await expect(tabNav(page).getByRole("link")).toHaveText(labels);
}

/**
 * Sayaç kartı (Stat): etiket, değer ve (varsa) ipucu aynı kartta bu sırayla. Kartın erişilebilir adı yok
 * (ERISILEBILIRLIK notu: yeni panelde role="group" + aria-label önerilir); metin sırasıyla bulunur.
 */
export function stat(scope: Page | Locator, label: string, value: string, hint?: string): Locator {
  const head = `^\\s*${esc(label)}\\s*${esc(value)}`;
  const re = hint === undefined ? new RegExp(`${head}(?![\\d.,])`) : new RegExp(`${head}\\s*${esc(hint)}\\s*$`);
  return scope.getByText(re);
}

/** "{ilk}–{son} / {toplam} kayıt" sayfalama metni */
export const pagingText = (scope: Page | Locator, first: number, last: number, total: number) =>
  scope.getByRole("navigation", { name: "Sayfalama" }).getByText(`${first}–${last} / ${total} kayıt`, { exact: true });

// ---------------------------------------------------------------- tablolar
/** Başlık satırı dışındaki satırlar. */
export const bodyRows = (table: Locator) => table.getByRole("row").filter({ hasNot: table.page().getByRole("columnheader") });
/** Tüm metinleri içeren satır(lar). */
export const rowWith = (scope: Page | Locator, ...texts: (string | RegExp)[]) =>
  texts.reduce<Locator>((l, t) => l.filter({ hasText: t }), scope.getByRole("row"));

/**
 * Sayfa içeriği akışla gelir (loading.tsx iskeleti önce görünür, tablo sonra yerleşir); anlık okuma yapan
 * yardımcılar önce tablonun başlık satırının görünmesini bekler.
 */
export async function tableReady(table: Locator) {
  await expect(table.getByRole("columnheader").first()).toBeVisible();
}

/** Satırdaki, verilen sütun başlığının altındaki hücre (başlık metni büyük/küçük harf duyarsız karşılaştırılır). */
export async function cellOf(table: Locator, row: Locator, header: string): Promise<Locator> {
  await tableReady(table);
  const heads = (await table.getByRole("columnheader").allTextContents()).map((h) => h.replace(/\s+/g, " ").trim().toLocaleLowerCase("tr"));
  const idx = heads.indexOf(header.toLocaleLowerCase("tr"));
  if (idx < 0) throw new Error(`Sütun yok: ${header} (${heads.join(" | ")})`);
  return row.getByRole("cell").nth(idx);
}

/** Sütundaki tüm hücre metinleri (başlık satırı hariç). */
export async function columnTexts(table: Locator, header: string): Promise<string[]> {
  await tableReady(table);
  const rows = bodyRows(table);
  const n = await rows.count();
  const out: string[] = [];
  for (let i = 0; i < n; i++) out.push(((await (await cellOf(table, rows.nth(i), header)).innerText()) || "").replace(/\s+/g, " ").trim());
  return out;
}

// ---------------------------------------------------------------- süzgeç çubuğu (FilterBar)
/**
 * Süzgeç alanı: etiket metniyle başlayan alan. (Bugünkü panelde <label> içinde <select>; etiket metnine
 * seçeneklerin metni de eklendiği için baştan eşleşme kullanılır.)
 */
export const filterField = (page: Page | Locator, label: string) => page.getByLabel(new RegExp(`^\\s*${esc(label)}`));
/** "Filtrele" düğmesi */
export const filterButton = (page: Page) => page.getByRole("button", { name: "Filtrele", exact: true });
/** Aranabilir süzgeç kutusu (FilterCombo): yazar, seçeneği tıklar (form kendiliğinden gönderilir). */
export async function pickCombo(page: Page, label: string, typed: string, option: string) {
  const box = page.getByRole("combobox", { name: label, exact: true });
  await box.click();
  await box.fill(typed);
  await page.getByRole("listbox", { name: "Seçenekler" }).getByRole("option", { name: option, exact: true }).click();
}
/** Form içindeki aranabilir seçim kutusu (SearchSelect): etiketle bulunur, yazılır, seçenek tıklanır. */
export async function pickSearchSelect(scope: Page | Locator, label: string, option: string, typed = option) {
  const box = scope.getByRole("combobox", { name: new RegExp(`^\\s*${esc(label)}`) });
  await box.click();
  await box.fill(typed);
  const page = "page" in scope ? (scope as Locator).page() : (scope as Page);
  await page.getByRole("listbox", { name: "Seçenekler" }).getByRole("option", { name: option, exact: true }).click();
}

// ---------------------------------------------------------------- yönlendirme / erişim
export async function expectPath(page: Page, pathname: string, search?: string) {
  await expect(page).toHaveURL((u) => u.pathname === pathname && (search === undefined || u.search === search));
  await settled(page);
}
/** notFound() → "Sayfa bulunamadı" */
export async function expectNotFound(page: Page) {
  await expect(page.getByRole("heading", { name: "Sayfa bulunamadı", exact: true })).toBeVisible();
  await expect(page.getByText("Aradığınız sayfa yok ya da bu hesapta kullanıma açık değil.", { exact: true })).toBeVisible();
}
/** requireStaff(izin) → /merkez?yetki=yok ve uyarı */
export async function expectYetkiYok(page: Page) {
  await expectPath(page, "/merkez", "?yetki=yok");
  await expect(page.getByText("Bu bölüme erişim yetkiniz bulunmuyor.", { exact: true })).toBeVisible();
}
/** Oturumsuz erişim → "/" */
export async function expectSignedOut(page: Page, url: string) {
  await logout(page);
  await page.goto(url);
  await expectPath(page, "/");
}

// ---------------------------------------------------------------- yetki ve modül ayarları (yönetici ekranları)
/** Roller ve yetkiler ekranındaki yetki kutularının metni (permissions.description). */
export const PERM = {
  offersRead: "Teklifleri ve teklif raporlarını görüntüle, PDF indir",
  offersManage: "Teklif hazırla, düzenle, durumunu değiştir, sil",
  payrollRead: "Bordroları görüntüle / indir",
  ledgerRead: "Cari hesap ekstresini görüntüle",
  financeManage: "Fatura / ödeme kayıtlarını yönet",
  timesheetsRead: "Puantajları görüntüle / indir",
  documentsManage: "Belge yükle / sil / görünürlüğünü ayarla",
  contractsRead: "Personel sözleşmelerini görüntüle / indir",
} as const;

/**
 * "Kısıtlı Merkez (Test)" rolüne (test_kisitli) yönetici ekranından yetki ekler, sonra oturumu kapatır.
 * Değiştirme yetkisi işaretlenince ekran ilgili görme yetkisini de işaretler (finance.manage → ledger.read…).
 * Geri almak için reseed().
 */
export async function grantKisitli(page: Page, perms: string[], revoke: string[] = []) {
  await loginAs(page, "admin");
  await page.goto(`/merkez/yetkiler/merkez-rolleri/${fx.roles.kisitli.id}`);
  for (const p of perms) {
    const box = page.getByLabel(exactLabel(p));
    if (!(await box.isChecked())) await box.check();
  }
  for (const p of revoke) {
    const box = page.getByLabel(exactLabel(p));
    if (await box.isChecked()) await box.uncheck();
  }
  await page.getByRole("button", { name: "Rolü kaydet" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Rol kaydedildi." })).toBeVisible();
  await logout(page);
}
/** "Kısıtlı Merkez (Test)" rolünden yetki kaldırır (yönetici ekranından), sonra oturumu kapatır. */
export const revokeKisitli = (page: Page, perms: string[]) => grantKisitli(page, [], perms);
/** test_kisitli'ye yetkileri verip onunla giriş yapar. */
export async function loginKisitliWith(page: Page, perms: string[]) {
  await grantKisitli(page, perms);
  await loginAs(page, "kisitli");
}

/** Künye satırı (dt/dd çifti): "Hazırlayan" + "Deniz Kaplan" aynı öğede. */
export const infoItem = (scope: Page | Locator, label: string, value: string) =>
  scope.getByText(new RegExp(`^\\s*${esc(label)}\\s*${esc(value)}\\s*$`));

/** src/lib/format.ts slugify ile aynı (PDF dosya adları için). */
export function slugify(input: string): string {
  return input
    .replaceAll("İ", "i").replaceAll("I", "ı").toLocaleLowerCase("tr")
    .replaceAll("ı", "i").replaceAll("ğ", "g").replaceAll("ü", "u").replaceAll("ş", "s").replaceAll("ö", "o").replaceAll("ç", "c")
    .replace(/[^a-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "");
}

/** Müşteri ekranını (modülü) tüm müşteriler için açar/kapatır (yönetici oturumu gerekir). Geri almak için reseed(). */
export async function setModule(page: Page, name: string, enabled: boolean) {
  await page.goto("/merkez/yetkiler/musteri-ekranlari");
  const toggle = page.getByRole("switch", { name: `${name} ${enabled ? "aç" : "kapat"}`, exact: true });
  if ((await toggle.count()) === 0) return; // zaten istenen durumda
  await toggle.click();
  await expect(page.getByRole("switch", { name: `${name} ${enabled ? "kapat" : "aç"}`, exact: true })).toBeVisible({ timeout: 20_000 });
}

// ---------------------------------------------------------------- dosyalar
const MIN_PDF =
  "%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n" +
  "3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n";
const PNG_1X1 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGD4DwABBAEAwS2OUAAAAABJRU5ErkJggg==";
type Payload = { name: string; mimeType: string; buffer: Buffer };
export const files = {
  pdf: (name = "belge.pdf"): Payload => ({ name, mimeType: "application/pdf", buffer: Buffer.from(MIN_PDF, "latin1") }),
  png: (name = "gorsel.png"): Payload => ({ name, mimeType: "image/png", buffer: Buffer.from(PNG_1X1, "base64") }),
  /** İçerik denetlenmez; yalnızca uzantı ve MIME önemlidir. */
  xlsx: (name = "tablo.xlsx"): Payload => ({ name, mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", buffer: Buffer.from("PK\u0003\u0004test", "latin1") }),
  csv: (name = "tablo.csv"): Payload => ({ name, mimeType: "text/csv", buffer: Buffer.from("ad;gun\nAhmet;30\n", "utf8") }),
  docx: (name = "belge.docx"): Payload => ({ name, mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", buffer: Buffer.from("PK\u0003\u0004test", "latin1") }),
  empty: (name = "bos.pdf"): Payload => ({ name, mimeType: "application/pdf", buffer: Buffer.alloc(0) }),
};
/** Büyük dosya (ör. 60 MB): Playwright tampon sınırı 50 MB olduğu için diske seyrek dosya olarak yazılır; yolu döner. */
export function bigFile(testInfo: TestInfo, name: string, megabytes: number): string {
  const p = testInfo.outputPath(name);
  const fd = openSync(p, "w");
  ftruncateSync(fd, megabytes * 1024 * 1024);
  closeSync(fd);
  return p;
}

// ---------------------------------------------------------------- indirmeler
/** Bağlantının adresi (href). */
export async function hrefOf(link: Locator): Promise<string> {
  const h = await link.getAttribute("href");
  if (!h) throw new Error("Bağlantının adresi yok");
  return h;
}
/** /api/documents/{id} gibi bir adresin son kimlik parçası. */
export const lastSegment = (href: string) => href.split("?")[0].split("/").filter(Boolean).pop()!;

/** PDF çıktısı: 200, application/pdf, dosya adı ve (verilirse) sayfa sayısı. Gövdeyi döner. */
export async function expectPdf(request: APIRequestContext, url: string, opts: { filename?: string | RegExp; pages?: number; minPages?: number } = {}) {
  const out = await fetchOutput(request, url);
  expect(out.status, url).toBe(200);
  expect(out.contentType).toContain("application/pdf");
  if (opts.filename instanceof RegExp) expect(out.filename ?? "").toMatch(opts.filename);
  else if (opts.filename !== undefined) expect(out.filename).toBe(opts.filename);
  const pages = await pdfPageCount(out.body!);
  if (opts.pages !== undefined) expect(pages).toBe(opts.pages);
  else expect(pages).toBeGreaterThanOrEqual(opts.minPages ?? 1);
  return out;
}
/** Content-Disposition türü: "attachment" | "inline" | "" */
export async function dispositionOf(request: APIRequestContext, url: string): Promise<string> {
  const res = await request.get(url, { maxRedirects: 0 });
  return (res.headers()["content-disposition"] ?? "").split(";")[0].trim();
}
/** Oturumla istenen adresin durum kodu (yönlendirme izlenmez). */
export async function statusOf(request: APIRequestContext, url: string): Promise<number> {
  return (await request.get(url, { maxRedirects: 0 })).status();
}

// ---------------------------------------------------------------- onay penceresi
export const confirmDialog = (page: Page) => page.getByRole("alertdialog");

// ---------------------------------------------------------------- seed'de olup fixtures.mjs'te olmayan kayıtlar
// SEED_GAP: aşağıdaki değerler seed/seed.sql'deki satırların aynısıdır; fixtures.mjs'e taşınmalıdır.
const docId = (n: number) => fx.id("50", n);
/** Belgeler (documents): bordro, puantaj, sözleşme. created_at = bugün + createdDays, 11:00 (+n dk). Boyut: PDF 2048 B → "2.0 KB", XLSX 6144 B → "6.0 KB". */
export const seedDocs = {
  bordro: {
    alfaGecenAy: { id: docId(25), project: "alfa", personnel: null, title: "Güvenlik Bordrosu", file: "bordro.pdf", periodOffset: -1, visible: true, createdDays: -15 },
    alfaIkiAyOnce: { id: docId(26), project: "alfa", personnel: null, title: "Güvenlik Bordrosu", file: "bordro.xlsx", periodOffset: -2, visible: true, createdDays: -45 },
    ahmet: { id: docId(27), project: "alfa", personnel: "ahmet", title: "Ahmet Yılmaz Bordrosu", file: "ahmet-yilmaz-bordro.pdf", periodOffset: -1, visible: true, createdDays: -15 },
    beta: { id: docId(35), project: "beta", personnel: null, title: "Temizlik Bordrosu", file: "bordro.pdf", periodOffset: -1, visible: true, createdDays: -15 },
    delta: { id: docId(37), project: "delta", personnel: null, title: "Güvenlik Bordrosu", file: "bordro.pdf", periodOffset: -1, visible: true, createdDays: -15 },
  },
  puantaj: {
    alfa: { id: docId(28), project: "alfa", personnel: null, title: "İmzalı Puantaj", file: "puantaj.pdf", periodOffset: -1, visible: true, createdDays: -15 },
  },
  sozlesme: {
    ahmet: { id: docId(1), project: "alfa", personnel: "ahmet", title: "Personel İş Sözleşmesi", file: "is-sozlesmesi.pdf", periodOffset: null, visible: true, createdDays: -20 },
    mehmet: { id: docId(17), project: "alfa", personnel: "mehmet", title: "Personel İş Sözleşmesi", file: "is-sozlesmesi.pdf", periodOffset: null, visible: true, createdDays: -20 },
    fatma: { id: docId(22), project: "beta", personnel: "fatma", title: "Personel İş Sözleşmesi", file: "is-sozlesmesi.pdf", periodOffset: null, visible: true, createdDays: -20 },
    can: { id: docId(23), project: "delta", personnel: "can", title: "Personel İş Sözleşmesi", file: "is-sozlesmesi.pdf", periodOffset: null, visible: true, createdDays: -20 },
  },
} as const;

/** Firma bazlı cari hareketler (firm_ledger_entries). Tarih = bugün + days. */
export const seedLedger = {
  anadoluFatura1: { id: fx.id("b2", 1), org: "anadolu", kind: "fatura", days: -32, time: "09:30", description: "Ekim hizmeti", amount: 10000, file: "fatura.pdf" },
  anadoluFatura2: { id: fx.id("b2", 2), org: "anadolu", kind: "fatura", days: -28, time: "10:00", description: "Ek hizmet bedeli", amount: 5000, file: null },
  anadoluTahsilat: { id: fx.id("b2", 3), org: "anadolu", kind: "tahsilat", days: -23, time: "15:45", description: "Havale - Ekim ödemesi", amount: 12000, file: null },
  bogaziciFatura: { id: fx.id("b2", 4), org: "bogazici", kind: "fatura", days: -20, time: "11:00", description: "Kasım hizmeti", amount: 3000, file: null },
  bogaziciTahsilat: { id: fx.id("b2", 5), org: "bogazici", kind: "tahsilat", days: -18, time: "09:00", description: "Avans tahsilatı", amount: 4000, file: null },
  camlicaFatura: { id: fx.id("b2", 6), org: "camlica", kind: "fatura", days: -40, time: "14:00", description: "Depo hizmeti", amount: 2500, file: null },
  camlicaTahsilat: { id: fx.id("b2", 7), org: "camlica", kind: "tahsilat", days: -35, time: "16:30", description: "EFT", amount: 2500, file: null },
  egeFatura: { id: fx.id("b2", 8), org: "ege", kind: "fatura", days: -60, time: "12:00", description: "Danışmanlık bedeli", amount: 1500, file: null },
} as const;

/** Teklif seed'i (fixtures.offers'a ek): oluşturma günü (TR 10:00) ve hizmet satırları. Kâr payı %0, OPSUYON KDV'si yok (eski kayıt). */
export const seedOfferExtra = {
  kabul1: { createdDays: -40, contact: "Murat Erdem", phone: "0216 555 01 01", email: "info@anadoluyapi.example", address: "Ataşehir / İstanbul", validDays: -10, fee: 5000, lines: [["Güvenlik", 4, 40000], ["Temizlik", 2, 30000]] },
  kabul2: { createdDays: -30, contact: "Selim Kurt", phone: "0216 555 11 11", fee: 6000, lines: [["Güvenlik", 8, 38000], ["Bahçıvan", 2, 38000]] },
  red: { createdDays: -25, contact: "Aylin Şen", phone: null, fee: 7500, lines: [["Temizlik", 3, 28000]] },
  taslakKarsilastirmasiz: { createdDays: -3, contact: null, phone: null, fee: 7500, lines: [["Güvenlik", 2, 42000]] },
  taslak: { createdDays: -1, contact: "Volkan Ateş", phone: "0212 555 22 22", fee: 7500, lines: [["Teknik Personel", 1, 55000]] },
  gonderildi: { createdDays: -7, contact: "Dr. Nihat Usta", phone: "0216 555 33 33", fee: 5500, lines: [["Temizlik", 5, 30000], ["Güvenlik", 3, 40000]] },
} as const;

/**
 * Teklif ayarları: seed offer_settings satırını yalnız (id) ile açar, kalan sütunlar migration varsayılanıdır
 * (20261116000400_offers.sql, 20261119000300_offers_cost.sql; cost_params boş → DEFAULT_COST_PARAMS).
 */
export const offerSettingsSeed = {
  fee: 7500, vat: 20, validityDays: 30, profitPct: 5,
  services: ["Güvenlik", "Temizlik", "Teknik Personel", "Bahçıvan"],
  /** paramsToForm(DEFAULT_COST_PARAMS) gösterimi */
  form: { sgkEmployer: "19,75", feeVat: "20", severancePct: "100" },
} as const;

// ---------------------------------------------------------------- teklif formu ve sayfası
export type OfferKey = keyof typeof fx.offers;
export const offerNoOf = (key: OfferKey) => fx.offerNo(fx.offers[key].n);

/** 1. adım hizmet satırının alanları (i: satır sırası). Bedel kutusu maliyetten hesaplanan satırda yoktur (sıra kayar). */
export const offerRow = {
  service: (page: Page, i: number) => page.getByLabel(/^\s*Hizmet/).nth(i),
  people: (page: Page, i: number) => page.getByLabel(/^\s*Kişi sayısı/).nth(i),
  price: (page: Page, i: number) => page.getByLabel(/^\s*Kişi başı bedel \(KDV hariç\)/).nth(i),
  remove: (page: Page, name: string) => page.getByRole("button", { name: `${name} kaldır`, exact: true }),
};
/** 2. adımdaki maliyet kalemi kutusu: "{hizmet}: {etiket}" */
export const costInput = (page: Page, service: string, label: string) => page.getByLabel(exactLabel(`${service}: ${label}`));
/** Teklif sonucu tablosu (Satın alınan hizmet | Kişi sayısı | Kişi başı bedel | Aylık bedel). */
export const resultTable = (page: Page) => page.getByRole("table").filter({ has: page.getByRole("columnheader", { name: "Satın alınan hizmet" }) });
/** "Aylık maliyet karşılaştırması" tablosu. */
export const compareTable = (page: Page) => page.getByRole("table").filter({ has: page.getByRole("columnheader", { name: "Aylık maliyet karşılaştırması" }) });
/** Satırın hücre metinleri tam olarak bunlar. */
export const expectCells = (row: Locator, cells: (string | RegExp)[]) => expect(row.getByRole("cell")).toHaveText(cells);
export const stepNav = (page: Page) => page.getByRole("navigation", { name: "Teklif adımları" });
export const ratesButton = (page: Page) => page.getByRole("button", { name: /^\s*Oranlar/ });
export const ratesDialog = (page: Page) => page.getByRole("dialog", { name: "Bu teklifin oranları" });
export const offerSubmit = (page: Page) => page.getByRole("button", { name: /^\s*(Teklifi kaydet|Teklifi karşılaştırmayla kaydet|Değişiklikleri kaydet)\s*$/ });
/** Alan altındaki ya da form altındaki hata (role=alert) tam metniyle. */
export const alertText = (scope: Page | Locator, text: string) => scope.getByRole("alert").filter({ hasText: new RegExp(`^\\s*${esc(text)}\\s*$`) });

/** Satırları doldurur: [hizmet, kişi, kişi başı bedel]; boş dize alanı boş bırakır. */
export async function fillOfferRows(page: Page, rows: [string, string, string][]) {
  for (const [i, [service, people, price]] of rows.entries()) {
    const s = offerRow.service(page, i);
    if ((await s.inputValue()) !== service) await s.fill(service);
    await offerRow.people(page, i).fill(people);
    await offerRow.price(page, i).fill(price);
  }
}

/** /teklifler/yeni'den teklif kaydeder (karşılaştırmasız), açılan teklif sayfasının kimliğini döner. */
export async function createOfferUI(page: Page, customer: string, rows: [string, string, string][]): Promise<string> {
  await page.goto("/teklifler/yeni");
  await page.getByLabel("Müşteri / site adı").fill(customer);
  await fillOfferRows(page, rows);
  await page.getByRole("button", { name: "Teklifi kaydet", exact: true }).click();
  await page.waitForURL(/\/teklifler\/[0-9a-f-]{36}$/);
  return lastSegment(page.url());
}

/** Teklif sayfasından "Teklifi sil" → "Sil"; liste açılır. */
export async function deleteOfferUI(page: Page, id: string) {
  await page.goto(`/teklifler/${id}`);
  await page.getByRole("button", { name: "Teklifi sil", exact: true }).click();
  await confirmDialog(page).getByRole("button", { name: "Sil", exact: true }).click();
  await expectPath(page, "/teklifler");
}

/** Teklif sayfasındaki durum düğmesi ("Gönderildi" / "Kabul edildi" / "Reddedildi" / "Taslağa al"). */
export async function setOfferStatusUI(page: Page, id: string, label: string) {
  await page.goto(`/teklifler/${id}`);
  await page.getByRole("button", { name: label, exact: true }).click();
  await expect(page.getByRole("button", { name: label, exact: true })).toHaveCount(0);
}

export { fx };
