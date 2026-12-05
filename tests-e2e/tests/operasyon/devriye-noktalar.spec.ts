/**
 * Devriye › Noktalar ve PIN: /devriye/pinler, /devriye/noktalar, /devriye/noktalar/ekle, /devriye/noktalar/[id].
 * Envanter: operasyon.md § 1. Sıra: önce yalnız okuyanlar, sonra epsilon (noktasız, PIN'siz) ve alfa üzerinde değişiklikler.
 */
import type { Page } from "@playwright/test";
import { expect, freshData, fx, reseed, test, exactLabel } from "../../lib/harness";
import {
  alertMsg, asAdmin, cardHeading, confirmDialog, confirmWith, dataRows, expectNoPermission, expectNotFound, expectPath, hrefOf,
  openAs, pageHeading, sectionTabs, setRolePerms, statusMsg, tableWith, filterSelect,
} from "./_helpers";

freshData();

const LIST = "/devriye/noktalar";
const detail = (id: string) => `${LIST}/${id}`;
/** Devriye yapılabilen hizmet alanları (src/app/(app)/devriye/(sekme)/noktalar/lines.ts). */
const PATROL_LINES = ["guvenlik", "danisma_tesis", "tesis_yonetimi"];
const { alfa, beta, delta, epsilon } = fx.projects;
const pts = fx.patrol.alfa.points;
const eligible = Object.values(fx.projects).filter((p) => PATROL_LINES.includes(p.serviceLine) && p.status !== "closed");
const withPoints = [alfa, delta];
const orgName = (key: string) => (fx.organizations as Record<string, { name: string }>)[key].name;

/** Kaynaktaki zayıf PIN kuralı (lib/patrol.ts newPatrolPin). */
const weakPin = (p: string) => /^(\d)\1{3}$/.test(p) || "0123456789".includes(p) || "9876543210".includes(p);

const pointsTable = (page: Page) => tableWith(page, "Sıra");
const pointRow = (page: Page, name: string) => dataRows(pointsTable(page), name);
/** Büyük PIN gösterimi (4 hane, yalnız rakam). */
const pinText = (page: Page) => page.getByText(/^\d{4}$/);

// ------------------------------------------------------------------------------------------------ yönlendirmeler
test("DEV-23 Merkez /devriye/pinler → /devriye/noktalar", async ({ page }) => {
  await openAs(page, "admin", "/devriye/pinler");
  await expectPath(page, LIST);
});

test("DEV-24 Müşteri /devriye/pinler → /devriye/noktalar → /panel", async ({ page }) => {
  await openAs(page, "musteri", "/devriye/pinler");
  await expectPath(page, "/panel");
});

test("DEV-27 /devriye/noktalar?proje=<uuid> → /devriye/noktalar/<uuid>", async ({ page }) => {
  await openAs(page, "admin", `${LIST}?proje=${alfa.id}`);
  await expectPath(page, detail(alfa.id));
});

test("DEV-31 /devriye/noktalar/ekle?proje=<uuid> → /devriye/noktalar/<uuid>", async ({ page }) => {
  await openAs(page, "admin", `${LIST}/ekle?proje=${alfa.id}`);
  await expectPath(page, detail(alfa.id));
});

test("DEV-32 /devriye/noktalar/ekle parametresiz ya da geçersiz → /devriye/noktalar", async ({ page }) => {
  await openAs(page, "admin", `${LIST}/ekle`);
  await expectPath(page, LIST);
  await page.goto(`${LIST}/ekle?proje=abc`);
  await expectPath(page, LIST);
});

// ------------------------------------------------------------------------------------------------ liste
test("DEV-25 Liste yalnız güvenlik/danışma/tesis yönetimi ve kapalı olmayan projeleri gösterir", async ({ page }) => {
  await openAs(page, "admin", LIST);
  await expect(pageHeading(page, "Devriye Sistemi")).toBeVisible();
  await expect(sectionTabs(page).getByRole("link", { name: "Noktalar ve PIN" })).toHaveAttribute("aria-current", "page");
  await expect(cardHeading(page, `${eligible.length} proje`)).toBeVisible();
  const table = tableWith(page, "Noktalar");
  await expect(dataRows(table)).toHaveCount(eligible.length);
  for (const p of eligible) await expect(table.getByRole("link", { name: p.name, exact: true })).toBeVisible();
  for (const p of Object.values(fx.projects).filter((p) => !eligible.includes(p))) {
    await expect(table.getByText(p.name, { exact: true })).toHaveCount(0);
  }
  await expect(table.getByText(beta.name, { exact: true })).toHaveCount(0);
  // nokta sayıları ve PIN (alfa: 3 aktif · 1 pasif)
  const alfaRow = dataRows(table, alfa.name);
  await expect(alfaRow.getByRole("cell", { name: `${pts.length} aktif · 1 pasif` })).toBeVisible();
  await expect(alfaRow.getByRole("cell", { name: fx.patrol.alfa.pin, exact: true })).toBeVisible();
  await expect(alfaRow.getByRole("cell", { name: orgName(alfa.org), exact: true })).toBeVisible();
  await expect(alfaRow.getByRole("link", { name: "Noktaları yönet" })).toHaveAttribute("href", detail(alfa.id));
});

