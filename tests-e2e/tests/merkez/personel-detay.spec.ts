/**
 * Merkez › Personel detayı: Personel kartı, Proje görevlendirmeleri, Evraklar. Envanter: MRK-146 … MRK-172.
 * Sıra: salt okunur (yönetici) → kısıtlı kullanıcı (yetki istisnalarıyla) → veri değiştirenler (yönetici).
 */
import type { Page } from "@playwright/test";
import { test, expect, fx, freshData, loginAs, logout, submitLogin, tableRows, fetchOutput, pdfPageCount } from "../../lib/harness";
import { field, tab, counted, esc, expectNotFound, loginWithOverrides, switchUser, selectedLabel } from "./_helpers";

freshData();

const PR = fx.personnel;
const PJ = fx.projects;
type PKey = keyof typeof PR;
const fullName = (k: PKey) => `${PR[k].firstName} ${PR[k].lastName}`;
const card = (k: PKey) => `/merkez/personel/${PR[k].id}`;
const today = fx.fmtDate(fx.trToday());

// Referans tablo document_categories (fixtures'ta yok): personel kapsamlı aktif kategoriler, sort_order sırasıyla.
const PERSONNEL_CATEGORIES = [
  "Personel İş Sözleşmesi", "İSG Evrakları", "Nüfus Cüzdanı / Güvenlik Kimliği", "İkametgah", "Adli Sicil Kaydı", "Sağlık Raporu",
  "Onam Formu: Fazla Çalışma Muvaffakatnamesi", "Onam Formu: Gece Çalışma Muvaffakatnamesi", "Onam Formu: Yıllık İzin Muvaffakatnamesi",
  "Onam Formu: Transfer Muvaffakatnamesi", "Diğer Özlük Evrakları", "İzin Evrakları", "Kıyafet ve Ekipman Teslim Tutanağı",
  "Personel Savunması", "Personel İhtarı", "Eğitim Belgesi",
];
// seed.sql belgeleri (fixtures'ta yok)
const AHMET_DOC_COUNT = 17; // 16 özlük/eğitim/savunma + kişiye bağlı 1 bordro
const SEED_DOC = {
  ahmetSaglik: { title: "Sağlık Raporu", file: "saglik-raporu.pdf", createdDays: -20 },
  mehmetGizli: { title: "Nöbet Terki Savunması", file: "nobet-terki-savunmasi.pdf" },
};
/** Görme yetkisi açıklaması (permissions tablosu): kategori izni. _helpers'taki PERM listesinde yok. */
const TRAININGS_READ = { text: "Personelin eğitim belgelerini görüntüle ve indir", group: "Personel ve izin" };

const groupSummary = (page: Page, name: string, state: RegExp | string) =>
  page.getByRole("main").getByText(new RegExp(`^${esc(name)}\\s*${typeof state === "string" ? esc(state) : state.source}$`));
/**
 * Evrak grubu başlığı ("{kategori}{n} belge" / "{kategori}Yüklenmemiş"). Kart açıklaması ("17 belge") rakamla
 * başladığı için dışarıda kalır; açıklamayı başlıkla saran öğe ("Evraklar17 belge") de ayrıca dışlanır.
 */
const GROUP_RE = /^(?!Evraklar\s*\d)[^\d].*(\d+ belge|Yüklenmemiş)$/;
const confirmDialog = (page: Page) => page.getByRole("alertdialog");

/** Kişiye özel bir görme yetkisini (açıklamasıyla) yönetici oturumunda verir. */
async function allowByDescription(page: Page, userId: string, p: { text: string; group: string }) {
  await page.goto(`/merkez/kullanicilar/${userId}/yetkiler`);
  const row = page.getByRole("main").getByRole("listitem").filter({ hasText: p.text });
  if (!(await row.isVisible())) await page.getByRole("main").getByText(new RegExp(`^${esc(p.group)}\\d*$`)).click();
  await row.getByRole("button", { name: "İzin ver" }).click();
  await expect(row.getByRole("button", { name: "İzin ver", pressed: true })).toBeVisible();
}

/** Kimlik bilgisi kutusundaki kullanıcı adı ve geçici parola. */
async function credentials(page: Page) {
  const box = page.getByRole("status").filter({ hasText: "Geçici parola" });
  await expect(box).toBeVisible();
  const text = ((await box.textContent()) ?? "").replace(/\s+/g, " ");
  const m = text.match(/Kullanıcı adı\s*(\S+?)\s*Geçici parola\s*([a-z]{4}\d{4})/);
  expect(m, text).not.toBeNull();
  return { box, username: m![1], password: m![2] };
}

