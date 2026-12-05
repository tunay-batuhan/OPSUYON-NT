/**
 * Devriye Kayıtları (/devriye/rapor) ve PDF raporu (GET /api/patrol/report). Envanter: operasyon.md § 1.
 *
 * Seed (fixtures.patrol): alfa'da tur 1 dün bitti (3/3, Ahmet), tur 2 iki gün önce zaman aşımı (1/3, Mehmet; ilk nokta
 * okutuldu, diğer ikisi atlandı), tur 3 bugün açık (Ahmet; seed'den 15 dk önce başladı, son okutma 5 dk önce, ikisi de en erken bugün 00:01 [seed pg_temp.tago]: başlat
 * etiketi + 2. nokta "B Blok otopark"; seed: point 80…03 = DVR-ALFA-N02). Delta'da tur 4 dün bitti (2/2, Can). Açık tura bakan testler dosyanın başındadır: son
 * okutmadan 1 saat sonra sayfa açılışı turu "Zaman aşımı"na çevirir.
 */
import type { Page } from "@playwright/test";
import { expect, fetchOutput, freshData, fx, test, exactLabel } from "../../lib/harness";
import {
  cardHeading, day, dmy, expectNotFound, expectPath, expectPdf, hrefOf, longDateTR, openAs, pageHeading, pagination,
  sectionTabs, setModule, statBox, tableWith, today, asAdmin, dataRows, filterSelect,
} from "./_helpers";

freshData();

const RAPOR = "/devriye/rapor";
const rapor = (q: Record<string, string> = {}) => (Object.keys(q).length ? `${RAPOR}?${new URLSearchParams(q)}` : RAPOR);
const api = (q: Record<string, string>) => `/api/patrol/report?${new URLSearchParams(q)}`;

const alfa = fx.projects.alfa;
const delta = fx.projects.delta;
const pts = fx.patrol.alfa.points;
const { ahmet, mehmet, can } = fx.personnel;
/** fixtures personel.fullName (çalışma anında eklenir; tipte yok). */
const full = (p: { firstName: string; lastName: string }) => `${p.firstName} ${p.lastName}`;
const AHMET = full(ahmet);
const MEHMET = full(mehmet);
const CAN = full(can);
/** Zaman aşımı turunda (tur 2) yalnız ilk nokta okutuldu; diğerleri donmuş "missed" listesinde. */
const missedInTimeout = pts.slice(1).map((p) => p.name);
/** Açık turda (tur 3) başlat etiketi ve 2. nokta (B Blok otopark) okutuldu; 1. ve 3. nokta henüz okutulmadı. */
const notYetInOpen = pts.filter((_, i) => i !== 1).map((p) => p.name);

/** Tur satırı: "Turlar" kartındaki liste öğesi (özet satırı <summary>; erişilebilir rolü yok, metinle tıklanır). */
const tourItem = (page: Page, person: string, status: string) =>
  page.getByRole("listitem").filter({ hasText: person }).filter({ hasText: status });

const toursHeading = (page: Page, label: string) => cardHeading(page, `Turlar · ${label}`);

// ------------------------------------------------------------------------------------------------ açık tura bakanlar
test("DEV-1 Merkez varsayılan bugünü açar: 4 istatistik, Proje bazında kartı, Turlar · Bugün başlığı", async ({ page }) => {
  await openAs(page, "admin", RAPOR);
  await expect(pageHeading(page, "Devriye Sistemi")).toBeVisible();
  await expect(sectionTabs(page).getByRole("link", { name: "Devriye Kayıtları" })).toBeVisible();
  await expect(sectionTabs(page).getByRole("link", { name: "Noktalar ve PIN" })).toBeVisible();
  // bugün yalnız açık tur var
  await expect(statBox(page, "Tur sayısı", 1)).toBeVisible();
  await expect(page.getByText(`Bugün · ${longDateTR(today())} · 1 tur devam ediyor`)).toBeVisible();
  await expect(statBox(page, "Tamamlanan", 0)).toBeVisible();
  await expect(statBox(page, "Eksik + zaman aşımı", 0, "0 eksik · 0 zaman aşımı")).toBeVisible();
  await expect(page.getByText("0 eksik · 0 zaman aşımı")).toBeVisible();
  await expect(statBox(page, "Toplam atlanan nokta", 0)).toBeVisible();
  await expect(page.getByText("Kapanan turlarda okutulmayan noktalar")).toBeVisible();
  await expect(cardHeading(page, "Proje bazında")).toBeVisible();
  await expect(page.getByText("Seçili aralıkta her projenin turları; PDF raporu projeye göre alınır.")).toBeVisible();
  await expect(toursHeading(page, `Bugün · ${longDateTR(today())}`)).toBeVisible();
  await expect(page.getByText("1 tur · en yeni üstte · ayrıntı için tura tıklayın · kayıtlar 31 gün saklanır")).toBeVisible();
  await expect(page.getByText("PDF için bir proje seçin.")).toBeVisible();
  // süzgeçler
  await expect(filterSelect(page, "Proje")).toBeVisible();
  await expect(filterSelect(page, "Durum")).toBeVisible();
  await expect(page.getByPlaceholder("Ad ile ara")).toBeVisible();
});

