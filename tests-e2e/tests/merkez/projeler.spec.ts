/**
 * Merkez › Projeler (liste + ekle). Envanter: docs/expo-gecis/envanter/merkez.md MRK-173…189.
 * Sıra: yetki kontrolleri (kısıtlı kullanıcı), salt okunur liste, form doğrulamaları, en sonda veri değiştirenler.
 */
import type { Locator, Page } from "@playwright/test";
import { expect, freshData, fx, loginAs, tableRows, test } from "../../lib/harness";
import { applyFilters, esc, expectNoAccess, field, loginWithOverrides, switchUser, tab, tabBar } from "./_helpers";

freshData();

const LIST = "/merkez/projeler";
const ADD = "/merkez/projeler/ekle";
type Prj = (typeof fx.projects)[keyof typeof fx.projects];
const P = Object.values(fx.projects) as Prj[];
const org = (k: string) => fx.organizations[k as keyof typeof fx.organizations];

/** Arayüzdeki durum etiketleri (src/app/(app)/merkez/projeler/page.tsx). */
const STATUS = { active: "Aktif", paused: "Duraklatıldı", closed: "Pasif" } as const;
/** Hizmet alanı adları (referans veri: service_lines). */
const LINE: Record<string, string> = {
  guvenlik: "Güvenlik", temizlik: "Temizlik", kurumsal_tedarik: "Kurumsal Tedarik", danisma_tesis: "Danışma",
  tesis_yonetimi: "Tesis Yönetimi", teknik_personel: "Teknik Personel",
};

const cell = (row: string, i: number) => row.split(" | ")[i] ?? "";
/** Tablodaki proje adları (ilk hücre: ad + kod). */
async function listedProjects(page: Page) {
  const rows = await tableRows(page);
  return rows.map((r) => P.find((p) => cell(r, 0).startsWith(p.name))?.name ?? cell(r, 0));
}
const names = (ps: Prj[]) => ps.map((p) => p.name).sort();
const expectSelected = (select: Locator, label: string) =>
  expect(select.getByRole("option", { name: label, exact: true, selected: true })).toHaveCount(1);

// =============================================================================== yetki
test("MRK-181 MRK-182 Proje yönetme yetkisi olmayan kullanıcı “Proje ekle” sekmesini görmez, ekleme sayfasına giremez", async ({ page }) => {
  await loginAs(page, "kisitli");
  await page.goto(LIST);
  await expect(page.getByRole("heading", { level: 1, name: "Projeler" })).toBeVisible();
  // Bu bölüm sekmeleri doğrudan çizer: tek kalan sekme de görünür
  await expect(tabBar(page)).toBeVisible();
  await expect(tab(page, "Proje listesi")).toBeVisible();
  await expect(tab(page, "Proje ekle")).toHaveCount(0);
  await expectNoAccess(page, ADD);
});

test("MRK-173 projects.read olmayan merkez kullanıcısı proje listesine giremez", async ({ page }) => {
  await loginWithOverrides(page, "kisitli", { "projects.read": "deny" });
  await expectNoAccess(page, LIST);
});

// =============================================================================== liste (salt okunur)
test("MRK-174 ?firma= ile açılınca proje ekleme sekmesine yönlenir", async ({ page }) => {
  await loginAs(page, "admin");
  const id = fx.organizations.anadolu.id;
  await page.goto(`${LIST}?firma=${id}`);
  await page.waitForURL((u) => u.pathname === ADD && u.searchParams.get("firma") === id);
  await expect(page.getByRole("heading", { name: "Yeni proje" })).toBeVisible();
});

test("MRK-175 Varsayılan liste yalnızca aktif projeleri gösterir", async ({ page }) => {
  // “Aktif proje yok” boş durumu dosyanın sonunda (aktif projeler duraklatıldıktan sonra).
  await loginAs(page, "admin");
  await page.goto(LIST);
  await expect(page.getByText("Her proje bir firmaya ve bir hizmet alanına bağlıdır.")).toBeVisible();
  await expectSelected(field(page, "Durum"), "Aktif");
  expect((await listedProjects(page)).sort()).toEqual(names(P.filter((p) => p.status === "active")));
  for (const r of await tableRows(page)) expect(cell(r, 4)).toBe(STATUS.active);
});

test("MRK-176 Durum filtresi: Tümü / Duraklatıldı / Pasif", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(LIST);
  await applyFilters(page, { selects: { Durum: "Tümü" } });
  await expect(page).toHaveURL(/durum=tumu/);
  expect((await listedProjects(page)).sort()).toEqual(names(P));

  await applyFilters(page, { selects: { Durum: "Duraklatıldı" } });
  await expect(page).toHaveURL(/durum=duraklatildi/);
  expect((await listedProjects(page)).sort()).toEqual(names(P.filter((p) => p.status === "paused")));
  for (const r of await tableRows(page)) expect(cell(r, 4)).toBe(STATUS.paused);

  await applyFilters(page, { selects: { Durum: "Pasif" } });
  await expect(page).toHaveURL(/durum=pasif/);
  expect((await listedProjects(page)).sort()).toEqual(names(P.filter((p) => p.status === "closed")));
  for (const r of await tableRows(page)) expect(cell(r, 4)).toBe(STATUS.closed);
});