/** Ad-soyaddan beklenen personel kullanıcı adı (nokta ayraçlı, Türkçe harfler sadeleşir). */
const expectedUsername = (k: PKey) =>
  fullName(k).toLocaleLowerCase("tr").replace(/ı/g, "i").replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ş/g, "s").replace(/ö/g, "o").replace(/ç/g, "c").replace(/\s+/g, ".");

let fatmaAccount: { username: string; password: string } | null = null;

// =========================================================================================== salt okunur (yönetici)
test("MRK-146 Geçersiz kimlikle personel detayı 404", async ({ page }) => {
  await loginAs(page, "admin");
  await expectNotFound(page, "/merkez/personel/xyz");
});

test("MRK-147 Başlık açıklaması: ünvan, firma, yaş, çalışma süresi, yasal izin", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(card("ahmet"));
  await expect(page.getByRole("heading", { name: fullName("ahmet"), level: 1 })).toBeVisible();
  // seed: doğum = bugün-100 gün-30 yıl (30 yaş); işe giriş 1160 gün önce (3 tam yıl: 3 × 14 = 42 gün)
  const desc = new RegExp(
    `^${esc(PR.ahmet.title)} · ${esc(fx.organizations.anadolu.name)} · 30 yaş · Çalışma süresi: 3 yıl( \\d+ ay)? · Yasal yıllık izin: 14 gün/yıl \\(işe girişten bu yana 42 gün\\)$`,
  );
  await expect(page.getByText(desc)).toBeVisible();
  await expect(page.getByText("Aktif", { exact: true }).first()).toBeVisible();
  await expect(tab(page, "Personel kartı")).toBeVisible();
  await expect(tab(page, counted("Proje görevlendirmeleri", 2))).toBeVisible();
  await expect(tab(page, counted("Evraklar", AHMET_DOC_COUNT))).toBeVisible();
});

test("MRK-149 Aktif atamalı personelde Çalıştığı firma kilitli", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(card("ahmet"));
  await expect(page.getByRole("heading", { name: "Personel kartı" })).toBeVisible();
  await expect(field(page, "Çalıştığı firma")).toBeDisabled();
  await expect(page.getByText("Aktif görevi var. Başka firmaya geçirmek için önce görevden alın.")).toBeVisible();
});

test("MRK-162 MRK-166 Görevlendirmeler: devam eden atama, Görevden al, proje bağlantısı", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(`${card("ahmet")}/gorevler`);
  await expect(page.getByRole("heading", { name: "Proje görevlendirmeleri" })).toBeVisible();
  await expect(page.getByRole("columnheader")).toHaveCount(6);
  const activeRow = page.getByRole("row").filter({ hasText: PJ.alfa.name });
  await expect(activeRow.getByText("Devam ediyor", { exact: true })).toBeVisible();
  await expect(activeRow.getByRole("button", { name: "Görevden al" })).toBeVisible();
  const pastRow = page.getByRole("row").filter({ hasText: PJ.gama.name });
  await expect(pastRow.getByRole("button", { name: "Görevden al" })).toHaveCount(0);
  await expect(pastRow).toContainText(fx.fmtDate(fx.addDays(-401)));

  await activeRow.getByRole("link", { name: PJ.alfa.name }).click();
  await page.waitForURL((u) => u.pathname === `/projeler/${PJ.alfa.id}/personel`);
});

test("MRK-161 Ataması olmayan personelde boş görevlendirme listesi", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(`${card("emre")}/gorevler`);
  await expect(page.getByText("Henüz bir projeye atanmamış", { exact: true })).toBeVisible();
  await expect(tab(page, counted("Proje görevlendirmeleri", 0))).toBeVisible();
});

test("MRK-167 Belgesi olmayan personelde tüm kategoriler Yüklenmemiş, 0 belge", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(`${card("emre")}/evraklar`);
  await expect(page.getByRole("heading", { name: "Evraklar", level: 2 })).toBeVisible();
  await expect(page.getByText("0 belge", { exact: true })).toBeVisible();
  for (const name of PERSONNEL_CATEGORIES) await expect(groupSummary(page, name, "Yüklenmemiş")).toBeVisible();
  await expect(page.getByRole("main").getByText(/^.+Yüklenmemiş$/)).toHaveCount(PERSONNEL_CATEGORIES.length);
  // gruplar kapalı: içerik metni görünmez
  await expect(page.getByText("Bu türde yüklenmiş belge yok.").first()).toBeHidden();
});

