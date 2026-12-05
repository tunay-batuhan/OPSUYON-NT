// Personel portalı: /ziyaretci-defteri (güvenlik / danışma personelinin ziyaretçi ve kargo defteri).
// Kullanıcı: test_personel (Ahmet, Anadolu Plaza Güvenlik). Sıra önemli: PRT-51 seed'den hemen sonra koşmalı
// (Hakan Yurt kaydı seed'den 10 dk önce girilmiş; 30 dk sınırı geçmeden silinir).
import type { Page } from "@playwright/test";
import { test, expect, fx, freshData, loginAs } from "../../lib/harness";
import { deskSection, expectPath, loginWith, portalTabs, seedX, setModule, setProfileFlags, sql } from "./_helpers";

freshData();

const V = seedX.visitors;
const alfa = fx.projects.alfa;
const openDesk = async (page: Page) => {
  await loginAs(page, "personel");
  await page.goto("/ziyaretci-defteri");
  await expect(page.getByRole("heading", { name: "Ziyaretçi defteri", level: 1 })).toBeVisible();
};
const row = (page: Page, section: string, text: string) => deskSection(page, section).getByRole("listitem").filter({ hasText: text });
const alertWith = (page: Page, text: string) => page.getByRole("alert").filter({ hasText: text });
const cargoTab = (page: Page) => page.getByRole("tab", { name: "Kargo / teslimat" });
const packageCount = (page: Page) => page.getByRole("group", { name: "Paket sayısı" }).getByRole("status");

test("PRT-51 Kendi 10 dk önceki kaydında sil düğmesi var ve onayla silinir; 31 dk önceki ya da başkasının kaydında yok", async ({ page }) => {
  await openDesk(page);
  await expect(page.getByText(`${alfa.name} · ziyaretçi ve kargo girişlerini buradan kaydedin.`)).toBeVisible();
  const today = deskSection(page, "Bugünün defteri");
  await expect(today.getByRole("button", { name: `${V.ownOld.name} kaydını sil` })).toHaveCount(0);
  await expect(today.getByRole("button", { name: `${V.pendingByCustomer.name} kaydını sil` })).toHaveCount(0);

  await today.getByRole("button", { name: `${V.ownRecent.name} kaydını sil` }).click();
  const dialog = page.getByRole("alertdialog", { name: "Kayıt silinsin mi?" });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText(`${V.ownRecent.name} · ${V.ownRecent.destination}`);
  await dialog.getByRole("button", { name: "Sil" }).click();
  await expect(row(page, "Bugünün defteri", V.ownRecent.name)).toHaveCount(0);
  await expect(row(page, "İçerideki ziyaretçiler", V.ownRecent.name)).toHaveCount(0);
});

test("PRT-42 Ziyaretçi formu boş gönderilince alan hataları: ad soyad, nereye, sakin onayı", async ({ page }) => {
  await openDesk(page);
  await expect(page.getByRole("tab", { name: "Ziyaretçi girişi" })).toHaveAttribute("aria-selected", "true");
  await page.getByRole("button", { name: "Girişi kaydet" }).click();
  // alan hatası + formun üstündeki ilk hata mesajı
  await expect(alertWith(page, "Ad soyad zorunlu")).toHaveCount(2);
  await expect(alertWith(page, "Nereye (daire / firma) zorunlu")).toBeVisible();
  await expect(alertWith(page, "Sakinin onayını seçin")).toBeVisible();
  await expect(page.getByLabel("Ad soyad")).toHaveAttribute("aria-invalid", "true");
  // alan düzeltilince hatası kalkar
  await page.getByLabel("Ad soyad").fill("Ali");
  await expect(deskSection(page, "Bugünün defteri")).toBeVisible();
  await expect(page.getByLabel("Ad soyad")).not.toHaveAttribute("aria-invalid", "true");
});