test("MRK-177 Bitiş filtresi: 60 gün içinde / süresi dolmuş / bitiş tarihi yok", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(LIST);
  // varsayılan durum (Aktif) ile
  await applyFilters(page, { selects: { Bitiş: "60 gün içinde bitecek" } });
  await expect(page).toHaveURL(/bitis=yaklasan/);
  expect((await listedProjects(page)).sort()).toEqual(
    names(P.filter((p) => p.status === "active" && p.endDays !== null && p.endDays >= 0 && p.endDays <= 60)),
  );
  // tüm durumlar
  await applyFilters(page, { selects: { Durum: "Tümü", Bitiş: "Süresi dolmuş" } });
  await expect(page).toHaveURL(/bitis=gecti/);
  expect((await listedProjects(page)).sort()).toEqual(names(P.filter((p) => p.endDays !== null && p.endDays < 0)));

  await applyFilters(page, { selects: { Durum: "Tümü", Bitiş: "Bitiş tarihi yok" } });
  await expect(page).toHaveURL(/bitis=yok/);
  expect((await listedProjects(page)).sort()).toEqual(names(P.filter((p) => p.endDays === null)));
  for (const r of await tableRows(page)) expect(cell(r, 3)).toBe("—");
});

test("MRK-178 Ana sayfadaki hizmet alanı kartından gelince yalnızca o hattın projeleri ve filtre seçili", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/merkez");
  await page.getByRole("link", { name: new RegExp(`^${esc(LINE.guvenlik)} Yönetimi`) }).click();
  await page.waitForURL((u) => u.pathname === LIST && u.searchParams.get("hat") === "guvenlik");
  await expectSelected(field(page, "Hizmet alanı"), LINE.guvenlik);
  expect((await listedProjects(page)).sort()).toEqual(names(P.filter((p) => p.serviceLine === "guvenlik" && p.status === "active")));
  for (const r of await tableRows(page)) expect(cell(r, 2)).toBe(LINE.guvenlik);
});

test("MRK-179 Firma listesinde projesiz firmalar yok; projesi olan pasif hat “(pasif)” ekiyle", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(LIST);
  const firm = field(page, "Firma");
  const withProjects = new Set(P.map((p) => p.org));
  for (const [k, o] of Object.entries(fx.organizations)) {
    await expect(firm.getByRole("option", { name: o.name, exact: true })).toHaveCount(withProjects.has(k) ? 1 : 0);
  }
  const line = field(page, "Hizmet alanı");
  await expect(line.getByRole("option", { name: `${LINE.kurumsal_tedarik} (pasif)`, exact: true })).toHaveCount(1);
  await expect(line.getByRole("option", { name: LINE.kurumsal_tedarik, exact: true })).toHaveCount(0);
  // tabloda da pasif hattaki proje “(pasif)” ekiyle
  const passiveLinePrj = P.find((p) => p.serviceLine === "kurumsal_tedarik")!;
  const row = (await tableRows(page)).find((r) => cell(r, 0).startsWith(passiveLinePrj.name))!;
  expect(cell(row, 2)).toBe(`${LINE.kurumsal_tedarik} (pasif)`);
  expect(cell(row, 1)).toBe(org(passiveLinePrj.org).name);
});

test("MRK-180 Proje adı araması; eşleşme yoksa “Bu filtrelere uyan proje yok”", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(LIST);
  const term = fx.projects.alfa.name.split(" ")[1].toLocaleLowerCase("tr"); // ör. "plaza"
  await applyFilters(page, { texts: { "Proje adı": term } });
  await expect(page).toHaveURL(new RegExp(`ad=${encodeURIComponent(term)}`));
  expect((await listedProjects(page)).sort()).toEqual(
    names(P.filter((p) => p.status === "active" && p.name.toLocaleLowerCase("tr").includes(term))),
  );

  await applyFilters(page, { texts: { "Proje adı": "zzzyokzzz" } });
  await expect(page.getByText("Bu filtrelere uyan proje yok", { exact: true })).toBeVisible();
  await expect(page.getByText("Filtreleri değiştirerek tekrar deneyin.")).toBeVisible();
  await expect(page.getByRole("table")).toHaveCount(0);
});

// =============================================================================== proje ekle (doğrulama)
test("MRK-183 Firma listesinde askıdaki/arşivdeki firmalar, hizmet alanı listesinde pasif hatlar yok", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(ADD);
  await expect(tab(page, "Proje ekle")).toBeVisible();
  const firm = field(page, "Firma");
  for (const o of Object.values(fx.organizations)) {
    await expect(firm.getByRole("option", { name: o.name, exact: true })).toHaveCount(o.status === "active" ? 1 : 0);
  }
  const line = field(page, "Hizmet alanı");
  await expect(line.getByRole("option", { name: LINE.kurumsal_tedarik })).toHaveCount(0);
  await expect(line.getByRole("option", { name: LINE.guvenlik, exact: true })).toHaveCount(1);
  await expect(page.getByText(new RegExp(`^Proje bir firmaya ve bir hizmet alanına \\(.*${esc(LINE.guvenlik)}.*\\) bağlanır\\.$`))).toBeVisible();
});