test("MRK-168 Belgeli kategori açık; satırda dosya, proje, tarih; gizli belgede Müşteriye gizli", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(`${card("ahmet")}/evraklar`);
  await expect(page.getByText(`${AHMET_DOC_COUNT} belge`, { exact: true })).toBeVisible();
  await expect(groupSummary(page, "Sağlık Raporu", "1 belge")).toBeVisible();
  const item = page.getByRole("listitem").filter({ hasText: SEED_DOC.ahmetSaglik.file });
  await expect(item).toBeVisible(); // grup açık geldiği için satır görünür
  await expect(item).toContainText(
    `${SEED_DOC.ahmetSaglik.file} · ${PJ.alfa.name} · ${fx.fmtDate(fx.addDays(SEED_DOC.ahmetSaglik.createdDays))}`,
  );
  await expect(item).not.toContainText("Müşteriye gizli");

  await page.goto(`${card("mehmet")}/evraklar`);
  await expect(page.getByRole("listitem").filter({ hasText: SEED_DOC.mehmetGizli.title })).toContainText("Müşteriye gizli");
});

test("MRK-169 MRK-170 Kategori filtresi ve başlık araması", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(`${card("ahmet")}/evraklar`);
  const category = field(page, "Kategori");
  await category.selectOption({ label: "Sağlık Raporu (1)" });
  await page.getByRole("button", { name: "Filtrele" }).click();
  await expect(page).toHaveURL(/kategori=saglik_raporu/);
  expect(await selectedLabel(field(page, "Kategori"))).toBe("Sağlık Raporu (1)");
  await expect(groupSummary(page, "Sağlık Raporu", "1 belge")).toBeVisible();
  await expect(groupSummary(page, "Eğitim Belgesi", /\d+ belge/)).toHaveCount(0);
  await expect(page.getByRole("main").getByText(GROUP_RE)).toHaveCount(1);

  await page.goto(`${card("ahmet")}/evraklar`);
  await field(page, "Başlık").fill("rapor");
  await page.getByRole("button", { name: "Filtrele" }).click();
  await expect(page).toHaveURL(/ara=rapor/);
  // Ahmet'in başlığında "rapor" geçen tek belgesi Sağlık Raporu
  await expect(groupSummary(page, "Sağlık Raporu", "1 belge")).toBeVisible();
  await expect(page.getByRole("main").getByText(GROUP_RE)).toHaveCount(1);

  await page.goto(`${card("ahmet")}/evraklar?ara=zzqqxx`);
  await expect(page.getByText("Belge bulunamadı", { exact: true })).toBeVisible();
  await expect(page.getByText("Aramanıza uyan belge yok.")).toBeVisible();
});

test("MRK-171 PDF indir imzalı adrese yönlendirir; Görüntüle sayfa altında açar, Kapat kapatır", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(`${card("ahmet")}/evraklar`);
  const item = page.getByRole("listitem").filter({ hasText: SEED_DOC.ahmetSaglik.file });
  const href = await item.getByRole("link", { name: "PDF indir" }).getAttribute("href");
  expect(href).toBeTruthy();
  const out = await fetchOutput(page.request, href!);
  expect([302, 303, 307]).toContain(out.status);
  expect(out.location).toBeTruthy();
  const file = await page.request.get(out.location!);
  expect(file.status()).toBe(200);
  expect(file.headers()["content-type"]).toContain("application/pdf");

  await item.getByRole("button", { name: `${SEED_DOC.ahmetSaglik.title} — görüntüle` }).click();
  const close = page.getByRole("button", { name: "Görüntüleyiciyi kapat" });
  await expect(close).toBeVisible();
  await expect(item.getByRole("button", { name: `${SEED_DOC.ahmetSaglik.title} — görüntüle`, pressed: true })).toBeVisible();
  await close.click();
  await expect(close).toHaveCount(0);
});