test("DEV-15 Açık tur: Devam ediyor rozeti, Bitiş 'sürüyor', eksikler 'Henüz okutulmayan'", async ({ page }) => {
  await openAs(page, "admin", rapor({ proje: alfa.id }));
  const item = tourItem(page, AHMET, "Devam ediyor");
  await expect(item).toHaveCount(1);
  await expect(item.getByText("sürüyor", { exact: true })).toBeVisible();
  await expect(item.getByText(`Henüz okutulmayan: ${notYetInOpen.join(", ")}`)).toBeVisible();
  // eski panelde sayı, mobil "Nokta" etiketiyle aynı kutuda; tam metin eşleşmesi yerine içerik denetlenir
  await expect(item).toContainText(`1 / ${pts.length}`);
});

test("DEV-21 Proje bazında: turu olmayan projede 'Devriye yok' rozeti ve PDF bağlantısı yok", async ({ page }) => {
  await openAs(page, "admin", RAPOR);
  const table = tableWith(page, "Atlanan nokta");
  const deltaRow = dataRows(table, delta.name);
  await expect(deltaRow.getByText("Devriye yok", { exact: true })).toBeVisible();
  await expect(deltaRow.getByRole("link", { name: "PDF" })).toHaveCount(0);
  await expect(deltaRow.getByRole("link", { name: "Görüntüle" })).toHaveCount(0);
  // açık turu olan alfa: "(1 açık)" ve PDF bağlantıları
  const alfaRow = dataRows(table, alfa.name);
  await expect(alfaRow.getByText("(1 açık)")).toBeVisible();
  await expect(alfaRow.getByRole("link", { name: "PDF" })).toBeVisible();
  await expect(alfaRow.getByRole("link", { name: "Görüntüle" })).toHaveAttribute("target", "_blank");
});

test("DEV-10 Durum süzgeci her değerde yalnız o turları listeler; istatistikler değişmez, açıklamada etiket görünür", async ({ page }) => {
  const range = { bas: day(-2), bit: today() };
  const cases: { durum: string; label: string; count: number; shows: string[]; hides: string[] }[] = [
    { durum: "tamam", label: "Tamamlandı", count: 2, shows: [AHMET, CAN], hides: [MEHMET] },
    { durum: "eksik", label: "Eksik", count: 0, shows: [], hides: [AHMET, MEHMET, CAN] },
    { durum: "zaman_asimi", label: "Zaman aşımı", count: 1, shows: [MEHMET], hides: [AHMET, CAN] },
    { durum: "devam", label: "Devam ediyor", count: 1, shows: [AHMET], hides: [MEHMET, CAN] },
    { durum: "yeni_tur", label: "Yeni turla kapandı", count: 0, shows: [], hides: [AHMET, MEHMET, CAN] },
  ];
  await openAs(page, "admin", rapor(range));
  // durum süzgeci arayüzden: "Zaman aşımı" seçilip Filtrele
  await filterSelect(page, "Durum").selectOption({ label: "Zaman aşımı" });
  await page.getByRole("button", { name: "Filtrele" }).click();
  await expectPath(page, RAPOR, { durum: "zaman_asimi" });

  for (const c of cases) {
    await page.goto(rapor({ ...range, durum: c.durum }));
    await expect(page.getByText(`${c.count} tur (${c.label}) · en yeni üstte`, { exact: false })).toBeVisible();
    // istatistikler durumdan bağımsız: aralıktaki 4 tur
    // ipucu rakamla başlar (tarih aralığı / "0 eksik"): değer ipucuyla birlikte eşlenir
    await expect(statBox(page, "Tur sayısı", 4, `${dmy(range.bas)} – ${dmy(range.bit)}`)).toBeVisible();
    await expect(statBox(page, "Tamamlanan", 2)).toBeVisible();
    await expect(statBox(page, "Eksik + zaman aşımı", 1, "0 eksik · 1 zaman aşımı")).toBeVisible();
    await expect(statBox(page, "Toplam atlanan nokta", missedInTimeout.length)).toBeVisible();
    for (const n of c.shows) await expect(page.getByRole("listitem").filter({ hasText: n }).filter({ hasText: c.label }).first()).toBeVisible();
    for (const n of c.hides) await expect(page.getByRole("listitem").filter({ hasText: n })).toHaveCount(0);
    if (c.count === 0) await expect(page.getByText("Filtreye uyan tur yok", { exact: true })).toBeVisible();
  }
});

