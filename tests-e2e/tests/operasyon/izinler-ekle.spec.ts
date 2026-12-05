/**
 * İZİN YÖNETİMİ — /izinler/ekle (envanter §2). Form önerileri ve doğrulamaları; en sonda kayıt oluşturan testler.
 * Tarihler bugüne göre hesaplanır: envanterdeki "Pazartesi 07.12.2026" yerine bugünden sonraki ilk Pazartesi kullanılır.
 */
import type { Page } from "@playwright/test";
import { expect, fetchOutput, freshData, fx, loginAs, logout, test, exactLabel } from "../../lib/harness";
import {
  alertMsg, cardHeading, chooseOption, dataRows, day, dayButtonName, expectNoPermission, expectPath, goToMonth, hrefOf, pdfFile,
  pickDate, statusMsg, tableWith, today,
} from "./_helpers";

freshData();

// ------------------------------------------------------------------------------------------------ yerel yardımcılar
type PKey = keyof typeof fx.personnel;
type Person = { fullName: string; firstName: string; lastName: string; project: keyof typeof fx.projects };
const person = (k: PKey) => fx.personnel[k] as unknown as Person;

/** Formdaki personel seçeneği: "Ad Soyad — Proje". */
async function choosePerson(page: Page, k: PKey) {
  const p = person(k);
  await chooseOption(page, "Personel adı", `${p.fullName} — ${fx.projects[p.project].name}`, p.fullName);
}

/** ISO gününe n gün ekler (UTC, saat dilimsiz). */
const plus = (iso: string, n: number) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
/** Yarından itibaren ilk Pazartesi. */
function nextMonday(): string {
  let d = day(1);
  while (new Date(`${d}T00:00:00Z`).getUTCDay() !== 1) d = plus(d, 1);
  return d;
}
/** Formdaki özet biçimi: "14.12.2026 Pazartesi" (leave-forms.tsx trDate). */
const trDate = (iso: string) =>
  new Intl.DateTimeFormat("tr-TR", { day: "2-digit", month: "2-digit", year: "numeric", weekday: "long", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));

const daysField = (page: Page) => page.getByLabel(exactLabel("Gün (izin süresi)"));
const save = (page: Page) => page.getByRole("button", { name: "Kaydet", exact: true }).click();

/** Elle kipte izin aralığını takvimden seçer. */
async function pickRange(page: Page, from: string, to: string) {
  await page.getByLabel(exactLabel("İzin tarihleri")).click();
  const dlg = page.getByRole("dialog", { name: "Başlangıç ve bitiş seçin" });
  await goToMonth(dlg, from);
  await dlg.getByRole("button", { name: dayButtonName(from) }).click();
  await goToMonth(dlg, to);
  await dlg.getByRole("button", { name: dayButtonName(to) }).click();
  await expect(dlg).toBeHidden();
}

/** Seçilen dosyanın imzalı adresle Storage'a yüklenmesini, verilen söz çözülene kadar bekletir. */
async function holdUploads(page: Page) {
  let release!: () => void;
  const gate = new Promise<void>((r) => (release = r));
  await page.route("**/storage/v1/object/upload/sign/**", async (route) => {
    await gate;
    await route.continue();
  });
  return release;
}

const goForm = async (page: Page) => {
  await loginAs(page, "admin");
  await page.goto("/izinler/ekle");
  await expect(cardHeading(page, "İzin evrakı ekle")).toBeVisible();
};

// ------------------------------------------------------------------------------------------------ erişim ve doğrulama
test("IZN-17 Müşteri → /panel; leaves.manage olmayan merkez → /merkez?yetki=yok", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto("/izinler/ekle");
  await expectPath(page, "/panel");
  await logout(page);
  await loginAs(page, "kisitli");
  await page.goto("/izinler/ekle");
  await expectNoPermission(page);
});

