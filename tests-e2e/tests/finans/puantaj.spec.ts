/**
 * Puantaj (/puantaj, /puantaj/ekle). Envanter: finans.md § D — PNT-1..20.
 * Seed'de tek puantaj var (Alfa, geçen ay, "İmzalı Puantaj", yayında); diğer durumlar testte arayüzden yüklenir.
 */
import type { Page } from "@playwright/test";
import { expect, freshData, fx, loginAs, logout, reseed, test } from "../../lib/harness";
import {
  PERM, bodyRows, cardTitle, columnTexts, confirmDialog, expectNotFound, expectPath, expectTabs, expectYetkiYok, filterField,
  files, grantKisitli, hrefOf, lastSegment, pageTitle, pagingText, periodLabel, pickSearchSelect, rowWith, seedDocs, setModule,
  statusOf, thisYear,
} from "./_helpers";

freshData();

const P = seedDocs.puantaj.alfa;
const projName = (k: keyof typeof fx.projects) => fx.projects[k].name;
const MERKEZ_ACIKLAMA = "Tüm projelerin puantaj dosyaları. PDF indirebilir, indirmeden Görüntüle ile açabilir veya silebilirsiniz.";
const MUSTERI_ACIKLAMA = "Hizmet, ay ve yıl seçin; ilgili puantaj aşağıda görünür. PDF olarak indirebilirsiniz.";
const EKLE_IPUCU = "“Puantaj ekle” sekmesinden proje ve dönem seçip dosya yükleyebilirsiniz.";
const MUSTERI_BOS = "Seçtiğiniz hizmet ve dönem için puantaj yüklenmemiş.";
const DOSYA_IPUCU = "Puantaj dosyasını seçin (PDF, Excel veya görsel — en fazla 50 MB)";

const dosya = (page: Page) => page.getByLabel(/^Dosya/);
const ay = (page: Page) => page.getByLabel(/^Ay\*?$/);
const yil = (page: Page) => page.getByLabel(/^Yıl\*?$/);
const ekle = (page: Page) => page.getByRole("button", { name: "Ekle", exact: true });
const title = (project: keyof typeof fx.projects, month: number, year: number) => `Puantaj ${String(month).padStart(2, "0")}/${year} – ${projName(project)}`;

/** /puantaj/ekle formuyla puantaj yükler (yönetici oturumu gerekir); başlığı döner. */
async function uploadPuantaj(page: Page, o: { project: keyof typeof fx.projects; month: number; year: number; file?: ReturnType<typeof files.pdf>; visible?: boolean }) {
  const file = o.file ?? files.pdf(`puantaj-${o.year}-${o.month}.pdf`);
  await page.goto("/puantaj/ekle");
  await pickSearchSelect(page, "Proje adı", projName(o.project));
  await ay(page).selectOption({ label: fx.TR_MONTHS[o.month - 1] });
  await yil(page).selectOption({ label: String(o.year) });
  await dosya(page).setInputFiles(file);
  await expect(page.getByText(`${file.name} yüklendi`, { exact: true })).toBeVisible();
  if (o.visible === false) await page.getByLabel("Müşteri görebilsin").uncheck();
  await ekle(page).click();
  const t = title(o.project, o.month, o.year);
  await expect(page.getByRole("status").filter({ hasText: `Puantaj eklendi: ${t}` })).toBeVisible();
  return t;
}