test("DEV-11 Personel süzgeci büyük/küçük harf duyarsız; eşleşme yoksa 'Filtreye uyan tur yok'", async ({ page }) => {
  const range = { bas: day(-2), bit: today() };
  await openAs(page, "admin", rapor(range));
  await page.getByPlaceholder("Ad ile ara").fill(mehmet.firstName.toLocaleLowerCase("tr"));
  await page.getByRole("button", { name: "Filtrele" }).click();
  await expectPath(page, RAPOR, { personel: mehmet.firstName.toLocaleLowerCase("tr") });
  await expect(page.getByText("1 tur · en yeni üstte", { exact: false })).toBeVisible();
  await expect(page.getByRole("listitem").filter({ hasText: MEHMET })).toHaveCount(1);
  await expect(page.getByRole("listitem").filter({ hasText: AHMET })).toHaveCount(0);

  await page.goto(rapor({ ...range, personel: mehmet.firstName.toLocaleUpperCase("tr") }));
  await expect(page.getByRole("listitem").filter({ hasText: MEHMET })).toHaveCount(1);

  await page.goto(rapor({ ...range, personel: "zzzqqq" }));
  await expect(page.getByText("Filtreye uyan tur yok", { exact: true })).toBeVisible();
  await expect(page.getByText("Devriye, “Devriye başlat / bitir” QR'ı okutulunca başlar; turlar burada listelenir.")).toBeVisible();
});

// ------------------------------------------------------------------------------------------------ erişim
test("DEV-2 patrol.read izni olmayan merkez kullanıcısı → 404", async ({ page }) => {
  await openAs(page, "kisitli", RAPOR);
  await expectNotFound(page);
});

test("DEV-4 Oturumsuz açılış → / (giriş)", async ({ page }) => {
  await page.goto(RAPOR);
  await expectPath(page, "/");
});

test("DEV-5 Devriye noktası olan tek projeli müşteri: Proje süzgeci yok, Nokta durumu ve Gün raporu PDF doğrudan", async ({ page }) => {
  await openAs(page, "musteri", RAPOR);
  await expect(pageHeading(page, "Devriye Sistemi")).toBeVisible();
  await expect(sectionTabs(page)).toHaveCount(0);
  await expect(filterSelect(page, "Proje")).toHaveCount(0);
  await expect(filterSelect(page, "Durum")).toBeVisible();
  await expect(cardHeading(page, "Nokta durumu")).toBeVisible();
  await expect(cardHeading(page, "Proje bazında")).toHaveCount(0);
  const pdf = page.getByRole("link", { name: "Gün raporu PDF" });
  await expect(pdf).toBeVisible();
  const u = await hrefOf(pdf);
  expect(u.searchParams.get("proje")).toBe(alfa.id);
  expect(u.searchParams.get("tarih")).toBe(today());
});

// ------------------------------------------------------------------------------------------------ tarih aralığı
test("DEV-7 bas 40 gün önce → bugün−30'a sıkışır; bas yarın → bugün", async ({ page }) => {
  await openAs(page, "admin", rapor({ proje: alfa.id, bas: day(-40) }));
  await expect(toursHeading(page, longDateTR(day(-30)))).toBeVisible();
  const u = await hrefOf(page.getByRole("link", { name: "Gün raporu PDF" }));
  expect(u.searchParams.get("tarih")).toBe(day(-30));

  await page.goto(rapor({ proje: alfa.id, bas: day(1) }));
  await expect(toursHeading(page, `Bugün · ${longDateTR(today())}`)).toBeVisible();
  const u2 = await hrefOf(page.getByRole("link", { name: "Gün raporu PDF" }));
  expect(u2.searchParams.get("tarih")).toBe(today());
});

