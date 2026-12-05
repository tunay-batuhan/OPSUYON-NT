/**
 * EĞİTİMLER — /egitimler, /egitimler/[id]  (envanter: operasyon.md §7, EGT-1 … EGT-13)
 * Kaynak: src/app/(app)/egitimler/**, src/components/personnel-file.tsx, src/components/doc-ui.tsx, src/components/doc-viewer.tsx
 */
import { expect, fetchOutput, freshData, fx, loginAs, reseed, test } from "../../lib/harness";
import {
  cardHeading, dataRows, expectNotFound, expectPath, hrefOf, pageHeading, setModule, tableWith,
} from "./_helpers";

freshData();

// ---------------------------------------------------------------------------------------------- yerel yardımcılar
type P = (typeof fx.personnel)[keyof typeof fx.personnel];
/** Ad soyad (fixtures.mjs çalışma anında fullName ekler; tipte yok). */
const nm = (p: { firstName: string; lastName: string }) => `${p.firstName} ${p.lastName}`;
const people = Object.values(fx.personnel) as P[];

/** Aktif ataması olan personel (seed: proje atanmış olanlar; gelecekte başlayan atama da açık sayılır). */
const active = people.filter((p) => p.project);
const activeOf = (projects: string[]) => active.filter((p) => projects.includes(p.project as string));

/** Hizmet alanı adları: migration referans verisi (service_lines.name; seed.sql @@REFERENCE@@). */
const LINE = { guvenlik: "Güvenlik", temizlik: "Temizlik", teknik_personel: "Teknik Personel" } as const;
const lineOfPerson = (p: P) => fx.projects[p.project as keyof typeof fx.projects].serviceLine as string;

/**
 * Eğitim belgeleri (documents.category_code = 'egitim'): seed.sql bölüm 6, satır 11, 12, 20, 24.
 * fixtures.mjs'te belge bloğu yok; buradaki sayılar ve başlıklar seed ile elle eşlenmiştir (rapora yazıldı).
 */
const TRAININGS: Partial<Record<keyof typeof fx.personnel, string[]>> = {
  ahmet: ["Temel Güvenlik Eğitimi", "İlk Yardım Eğitimi"],
  mehmet: ["Yangın Eğitimi"],
  can: ["Temel Güvenlik Eğitimi"],
};
const keyOf = (p: P) => (Object.keys(fx.personnel) as (keyof typeof fx.personnel)[]).find((k) => fx.personnel[k] === p)!;
const trainingCount = (p: P) => TRAININGS[keyOf(p)]?.length ?? 0;

/** lib/text.ts fold(): Türkçe harfleri ASCII'ye indirir ("Öztürk" → "ozturk"). */
const fold = (s: string) =>
  s.toLocaleLowerCase("tr").replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ş/g, "s").replace(/ı/g, "i").replace(/ö/g, "o").replace(/ç/g, "c");

const list = (page: import("@playwright/test").Page) => tableWith(page, "Ad soyad");

// ================================================================================================ salt okunur
test("EGT-1 Müşteri listeyi görür; Eğitim ekle düğmesi yok", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto("/egitimler");
  await expect(pageHeading(page, "Eğitimler")).toBeVisible();
  await expect(page.getByText("Personel adına tıklayın; katıldığı tüm eğitimler açılır.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Eğitim ekle" })).toHaveCount(0);

  const mine = activeOf(fx.users.musteri.projects);
  await expect(cardHeading(page, `${mine.length} personel`)).toBeVisible();
  await expect(page.getByText("Eğitimleri görmek için personele tıklayın.")).toBeVisible();
  for (const p of mine) await expect(dataRows(list(page), nm(p))).toHaveCount(1);
  // başka firmanın personeli listede yok
  for (const p of active.filter((x) => !mine.includes(x))) await expect(dataRows(list(page), nm(p))).toHaveCount(0);
});

test("EGT-3 Merkez (documents.manage): Eğitim ekle → /merkez/personel/evrak-ekle?kategori=egitim", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/egitimler");
  const add = page.getByRole("main").getByRole("link", { name: "Eğitim ekle" });
  await expect(add).toBeVisible();
  const url = await hrefOf(add);
  expect(url.pathname).toBe("/merkez/personel/evrak-ekle");
  expect(url.searchParams.get("kategori")).toBe("egitim");
  expect(url.searchParams.has("personel")).toBe(false);
  await add.click();
  await expectPath(page, "/merkez/personel/evrak-ekle", { kategori: "egitim" });
});