test("PRT-43 Geçersiz telefon (12ab) telefon hatası verir", async ({ page }) => {
  await openDesk(page);
  await page.getByLabel("Ad soyad").fill("Deneme Kişi");
  await page.getByLabel("Telefon").fill("12ab");
  await page.getByLabel("Nereye geldi? (daire / firma)").fill("A Blok Daire 9");
  await page.getByRole("button", { name: "Onayladı", exact: true }).click();
  await page.getByRole("button", { name: "Girişi kaydet" }).click();
  await expect(alertWith(page, "Geçerli bir telefon numarası girin (örn. 0532 123 45 67)").first()).toBeVisible();
  await expect(row(page, "Bugünün defteri", "Deneme Kişi")).toHaveCount(0);
});

test("PRT-44 Plaka yazılırken büyük harfe ve boşluksuz biçime çevrilir", async ({ page }) => {
  await openDesk(page);
  await page.getByLabel("Araç plakası").pressSequentially("34 abc 123");
  await expect(page.getByLabel("Araç plakası")).toHaveValue("34ABC123");
});

test("PRT-45 Onayladı ile kayıt: <Ad> giriş yaptı., içeride ve bugünün defterinde, ad baş harfleri büyük", async ({ page }) => {
  await openDesk(page);
  await page.getByLabel("Ad soyad").fill("ali can demir");
  await page.getByLabel("Araç plakası").fill("06 xy 1234");
  await page.getByLabel("Nereye geldi? (daire / firma)").fill("C Blok Daire 6");
  const approve = page.getByRole("button", { name: "Onayladı", exact: true });
  await approve.click();
  await expect(approve).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Girişi kaydet" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Ali Can Demir giriş yaptı." })).toBeVisible();
  await expect(page.getByLabel("Ad soyad")).toHaveValue("");
  const inside = row(page, "İçerideki ziyaretçiler", "Ali Can Demir");
  await expect(inside).toContainText("C Blok Daire 6 · giriş");
  await expect(inside).toContainText("06XY1234");
  const today = row(page, "Bugünün defteri", "Ali Can Demir");
  await expect(today).toContainText("İçeride");
  // yeni kendi kaydı: silinebilir
  await expect(today.getByRole("button", { name: "Ali Can Demir kaydını sil" })).toBeVisible();
});