test("DEV-8 Ters aralık yer değiştirir: bas=bugün&bit=5 gün önce → 5 gün önce – bugün", async ({ page }) => {
  await openAs(page, "admin", rapor({ proje: alfa.id, bas: today(), bit: day(-5) }));
  await expect(toursHeading(page, `${dmy(day(-5))} – ${dmy(today())}`)).toBeVisible();
  const u = await hrefOf(page.getByRole("link", { name: "Aralık raporu PDF" }));
  expect(u.searchParams.get("bas")).toBe(day(-5));
  expect(u.searchParams.get("bit")).toBe(today());
});

test("DEV-9 Yalnız bas verilince tek gün: uzun tarih etiketi, 'Gün raporu PDF' ve tarih= parametresi", async ({ page }) => {
  await openAs(page, "admin", rapor({ proje: alfa.id, bas: day(-2) }));
  await expect(toursHeading(page, longDateTR(day(-2)))).toBeVisible();
  await expect(page.getByRole("link", { name: "Aralık raporu PDF" })).toHaveCount(0);
  const u = await hrefOf(page.getByRole("link", { name: "Gün raporu PDF" }));
  expect(u.pathname).toBe("/api/patrol/report");
  expect(u.searchParams.get("tarih")).toBe(day(-2));
  expect(u.searchParams.has("bas")).toBe(false);
});

// ------------------------------------------------------------------------------------------------ proje seçimi ve turlar
test("DEV-12 Proje seçince Proje bazında kaybolur, Nokta durumu gelir; %50 atlanan nokta en üstte", async ({ page }) => {
  await openAs(page, "admin", rapor({ bas: day(-2), bit: day(-1) }));
  await expect(cardHeading(page, "Proje bazında")).toBeVisible();
  await expect(cardHeading(page, "Nokta durumu")).toHaveCount(0);
  await filterSelect(page, "Proje").selectOption({ label: alfa.name });
  await page.getByRole("button", { name: "Filtrele" }).click();
  await expectPath(page, RAPOR, { proje: alfa.id });

  await expect(cardHeading(page, "Proje bazında")).toHaveCount(0);
  await expect(cardHeading(page, "Nokta durumu")).toBeVisible();
  await expect(page.getByText(`${pts.length} noktadan ${missedInTimeout.length} tanesi en az bir turda atlandı · en çok atlanan üstte.`)).toBeVisible();
  const table = tableWith(page, "Atlanma oranı");
  await expect(dataRows(table)).toHaveCount(pts.length);
  // en çok atlanan üstte (eşitlikte özgün sıra)
  await expect(dataRows(table).first()).toContainText(missedInTimeout[0]);
  await expect(dataRows(table).last()).toContainText(pts[0].name);
  for (const name of missedInTimeout) {
    // 1 turda okutuldu, 1 turda atlandı → %50 (≥%50 satır kırmızı zeminli; zemin rengi erişilebilir değil, oran denetlenir)
    await expect(page.getByRole("progressbar", { name: `${name}: turların %50'inde atlandı` })).toHaveAttribute("aria-valuenow", "50");
  }
  await expect(page.getByRole("progressbar", { name: `${pts[0].name}: turların %0'inde atlandı` })).toHaveAttribute("aria-valuenow", "0");
});

test("DEV-13 Tur satırına tıklanınca okutmalar açılır; ilk başlat/bitir okutması 'Başlangıç', sonraki 'Bitiş'", async ({ page }) => {
  await openAs(page, "admin", rapor({ proje: alfa.id, bas: day(-1) }));
  const item = tourItem(page, AHMET, "Tamamlandı");
  await expect(item).toHaveCount(1);
  const start = item.getByRole("cell", { name: "Başlangıç", exact: true });
  await expect(start).toBeHidden();
  await item.getByText(AHMET, { exact: true }).click();
  await expect(start).toBeVisible();
  await expect(item.getByRole("cell", { name: "Bitiş", exact: true })).toBeVisible();
  for (const p of pts) await expect(item.getByRole("cell", { name: p.name, exact: true })).toBeVisible();
  // okutma sırası: başlangıç en üstte, bitiş en altta
  const rows = dataRows(item.getByRole("table"));
  await expect(rows.first()).toContainText("Başlangıç");
  await expect(rows.last()).toContainText("Bitiş");
});