test("IZN-18 Boş gönderim: personel, gün, başlangıç zorunlu; son tarih/işe dönüş hatası elle kipi açar", async ({ page }) => {
  await goForm(page);
  await expect(page.getByText("Personeli ve izin türünü seçin, günü ve başlangıcı girin; son gün ve işe dönüş hesaplanır.", { exact: false })).toBeVisible();
  await save(page);
  await expect(alertMsg(page, "Personel seçin")).toBeVisible();
  await expect(alertMsg(page, "İzin süresi zorunlu")).toBeVisible();
  await expect(alertMsg(page, "İzin başlangıç tarihi zorunlu")).toBeVisible();
  await expect(alertMsg(page, "İşe dönüş tarihi zorunlu")).toBeVisible();
  // elle kip: aralık seçici + işe dönüş tarihi + otomatiğe dönüş
  await expect(page.getByLabel(exactLabel("İzin tarihleri"))).toBeVisible();
  await expect(page.getByLabel(exactLabel("İşe dönüş tarihi"))).toBeVisible();
  await expect(page.getByRole("button", { name: "Otomatik hesaplamaya dön" })).toBeVisible();
});

test("IZN-19 Yıllık, Pazartesi + 7 gün, hafta tatili Pazar: Pazar atlanır; türü Raporlu yapınca takvim günü", async ({ page }) => {
  await goForm(page);
  const mon = nextMonday();
  await choosePerson(page, "ahmet");
  await expect(page.getByLabel(exactLabel("İzin türü"))).toHaveValue("yillik");
  await expect(page.getByText("Gün ve başlangıç girilince otomatik hesaplanır")).toBeVisible();
  await daysField(page).fill("7");
  await pickDate(page, "İzin başlangıç", mon);

  await expect(page.getByLabel(exactLabel("Hafta tatili"))).toHaveValue("0");
  await expect(page.getByText(trDate(plus(mon, 7)))).toBeVisible(); // son gün: ertesi Pazartesi
  await expect(page.getByText(trDate(plus(mon, 8)))).toBeVisible(); // işe dönüş: Salı
  await expect(page.getByText("8 takvim günü → 7 gün izin")).toBeVisible();
  await expect(page.getByText("Sayılmayan: 1 hafta tatili (Pazar)")).toBeVisible();

  await page.getByLabel(exactLabel("İzin türü")).selectOption({ label: "Raporlu (İstirahat)" });
  await expect(daysField(page)).toHaveValue("7");
  await expect(page.getByText(trDate(plus(mon, 6)))).toBeVisible(); // takvim günü: Pazar
  await expect(page.getByText("8 takvim günü → 7 gün izin")).toHaveCount(0); // döküm yalnız yıllık izinde
});

test("IZN-20 Evlilik İzni: Gün 3 önerilir, yasal not ipucu, bakiye kutusunda \"yıllık izinden düşmez\"", async ({ page }) => {
  await goForm(page);
  await choosePerson(page, "ahmet");
  await page.getByLabel(exactLabel("İzin türü")).selectOption({ label: "Evlilik İzni" });
  await expect(daysField(page)).toHaveValue("3");
  await expect(page.getByText("Yasal hak: 3 gün ücretli; yıllık izinden düşmez")).toBeVisible();
  await expect(page.getByText("Seçilen izin türü yıllık izinden düşmez.")).toBeVisible();
  await expect(page.getByText("İzin türünün yasal süresi önerilir (takvim günü)")).toBeVisible();
});

test("IZN-21 Kalan bakiyeden 2 gün fazla yıllık izin: kırmızı \"Bu izinle kalan: -2 gün — kalan izinden fazla\"", async ({ page }) => {
  await goForm(page);
  await choosePerson(page, "ahmet");
  const line = page.getByText(/^Kalan yıllık izin \(\d{4}\):\s*-?[\d.,]+ gün$/);
  await expect(line).toBeVisible();
  const m = (await line.innerText()).match(/\((\d{4})\):\s*(-?[\d.,]+) gün/)!;
  expect(Number(m[1])).toBe(Number(today().slice(0, 4)));
  const left = Number(m[2].replace(",", "."));
  await daysField(page).fill(String(left + 2).replace(".", ","));
  await expect(page.getByText("Bu izinle kalan: -2 gün — kalan izinden fazla")).toBeVisible();
  await expect(page.getByText("Bakiyeden düşecek gün. Yarım gün için 0,5 yazın")).toBeVisible();
});