// ================================================================ salt okunur
test.describe("merkez listesi (yönetici)", () => {
  test.beforeEach(async ({ page }) => {
    await loginAs(page, "admin");
  });

  test("PNT-2 documents.manage + timesheets.read: sekmeler Puantajlar / Puantaj ekle, Sil, Yayında", async ({ page }) => {
    await page.goto("/puantaj");
    await expect(pageTitle(page, "Puantaj")).toBeVisible();
    await expect(page.getByText(MERKEZ_ACIKLAMA, { exact: true })).toBeVisible();
    await expectTabs(page, ["Puantajlar", "Puantaj ekle"]);
    await expect(cardTitle(page, "1 puantaj")).toBeVisible();
    await expect(page.getByText("Dönem sırasıyla, en yeni üstte", { exact: true })).toBeVisible();
    const row = rowWith(page, P.title);
    await expect(row.getByText(P.file, { exact: true })).toBeVisible();
    await expect(row.getByText(projName("alfa"), { exact: true })).toBeVisible();
    await expect(row.getByText(fx.organizations.anadolu.name, { exact: true })).toBeVisible();
    await expect(row.getByText(periodLabel(fx.period(-1)), { exact: true })).toBeVisible();
    await expect(row.getByText(fx.fmtDate(fx.addDays(P.createdDays)), { exact: true })).toBeVisible();
    await expect(row.getByText("Yayında", { exact: true })).toBeVisible();
    await expect(row.getByRole("link", { name: "PDF indir" })).toBeVisible();
    await expect(row.getByRole("button", { name: `${P.title} — görüntüle` })).toBeVisible();
    await expect(row.getByRole("button", { name: `${P.title} — sil` })).toBeVisible();
  });

  test("PNT-5 ?proje&ay&yil → yalnız o proje ve dönem; sonuç yoksa “Filtrelere uyan puantaj yok”", async ({ page }) => {
    const p = fx.period(-1);
    await page.goto(`/puantaj?proje=${fx.projects.alfa.id}&ay=${p.month}&yil=${p.year}`);
    await expect(cardTitle(page, "1 puantaj")).toBeVisible();
    await expect(filterField(page, "Proje")).toHaveValue(fx.projects.alfa.id);
    const other = fx.period(-3);
    await page.goto(`/puantaj?proje=${fx.projects.alfa.id}&ay=${other.month}&yil=${other.year}`);
    await expect(cardTitle(page, "0 puantaj")).toBeVisible();
    await expect(page.getByText("Filtrelere uyan puantaj yok", { exact: true })).toBeVisible();
    await expect(page.getByText(EKLE_IPUCU, { exact: true })).toBeVisible();
    await page.goto(`/puantaj?proje=${fx.projects.beta.id}&ay=${p.month}&yil=${p.year}`);
    await expect(page.getByText("Filtrelere uyan puantaj yok", { exact: true })).toBeVisible();
  });

  test("PNT-6 ?durum=yayinda → yalnız Yayında; ?durum=gizli → (seed'de gizli yok) boş", async ({ page }) => {
    await page.goto("/puantaj?durum=yayinda");
    await expect(cardTitle(page, "1 puantaj")).toBeVisible();
    expect(await columnTexts(page.getByRole("table"), "Durum")).toEqual(["Yayında"]);
    await page.goto("/puantaj?durum=gizli");
    await expect(page.getByText("Filtrelere uyan puantaj yok", { exact: true })).toBeVisible();
  });

  test("PNT-7 ?firma={orgId} → yalnız o firmanın projeleri", async ({ page }) => {
    await page.goto(`/puantaj?firma=${fx.organizations.anadolu.id}`);
    await expect(cardTitle(page, "1 puantaj")).toBeVisible();
    expect(await columnTexts(page.getByRole("table"), "Firma")).toEqual([fx.organizations.anadolu.name]);
    await page.goto(`/puantaj?firma=${fx.organizations.bogazici.id}`);
    await expect(page.getByText("Filtrelere uyan puantaj yok", { exact: true })).toBeVisible();
  });

  test("PNT-8 ?baslik → başlıkta geçenler", async ({ page }) => {
    await page.goto("/puantaj?baslik=Puantaj");
    await expect(cardTitle(page, "1 puantaj")).toBeVisible();
    await page.goto("/puantaj?baslik=puantaj");
    await expect(cardTitle(page, "1 puantaj")).toBeVisible();
    await page.goto("/puantaj?baslik=Puantaj 10");
    await expect(page.getByText("Filtrelere uyan puantaj yok", { exact: true })).toBeVisible();
  });
});

test("PNT-12 müşteri: Hizmet/Ay/Yıl süzgeçleri, ilk belge alt önizlemede; boşsa “Belge bulunamadı”", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto("/puantaj");
  await expect(pageTitle(page, "Puantaj")).toBeVisible();
  await expect(page.getByText(MUSTERI_ACIKLAMA, { exact: true })).toBeVisible();
  await expectTabs(page, null);
  for (const label of ["Hizmet", "Ay", "Yıl"]) await expect(filterField(page, label)).toBeVisible();
  await expect(cardTitle(page, "1 belge")).toBeVisible();
  const row = rowWith(page, P.title);
  await expect(row.getByText("2.0 KB", { exact: true })).toBeVisible();
  await expect(row.getByRole("link", { name: "Görüntüle" })).toHaveCount(0); // önizlenen satır
  await expect(row.getByRole("link", { name: "PDF indir" })).toBeVisible();
  await expect(page.getByText(P.title, { exact: true })).toHaveCount(2); // satır + önizleme kartı
  await expect(page.getByRole("button", { name: /— sil$/ })).toHaveCount(0);

  await page.goto(`/puantaj?yil=${thisYear() + 1}`);
  await expect(cardTitle(page, "0 belge")).toBeVisible();
  await expect(page.getByText("Belge bulunamadı", { exact: true })).toBeVisible();
  await expect(page.getByText(MUSTERI_BOS, { exact: true })).toBeVisible();
});