test("MRK-160 Başlıktaki Evrak ekle personeli seçili açar", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(card("mehmet"));
  await page.getByRole("main").getByRole("link", { name: "Evrak ekle" }).click();
  await page.waitForURL((u) => u.pathname === "/merkez/personel/evrak-ekle" && u.searchParams.get("personel") === PR.mehmet.id);
  await expect(field(page, "Personel")).toHaveValue(`${fullName("mehmet")} — ${PJ.alfa.name}`);
});

test("MRK-152 Yemek kartı formu: numara boşken pasif, yazılınca (kaydetmeden) PDF açılır", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(card("zeynep")); // seed: yemek kartı no yok
  const link = page.getByRole("link", { name: "Yemek kartı teslim formu bas" });
  await expect(link).toHaveAttribute("aria-disabled", "true");

  const no = "YK-7788";
  await field(page, "Yemek kartı no").fill(no);
  await expect(link).toHaveAttribute("aria-disabled", "false");
  // bağlantı yeni sekmede açılır; adres formdaki (kaydedilmemiş) numarayı taşır
  const href = (await link.getAttribute("href"))!;
  const url = new URL(href, "http://x");
  expect(url.pathname).toBe(`/api/personel/${PR.zeynep.id}/form/yemek-karti`);
  expect(url.searchParams.get("no")).toBe(no);
  const out = await fetchOutput(page.request, href);
  expect(out.status).toBe(200);
  expect(out.contentType).toContain("application/pdf");
  expect(out.filename).toBe("yemek-karti-teslim-zeynep-arslan.pdf");
  expect(await pdfPageCount(out.body!)).toBeGreaterThanOrEqual(1);

  // numarasız istek (kayıtlı numara da yok): 400
  const bare = await fetchOutput(page.request, `/api/personel/${PR.zeynep.id}/form/yemek-karti`);
  expect(bare.status).toBe(400);
});