test("PRT-46 Ulaşılamadı ile kayıt: Sakin onayı bekleyen bölümü; Onayladı ile içeriye taşınır", async ({ page }) => {
  await openDesk(page);
  await page.getByLabel("Ad soyad").fill("Ece Nur");
  await page.getByLabel("Nereye geldi? (daire / firma)").fill("B Blok Daire 2");
  await page.getByRole("button", { name: "Ulaşılamadı", exact: true }).click();
  await page.getByRole("button", { name: "Girişi kaydet" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Ece Nur kaydedildi, sakin onayı bekleniyor." })).toBeVisible();
  const pending = row(page, "Sakin onayı bekleyen", "Ece Nur");
  await expect(pending).toBeVisible();
  await expect(row(page, "Bugünün defteri", "Ece Nur")).toContainText("Onay bekliyor");

  await pending.getByRole("button", { name: "Ece Nur onaylandı" }).click();
  await expect(row(page, "İçerideki ziyaretçiler", "Ece Nur")).toBeVisible();
  await expect(row(page, "Sakin onayı bekleyen", "Ece Nur")).toHaveCount(0);
  await expect(row(page, "Bugünün defteri", "Ece Nur")).toContainText("İçeride");
});

test("PRT-47 Çıkış yaptı: içeriden kalkar, bugünün satırında çıkış saati ve Çıkış yaptı rozeti", async ({ page }) => {
  await openDesk(page);
  await row(page, "İçerideki ziyaretçiler", "Ali Can Demir").getByRole("button", { name: "Ali Can Demir çıkış yaptı" }).click();
  await expect(row(page, "İçerideki ziyaretçiler", "Ali Can Demir")).toHaveCount(0);
  const today = row(page, "Bugünün defteri", "Ali Can Demir");
  await expect(today).toContainText(/· çıkış \d{2}:\d{2}/);
  await expect(today).toContainText("Çıkış yaptı");
});

test("PRT-48 Kargo: firma seçmeden hata; Diğer + firma adı kabul; paket 1'in altına inmez, 99'u geçmez", async ({ page }) => {
  await openDesk(page);
  await cargoTab(page).click();
  await expect(cargoTab(page)).toHaveAttribute("aria-selected", "true");
  await page.getByRole("button", { name: "Kargoyu kaydet" }).click();
  await expect(alertWith(page, "Kargo firması zorunlu")).toHaveCount(2);
  await expect(alertWith(page, "Kime (daire / firma) zorunlu")).toBeVisible();

  const group = page.getByRole("group", { name: "Kargo / teslimat firması" });
  await expect(group.getByRole("button")).toHaveText([
    "Yurtiçi", "Aras", "MNG", "PTT", "Sürat", "Trendyol Express", "Hepsijet", "Amazon", "Kolay Gelsin", "Yemek / market", "Diğer",
  ]);

  await expect(packageCount(page)).toHaveText("1");
  await page.getByRole("button", { name: "Bir azalt" }).click();
  await expect(packageCount(page)).toHaveText("1");
  for (let i = 0; i < 100; i++) await page.getByRole("button", { name: "Bir artır" }).click();
  await expect(packageCount(page)).toHaveText("99");
  for (let i = 0; i < 97; i++) await page.getByRole("button", { name: "Bir azalt" }).click();
  await expect(packageCount(page)).toHaveText("2");

  await group.getByRole("button", { name: "Diğer" }).click();
  await expect(page.getByPlaceholder("Firma adını yazın")).toBeVisible();
  await page.getByRole("textbox", { name: "Firma adı" }).fill("Hızlı Kurye");
  await page.getByLabel("Kime? (daire / firma)").fill("D Blok Daire 11");
  await page.getByRole("button", { name: "Kargoyu kaydet" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Kargo kaydedildi; kulübede bekliyor." })).toBeVisible();
  await expect(row(page, "Kulübede bekleyen kargolar", "D Blok Daire 11")).toContainText("Hızlı Kurye · 2 paket");
  await expect(row(page, "Bugünün defteri", "Hızlı Kurye kargo · 2 paket")).toContainText("Kulübede bekliyor");
});

test("PRT-49 Kargo sahibine teslim işaretli, teslim alan boş: teslim edildi, satırda (Sahibine teslim)", async ({ page }) => {
  await openDesk(page);
  await cargoTab(page).click();
  await page.getByRole("group", { name: "Kargo / teslimat firması" }).getByRole("button", { name: "PTT" }).click();
  await page.getByLabel("Kime? (daire / firma)").fill("C Blok Daire 2");
  await page.getByRole("checkbox", { name: /Kurye doğrudan sahibine teslim etti/ }).check();
  await expect(page.getByLabel("Teslim alan (isteğe bağlı)")).toBeVisible();
  await page.getByRole("button", { name: "Kargoyu kaydet" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Kargo kaydedildi ve teslim edildi." })).toBeVisible();
  await expect(row(page, "Kulübede bekleyen kargolar", "C Blok Daire 2")).toHaveCount(0);
  const today = row(page, "Bugünün defteri", "PTT kargo · 1 paket");
  await expect(today).toContainText(/· teslim \d{2}:\d{2} \(Sahibine teslim\)/);
  await expect(today).toContainText("Teslim edildi");
});

test("PRT-50 Kulübedeki kargo Teslim et → Teslim edildi: listeden kalkar", async ({ page }) => {
  await openDesk(page);
  const waiting = row(page, "Kulübede bekleyen kargolar", V.cargoWaiting.destination);
  await expect(waiting).toContainText(`${V.cargoWaiting.courier} · ${V.cargoWaiting.packages} paket`);
  await waiting.getByRole("button", { name: `${V.cargoWaiting.destination} kargosunu teslim et` }).click();
  await expect(waiting.getByLabel("Teslim alan (isteğe bağlı)")).toBeVisible();
  await waiting.getByRole("button", { name: "Vazgeç" }).click();
  await waiting.getByRole("button", { name: `${V.cargoWaiting.destination} kargosunu teslim et` }).click();
  await waiting.getByLabel("Teslim alan (isteğe bağlı)").fill("ayten kurt");
  await waiting.getByRole("button", { name: "Teslim edildi" }).click();
  await expect(row(page, "Kulübede bekleyen kargolar", V.cargoWaiting.destination)).toHaveCount(0);
});

test("PRT-53 Geçersiz ?proje= değeri ilk projeyi açar (tek projeli personelde proje seçimi yok)", async ({ page }) => {
  // Seed'de iki Güvenlik / Danışma projesinde aynı anda görevli personel yok (personel başına tek aktif atama):
  // proje hapları doğrulanamaz; yalnız geçersiz değerin ilk projeye düşmesi denetlenir.
  await loginAs(page, "personel");
  await page.goto(`/ziyaretci-defteri?proje=${fx.id("30", 999)}`);
  await expect(page.getByText(`${alfa.name} · ziyaretçi ve kargo girişlerini buradan kaydedin.`)).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Proje" })).toHaveCount(0);
});

test("PRT-54 Başka cihazdan girilen kayıt en geç 60 sn içinde ekrana gelir (sekme görünürken, sayfa yenilenmeden)", async ({ page }) => {
  test.setTimeout(150_000);
  await openDesk(page);
  const name = "Uzak Cihaz Ziyaretçi";
  await expect(row(page, "Bugünün defteri", name)).toHaveCount(0);
  // başka cihaz = müşteri hesabının paneldeki kaydı (hazırlık adımı doğrudan veritabanına yazar)
  await sql(
    `insert into public.visitor_logs (project_id, kind, full_name, destination, approval, package_count, entered_at, created_by)
     values ($1, 'ziyaretci', $2, 'A Blok Daire 4', 'onaylandi', 1, now(), $3)`,
    [alfa.id, name, fx.users.musteri.id],
  );
  await expect(row(page, "Bugünün defteri", name)).toBeVisible({ timeout: 70_000 });
  await expect(row(page, "İçerideki ziyaretçiler", name)).toBeVisible();
  // başkasının kaydı: silinemez
  await expect(row(page, "Bugünün defteri", name).getByRole("button", { name: `${name} kaydını sil` })).toHaveCount(0);
});

test("PRT-41 ziyaretci modülü kapalıyken güvenlik personeli de boş durumu görür; alt sekmede Ziyaretçi yok", async ({ page }) => {
  await setModule("ziyaretci", false);
  try {
    await loginAs(page, "personel");
    await expect(portalTabs(page).getByRole("link")).toHaveText(["Görevlerim", "Hesabım"]);
    await page.goto("/ziyaretci-defteri");
    await expect(page.getByText("Ziyaretçi defteri size açık değil")).toBeVisible();
    await expect(page.getByText("Defter, Güvenlik ya da Danışma projesinde görevli personele açılır.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Girişi kaydet" })).toHaveCount(0);
  } finally {
    await setModule("ziyaretci", true);
  }
});

test("PRT-40 Temizlik projesindeki personel defteri açamaz: Ziyaretçi defteri size açık değil", async ({ page }) => {
  await setProfileFlags("personelIlk", { must_change_password: false });
  const u = fx.users.personelIlk;
  await loginWith(page, u.username, u.password, "/gorevlerim");
  await page.goto("/ziyaretci-defteri");
  await expectPath(page, "/ziyaretci-defteri");
  await expect(page.getByText("Ziyaretçi defteri size açık değil")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Ziyaretçi defteri", level: 1 })).toHaveCount(0);
});