test("DEV-29 PIN'siz projede 'PIN yok', duraklatılmış projede 'Duraklatıldı', noktasızda 'Nokta yok'", async ({ page }) => {
  await openAs(page, "admin", LIST);
  const row = dataRows(tableWith(page, "Noktalar"), epsilon.name);
  await expect(row.getByText("PIN yok", { exact: true })).toBeVisible();
  await expect(row.getByText("Duraklatıldı", { exact: true })).toBeVisible();
  await expect(row.getByText("Nokta yok", { exact: true })).toBeVisible();
  await expect(row.getByRole("cell", { name: "—", exact: true })).toBeVisible();
});

test("DEV-30 Noktası olan projeler noktası olmayanların üstünde", async ({ page }) => {
  await openAs(page, "admin", LIST);
  const rows = dataRows(tableWith(page, "Noktalar"));
  const sorted = [...withPoints].sort((a, b) => a.name.localeCompare(b.name, "tr"));
  for (const [i, p] of sorted.entries()) await expect(rows.nth(i)).toContainText(p.name);
  await expect(rows.last()).toContainText(epsilon.name);
});

test("DEV-28 8 ve altı projede süzgeç çubuğu yok; ara=xyz → 'Aramaya uyan proje yok'", async ({ page }) => {
  await openAs(page, "admin", LIST);
  expect(eligible.length).toBeLessThanOrEqual(8);
  await expect(page.getByRole("button", { name: "Filtrele" })).toHaveCount(0);
  await expect(page.getByPlaceholder("Proje veya firma adı…")).toHaveCount(0);
  await page.goto(`${LIST}?ara=xyz`);
  await expect(page.getByText("Aramaya uyan proje yok", { exact: true })).toBeVisible();
  await expect(cardHeading(page, "0 proje")).toBeVisible();
  // firma adıyla arama da çalışır
  await page.goto(`${LIST}?ara=${encodeURIComponent(orgName(delta.org).split(" ")[0].toLocaleLowerCase("tr"))}`);
  await expect(dataRows(tableWith(page, "Noktalar"))).toHaveCount(1);
  await expect(page.getByRole("link", { name: delta.name, exact: true })).toBeVisible();
});

test("DEV-26 Müşteri → /panel; patrol.manage olmayan merkez → /merkez?yetki=yok", async ({ page }) => {
  await openAs(page, "musteri", LIST);
  await expectPath(page, "/panel");
  await page.context().clearCookies();
  await openAs(page, "kisitli", LIST);
  await expectNoPermission(page);
});