test("IZN-23 \"Tarihleri elle değiştir\": aralıktan gün önerilir; farklı gün uyarısı + \"Öneriyi kullan\"; otomatiğe dönüş", async ({ page }) => {
  await goForm(page);
  const mon = nextMonday();
  const fri = plus(mon, 4);
  await choosePerson(page, "ahmet");
  await page.getByRole("button", { name: "Tarihleri elle değiştir" }).click();
  await pickRange(page, mon, fri);
  await expect(daysField(page)).toHaveValue("5");
  await expect(page.getByText("5 takvim günü → 5 gün izin")).toBeVisible();
  await expect(page.getByText("Bu aralıkta hafta tatili yok.")).toBeVisible();

  await daysField(page).fill("3");
  await expect(page.getByText("Gün alanında 3 gün yazıyor; tarihlere göre önerilen 5 gün. Kaydedilince bakiyeden 3 gün düşer.")).toBeVisible();
  await page.getByRole("button", { name: "Öneriyi kullan" }).click();
  await expect(daysField(page)).toHaveValue("5");

  await page.getByRole("button", { name: "Otomatik hesaplamaya dön" }).click();
  await expect(page.getByLabel(exactLabel("İzin tarihleri"))).toHaveCount(0);
  await expect(page.getByLabel(exactLabel("İzin başlangıç"))).toBeVisible();
  await expect(page.getByRole("button", { name: "Tarihleri elle değiştir" })).toBeVisible();
});

test("IZN-24 İşe dönüş son günle aynı: \"İşe dönüş tarihi, izin son tarihinden sonra olmalı\"", async ({ page }) => {
  await goForm(page);
  const mon = nextMonday();
  const fri = plus(mon, 4);
  await choosePerson(page, "ahmet");
  await page.getByRole("button", { name: "Tarihleri elle değiştir" }).click();
  await pickRange(page, mon, fri);
  await pickDate(page, "İşe dönüş tarihi", fri);
  await save(page);
  await expect(alertMsg(page, "İşe dönüş tarihi, izin son tarihinden sonra olmalı")).toBeVisible();
});

test("IZN-27 Dosya yüklendikten sonra personel değişince dosya temizlenir", async ({ page }) => {
  await goForm(page);
  await expect(page.getByText("Önce personeli seçin")).toBeVisible();
  await choosePerson(page, "ahmet");
  await page.getByLabel("İmzalı izin evrakı").setInputFiles(pdfFile("imzali-izin.pdf"));
  await expect(page.getByText("imzali-izin.pdf yüklendi")).toBeVisible();
  await choosePerson(page, "mehmet");
  await expect(page.getByText("imzali-izin.pdf yüklendi")).toHaveCount(0);
  await expect(page.getByText("İsteğe bağlı: imzalı izin evrakını seçin (PDF veya fotoğraf — en fazla 50 MB)")).toBeVisible();
});

test("IZN-28 Dosya yüklenirken Kaydet: \"Evrak yükleniyor; bitince tekrar kaydedin\"", async ({ page }) => {
  await goForm(page);
  const release = await holdUploads(page);
  await choosePerson(page, "ahmet");
  await page.getByLabel(exactLabel("İzin türü")).selectOption({ label: "Mazeret İzni" });
  await daysField(page).fill("1");
  await pickDate(page, "İzin başlangıç", day(1));
  await page.getByLabel("İmzalı izin evrakı").setInputFiles(pdfFile("bekleyen.pdf"));
  await expect(page.getByText("Yükleniyor…")).toBeVisible();
  await save(page);
  await expect(alertMsg(page, "Evrak yükleniyor; bitince tekrar kaydedin")).toBeVisible();
  release();
  await expect(page.getByText("bekleyen.pdf yüklendi")).toBeVisible();
});

