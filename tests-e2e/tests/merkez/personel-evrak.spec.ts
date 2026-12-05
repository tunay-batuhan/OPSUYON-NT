/**
 * Merkez › Personel › Evrak ekle (/merkez/personel/evrak-ekle). Envanter: MRK-134 … MRK-145 (MRK-141 kapsam dışı).
 * Sıra: önce salt okunur denetimler, sonra dosya yükleyip kaydedenler.
 */
import type { Page } from "@playwright/test";
import fs from "node:fs";
import { test, expect, fx, freshData, loginAs } from "../../lib/harness";
import { field, expectNoAccess, selectedLabel, esc, tab, counted } from "./_helpers";

freshData();

const PR = fx.personnel;
type PKey = keyof typeof PR;
const fullName = (k: PKey) => `${PR[k].firstName} ${PR[k].lastName}`;
/** Personel seçeneğinin metni: "{ad} — {aktif atamanın projesi}". */
const option = (k: PKey) => `${fullName(k)} — ${fx.projects[PR[k].project as keyof typeof fx.projects].name}`;
/** Aktif (bitişi boş) ataması olanlar: seed'de projesi dolu olanlar (Zeynep'in ataması ileri tarihli ama açık). */
const withActiveAssignment = (Object.keys(PR) as PKey[]).filter((k) => PR[k].project);

// Referans tablo document_categories (fixtures'ta yok): personel kapsamlı aktif kategori adları
const CAT = {
  isg: "İSG Evrakları",
  saglik: "Sağlık Raporu",
  ikametgah: "İkametgah",
  egitim: "Eğitim Belgesi",
};
const REQUIRED_TOTAL = 10; // özlük dosyasında beklenen tür sayısı (FILE_SECTIONS)
const MEHMET_REQUIRED_UPLOADED = 3; // seed: sözleşme, nüfus, sağlık raporu