// =========================================================================================== kısıtlı kullanıcı
test("MRK-148 MRK-159 MRK-162 personnel.manage olmayan kullanıcı: salt okunur Bilgiler, hesap ve görev yönetimi yok", async ({ page }) => {
  await loginAs(page, "kisitli");
  await page.goto(card("ahmet"));
  await expect(page.getByRole("heading", { name: "Bilgiler" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Personel kartı" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Kartı kaydet" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Personel kartını sil" })).toHaveCount(0);
  await expect(page.getByRole("definition").filter({ hasText: PR.ahmet.mealCardNo! })).toBeVisible();
  // personnel.sensitive.read yok
  await expect(page.getByText("TC kimlik no", { exact: true })).toHaveCount(0);
  await expect(page.getByText("IBAN", { exact: true })).toHaveCount(0);
  // hesap kartı: yönetim düğmeleri yok
  await expect(page.getByRole("heading", { name: "Personel hesabı" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Parolayı sıfırla" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Hesabı kapat" })).toHaveCount(0);
  // documents.manage yok: başlıkta Evrak ekle yok
  await expect(page.getByRole("main").getByRole("link", { name: "Evrak ekle" })).toHaveCount(0);

  await page.goto(card("mehmet")); // hesabı yok
  await expect(page.getByText("Bu personelin henüz hesabı yok.")).toBeVisible();
  await expect(page.getByText("Hesabı merkez ya da yetkili site müdürü açar.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Hesap aç" })).toHaveCount(0);

  await page.goto(`${card("ahmet")}/gorevler`);
  await expect(page.getByRole("columnheader")).toHaveCount(5);
  await expect(page.getByRole("button", { name: "Görevden al" })).toHaveCount(0);
  await expect(page.getByText("Bir personel aynı anda yalnızca 1 projede görevli olabilir. Atama ve görevden alma proje sayfasının Personel sekmesinden yapılır.")).toBeVisible();
});

test("MRK-172 documents.manage yok, yalnız eğitim görme yetkisi: yalnız o kategori, Evrak ekle yok", async ({ page }) => {
  await loginAs(page, "kisitli");
  await page.goto(`${card("ahmet")}/evraklar`);
  await expect(page.getByText("Bu personel için görüntüleyebileceğiniz evrak türü yok.")).toBeVisible();

  await switchUser(page, "admin");
  await allowByDescription(page, fx.users.kisitli.id, TRAININGS_READ);
  await switchUser(page, "kisitli");
  await page.goto(`${card("ahmet")}/evraklar`);
  await expect(groupSummary(page, "Eğitim Belgesi", /(\d+ belge|Yüklenmemiş)/)).toBeVisible();
  await expect(page.getByRole("main").getByText(GROUP_RE)).toHaveCount(1);
  await expect(groupSummary(page, "Sağlık Raporu", /(\d+ belge|Yüklenmemiş)/)).toHaveCount(0);
  await expect(page.getByRole("main").getByRole("link", { name: "Evrak ekle" })).toHaveCount(0);
});

test("MRK-150 Geçmiş ataması olan personelde firma: süper yönetici olmayana kilitli, süper yöneticide değişir", async ({ page }) => {
  await loginWithOverrides(page, "kisitli", { "personnel.manage": "allow" });
  await page.goto(card("hasan"));
  await expect(field(page, "Çalıştığı firma")).toBeDisabled();
  await expect(page.getByText("Daha önce projede çalıştığı için firmasını yalnızca Süper Yönetici değiştirebilir.")).toBeVisible();

  await switchUser(page, "admin");
  await page.goto(card("hasan"));
  const org = field(page, "Çalıştığı firma");
  await expect(org).toBeEnabled();
  await expect(page.getByText("Başka firmaya geçirebilirsiniz (Süper Yönetici). Eski firmadaki geçmiş görev ve evrak kayıtları yerinde kalır.")).toBeVisible();
  await org.selectOption({ label: fx.organizations.bogazici.name });
  await page.getByRole("button", { name: "Kartı kaydet" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Personel kartı güncellendi." })).toBeVisible();
  await page.reload();
  expect(await selectedLabel(field(page, "Çalıştığı firma"))).toBe(fx.organizations.bogazici.name);
  await expect(page.getByText(new RegExp(`${esc(fx.organizations.bogazici.name)}`)).first()).toBeVisible();
});

// =========================================================================================== veri değiştirenler (yönetici)
test("MRK-151 Durum Ayrıldı yapılınca rozet Ayrıldı, hesap açılamaz", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(card("emre")); // pasif, hesabı yok
  await expect(page.getByText("Bu personelin henüz hesabı yok.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Hesap aç" })).toBeVisible();
  await field(page, "Durum").selectOption({ label: "Ayrıldı" });
  await page.getByRole("button", { name: "Kartı kaydet" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Personel kartı güncellendi." })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("main").getByText("Ayrıldı", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Ayrılmış personele hesap açılmaz.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Hesap aç" })).toHaveCount(0);
  // listede "Ayrıldı" filtresinde
  await page.goto("/merkez/personel?durum=ayrildi");
  await expect(page.getByRole("row").filter({ hasText: fullName("emre") })).toBeVisible();
  expect((await tableRows(page)).some((r) => r.startsWith(fullName("emre")) && r.endsWith("Ayrıldı"))).toBe(true);
});

test("MRK-153 İşlem kaydı olan personel silinemez", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(card("can")); // seed: puantaj, vardiya, belge, görev kaydı var
  await page.getByRole("button", { name: "Personel kartını sil" }).click();
  const dlg = confirmDialog(page);
  await expect(dlg.getByRole("heading", { name: `${fullName("can")} personel kartı silinsin mi?` })).toBeVisible();
  await dlg.getByRole("button", { name: "Kartı sil" }).click();
  const err = page.getByRole("alert").filter({ hasText: "Bu personelin işlem kayıtları var" });
  await expect(err).toHaveText(/^Bu personelin işlem kayıtları var \(1 puantaj, .*\); silinemez\. Kartı düzenleyip durumunu "Ayrıldı" yapabilirsiniz\.$/);
  await expect(page).toHaveURL(new RegExp(`${card("can")}$`));
});

test("MRK-154 İşlem kaydı olmayan personel: Vazgeç bir şey yapmaz, onay silip listeye döner", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(card("hasan")); // yalnızca geçmiş ataması var
  await page.getByRole("button", { name: "Personel kartını sil" }).click();
  await confirmDialog(page).getByRole("button", { name: "Vazgeç" }).click();
  await expect(confirmDialog(page)).toHaveCount(0);
  await expect(page.getByRole("heading", { name: fullName("hasan"), level: 1 })).toBeVisible();

  await page.getByRole("button", { name: "Personel kartını sil" }).click();
  await confirmDialog(page).getByRole("button", { name: "Kartı sil" }).click();
  await page.waitForURL((u) => u.pathname === "/merkez/personel");
  await page.goto("/merkez/personel?durum=tumu&ad=" + encodeURIComponent(PR.hasan.firstName));
  await expect(page.getByText("Personel bulunamadı", { exact: true })).toBeVisible();
});