test("PNT-15 müşteri /puantaj/ekle → /panel; documents.manage'siz merkez → /merkez?yetki=yok", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto("/puantaj/ekle");
  await expectPath(page, "/panel");
  await logout(page);
  await loginAs(page, "kisitli");
  await page.goto("/puantaj/ekle");
  await expectYetkiYok(page);
});

test("PNT-3 timesheets.read'siz merkez /puantaj → 404", async ({ page }) => {
  await loginAs(page, "kisitli");
  await page.goto("/puantaj");
  await expectNotFound(page);
});

test.describe("Puantaj ekle formu", () => {
  test.beforeEach(async ({ page }) => {
    await loginAs(page, "admin");
    await page.goto("/puantaj/ekle");
  });

  test("PNT-16 Ay varsayılanı bu ay, Yıl bu yıl; proje boş; dosya kutusu “Önce projeyi seçin”", async ({ page }) => {
    await expect(page.getByText("Proje, ay ve yıl seçip puantaj dosyasını ekleyin; müşteri Puantaj ekranında görür.", { exact: true })).toBeVisible();
    await expect(cardTitle(page, "Puantaj ekle")).toBeVisible();
    await expect(page.getByText("Projeyi ve dönemi seçin, puantaj dosyasını yükleyin. Başlık otomatik oluşur; müşteri, işaretliyse Puantaj ekranında görür.", { exact: true })).toBeVisible();
    await expect(ay(page)).toHaveValue(String(fx.period(0).month));
    await expect(yil(page)).toHaveValue(String(thisYear()));
    await expect(page.getByRole("combobox", { name: /^\s*Proje adı/ })).toHaveValue("");
    await expect(page.getByText("Önce projeyi seçin", { exact: true })).toBeVisible();
    await expect(dosya(page)).toBeDisabled();
    await expect(page.getByLabel("Müşteri görebilsin")).toBeChecked();
    await expect(page.getByText("İşaretliyse müşteri Puantaj ekranında bu dosyayı görür (yetkisi varsa).", { exact: true })).toBeVisible();
  });

  test("PNT-17 proje + Ekim + yıl → “Başlık (otomatik): Puantaj 10/{yıl} – {Proje}”", async ({ page }) => {
    await pickSearchSelect(page, "Proje adı", projName("alfa"));
    await ay(page).selectOption({ label: "Ekim" });
    await yil(page).selectOption({ label: String(thisYear()) });
    await expect(page.getByText(`Başlık (otomatik): ${title("alfa", 10, thisYear())}`, { exact: true })).toBeVisible();
    await expect(page.getByText(DOSYA_IPUCU, { exact: true })).toBeVisible();
  });

  test("PNT-18 dosyasız “Ekle” → “Önce bir dosya seçin”; proje boş → “Proje seçin”", async ({ page }) => {
    await ekle(page).click();
    await expect(page.getByRole("alert").filter({ hasText: "Proje seçin" })).toBeVisible();
    await expect(page.getByRole("alert").filter({ hasText: "Önce bir dosya seçin" })).toBeVisible();
    await pickSearchSelect(page, "Proje adı", projName("alfa"));
    await ekle(page).click();
    await expect(page.getByRole("alert").filter({ hasText: "Önce bir dosya seçin" })).toBeVisible();
    await expect(page.getByRole("alert").filter({ hasText: "Proje seçin" })).toHaveCount(0);
  });
});