// ------------------------------------------------------------------------------------------------ proje ekranı (okuma)
test("DEV-33 Proje ekranı: başlık, PIN kartı, ekleme formu, 'Nasıl çalışır' 3 adım", async ({ page }) => {
  await openAs(page, "admin", detail(alfa.id));
  await expect(cardHeading(page, alfa.name)).toBeVisible();
  await expect(page.getByText(orgName(alfa.org), { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Tüm projeler" })).toHaveAttribute("href", LIST);
  await expect(page.getByRole("link", { name: `Tüm etiketleri yazdır (${pts.length + 1})` })).toBeVisible();
  // başlat / bitir etiketi
  await expect(cardHeading(page, "Devriye başlat / bitir etiketi")).toBeVisible();
  await expect(page.getByText("QR içeriği", { exact: true })).toBeVisible();
  await expect(page.getByText(fx.patrol.alfa.tourCode, { exact: true })).toBeVisible();
  // PIN
  await expect(cardHeading(page, "Proje PIN'i")).toBeVisible();
  await expect(page.getByText(fx.patrol.alfa.pin, { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "PIN'i değiştir" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Kaldır", exact: true })).toBeVisible();
  // ekleme formu
  await expect(cardHeading(page, "Nokta ekle")).toBeVisible();
  await expect(page.getByLabel("Nokta adları")).toBeVisible();
  await expect(page.getByRole("button", { name: "Noktaları ekle" })).toBeVisible();
  // nasıl çalışır
  await expect(cardHeading(page, "Nasıl çalışır")).toBeVisible();
  for (const step of ["Başlat:", "Noktalar:", "Bitir:"]) await expect(page.getByText(step, { exact: true })).toBeVisible();
  await expect(page.getByText(/Bitirilmezse son okutmadan 1 saat sonra kendiliğinden kapanır; raporda “Zaman aşımı” görünür\./)).toBeVisible();
  // nokta listesi: yalnız kontrol noktaları (pasif dahil)
  await expect(cardHeading(page, `${pts.length + 1} nokta`)).toBeVisible();
  await expect(dataRows(pointsTable(page))).toHaveCount(pts.length + 1);
  const inactive = pointRow(page, fx.patrol.alfa.inactivePoint.name);
  await expect(inactive.getByText("Pasif", { exact: true })).toBeVisible();
  await expect(inactive.getByRole("button", { name: "Aktifleştir" })).toBeVisible();
  await expect(inactive.getByRole("link", { name: "Etiketi yazdır" })).toHaveCount(0);
  // konum: konumu olan noktada "Haritada gör" + "Sıfırla", olmayanda "İlk okutmada öğrenilecek"
  await expect(pointRow(page, pts[0].name).getByRole("link", { name: "Haritada gör" })).toHaveAttribute("target", "_blank");
  await expect(pointRow(page, pts[2].name).getByText("İlk okutmada öğrenilecek", { exact: true })).toBeVisible();
  for (const p of pts) await expect(pointRow(page, p.name).getByText(p.code, { exact: true })).toBeVisible();
});

test("DEV-34 PATROL_LINES dışı (temizlik) proje ve var olmayan uuid → 404", async ({ page }) => {
  await openAs(page, "admin", detail(beta.id));
  await expectNotFound(page);
  await page.goto(detail(fx.id("30", 99)));
  await expectNotFound(page);
});

test("DEV-47 'Okutma kayıtları' → /devriye/rapor?proje=<id>, proje seçili açılır", async ({ page }) => {
  await openAs(page, "admin", detail(alfa.id));
  await page.getByRole("link", { name: "Okutma kayıtları" }).click();
  await expectPath(page, "/devriye/rapor", { proje: alfa.id });
  await expect(filterSelect(page, "Proje")).toHaveValue(alfa.id);
  await expect(cardHeading(page, "Nokta durumu")).toBeVisible();
});

// ------------------------------------------------------------------------------------------------ nokta ekleme (epsilon)
test("DEV-41 DEV-38 İlk noktalar eklenince başlat/bitir etiketi oluşur; adlar baş harfleri büyük, kodlar DVR-", async ({ page }) => {
  await openAs(page, "admin", detail(epsilon.id));
  await expect(page.getByText("Projeye ilk noktayı eklediğinizde bu etiket kendiliğinden oluşur.")).toBeVisible();
  await expect(page.getByText("Bu projede henüz nokta yok", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: /^Tüm etiketleri yazdır/ })).toHaveCount(0);

  const box = page.getByLabel("Nokta adları");
  await box.fill("a blok girişi\notopark -1");
  await page.getByRole("button", { name: "Noktaları ekle" }).click();
  await expect(statusMsg(page, "2 nokta eklendi. Etiketlerini yazdırabilirsiniz.")).toBeVisible();
  await expect(box).toHaveValue("");

  await expect(cardHeading(page, "2 nokta")).toBeVisible();
  await expect(pointRow(page, "A Blok Girişi")).toHaveCount(1);
  await expect(pointRow(page, "Otopark -1")).toHaveCount(1);
  await expect(pointsTable(page).getByText(/^DVR-[2-9A-HJ-NP-Z]{8}$/)).toHaveCount(2);
  // DEV-41: başlat / bitir etiketi kendiliğinden oluştu
  await expect(page.getByText("Projeye ilk noktayı eklediğinizde bu etiket kendiliğinden oluşur.")).toHaveCount(0);
  await expect(page.getByText("QR içeriği", { exact: true })).toBeVisible();
  await expect(page.getByText("Henüz okutulmadı", { exact: true }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Tüm etiketleri yazdır (3)" })).toBeVisible();
});

test("DEV-39 Mevcut ad atlanır ('Zaten olduğu için atlananlar'); yalnız mevcut adlar → hata ve alan hatası", async ({ page }) => {
  await openAs(page, "admin", detail(epsilon.id));
  const box = page.getByLabel("Nokta adları");
  await box.fill("otopark -1\nyangın kapısı");
  await page.getByRole("button", { name: "Noktaları ekle" }).click();
  await expect(statusMsg(page, "“Yangın Kapısı” eklendi. Zaten olduğu için atlananlar: Otopark -1")).toBeVisible();

  await box.fill("A BLOK GİRİŞİ");
  await page.getByRole("button", { name: "Noktaları ekle" }).click();
  await expect(alertMsg(page, "Yazdığınız adların hepsi bu projede zaten var.")).toBeVisible();
  await expect(alertMsg(page, "Bu adlarda nokta zaten var")).toBeVisible();
  await expect(cardHeading(page, "3 nokta")).toBeVisible();
});

test("DEV-40 Ekleme doğrulaması: boş, 1 karakter, 51 satır", async ({ page }) => {
  await openAs(page, "admin", detail(epsilon.id));
  const box = page.getByLabel("Nokta adları");
  const submit = page.getByRole("button", { name: "Noktaları ekle" });
  await submit.click();
  await expect(alertMsg(page, "En az bir nokta adı yazın")).toBeVisible();
  await box.fill("A");
  await submit.click();
  await expect(alertMsg(page, "Her nokta adı 2–80 karakter olmalı")).toBeVisible();
  await box.fill(Array.from({ length: 51 }, (_, i) => `Nokta ${i + 1}`).join("\n"));
  await submit.click();
  await expect(alertMsg(page, "Bir seferde en fazla 50 nokta eklenebilir")).toBeVisible();
  await expect(cardHeading(page, "3 nokta")).toBeVisible();
});

test("DEV-42 Satır içi ad değiştirme: Enter kaydeder (QR aynı), aynı ad / tek harf hatası, Esc vazgeçer", async ({ page }) => {
  await openAs(page, "admin", detail(epsilon.id));
  const code = (await pointRow(page, "A Blok Girişi").getByText(/^DVR-/).innerText()).trim();
  await page.getByRole("button", { name: "A Blok Girişi — adını değiştir" }).click();
  const input = page.getByLabel(exactLabel("Nokta adı"));
  await expect(input).toBeFocused();
  await input.fill("Otopark Giriş");
  await input.press("Enter");
  await expect(input).toHaveCount(0);
  await expect(pointRow(page, "Otopark Giriş").getByText(code, { exact: true })).toBeVisible();
  await expect(pointRow(page, "A Blok Girişi")).toHaveCount(0);

  await page.getByRole("button", { name: "Yangın Kapısı — adını değiştir" }).click();
  await input.fill("otopark -1");
  await input.press("Enter");
  await expect(alertMsg(page, "Bu projede aynı adda başka bir nokta var.")).toBeVisible();
  await input.fill("A");
  await page.getByRole("button", { name: "Kaydet", exact: true }).click();
  await expect(alertMsg(page, "Nokta adı 2–80 karakter olmalı.")).toBeVisible();
  await input.press("Escape");
  await expect(input).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Yangın Kapısı — adını değiştir" })).toBeVisible();
});

test("DEV-43 ↑ ile 2. satır 1. sıraya çıkar; ilk satırda ↑, son satırda ↓ görünmez", async ({ page }) => {
  await openAs(page, "admin", detail(epsilon.id));
  const rows = dataRows(pointsTable(page));
  await expect(rows.nth(0)).toContainText("Otopark Giriş");
  await expect(rows.nth(1)).toContainText("Otopark -1");
  await expect(page.getByRole("button", { name: "Otopark Giriş — yukarı taşı" })).toBeHidden();
  await expect(page.getByRole("button", { name: "Yangın Kapısı — aşağı taşı" })).toBeHidden();
  await page.getByRole("button", { name: "Otopark -1 — yukarı taşı" }).click();
  await expect(rows.nth(0)).toContainText("Otopark -1");
  await expect(rows.nth(1)).toContainText("Otopark Giriş");
  await expect(page.getByRole("button", { name: "Otopark -1 — yukarı taşı" })).toBeHidden();
  await expect(page.getByRole("button", { name: "Otopark Giriş — yukarı taşı" })).toBeVisible();
});

// ------------------------------------------------------------------------------------------------ PIN
test("DEV-35 PIN yokken 'PIN oluştur' 4 haneli, zayıf olmayan PIN üretir (tekrarla gözlem)", async ({ page }) => {
  await openAs(page, "admin", detail(epsilon.id));
  await expect(page.getByText("PIN yok: bu projede devriye başlatılamaz. Bir PIN oluşturup görevlilerle paylaşın.")).toBeVisible();
  await page.getByRole("button", { name: "PIN oluştur" }).click();
  await expect(pinText(page)).toHaveCount(1);
  const seen = [(await pinText(page).innerText()).trim()];
  for (let i = 0; i < 4; i++) {
    await page.getByRole("button", { name: "PIN'i değiştir" }).click();
    await confirmWith(page, "PIN'i değiştir");
    // sunucu eylemi + sayfa yenilemesi test veritabanında 5 sn'yi aşabiliyor
    await expect(pinText(page)).not.toHaveText(seen[seen.length - 1], { timeout: 20_000 });
    seen.push((await pinText(page).innerText()).trim());
  }
  for (const p of seen) {
    expect(p).toMatch(/^\d{4}$/);
    expect(weakPin(p), `zayıf PIN üretildi: ${p}`).toBe(false);
  }
});

test("DEV-36 'PIN'i değiştir' onay penceresi: Vazgeç değiştirmez, onay farklı PIN üretir", async ({ page }) => {
  await openAs(page, "admin", detail(alfa.id));
  const old = fx.patrol.alfa.pin;
  await page.getByRole("button", { name: "PIN'i değiştir" }).click();
  const dlg = confirmDialog(page);
  await expect(dlg.getByRole("heading", { name: "PIN değiştirilsin mi?" })).toBeVisible();
  await expect(dlg.getByText("Eski PIN hemen geçersiz olur; yeni PIN'i görevlilere bildirmeniz gerekir.")).toBeVisible();
  await dlg.getByRole("button", { name: "Vazgeç" }).click();
  await expect(dlg).toBeHidden();
  await expect(pinText(page)).toHaveText(old);

  await page.getByRole("button", { name: "PIN'i değiştir" }).click();
  await confirmWith(page, "PIN'i değiştir");
  await expect(pinText(page)).not.toHaveText(old);
  await expect(pinText(page)).toHaveText(/^\d{4}$/);
});

test("DEV-37 'Kaldır' onaylanınca 'PIN yok: …' kutusu ve listede 'PIN yok' rozeti", async ({ page }) => {
  await openAs(page, "admin", detail(alfa.id));
  await page.getByRole("button", { name: "Kaldır", exact: true }).click();
  const dlg = confirmDialog(page);
  await expect(dlg.getByRole("heading", { name: "PIN kaldırılsın mı?" })).toBeVisible();
  await expect(dlg.getByText("PIN yokken bu projede devriye başlatılamaz.")).toBeVisible();
  await confirmWith(page, "Kaldır");
  await expect(page.getByText("PIN yok: bu projede devriye başlatılamaz. Bir PIN oluşturup görevlilerle paylaşın.")).toBeVisible();
  await expect(page.getByRole("button", { name: "PIN oluştur" })).toBeVisible();
  await page.goto(LIST);
  await expect(dataRows(tableWith(page, "Noktalar"), alfa.name).getByText("PIN yok", { exact: true })).toBeVisible();
});

// ------------------------------------------------------------------------------------------------ durum, konum, silme (alfa)
test("DEV-44 'Pasife al' → Pasif rozeti, 'Etiketi yazdır' kalkar, toplam etiket 1 azalır; 'Aktifleştir' geri alır", async ({ page }) => {
  await openAs(page, "admin", detail(alfa.id));
  const total = pts.length + 1;
  const row = pointRow(page, pts[1].name);
  await expect(row.getByText("Aktif", { exact: true })).toBeVisible();
  await expect(row.getByRole("link", { name: "Etiketi yazdır" })).toBeVisible();
  await expect(page.getByRole("link", { name: `Tüm etiketleri yazdır (${total})` })).toBeVisible();
  await row.getByRole("button", { name: "Pasife al" }).click();
  // sunucu eylemi + sayfa yenilemesi test veritabanında 5 sn'yi aşabiliyor
  await expect(row.getByText("Pasif", { exact: true })).toBeVisible({ timeout: 20_000 });
  await expect(row.getByRole("link", { name: "Etiketi yazdır" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: `Tüm etiketleri yazdır (${total - 1})` })).toBeVisible();
  await row.getByRole("button", { name: "Aktifleştir" }).click();
  await expect(row.getByText("Aktif", { exact: true })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole("link", { name: `Tüm etiketleri yazdır (${total})` })).toBeVisible();
});

test("DEV-46 Konumu olan noktada 'Sıfırla' onayı → 'İlk okutmada öğrenilecek'", async ({ page }) => {
  await openAs(page, "admin", detail(alfa.id));
  const row = pointRow(page, pts[1].name);
  await row.getByRole("button", { name: "Sıfırla" }).click();
  const dlg = confirmDialog(page);
  await expect(dlg.getByRole("heading", { name: `“${pts[1].name}” noktasının konumu sıfırlansın mı?` })).toBeVisible();
  await expect(dlg.getByText("Konum silinir; noktada yapılacak ilk isabetli okutmadan yeniden öğrenilir.")).toBeVisible();
  await confirmWith(page, "Sıfırla");
  await expect(row.getByText("İlk okutmada öğrenilecek", { exact: true })).toBeVisible();
  await expect(row.getByRole("link", { name: "Haritada gör" })).toHaveCount(0);
});

test("DEV-45 Okutmasız nokta silinir; okutması olan nokta silinmez, pasife alınır", async ({ page }) => {
  await openAs(page, "admin", detail(epsilon.id));
  // "Yangın Kapısı" DEV-39'da eklenir. Önceki bir test kırılıp işçi yeniden başladıysa veri yeniden yüklenmiştir
  // (epsilon'da nokta yok): nokta burada yeniden eklenir.
  await expect(page.getByLabel("Nokta adları")).toBeVisible(); // akışla gelen sayfa yerleşti
  if ((await pointRow(page, "Yangın Kapısı").count()) === 0) {
    await page.getByLabel("Nokta adları").fill("Yangın Kapısı");
    await page.getByRole("button", { name: "Noktaları ekle" }).click();
    await expect(pointRow(page, "Yangın Kapısı")).toHaveCount(1);
  }
  const before = Number((await cardHeading(page, /^\d+ nokta$/).innerText()).split(" ")[0]);
  await page.getByRole("button", { name: "Yangın Kapısı — sil" }).click();
  const dlg = confirmDialog(page);
  await expect(dlg.getByRole("heading", { name: "“Yangın Kapısı” silinsin mi?" })).toBeVisible();
  await expect(dlg.getByText("Okutma kaydı olan nokta silinmez, pasife alınır (raporlar bozulmasın diye).")).toBeVisible();
  await confirmWith(page, "Sil");
  await expect(pointRow(page, "Yangın Kapısı")).toHaveCount(0);
  await expect(cardHeading(page, `${before - 1} nokta`)).toBeVisible();

  await page.goto(detail(alfa.id));
  await page.getByRole("button", { name: `${pts[0].name} — sil` }).click();
  await confirmWith(page, "Sil");
  const row = pointRow(page, pts[0].name);
  await expect(row.getByText("Pasif", { exact: true })).toBeVisible({ timeout: 20_000 });
  await expect(cardHeading(page, `${pts.length + 1} nokta`)).toBeVisible();
});

test("DEV-48 patrol.manage yetkisi geri alınan kullanıcının eylemi değişiklik yapmaz", async ({ page, browser }) => {
  const role = fx.roles.kisitli.name;
  await setRolePerms(browser, { scope: "staff", roleName: role, add: ["patrol.manage"] });
  try {
    await openAs(page, "kisitli", detail(delta.id));
    const target = fx.patrol.delta.points[0].name;
    const row = pointRow(page, target);
    await expect(row.getByRole("button", { name: "Pasife al" })).toBeVisible();
    // form ekrandayken yetki kaldırılır; sunucu eylemi (assertStaff) reddeder
    await setRolePerms(browser, { scope: "staff", roleName: role, remove: ["patrol.manage"] });
    await row.getByRole("button", { name: "Pasife al" }).click();
    await asAdmin(browser, async (admin) => {
      await admin.goto(detail(delta.id));
      await expect(pointRow(admin, target).getByText("Aktif", { exact: true })).toBeVisible();
    });
    await page.goto(detail(delta.id));
    await expectNoPermission(page);
  } finally {
    reseed();
  }
});