test("EGT-4 Ad araması Türkçe harf duyarsız ve çok kelimeli", async ({ page }) => {
  const m = fx.personnel.mehmet;
  await loginAs(page, "admin");
  await page.goto("/egitimler");
  await page.getByLabel("Ad soyad").fill(fold(m.lastName));
  await page.getByRole("button", { name: "Filtrele" }).click();
  await expectPath(page, "/egitimler", { ad: fold(m.lastName) });
  const matching = active.filter((p) => fold(nm(p)).includes(fold(m.lastName)));
  await expect(cardHeading(page, `${matching.length} personel`)).toBeVisible();
  await expect(dataRows(list(page), nm(m))).toHaveCount(1);

  // iki kelime: her kelime adda geçmeli
  await page.goto(`/egitimler?ad=${encodeURIComponent(`${fold(m.firstName)} ${fold(m.lastName)}`)}`);
  await expect(cardHeading(page, "1 personel")).toBeVisible();
  await expect(dataRows(list(page), nm(m))).toHaveCount(1);

  const other = fx.personnel.ahmet;
  await page.goto(`/egitimler?ad=${encodeURIComponent(`${fold(other.firstName)} ${fold(m.lastName)}`)}`);
  await expect(cardHeading(page, "0 personel")).toBeVisible();
  await expect(page.getByText("Personel bulunamadı")).toBeVisible();
  await expect(page.getByText("Aramanıza uyan personel yok.")).toBeVisible();
});

test("EGT-5 Hizmet süzgeci yalnız o hizmetteki aktif personeli gösterir; boşta açıklama", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/egitimler");
  await page.getByLabel("Hizmet").selectOption({ label: LINE.temizlik });
  await page.getByRole("button", { name: "Filtrele" }).click();
  await expectPath(page, "/egitimler", { hat: "temizlik" });
  const inLine = active.filter((p) => lineOfPerson(p) === "temizlik");
  await expect(cardHeading(page, `${inLine.length} personel`)).toBeVisible();
  await expect(dataRows(list(page))).toHaveCount(inLine.length);
  for (const p of inLine) await expect(dataRows(list(page), nm(p))).toHaveCount(1);

  // aktif personeli olmayan hizmet
  expect(active.filter((p) => lineOfPerson(p) === "teknik_personel")).toHaveLength(0);
  await page.getByLabel("Hizmet").selectOption({ label: LINE.teknik_personel });
  await page.getByRole("button", { name: "Filtrele" }).click();
  await expectPath(page, "/egitimler", { hat: "teknik_personel" });
  await expect(page.getByText("Personel bulunamadı")).toBeVisible();
  await expect(page.getByText("Seçtiğiniz hizmette aktif personel yok.")).toBeVisible();
});

test("EGT-6 Eğitim sütunu kişinin eğitim belgesi sayısını gösterir (0 dahil)", async ({ page }) => {
  // Not: 0 değerinin gri rengi yalnız görsel (text-muted); erişilebilir bir karşılığı yok, sayının kendisi doğrulanır.
  await loginAs(page, "admin");
  await page.goto("/egitimler");
  await expect(page.getByRole("columnheader", { name: "Eğitim", exact: true })).toBeVisible();
  for (const p of active) {
    const row = dataRows(list(page), nm(p));
    await expect(row.getByRole("cell").nth(4)).toHaveText(String(trainingCount(p)));
  }
});

test("EGT-7 Eski adres ?personel=<uuid> detay sayfasına yönlenir", async ({ page }) => {
  const p = fx.personnel.mehmet;
  await loginAs(page, "admin");
  await page.goto(`/egitimler?personel=${p.id}&hat=guvenlik`);
  await expectPath(page, `/egitimler/${p.id}`, { hat: "guvenlik" });
  await expect(pageHeading(page, nm(p))).toBeVisible();
});

test("EGT-8 Boş sayfa (?sayfa=50) sayfa parametresi olmadan 1. sayfaya yönlenir", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/egitimler?sayfa=50");
  await page.waitForURL((u) => u.pathname === "/egitimler" && !u.searchParams.has("sayfa"));
  await expect(cardHeading(page, `${active.length} personel`)).toBeVisible();
});

test("EGT-9 Listeden detaya gidilir; ‹ Eğitimler aynı süzgeçlerle listeye döner", async ({ page }) => {
  const p = fx.personnel.mehmet;
  await loginAs(page, "admin");
  await page.goto(`/egitimler?hat=guvenlik&ad=${encodeURIComponent(fold(p.lastName))}`);
  await dataRows(list(page), nm(p)).getByRole("link", { name: nm(p) }).click();
  await expectPath(page, `/egitimler/${p.id}`, { hat: "guvenlik", ad: fold(p.lastName) });
  await expect(pageHeading(page, nm(p))).toBeVisible();
  // açıklama: Unvan · Hizmet · Proje
  await expect(page.getByText(`${p.title} · ${LINE.guvenlik} · ${fx.projects[p.project as "alfa"].name}`)).toBeVisible();

  const back = page.getByRole("main").getByRole("link", { name: "Eğitimler", exact: true });
  await back.click();
  await expectPath(page, "/egitimler", { hat: "guvenlik", ad: fold(p.lastName) });
  await expect(page.getByLabel("Hizmet")).toHaveValue("guvenlik");
  await expect(page.getByLabel("Ad soyad")).toHaveValue(fold(p.lastName));

  // "Detay" bağlantısı da aynı detaya gider
  await dataRows(list(page), nm(p)).getByRole("link", { name: "Detay" }).click();
  await expectPath(page, `/egitimler/${p.id}`);
});