test("DEV-14 Zaman aşımı turu: Bitiş 'son okutma SS:DD', açılınca 'Görevli turu bitirmedi; …' notu", async ({ page }) => {
  await openAs(page, "admin", rapor({ proje: alfa.id, bas: day(-2) }));
  const item = tourItem(page, MEHMET, "Zaman aşımı");
  await expect(item).toHaveCount(1);
  await expect(item.getByText(/^son okutma \d{2}:\d{2}$/)).toBeVisible();
  await expect(item.getByText(`Atlanan: ${missedInTimeout.join(", ")}`)).toBeVisible();
  const note = item.getByText("Görevli turu bitirmedi; son okutmadan 1 saat sonra kendiliğinden kapandı.");
  await expect(note).toBeHidden();
  await item.getByText(MEHMET, { exact: true }).click();
  await expect(note).toBeVisible();
});

test("DEV-16 Noktadan uzak okutma: kırmızı 'N m uzakta' + '±isabet'; tıklayınca Google Maps yeni sekmede", async ({ page }) => {
  await page.context().route(/maps\.google\.com/, (r) => r.fulfill({ status: 200, contentType: "text/html", body: "<title>harita</title>" }));
  await openAs(page, "admin", rapor({ proje: alfa.id, bas: day(-1) }));
  const item = tourItem(page, AHMET, "Tamamlandı");
  await item.getByText(AHMET, { exact: true }).click();
  // seed: dünkü turda 2. noktanın okutması isabet payı düşülse de 150 m'den uzak
  const far = item.getByRole("link", { name: /^\d+ m uzakta\s*±\d+$/ });
  await expect(far).toHaveCount(1);
  await expect(far).toHaveAttribute("target", "_blank");
  expect((await hrefOf(far)).href).toMatch(/^https:\/\/maps\.google\.com\/\?q=-?\d+\.\d{6},-?\d+\.\d{6}$/);
  // yakın okutma uyarısız: "N m"
  await expect(item.getByRole("link", { name: /^\d+ m\s*±\d+$/ })).toHaveCount(1);
  // konumsuz okutma: "—"
  await expect(item.getByRole("cell", { name: "—", exact: true }).first()).toBeVisible();
  const [popup] = await Promise.all([page.waitForEvent("popup"), far.click()]);
  expect(popup.url()).toContain("maps.google.com/?q=");
});

test("DEV-17 ?sayfa=99 son sayfaya yönlenir; 10 ve altı turda sayfalama çizilmez", async ({ page }) => {
  await openAs(page, "admin", rapor({ bas: day(-2), bit: today(), sayfa: "99" }));
  // 4 tur → tek sayfa: sayfa parametresi düşer
  await page.waitForURL((u) => u.pathname === RAPOR && !u.searchParams.has("sayfa"));
  await expect(page.getByText("4 tur · en yeni üstte", { exact: false })).toBeVisible();
  await expect(pagination(page)).toHaveCount(0);
});