// ================================================================ veri değiştirenler (sırayla)
test("PNT-19 geçerli Excel ile “Ekle” → “Puantaj eklendi: …”; form sıfırlanır; listede “Excel indir”", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/puantaj/ekle");
  const t = title("alfa", 10, thisYear());
  await pickSearchSelect(page, "Proje adı", projName("alfa"));
  await ay(page).selectOption({ label: "Ekim" });
  await yil(page).selectOption({ label: String(thisYear()) });
  await dosya(page).setInputFiles(files.xlsx("ekim-puantaj.xlsx"));
  await expect(page.getByText("ekim-puantaj.xlsx yüklendi", { exact: true })).toBeVisible();
  await ekle(page).click();
  await expect(page.getByRole("status").filter({ hasText: `Puantaj eklendi: ${t}` })).toBeVisible();
  await expect(page.getByRole("combobox", { name: /^\s*Proje adı/ })).toHaveValue("");
  await expect(ay(page)).toHaveValue(String(fx.period(0).month));
  await expect(page.getByText("Önce projeyi seçin", { exact: true })).toBeVisible();

  await page.goto("/puantaj");
  await expect(cardTitle(page, "2 puantaj")).toBeVisible();
  const row = rowWith(page, t);
  await expect(row.getByRole("link", { name: "Excel indir" })).toBeVisible();
  await expect(row.getByText("Yayında", { exact: true })).toBeVisible();
  await expect(row.getByText(`Ekim ${thisYear()}`, { exact: true })).toBeVisible();
});

test("PNT-20 (PNT-19'dan sonra) “Müşteri görebilsin” kapalı eklenen puantaj listede “Gizli”; müşteri görmez", async ({ page }) => {
  await loginAs(page, "admin");
  const t = await uploadPuantaj(page, { project: "beta", month: 9, year: thisYear(), visible: false });
  await page.goto("/puantaj?durum=gizli");
  await expect(cardTitle(page, "1 puantaj")).toBeVisible();
  await expect(rowWith(page, t).getByText("Gizli", { exact: true })).toBeVisible();
  await logout(page);
  await loginAs(page, "musteri");
  await page.goto("/puantaj");
  await expect(cardTitle(page, "2 belge")).toBeVisible();
  await expect(rowWith(page, t)).toHaveCount(0);
});

test("PNT-1 (PNT-20'den sonra) timesheets.read'li merkez (documents.manage yok): Sil ve sekme yok, yalnız yayındakiler", async ({ page }) => {
  await grantKisitli(page, [PERM.timesheetsRead]);
  await loginAs(page, "kisitli");
  await page.goto("/puantaj");
  await expect(pageTitle(page, "Puantaj")).toBeVisible();
  await expect(page.getByText(MERKEZ_ACIKLAMA, { exact: true })).toBeVisible();
  await expectTabs(page, null);
  // 3 kayıt var (seed + PNT-19 + gizli PNT-20); gizli görünmez
  await expect(cardTitle(page, "2 puantaj")).toBeVisible();
  expect(await columnTexts(page.getByRole("table"), "Durum")).toEqual(["Yayında", "Yayında"]);
  await expect(page.getByRole("button", { name: /— sil$/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /— görüntüle$/ })).toHaveCount(2);
});

test("PNT-9 .csv dosyalı satırda “Excel indir”; Görüntüle → “Bu dosya türü sayfada görüntülenemez…” + “İndir”", async ({ page }) => {
  await loginAs(page, "admin");
  const t = await uploadPuantaj(page, { project: "alfa", month: 8, year: thisYear(), file: files.csv("agustos-puantaj.csv") });
  await page.goto("/puantaj");
  const row = rowWith(page, t);
  await expect(row.getByRole("link", { name: "Excel indir" })).toBeVisible();
  const id = lastSegment(await hrefOf(row.getByRole("link", { name: "Excel indir" })));
  const view = row.getByRole("button", { name: `${t} — görüntüle` });
  await view.click();
  await expect(view).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "Görüntüleyiciyi kapat" })).toBeVisible();
  const res = await page.request.get(`/api/documents/${id}/view`);
  expect(res.headers()["content-type"]).toContain("text/html");
  const html = await res.text();
  expect(html).toContain("agustos-puantaj.csv");
  expect(html).toContain("Bu dosya türü sayfada görüntülenemez. İndirerek açabilirsiniz.");
  expect(html).toContain(">İndir</a>");
  await page.getByRole("button", { name: "Görüntüleyiciyi kapat" }).click();
  await expect(page.getByRole("button", { name: "Görüntüleyiciyi kapat" })).toHaveCount(0);
});