const pdf = (name: string) => ({ name, mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n") });

async function open(page: Page, query = "") {
  await loginAs(page, "admin");
  await page.goto(`/merkez/personel/evrak-ekle${query}`);
}
/** Aranabilir Personel kutusundan seçer (yazmadan: listeyi açıp seçeneğe tıklar). */
async function pickPerson(page: Page, k: PKey) {
  await field(page, "Personel").click();
  await page.getByRole("option", { name: option(k) }).click();
  await expect(field(page, "Personel")).toHaveValue(option(k));
}
const fileInput = (page: Page) => field(page, "Dosya");
const fileError = (page: Page, text: string) => page.getByRole("alert").filter({ hasText: text });

// ------------------------------------------------------------------------------------------- salt okunur
test("MRK-134 documents.manage olmayan kullanıcı yönlendirilir", async ({ page }) => {
  await loginAs(page, "kisitli");
  await expectNoAccess(page, "/merkez/personel/evrak-ekle");
});

test("MRK-135 Personel listesinde yalnız aktif ataması olanlar Ad — Proje biçiminde", async ({ page }) => {
  await open(page);
  await expect(page.getByRole("heading", { name: "Evrak ekle" })).toBeVisible();
  await expect(page.getByText(/Listede yalnızca aktif proje ataması olan personel çıkar\./)).toBeVisible();
  await field(page, "Personel").click();
  const opts = page.getByRole("listbox").getByRole("option");
  await expect(opts).toHaveCount(withActiveAssignment.length);
  for (const k of withActiveAssignment) await expect(page.getByRole("option", { name: option(k) })).toBeVisible();
  for (const k of ["emre", "hasan"] as PKey[]) await expect(page.getByRole("option", { name: new RegExp(`^${esc(fullName(k))}`) })).toHaveCount(0);
});

test("MRK-136 Ataması olmayan personelle açılınca uyarı ve Personel kartına dön", async ({ page }) => {
  await open(page, `?personel=${PR.emre.id}`);
  const notice = page.getByRole("status").filter({ hasText: "için aktif proje ataması yok" });
  await expect(notice).toHaveText(
    `${fullName("emre")} için aktif proje ataması yok; evrak bir projeye bağlanarak saklandığı için önce personeli bir projeye atayın. Personel kartına dön`,
  );
  await expect(field(page, "Personel")).toHaveValue("");
  await notice.getByRole("link", { name: "Personel kartına dön" }).click();
  await page.waitForURL((u) => u.pathname === `/merkez/personel/${PR.emre.id}`);
});

test("MRK-137 Eğitim kategorisiyle açılınca başlık Eğitim ekle ve Eğitimlere dön bağlantısı", async ({ page }) => {
  await open(page, `?kategori=egitim&personel=${PR.ahmet.id}`);
  await expect(page.getByRole("heading", { name: "Eğitim ekle" })).toBeVisible();
  await expect(page.getByText("Her eğitim ayrı belge olarak yüklenir; Eğitimler ekranında ve personel kartındaki Evraklar bölümünde görünür.")).toBeVisible();
  await expect(field(page, "Personel")).toHaveValue(option("ahmet"));
  expect(await selectedLabel(field(page, "Kategori"))).toBe(CAT.egitim);
  await page.getByRole("link", { name: "← Eğitimlere dön" }).click();
  await page.waitForURL((u) => u.pathname === `/egitimler/${PR.ahmet.id}`);
});

test("MRK-138 Personel seçilmeden dosya seçilince hata", async ({ page }) => {
  await open(page);
  await fileInput(page).setInputFiles(pdf("belge.pdf"));
  await expect(fileError(page, "Önce personeli ve kategoriyi seçin")).toBeVisible();
});

test("MRK-139 50 MB'tan büyük dosya reddedilir", async ({ page }, testInfo) => {
  await open(page);
  await pickPerson(page, "fatma");
  await field(page, "Kategori").selectOption({ label: CAT.saglik });
  const big = testInfo.outputPath("buyuk.pdf");
  fs.writeFileSync(big, Buffer.alloc(0));
  fs.truncateSync(big, 60 * 1024 * 1024);
  await fileInput(page).setInputFiles(big);
  await expect(fileError(page, "Dosya 50 MB'tan büyük olamaz")).toBeVisible();
});

test("MRK-140 Evrak durumu paneli yüklü/eksik türleri gösterir, eksik türe tıklayınca kategori seçilir", async ({ page }) => {
  await open(page);
  await pickPerson(page, "mehmet");
  await expect(page.getByText(`${MEHMET_REQUIRED_UPLOADED} / ${REQUIRED_TOTAL} yüklü · eksik olana tıklayınca kategori seçilir`)).toBeVisible();
  await expect(page.getByRole("button", { name: new RegExp(`^${esc(CAT.saglik)}\\s*Yüklendi$`) })).toBeVisible();
  const missing = page.getByRole("button", { name: new RegExp(`^${esc(CAT.isg)}\\s*Yüklenmemiş$`) });
  await expect(missing).toBeVisible();
  await expect(page.getByRole("button", { name: /Yüklenmemiş$/ })).toHaveCount(REQUIRED_TOTAL - MEHMET_REQUIRED_UPLOADED);
  await missing.click();
  expect(await selectedLabel(field(page, "Kategori"))).toBe(CAT.isg);
});

test("MRK-142 Dosya yüklenmeden kaydet: Önce bir dosya yükleyin", async ({ page }) => {
  await open(page);
  await pickPerson(page, "fatma");
  await field(page, "Kategori").selectOption({ label: CAT.saglik });
  await field(page, "Başlık").fill("Sağlık Raporu Deneme");
  await page.getByRole("button", { name: "Evrakı kaydet" }).click();
  await expect(fileError(page, "Önce bir dosya yükleyin")).toBeVisible();
  await expect(page.getByText("Belge yüklendi.")).toHaveCount(0);
});

// ------------------------------------------------------------------------------------------- yükleme (veri değiştirir)
test("MRK-144 Dosya yüklendikten sonra başka projedeki personel seçilince dosya temizlenir", async ({ page }) => {
  await open(page);
  await pickPerson(page, "fatma");
  await field(page, "Kategori").selectOption({ label: CAT.saglik });
  await fileInput(page).setInputFiles(pdf("degisecek.pdf"));
  await expect(page.getByText("degisecek.pdf yüklendi")).toBeVisible();
  await pickPerson(page, "can"); // farklı proje (delta)
  await expect(fileError(page, "Personel değişti; dosyayı yeniden seçin")).toBeVisible();
  await expect(page.getByText("degisecek.pdf yüklendi")).toHaveCount(0);
  await expect(page.getByText("Dosya seçmek için tıklayın (PDF, Excel, Word, görsel — en fazla 50 MB)")).toBeVisible();
});

test("MRK-143 Geçerli yükleme: Belge yüklendi, form sıfırlanır, Evraklar sayacı artar", async ({ page }) => {
  await open(page);
  // Fatma'nın seed'de 1 belgesi var
  await page.goto(`/merkez/personel/${PR.fatma.id}`);
  await expect(tab(page, counted("Evraklar", 1))).toBeVisible();

  await page.goto("/merkez/personel/evrak-ekle");
  await pickPerson(page, "fatma");
  await field(page, "Kategori").selectOption({ label: CAT.saglik });
  await field(page, "Başlık").fill("Deneme Sağlık Raporu");
  await fileInput(page).setInputFiles(pdf("e2e-saglik.pdf"));
  await expect(page.getByText("e2e-saglik.pdf yüklendi")).toBeVisible();
  await page.getByRole("button", { name: "Evrakı kaydet" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Belge yüklendi." })).toBeVisible();
  await expect(field(page, "Personel")).toHaveValue("");
  await expect(field(page, "Başlık")).toHaveValue("");

  await page.goto(`/merkez/personel/${PR.fatma.id}/evraklar`);
  await expect(tab(page, counted("Evraklar", 2))).toBeVisible();
  await expect(page.getByText(new RegExp(`^${esc(CAT.saglik)}\\s*1 belge$`))).toBeVisible();
  const item = page.getByRole("listitem").filter({ hasText: "Deneme Sağlık Raporu" });
  await expect(item).toContainText("e2e-saglik.pdf");
  await expect(item).toContainText(fx.projects.beta.name);
  await expect(item).not.toContainText("Müşteriye gizli");
});

test("MRK-145 Müşteri görmesin işaretiyle kaydedilen belge Müşteriye gizli etiketli", async ({ page }) => {
  await open(page);
  await pickPerson(page, "fatma");
  await field(page, "Kategori").selectOption({ label: CAT.ikametgah });
  await field(page, "Başlık").fill("Gizli İkametgah");
  const visible = field(page, "Müşteri bu belgeyi görebilsin");
  await expect(visible).toBeChecked();
  await visible.uncheck();
  await fileInput(page).setInputFiles(pdf("gizli-ikametgah.pdf"));
  await expect(page.getByText("gizli-ikametgah.pdf yüklendi")).toBeVisible();
  await page.getByRole("button", { name: "Evrakı kaydet" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Belge yüklendi." })).toBeVisible();

  await page.goto(`/merkez/personel/${PR.fatma.id}/evraklar`);
  await expect(page.getByRole("listitem").filter({ hasText: "Gizli İkametgah" })).toContainText("Müşteriye gizli");
});
