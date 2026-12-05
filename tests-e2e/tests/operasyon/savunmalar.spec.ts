/**
 * SAVUNMALAR VE İHTARLAR — /savunmalar  (envanter: operasyon.md §11, SVN-1 … SVN-6)
 * Kaynak: src/app/(app)/savunmalar/page.tsx, src/components/personnel-docs.tsx (mode "expand"), src/components/doc-ui.tsx
 */
import type { Page } from "@playwright/test";
import { expect, fetchOutput, freshData, fx, loginAs, reseed, test } from "../../lib/harness";
import { cardHeading, esc, expectNotFound, expectPath, hrefOf, pagination, pageHeading, setModule } from "./_helpers";

freshData();

// ---------------------------------------------------------------------------------------------- yerel yardımcılar
type PKey = keyof typeof fx.personnel;
type P = (typeof fx.personnel)[PKey];
/** Ad soyad (fixtures.mjs çalışma anında fullName ekler; tipte yok). */
const nm = (p: { firstName: string; lastName: string }) => `${p.firstName} ${p.lastName}`;
const keys = Object.keys(fx.personnel) as PKey[];
/** Aktif ataması olan personel (proje atanmış olanlar). */
const active = keys.filter((k) => fx.personnel[k].project);
const activeOf = (projects: string[]) => active.filter((k) => projects.includes(fx.personnel[k].project as string));

/** Hizmet alanı adları: migration referans verisi (service_lines.name). */
const LINE = { guvenlik: "Güvenlik", temizlik: "Temizlik" } as const;
const lineOf = (k: PKey) => fx.projects[fx.personnel[k].project as keyof typeof fx.projects].serviceLine as string;

/**
 * Savunma / ihtar belgeleri: seed.sql bölüm 6, satır 14, 15 (Ahmet, müşteriye açık) ve 21 (Mehmet, müşteriden gizli).
 * fixtures.mjs'te belge bloğu yok; başlıklar seed ile elle eşlenmiştir (rapora yazıldı).
 */
const DEFENSES: Partial<Record<PKey, { title: string; customerVisible: boolean }[]>> = {
  ahmet: [
    { title: "Geç Kalma Savunması", customerVisible: true },
    { title: "Yazılı İhtar", customerVisible: true },
  ],
  mehmet: [{ title: "Nöbet Terki Savunması", customerVisible: false }],
};
const docsFor = (k: PKey, customer: boolean) => (DEFENSES[k] ?? []).filter((d) => !customer || d.customerVisible);

/** lib/text.ts fold() */
const fold = (s: string) =>
  s.toLocaleLowerCase("tr").replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ş/g, "s").replace(/ı/g, "i").replace(/ö/g, "o").replace(/ç/g, "c");

/**
 * Kişi satırı (<details><summary>): ad + "unvan · hizmet" + "n belge". Erişilebilir adı yok; adı ve belge sayısını
 * birlikte içeren en küçük öğe (özet satırı) bulunur. Tıklanınca belge listesi açılır.
 */
const personRow = (page: Page, p: P, n?: number) =>
  page.getByText(new RegExp(`^\\s*${esc(nm(p))}.*${n === undefined ? "\\d+" : n} belge\\s*$`)).first();

// ================================================================================================ salt okunur
test("SVN-1 Müşteri (modül + defenses.read) kişi listesini görür", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto("/savunmalar");
  await expect(pageHeading(page, "Savunmalar ve İhtarlar")).toBeVisible();
  await expect(
    page.getByText("Personel adına tıklayınca savunma tutanakları ve ihtarlar açılır. PDF indirebilir veya Görüntüle ile altta açabilirsiniz."),
  ).toBeVisible();
  const mine = activeOf(fx.users.musteri.projects);
  await expect(cardHeading(page, `${mine.length} personel`)).toBeVisible();
  await expect(page.getByText("Belgeleri görmek için personel adına tıklayın.")).toBeVisible();
  for (const k of mine) await expect(personRow(page, fx.personnel[k])).toBeVisible();
  for (const k of active.filter((x) => !mine.includes(x))) await expect(page.getByText(nm(fx.personnel[k]))).toHaveCount(0);
});

test("SVN-2 Kişiye tıklayınca savunma ve ihtar belgeleri açılır; belge sayısı doğru", async ({ page }) => {
  const k: PKey = "ahmet";
  const p = fx.personnel[k];
  const docs = docsFor(k, false);
  await loginAs(page, "admin");
  await page.goto("/savunmalar");
  const row = personRow(page, p, docs.length);
  await expect(row).toBeVisible();
  await expect(row).toContainText(`${p.title} · ${LINE.guvenlik}`);
  for (const d of docs) await expect(page.getByText(d.title, { exact: true })).toBeHidden();
  await row.click();
  for (const d of docs) await expect(page.getByText(d.title, { exact: true })).toBeVisible();
  // diğer kişilerin sayısı da seed ile tutarlı (merkez gizli belgeyi de görür)
  for (const other of active) await expect(personRow(page, fx.personnel[other], docsFor(other, false).length)).toBeVisible();

  // müşteri, müşteriden gizli belgeyi görmez
  await page.context().clearCookies();
  await loginAs(page, "musteri");
  await page.goto("/savunmalar");
  for (const other of activeOf(fx.users.musteri.projects)) {
    await expect(personRow(page, fx.personnel[other], docsFor(other, true).length)).toBeVisible();
  }
});