test("MRK-184 Boş gönderimde zorunlu alan hataları", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(ADD);
  await page.getByRole("button", { name: "Projeyi oluştur" }).click();
  await expect(page.getByText("Firma seçin", { exact: true })).toBeVisible();
  await expect(page.getByText("Hizmet alanı zorunlu", { exact: true })).toBeVisible();
  await expect(page.getByText("Proje adı zorunlu", { exact: true })).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`${esc(ADD)}$`));
});

test("MRK-185 Bitiş başlangıçtan önce olamaz", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(ADD);
  await field(page, "Başlangıç").fill(fx.addDays(10));
  await field(page, "Bitiş").fill(fx.addDays(5));
  await page.getByRole("button", { name: "Projeyi oluştur" }).click();
  await expect(page.getByText("Bitiş tarihi başlangıçtan önce olamaz", { exact: true })).toBeVisible();
});

test("MRK-186 Geçmiş bitiş tarihi uyarısı; bugün/ileri tarihte kaybolur", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(ADD);
  const warn = page.getByText(/^Bitiş tarihi geçmişte\. Bu proje kaydedilince \(ve her gece\) otomatik Pasif olur;/);
  await expect(warn).toHaveCount(0);
  await field(page, "Bitiş").fill(fx.addDays(-1));
  await expect(warn).toBeVisible();
  await expect(warn).toContainText("müşteri hesapları projeyi göremez. Yeni bir dönem için bitiş tarihini ileri bir tarih yapın.");
  await field(page, "Bitiş").fill(fx.addDays(0));
  await expect(warn).toHaveCount(0);
  await field(page, "Bitiş").fill(fx.addDays(30));
  await expect(warn).toHaveCount(0);
});

test("MRK-189 ?firma=<aktif firma> ile açılınca Firma seçili gelir", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(`${ADD}?firma=${fx.organizations.bogazici.id}`);
  await expectSelected(field(page, "Firma"), fx.organizations.bogazici.name);
});

test("MRK-187 Var olan proje koduyla kayıt reddedilir", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto(ADD);
  await field(page, "Firma").selectOption({ label: fx.organizations.anadolu.name });
  await field(page, "Hizmet alanı").selectOption({ label: LINE.guvenlik });
  await field(page, "Proje adı").fill(`Kod Deneme ${String(Date.now()).slice(-6)}`);
  await field(page, "Proje kodu").fill(fx.projects.alfa.code);
  await page.getByRole("button", { name: "Projeyi oluştur" }).click();
  await expect(page.getByRole("alert").filter({ hasText: /^Bu proje kodu zaten kullanılıyor\.$/ })).toBeVisible();
  await expect(page.getByText("Bu proje kodu zaten kullanılıyor", { exact: true })).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`${esc(ADD)}$`));
});

// =============================================================================== veri değiştirenler
test("MRK-175 Hiç aktif proje yokken “Aktif proje yok” ve açıklaması", async ({ page }) => {
  await loginAs(page, "admin");
  for (const p of P.filter((x) => x.status === "active")) {
    await page.goto(`/projeler/${p.id}`);
    await field(page, "Durum").selectOption({ label: STATUS.paused });
    await page.getByRole("button", { name: "Kaydet", exact: true }).click();
    await expect(page.getByRole("status").filter({ hasText: "Proje güncellendi." })).toBeVisible();
  }
  await page.goto(LIST);
  await expect(page.getByText("Aktif proje yok", { exact: true })).toBeVisible();
  await expect(page.getByText("Pasif ve duraklatılmış projeler için Durum filtresinde “Tümü”nü seçin.")).toBeVisible();
});

test("MRK-188 Geçerli kayıt proje sayfasını açar; firma yöneticisi hesabına erişim otomatik verilir (?erisim=1)", async ({ page }) => {
  await loginAs(page, "admin");
  const firm = org(fx.users.musteri.org);
  const name = `Deneme Proje ${String(Date.now()).slice(-6)}`;
  await page.goto(ADD);
  await field(page, "Firma").selectOption({ label: firm.name });
  await field(page, "Hizmet alanı").selectOption({ label: LINE.guvenlik });
  await field(page, "Proje adı").fill(name);
  await field(page, "Bitiş").fill(fx.addDays(120));
  await page.getByRole("button", { name: "Projeyi oluştur" }).click();
  await page.waitForURL((u) => /^\/projeler\/[0-9a-f-]{36}$/.test(u.pathname));
  // firmanın diğer projelerinde “Firma Yöneticisi” olan aktif müşteri hesabı: test_musteri
  expect(new URL(page.url()).searchParams.get("erisim")).toBe("1");
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();

  // müşteri yeni projeyi görür (ana sayfadaki hizmet alanı kartında proje adı)
  await switchUser(page, "musteri");
  await expect(page.getByRole("main").getByText(new RegExp(esc(name)))).toBeVisible();
});