test("MRK-155 Hesap aç: kullanıcı adı ve geçici parola bir kez, İlk giriş bekleniyor, WhatsApp ve kopyala", async ({ page }) => {
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await loginAs(page, "admin");
  await page.goto(card("fatma"));
  await expect(page.getByText("Bu personelin henüz hesabı yok.")).toBeVisible();
  await page.getByRole("button", { name: "Hesap aç" }).click();
  const { box, username, password } = await credentials(page);
  expect(username).toBe(expectedUsername("fatma"));
  expect(password).toMatch(/^[a-z]{4}\d{4}$/);
  await expect(box).toContainText("Hesap açıldı. Bilgileri personele iletin; ilk girişte kendi parolasını belirleyecek.");
  await expect(box).toContainText("Parola yalnızca şimdi gösterilir. Kaybolursa “Parolayı sıfırla” ile yenisini oluşturun.");
  await expect(page.getByText("İlk giriş bekleniyor", { exact: true })).toBeVisible();

  const wa = box.getByRole("link", { name: "WhatsApp’ta gönder" });
  const href = (await wa.getAttribute("href"))!;
  expect(href.startsWith("https://wa.me/?text=")).toBe(true);
  const msg = decodeURIComponent(href.slice("https://wa.me/?text=".length));
  expect(msg).toContain(`Merhaba ${fullName("fatma")}, OPSUYON personel hesabınız açıldı.`);
  expect(msg).toContain(`Kullanıcı adı: ${username}`);
  expect(msg).toContain(`Geçici parola: ${password}`);

  await box.getByRole("button", { name: "Mesajı kopyala" }).click();
  await expect(box.getByRole("button", { name: "Kopyalandı" })).toBeVisible();
  fatmaAccount = { username, password };

  // bir kez gösterilir: sayfa yenilenince kutu yok
  await page.reload();
  await expect(page.getByRole("status").filter({ hasText: "Geçici parola" })).toHaveCount(0);
  await expect(page.getByText(username, { exact: true })).toBeVisible();
});

test("MRK-156 Aynı adda ikinci personelin kullanıcı adı sonuna 2 alır", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/merkez/personel/ekle");
  await field(page, "Ad").fill(PR.fatma.firstName);
  await field(page, "Soyad").fill(PR.fatma.lastName);
  await page.getByRole("button", { name: "Personeli kaydet" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Personel eklendi." })).toBeVisible();

  await page.goto(`/merkez/personel?ad=${encodeURIComponent(fullName("fatma"))}`);
  const second = page.getByRole("row").filter({ hasText: fullName("fatma") }).filter({ hasNotText: fx.organizations.anadolu.name });
  await second.getByRole("link", { name: fullName("fatma") }).click();
  await page.waitForURL((u) => /^\/merkez\/personel\/[0-9a-f-]{36}$/.test(u.pathname) && !u.pathname.endsWith(PR.fatma.id));
  await page.getByRole("button", { name: "Hesap aç" }).click();
  const { username } = await credentials(page);
  expect(username).toBe(`${expectedUsername("fatma")}2`);
});

test("MRK-157 Hesabı kapat: rozet Kapalı, sıfırlama pasif, yeniden aç görünür; personel giremez", async ({ page }) => {
  test.skip(!fatmaAccount, "MRK-155 hesabı açmadı");
  await loginAs(page, "admin");
  await page.goto(card("fatma"));
  await page.getByRole("button", { name: "Hesabı kapat" }).click();
  const dlg = confirmDialog(page);
  await expect(dlg.getByRole("heading", { name: `${fullName("fatma")} hesabı kapatılsın mı?` })).toBeVisible();
  await dlg.getByRole("button", { name: "Hesabı kapat" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Hesap kapatıldı; personel artık giriş yapamaz." })).toBeVisible();
  await expect(page.getByText("Kapalı", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Parolayı sıfırla" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Hesabı yeniden aç" })).toBeVisible();

  await logout(page);
  await submitLogin(page, fatmaAccount!.username, fatmaAccount!.password);
  await expect(page.getByText(fx.users.pasif.loginError)).toBeVisible();
  await expect(page).toHaveURL(/\/giris/);
});

test("MRK-158 Parolayı sıfırla: yeni geçici parola gösterilir, eski parola çalışmaz", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(card("ahmet")); // hesabı: test_personel
  await page.getByRole("button", { name: "Parolayı sıfırla" }).click();
  const dlg = confirmDialog(page);
  await expect(dlg.getByRole("heading", { name: `${fullName("ahmet")} için yeni geçici parola oluşturulsun mu?` })).toBeVisible();
  await dlg.getByRole("button", { name: "Parolayı sıfırla" }).click();
  const { box, username, password } = await credentials(page);
  expect(username).toBe(fx.users.personel.username);
  await expect(box).toContainText("Yeni geçici parola oluşturuldu. Personel girişte kendi parolasını belirleyecek.");

  await logout(page);
  await submitLogin(page, fx.users.personel.username, fx.users.personel.password);
  await expect(page.getByText(fx.users.pasif.loginError)).toBeVisible();
  await logout(page);
  await submitLogin(page, fx.users.personel.username, password);
  await page.waitForURL((u) => u.pathname === "/hesabim");
});

test("MRK-163 Başlamış atamada Görevden al: bitiş bugün, mesaj, düğme kalkar", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(`${card("mehmet")}/gorevler`);
  const row = page.getByRole("row").filter({ hasText: PJ.alfa.name });
  await row.getByRole("button", { name: "Görevden al" }).click();
  const dlg = confirmDialog(page);
  await expect(dlg.getByRole("heading", { name: `${fullName("mehmet")} adlı personel “${PJ.alfa.name}” projesinden çıkarılsın mı?` })).toBeVisible();
  await expect(dlg).toContainText("Görev bugünün tarihiyle sonlandırılır, kayıt geçmişte “Ayrıldı” olarak kalır. Personel kendi firmasının başka bir projesine atanabilir.");
  await dlg.getByRole("button", { name: "Görevden al" }).click();
  await expect(row.getByRole("status")).toHaveText(
    `${fullName("mehmet")} ${today} itibarıyla görevden alındı. Kendi firmasının başka bir projesine atanabilir.`,
  );
  await expect(row.getByRole("button", { name: "Görevden al" })).toHaveCount(0);
  await expect(row.getByText("Devam ediyor", { exact: true })).toHaveCount(0);
  await expect(row).toContainText(today);
});