test("SVN-3 Belgesiz kişide 'Bu personel için yüklenmiş belge yok.'", async ({ page }) => {
  // müşteri: Mehmet'in tek belgesi müşteriden gizli → 0 belge
  const k: PKey = "mehmet";
  expect(docsFor(k, true)).toHaveLength(0);
  await loginAs(page, "musteri");
  await page.goto("/savunmalar");
  await expect(page.getByText("Bu personel için yüklenmiş belge yok.").filter({ visible: true })).toHaveCount(0);
  await personRow(page, fx.personnel[k], 0).click();
  await expect(page.getByText("Bu personel için yüklenmiş belge yok.").filter({ visible: true })).toHaveCount(1);
});

test("SVN-4 Hizmet ve ad süzgeçleri (ozturk → Öztürk)", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/savunmalar");

  await page.getByLabel("Hizmet").selectOption({ label: LINE.temizlik });
  await page.getByRole("button", { name: "Filtrele" }).click();
  await expectPath(page, "/savunmalar", { hat: "temizlik" });
  const inLine = active.filter((k) => lineOf(k) === "temizlik");
  await expect(cardHeading(page, `${inLine.length} personel`)).toBeVisible();
  for (const k of active) {
    if (inLine.includes(k)) await expect(personRow(page, fx.personnel[k])).toBeVisible();
    else await expect(page.getByText(nm(fx.personnel[k]))).toHaveCount(0);
  }

  const m = fx.personnel.mehmet;
  await page.goto("/savunmalar");
  await page.getByLabel("Personel adı").fill(fold(m.lastName));
  await page.getByRole("button", { name: "Filtrele" }).click();
  await expectPath(page, "/savunmalar", { ad: fold(m.lastName) });
  await expect(cardHeading(page, "1 personel")).toBeVisible();
  await expect(personRow(page, m)).toBeVisible();

  await page.goto(`/savunmalar?ad=${encodeURIComponent(`${fold(fx.personnel.ahmet.firstName)} ${fold(m.lastName)}`)}`);
  await expect(page.getByText("Personel bulunamadı")).toBeVisible();
  await expect(page.getByText("Aramanıza uyan personel yok.")).toBeVisible();
});

test("SVN-5 Aşan sayfa (?sayfa=99) yönlendirmeden son sayfayı gösterir", async ({ page }) => {
  // Seed'de aktif personel 10'dan az: tek sayfa vardır, sayfalama çizilmez. 11+ kişide sayfalama → SEED eksiği (rapor).
  await loginAs(page, "admin");
  await page.goto("/savunmalar?sayfa=99");
  await expect(cardHeading(page, `${active.length} personel`)).toBeVisible();
  expect(new URL(page.url()).searchParams.get("sayfa")).toBe("99");
  for (const k of active) await expect(personRow(page, fx.personnel[k])).toBeVisible();
  if (active.length <= 10) await expect(pagination(page)).toHaveCount(0);
});

test("SVN-6 PDF indir ve Görüntüle çalışır", async ({ page }) => {
  const k: PKey = "ahmet";
  const doc = docsFor(k, true)[0];
  await loginAs(page, "musteri");
  await page.goto("/savunmalar");
  await personRow(page, fx.personnel[k]).click();
  await expect(page.getByText(doc.title, { exact: true })).toBeVisible();

  const views = page.getByRole("button", { name: `${doc.title} — görüntüle` });
  await expect(views).toHaveCount(1);
  // PDF indir bağlantıları açılan listede: her belge için bir tane (görünür olanlar)
  const links = page.getByRole("link", { name: "PDF indir" }).filter({ visible: true });
  await expect(links).toHaveCount(docsFor(k, true).length);
  const url = await hrefOf(links.first());
  expect(url.pathname).toMatch(/^\/api\/documents\/[0-9a-f-]{36}$/);
  const out = await fetchOutput(page.request, url.pathname);
  expect(out.status).toBe(307); // NextResponse.redirect → 307 (geçici yönlendirme)
  expect(out.location ?? "").toMatch(/download=/);

  await views.click();
  await expect(views).toHaveAttribute("aria-pressed", "true");
  const close = page.getByRole("button", { name: "Görüntüleyiciyi kapat" });
  await expect(close).toBeVisible();
  await close.click();
  await expect(close).toBeHidden();
});

// ================================================================================================ veri değiştiren
test("SVN-1 Modül kapalı ya da defenses.read yok → 404", async ({ page, browser }) => {
  await loginAs(page, "musteriDar");
  await page.goto("/savunmalar");
  await expectNotFound(page);
  await page.context().clearCookies();
  await loginAs(page, "kisitli");
  await page.goto("/savunmalar");
  await expectNotFound(page);

  await setModule(browser, "personel_savunma", false);
  try {
    await page.context().clearCookies();
    await loginAs(page, "musteri");
    await page.goto("/savunmalar");
    await expectNotFound(page);
    await page.context().clearCookies();
    await loginAs(page, "admin");
    await page.goto("/savunmalar");
    await expect(pageHeading(page, "Savunmalar ve İhtarlar")).toBeVisible();
  } finally {
    reseed();
  }
});