test("PNT-13 (PNT-9'dan sonra) müşteri ?belge={id} → o belge önizlenir; “Görüntüle” diğer satırlarda", async ({ page }) => {
  await loginAs(page, "musteri");
  const p = fx.period(-1);
  await page.goto(`/puantaj?ay=${p.month}&yil=${p.year}&belge=${P.id}`);
  await expect(cardTitle(page, "1 belge")).toBeVisible();
  await expect(rowWith(page, P.title).getByRole("link", { name: "Görüntüle" })).toHaveCount(0);
  await expect(page.getByText(P.title, { exact: true })).toHaveCount(2);

  // tüm dönemler: seed + PNT-19 (Ekim) + PNT-9 (Ağustos, csv) → seçili olmayanlarda "Görüntüle" bağlantısı
  await page.goto(`/puantaj?belge=${P.id}`);
  await expect(cardTitle(page, "3 belge")).toBeVisible();
  await expect(rowWith(page, P.title).getByRole("link", { name: "Görüntüle" })).toHaveCount(0);
  const others = rowWith(page, /Puantaj \d{2}\//);
  await expect(others).toHaveCount(2);
  for (const r of await others.all()) await expect(r.getByRole("link", { name: "Görüntüle" })).toBeVisible();
  // "Görüntüle" bağlantısı mevcut süzgeçleri korur, yalnız belge değişir
  const href = await hrefOf(rowWith(page, title("alfa", 10, thisYear())).getByRole("link", { name: "Görüntüle" }));
  expect(href).toMatch(/^\/puantaj\?belge=[0-9a-f-]{36}$/);
});

test("PNT-14 müşteri başka müşterinin projesindeki puantajı göremez; doğrudan indirme 404", async ({ page }) => {
  await loginAs(page, "admin");
  const t = await uploadPuantaj(page, { project: "delta", month: 7, year: thisYear() });
  await page.goto("/puantaj");
  const id = lastSegment(await hrefOf(rowWith(page, t).getByRole("link", { name: "PDF indir" })));
  await logout(page);
  await loginAs(page, "musteri");
  await page.goto("/puantaj");
  await expect(rowWith(page, t)).toHaveCount(0);
  expect(await statusOf(page.request, `/api/documents/${id}`)).toBe(404);
  expect(await statusOf(page.request, `/api/documents/${id}/view`)).toBe(404);
  expect(await statusOf(page.request, `/api/documents/${P.id}`)).toBe(307);
});

test("PNT-10 “Sil” → onay → satır kalkar, toplam azalır", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/puantaj");
  const before = Number((await page.getByRole("heading", { level: 2, name: /^\d+ puantaj$/ }).innerText()).split(" ")[0]);
  await page.getByRole("button", { name: `${P.title} — sil` }).click();
  await expect(confirmDialog(page).getByRole("heading", { name: `“${P.title}” silinsin mi?` })).toBeVisible();
  await confirmDialog(page).getByRole("button", { name: "Sil", exact: true }).click();
  await expect(cardTitle(page, `${before - 1} puantaj`)).toBeVisible();
  await expect(rowWith(page, P.title)).toHaveCount(0);
});

test("PNT-3 puantaj modülü kapalı müşteri /puantaj → 404", async ({ page }) => {
  reseed();
  await loginAs(page, "admin");
  await setModule(page, "Puantaj", false);
  await logout(page);
  await loginAs(page, "musteri");
  await page.goto("/puantaj");
  await expectNotFound(page);
});

test("PNT-11 11 puantaj → 2 sayfa, 2. sayfada “11–11 / 11 kayıt”", async ({ page }) => {
  reseed();
  await loginAs(page, "admin");
  const old = thisYear() - 2;
  for (let m = 1; m <= 10; m++) await uploadPuantaj(page, { project: "beta", month: m, year: old });
  await page.goto("/puantaj");
  await expect(cardTitle(page, "11 puantaj")).toBeVisible();
  await expect(bodyRows(page.getByRole("table"))).toHaveCount(10);
  await expect(pagingText(page, 1, 10, 11)).toBeVisible();
  await page.goto("/puantaj?sayfa=2");
  await expect(pagingText(page, 11, 11, 11)).toBeVisible();
  await expect(bodyRows(page.getByRole("table"))).toHaveCount(1);
  expect(await columnTexts(page.getByRole("table"), "Dönem")).toEqual([`Ocak ${old}`]);
});

test("PNT-4 boş liste (merkez, süzgeçsiz) → “0 puantaj”, “Henüz puantaj yüklenmemiş”", async ({ page }) => {
  reseed();
  await loginAs(page, "admin");
  await page.goto("/puantaj");
  await page.getByRole("button", { name: `${P.title} — sil` }).click();
  await confirmDialog(page).getByRole("button", { name: "Sil", exact: true }).click();
  await expect(cardTitle(page, "0 puantaj")).toBeVisible();
  await expect(page.getByText("Henüz puantaj yüklenmemiş", { exact: true })).toBeVisible();
  await expect(page.getByText(EKLE_IPUCU, { exact: true })).toBeVisible();
});