test("MRK-164 İleri tarihli atama: Atamayı iptal et kaydı siler, sayaç 1 azalır", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(`${card("zeynep")}/gorevler`);
  await expect(tab(page, counted("Proje görevlendirmeleri", 1))).toBeVisible();
  const start = fx.fmtDate(fx.addDays(PR.zeynep.futureStartDays!));
  await page.getByRole("button", { name: "Görevden al" }).click();
  const dlg = confirmDialog(page);
  await expect(dlg).toContainText(
    `Görev henüz başlamadı (başlangıç ${start}); atama kaydı iptal edilir (silinir). Personel kendi firmasının başka bir projesine atanabilir.`,
  );
  await dlg.getByRole("button", { name: "Atamayı iptal et" }).click();
  // Kaynak: satır silinince sonuç mesajı da satırla birlikte kalkar; kalıcı sonuç sayaç ve boş liste
  await expect(tab(page, counted("Proje görevlendirmeleri", 0))).toBeVisible();
  await expect(page.getByText("Henüz bir projeye atanmamış", { exact: true })).toBeVisible();
});

test("MRK-165 Başka sekmede sonlandırılmış atamada tekrar Görevden al: zaten görevden alınmış", async ({ page }) => {
  await loginAs(page, "admin");
  const url = `${card("fatma")}/gorevler`;
  await page.goto(url);
  const other = await page.context().newPage();
  await other.goto(url);
  await other.getByRole("row").filter({ hasText: PJ.beta.name }).getByRole("button", { name: "Görevden al" }).click();
  await confirmDialog(other).getByRole("button", { name: "Görevden al" }).click();
  await expect(other.getByRole("status").filter({ hasText: "itibarıyla görevden alındı" })).toBeVisible();
  await other.close();

  const row = page.getByRole("row").filter({ hasText: PJ.beta.name });
  await row.getByRole("button", { name: "Görevden al" }).click();
  await confirmDialog(page).getByRole("button", { name: "Görevden al" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "zaten" })).toHaveText(
    `${fullName("fatma")} bu projeden zaten ${today} tarihinde görevden alınmış. Liste yenilendi.`,
  );
});