// ------------------------------------------------------------------------------------------------ PDF
test("DEV-18 'Aralık raporu PDF' süzgeçlerle indirilir; 'Görüntüle' goster=1 ile yeni sekmede açar", async ({ page }) => {
  await openAs(page, "admin", rapor({ proje: alfa.id, bas: day(-2), bit: today() }));
  const dl = page.getByRole("link", { name: "Aralık raporu PDF" });
  const u = await hrefOf(dl);
  expect(u.pathname).toBe("/api/patrol/report");
  expect(Object.fromEntries(u.searchParams)).toEqual({ proje: alfa.id, bas: day(-2), bit: today() });
  const out = await expectPdf(page, u.pathname + u.search, { filename: `devriye-raporu-${day(-2)}_${today()}.pdf` });
  expect(out.pages).toBeGreaterThan(0);
  const disp = (await page.request.get(u.pathname + u.search)).headers()["content-disposition"];
  expect(disp).toMatch(/^attachment;/);

  const view = page.getByRole("link", { name: "Görüntüle" });
  await expect(view).toHaveAttribute("target", "_blank");
  const v = await hrefOf(view);
  expect(v.searchParams.get("goster")).toBe("1");
  const inline = await page.request.get(v.pathname + v.search);
  expect(inline.status()).toBe(200);
  expect(inline.headers()["content-type"]).toContain("application/pdf");
  expect(inline.headers()["content-disposition"]).toMatch(/^inline;/);
  // Yeni sekmenin adresi değil isteği denetlenir: başsız Chromium PDF'i sekmede göstermez, sekmenin adresi boş kalabilir.
  const requested = page.context().waitForEvent("request", (r) => new URL(r.url()).pathname === v.pathname);
  const [popup] = await Promise.all([page.waitForEvent("popup"), view.click()]);
  expect(new URL((await requested).url()).searchParams.get("goster")).toBe("1");
  await popup.close();

  // durum ve personel süzgeçleri bağlantıya taşınır
  await page.goto(rapor({ proje: alfa.id, bas: day(-2), bit: today(), durum: "tamam", personel: ahmet.firstName }));
  const f = await hrefOf(page.getByRole("link", { name: "Aralık raporu PDF" }));
  expect(f.searchParams.get("durum")).toBe("tamam");
  expect(f.searchParams.get("personel")).toBe(ahmet.firstName);
  await expectPdf(page, f.pathname + f.search, { filename: `devriye-raporu-${day(-2)}_${today()}.pdf` });
});

test("DEV-19 API: geçersiz proje 400, 40 günlük aralık 400, başka firmanın projesi 404, oturumsuz 401", async ({ page, request }) => {
  await openAs(page, "musteri", RAPOR);
  const bad = await page.request.get(api({ proje: "abc", tarih: today() }));
  expect(bad.status()).toBe(400);
  expect(await bad.text()).toBe("Geçersiz istek");
  const noDate = await page.request.get(api({ proje: alfa.id }));
  expect(noDate.status()).toBe(400);
  const long = await page.request.get(api({ proje: alfa.id, bas: day(-40), bit: today() }));
  expect(long.status()).toBe(400);
  expect(await long.text()).toBe("Aralık çok uzun");
  const other = await fetchOutput(page.request, api({ proje: delta.id, tarih: today() }));
  expect(other.status).toBe(404);
  const own = await fetchOutput(page.request, api({ proje: alfa.id, tarih: today() }));
  expect(own.status).toBe(200);
  expect(own.filename).toBe(`devriye-raporu-${today()}.pdf`);
  // oturumsuz istek (tarayıcı çerezleri olmayan istemci)
  const anon = await request.get(api({ proje: alfa.id, tarih: today() }));
  expect(anon.status()).toBe(401);
});

// ------------------------------------------------------------------------------------------------ veri değiştirenler (sonda)
test("DEV-3 devriye modülü kapalı müşteri → 404; modül açık ama patrol.read yok → 404", async ({ page, browser }) => {
  await setModule(browser, "devriye", false);
  try {
    await openAs(page, "musteri", RAPOR);
    await expectNotFound(page);
  } finally {
    await setModule(browser, "devriye", true);
  }
  await page.context().clearCookies();
  await openAs(page, "musteriDar", RAPOR);
  await expectNotFound(page);
});

test("DEV-6 Aktif kontrol noktası olan proje yokken yalnız süzgeç + 'Devriye noktası tanımlı proje yok'", async ({ page, browser }) => {
  // müşterinin tek devriye projesindeki (alfa) tüm aktif noktalar pasife alınır
  await asAdmin(browser, async (admin) => {
    await admin.goto(`/devriye/noktalar/${alfa.id}`);
    const table = tableWith(admin, "Sıra");
    for (const p of pts) {
      const row = dataRows(table, p.name);
      await row.getByRole("button", { name: "Pasife al" }).click();
      await expect(row.getByRole("button", { name: "Aktifleştir" })).toBeVisible();
    }
  });
  await openAs(page, "musteri", RAPOR);
  await expect(page.getByText("Devriye noktası tanımlı proje yok", { exact: true })).toBeVisible();
  await expect(page.getByText("Noktalar ve PIN sekmesinden projeye nokta ekleyin.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Filtrele" })).toBeVisible();
  await expect(page.getByText("Tur sayısı", { exact: true })).toHaveCount(0);
  await expect(cardHeading(page, /^Turlar · /)).toHaveCount(0);
});