test("EGT-10 Eğitimi olmayan personelde Kayıt yok", async ({ page }) => {
  const p = active.find((x) => trainingCount(x) === 0)!;
  await loginAs(page, "admin");
  await page.goto(`/egitimler/${p.id}`);
  await expect(pageHeading(page, nm(p))).toBeVisible();
  await expect(cardHeading(page, "Eğitimler")).toBeVisible();
  await expect(page.getByText("0 eğitim belgesi · PDF indirebilir veya Görüntüle ile altta açabilirsiniz.")).toBeVisible();
  await expect(page.getByText("Kayıt yok", { exact: true })).toBeVisible();
  await expect(page.getByText("Bu personel için yüklenmiş eğitim belgesi yok.")).toBeVisible();
});

test("EGT-11 Detayda PDF indir ve Görüntüle çalışır", async ({ page }) => {
  const p = fx.personnel.ahmet;
  const titles = TRAININGS.ahmet!;
  await loginAs(page, "musteri");
  await page.goto(`/egitimler/${p.id}`);
  await expect(page.getByText(`${titles.length} eğitim belgesi · PDF indirebilir veya Görüntüle ile altta açabilirsiniz.`)).toBeVisible();
  const table = tableWith(page, "Yükleme tarihi");
  await expect(dataRows(table)).toHaveCount(titles.length);
  for (const t of titles) await expect(dataRows(table, t)).toHaveCount(1);

  // PDF indir: oturumlu istek imzalı adrese yönlendirir
  const row = dataRows(table, titles[0]);
  const dl = row.getByRole("link", { name: "PDF indir" });
  const url = await hrefOf(dl);
  expect(url.pathname).toMatch(/^\/api\/documents\/[0-9a-f-]{36}$/);
  const out = await fetchOutput(page.request, url.pathname);
  expect(out.status).toBe(307); // NextResponse.redirect → 307 (geçici yönlendirme)
  expect(out.location ?? "").toMatch(/download=/);

  // Görüntüle: sayfa altındaki görüntüleyicide açılır
  const view = row.getByRole("button", { name: `${titles[0]} — görüntüle` });
  await expect(view).toHaveAttribute("aria-pressed", "false");
  await view.click();
  await expect(view).toHaveAttribute("aria-pressed", "true");
  const close = page.getByRole("button", { name: "Görüntüleyiciyi kapat" });
  await expect(close).toBeVisible();
  const viewOut = await fetchOutput(page.request, `${url.pathname}/view`);
  expect(viewOut.status).toBe(200);
  expect(viewOut.contentType).toContain("application/pdf");
  await close.click();
  await expect(close).toBeHidden();
  await expect(view).toHaveAttribute("aria-pressed", "false");
});

test("EGT-12 Geçersiz ya da başka firmanın personel id'si 404", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto("/egitimler/abc");
  await expectNotFound(page);
  const foreign = active.find((p) => !fx.users.musteri.projects.includes(p.project as string))!;
  await page.goto(`/egitimler/${foreign.id}`);
  await expectNotFound(page);
});

test("EGT-13 Merkez detayında Eğitim ekle bağlantısı personel=<id> içerir; müşteride yok", async ({ page }) => {
  const p = fx.personnel.ahmet;
  await loginAs(page, "admin");
  await page.goto(`/egitimler/${p.id}`);
  const url = await hrefOf(page.getByRole("main").getByRole("link", { name: "Eğitim ekle" }));
  expect(url.pathname).toBe("/merkez/personel/evrak-ekle");
  expect(url.searchParams.get("kategori")).toBe("egitim");
  expect(url.searchParams.get("personel")).toBe(p.id);

  await page.context().clearCookies();
  await loginAs(page, "musteri");
  await page.goto(`/egitimler/${p.id}`);
  await expect(pageHeading(page, nm(p))).toBeVisible();
  await expect(page.getByRole("link", { name: "Eğitim ekle" })).toHaveCount(0);
});

// ================================================================================================ veri değiştiren
test("EGT-2 Modül kapalı ya da trainings.read yok → 404", async ({ page, browser }) => {
  // izin yok: dar müşteri (rolünde trainings.read yok), kısıtlı merkez (rolünde yok)
  await loginAs(page, "musteriDar");
  await page.goto("/egitimler");
  await expectNotFound(page);
  await page.context().clearCookies();
  await loginAs(page, "kisitli");
  await page.goto("/egitimler");
  await expectNotFound(page);

  // modül kapalı: müşteri 404, merkez etkilenmez
  await setModule(browser, "personel_egitim", false);
  try {
    await page.context().clearCookies();
    await loginAs(page, "musteri");
    await page.goto("/egitimler");
    await expectNotFound(page);
    await page.goto(`/egitimler/${fx.personnel.ahmet.id}`);
    await expectNotFound(page);
    await page.context().clearCookies();
    await loginAs(page, "admin");
    await page.goto("/egitimler");
    await expect(pageHeading(page, "Eğitimler")).toBeVisible();
  } finally {
    reseed();
  }
});