// ------------------------------------------------------------------------------------------------ kayıt oluşturanlar
const recordsTable = (page: Page) => tableWith(page, "Kategori");
const balancesTable = (page: Page) => tableWith(page, "Hak edilen");

test("IZN-25 Evraksız kayıt: \"İzin kaydedildi.\"; /izinler'de satır ve \"Evrak yükle\"", async ({ page }) => {
  await goForm(page);
  const start = day(1);
  await choosePerson(page, "ahmet");
  await page.getByLabel(exactLabel("İzin türü")).selectOption({ label: "Mazeret İzni" });
  await daysField(page).fill("1");
  await pickDate(page, "İzin başlangıç", start);
  await save(page);
  await expect(statusMsg(page, "İzin kaydedildi.")).toBeVisible();
  await expect(daysField(page)).toHaveValue(""); // form sıfırlanır

  await page.goto(`/izinler?yil=${start.slice(0, 4)}&tur=mazeret&ad=${encodeURIComponent(person("ahmet").lastName)}`);
  const row = dataRows(recordsTable(page), person("ahmet").fullName);
  await expect(row).toHaveCount(1);
  await expect(row.getByText(fx.fmtDate(start)).first()).toBeVisible();
  await expect(row.getByLabel("Evrak yükle")).toBeAttached();
});

test("IZN-26 Evraklı kayıt: \"İzin ve imzalı evrak kaydedildi.\"; /izinler'de \"Evrak görüntüle\"; belge müşteriye açık", async ({ page }) => {
  await goForm(page);
  const start = day(2);
  await choosePerson(page, "fatma");
  await page.getByLabel(exactLabel("İzin türü")).selectOption({ label: "Ücretsiz İzin" });
  await page.getByLabel("İmzalı izin evrakı").setInputFiles(pdfFile("ucretsiz-izin.pdf"));
  await expect(page.getByText("ucretsiz-izin.pdf yüklendi")).toBeVisible();
  await daysField(page).fill("2");
  await pickDate(page, "İzin başlangıç", start);
  await save(page);
  await expect(statusMsg(page, "İzin ve imzalı evrak kaydedildi.")).toBeVisible();

  await page.goto(`/izinler?yil=${start.slice(0, 4)}&tur=ucretsiz&evrak=var&proje=${fx.projects.beta.id}`);
  const row = dataRows(recordsTable(page), person("fatma").fullName);
  await expect(row).toHaveCount(1);
  await expect(row.getByRole("button", { name: /evrak görüntüle/i })).toBeVisible();
  const docUrl = (await hrefOf(row.getByRole("link", { name: "İndir" }))).pathname;

  // müşteri (Beta üyesi) belgeyi indirebilir: customer_visible = true
  await logout(page);
  await loginAs(page, "musteri");
  const out = await fetchOutput(page.request, docUrl);
  expect([200, 302, 307]).toContain(out.status);
});

test("IZN-29 Bakiyesiz personele ilk yıllık izin kaydından sonra bakiyeler kartında satır açılır", async ({ page }) => {
  await loginAs(page, "admin");
  const ayse = person("ayse");
  await page.goto(`/izinler?bkisi=${encodeURIComponent(ayse.lastName)}`);
  await expect(page.getByText("Aramaya uyan personel bakiyesi yok")).toBeVisible();

  await page.goto("/izinler/ekle");
  await choosePerson(page, "ayse");
  await expect(page.getByText(`${today().slice(0, 4)} yıllık izin bakiyesi henüz açılmamış`)).toBeVisible();
  await daysField(page).fill("1");
  await pickDate(page, "İzin başlangıç", today());
  await save(page);
  await expect(statusMsg(page, "İzin kaydedildi.")).toBeVisible();

  await page.goto(`/izinler?bkisi=${encodeURIComponent(ayse.lastName)}`);
  await expect(dataRows(balancesTable(page), ayse.fullName)).toHaveCount(1);
});
