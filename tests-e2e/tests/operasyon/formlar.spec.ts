/**
 * FORMLAR — /formlar, /formlar/ekle, /api/forms/*  (envanter: operasyon.md §6, FRM-1 … FRM-13)
 * Kaynak: src/app/(app)/formlar/**, src/components/forms-library.tsx, src/components/forms/form-template-upload.tsx,
 *         src/app/actions/forms.ts, src/app/api/forms/[id]/(view/)route.ts
 */
import type { Page } from "@playwright/test";
import { expect, fetchOutput, freshData, fx, loginAs, reseed, test, exactLabel } from "../../lib/harness";
import {
  alertMsg, cardHeading, confirmWith, docxFile, expectNotFound, expectPdf, hrefOf, pageHeading, pagination, sectionTabs,
  setModule, setRolePerms, sizedFile, statusMsg, type UploadFile,
} from "./_helpers";

freshData();

// ---------------------------------------------------------------------------------------------- yerel yardımcılar
type Tpl = (typeof fx.formTemplates)[keyof typeof fx.formTemplates];
const templates = Object.values(fx.formTemplates) as Tpl[];
const activeTpls = templates.filter((t) => t.active);
const inactiveTpls = templates.filter((t) => !t.active);

/** lib/text.ts fold() */
const fold = (s: string) =>
  s.toLocaleLowerCase("tr").replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ş/g, "s").replace(/ı/g, "i").replace(/ö/g, "o").replace(/ç/g, "c");

/** Listedeki form satırı (ul > li). */
const formItem = (page: Page, title: string) =>
  page.getByRole("main").getByRole("listitem").filter({ has: page.getByText(title, { exact: true }) });

const searchBox = (page: Page) => page.getByRole("searchbox", { name: "Form ara" });

/** Merkez: /formlar/ekle ile form ekler (dosya önce Storage'a yüklenir). */
async function addForm(page: Page, title: string, file: UploadFile = docxFile()) {
  await page.goto("/formlar/ekle");
  await page.getByLabel(exactLabel("Form dosyası")).setInputFiles(file);
  await expect(page.getByText(`${file.name} yüklendi`)).toBeVisible();
  await page.getByLabel(exactLabel("Form adı")).fill(title);
  await page.getByRole("button", { name: "Formu ekle" }).click();
  await expect(statusMsg(page, "Form eklendi.")).toBeVisible();
}

const NEW_FORM = "Deneme Kontrol Formu";
let extraForms = 0; // bu dosyada eklenen form sayısı

// ================================================================================================ salt okunur
test("FRM-1 Müşteri listeyi görür: İndir/Görüntüle var, Sil ve sekme yok", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto("/formlar");
  await expect(pageHeading(page, "Formlar")).toBeVisible();
  await expect(page.getByText("İzin, kıyafet teslim, savunma gibi form şablonları. Arama kutusuna birkaç harf yazarak formu bulun.")).toBeVisible();
  await expect(sectionTabs(page)).toHaveCount(0);
  await expect(cardHeading(page, `${activeTpls.length} form`)).toBeVisible();
  await expect(page.getByText("Formu seçip indirin; çıktı alıp doldurabilirsiniz.")).toBeVisible();
  await expect(page.getByPlaceholder("Form ara… (birkaç harf yeter)")).toBeVisible();

  for (const t of activeTpls) {
    const item = formItem(page, t.title);
    await expect(item).toHaveCount(1);
    await expect(item.getByRole("link", { name: "İndir" })).toBeVisible();
    await expect(item.getByRole("button", { name: `${t.title} — görüntüle` })).toBeVisible();
  }
  for (const t of inactiveTpls) await expect(formItem(page, t.title)).toHaveCount(0);
  await expect(page.getByRole("button", { name: /— sil$/ })).toHaveCount(0);
});

test("FRM-3 Arama Türkçe katlamalı: 'izin', 'IZIN' ve 'izın' aynı sonucu verir", async ({ page }) => {
  const word = fx.formTemplates.izin.title.split(" ").find((w: string) => fold(w) === "izin")!;
  expect(word).toBeTruthy();
  const hits = activeTpls.filter((t) => fold(t.title).includes(fold(word)));
  await loginAs(page, "musteri");
  await page.goto("/formlar");
  // küçük harf, noktasız büyük harf ("IZIN") ve noktasız ı ile ("izın")
  for (const q of [word.toLocaleLowerCase("tr"), fold(word).toUpperCase(), fold(word).replace(/i/g, "ı").replace(/^ı/, "i")]) {
    await searchBox(page).fill(q);
    await expect(cardHeading(page, `${hits.length} / ${activeTpls.length} form`)).toBeVisible();
    for (const t of activeTpls) await expect(formItem(page, t.title)).toHaveCount(hits.includes(t) ? 1 : 0);
  }
  await searchBox(page).fill("");
  await expect(cardHeading(page, `${activeTpls.length} form`)).toBeVisible();
});

test("FRM-4 Eşleşmeyen arama → 'Aramanıza uyan form yok'", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto("/formlar");
  await searchBox(page).fill("zzqqxx");
  await expect(cardHeading(page, `0 / ${activeTpls.length} form`)).toBeVisible();
  await expect(page.getByText("Aramanıza uyan form yok")).toBeVisible();
  await expect(page.getByText("Farklı harfler deneyin.")).toBeVisible();
});

test("FRM-7 İndir imzalı adrese yönlendirir; Görüntüle görüntüleyicide açar", async ({ page }) => {
  const t = fx.formTemplates.kiyafet;
  await loginAs(page, "musteri");
  await page.goto("/formlar");
  const item = formItem(page, t.title);

  const url = await hrefOf(item.getByRole("link", { name: "İndir" }));
  expect(url.pathname).toBe(`/api/forms/${t.id}`);
  const out = await fetchOutput(page.request, url.pathname);
  expect(out.status).toBe(307); // NextResponse.redirect → 307 (geçici yönlendirme)
  expect(out.location ?? "").toMatch(/download=/);

  // görüntüleme adresi PDF'i sayfa içinde verir
  const inline = await expectPdf(page, `/api/forms/${t.id}/view`, { filename: /\.pdf$/ });
  expect(inline.pages).toBeGreaterThan(0);

  const view = item.getByRole("button", { name: `${t.title} — görüntüle` });
  await view.click();
  await expect(view).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("link", { name: "PDF indir" })).toBeVisible(); // görüntüleyici başlığı
  const close = page.getByRole("button", { name: "Görüntüleyiciyi kapat" });
  await expect(close).toBeVisible();
  await close.click();
  await expect(close).toBeHidden();

  // pasif şablon ve oturumsuz istek
  const gone = await fetchOutput(page.request, `/api/forms/${fx.formTemplates.eski.id}`);
  expect(gone.status).toBe(404);
  await page.context().clearCookies();
  const anon = await fetchOutput(page.request, url.pathname);
  expect(anon.status).toBe(401);
});

test("FRM-9 Müşteri ve documents.manage olmayan merkez /formlar/ekle → 404", async ({ page }) => {
  await loginAs(page, "musteri");
  await page.goto("/formlar/ekle");
  await expectNotFound(page);
  await page.context().clearCookies();
  await loginAs(page, "kisitli");
  await page.goto("/formlar/ekle");
  await expectNotFound(page);
});

// ================================================================================================ form ekleme (doğrulama)
test("FRM-10 Boş gönderim → 'Başlık zorunlu' ve 'Önce bir dosya yükleyin'", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/formlar/ekle");
  await expect(cardHeading(page, "Form ekle")).toBeVisible();
  await expect(page.getByText("Form şablonunu (PDF, Word, Excel) seçin; başlık ve açıklama yazıp kaydedin.")).toBeVisible();
  await expect(page.getByText("Eklenen form, formları görme yetkisi olan tüm müşterilerde listelenir.")).toBeVisible();
  await expect(page.getByText("Form dosyasını seçmek için tıklayın (PDF, Word, Excel — en fazla 20 MB)")).toBeVisible();
  await page.getByRole("button", { name: "Formu ekle" }).click();
  await expect(alertMsg(page, "Başlık zorunlu")).toBeVisible();
  await expect(alertMsg(page, "Önce bir dosya yükleyin")).toBeVisible();
});

test("FRM-11 Form adı alandan çıkınca kelime başları büyür", async ({ page }) => {
  const title = fx.formTemplates.izin.title;
  await loginAs(page, "admin");
  await page.goto("/formlar/ekle");
  const box = page.getByLabel(exactLabel("Form adı"));
  await expect(box).toHaveAttribute("placeholder", "Örn. Yıllık İzin Talep Formu");
  await box.fill(title.toLocaleLowerCase("tr"));
  await page.getByLabel(exactLabel("Açıklama")).click();
  await expect(box).toHaveValue(title);
});

test("FRM-12 20 MB'tan büyük dosya → 'Dosya 20 MB'tan büyük olamaz'", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/formlar/ekle");
  await page.getByLabel(exactLabel("Form dosyası")).setInputFiles(sizedFile(25, "buyuk-form.pdf"));
  await expect(alertMsg(page, "Dosya 20 MB'tan büyük olamaz")).toBeVisible();
  await expect(page.getByText("buyuk-form.pdf yüklendi")).toHaveCount(0);
});

// ================================================================================================ veri değiştiren
test("FRM-13 Geçerli .docx + başlık → 'Form eklendi.'; listede ve müşteride görünür", async ({ page }) => {
  await loginAs(page, "admin");
  const file = docxFile("deneme-kontrol.docx");
  await page.goto("/formlar/ekle");
  await page.getByLabel(exactLabel("Form dosyası")).setInputFiles(file);
  await expect(page.getByText(`${file.name} yüklendi`)).toBeVisible();
  await page.getByLabel(exactLabel("Form adı")).fill(NEW_FORM);
  await page.getByLabel(exactLabel("Açıklama")).fill("E2E deneme notu");
  await page.getByRole("button", { name: "Formu ekle" }).click();
  await expect(statusMsg(page, "Form eklendi.")).toBeVisible();
  // form ve dosya alanı sıfırlanır
  await expect(page.getByLabel(exactLabel("Form adı"))).toHaveValue("");
  await expect(page.getByText("Form dosyasını seçmek için tıklayın (PDF, Word, Excel — en fazla 20 MB)")).toBeVisible();
  extraForms++;

  await sectionTabs(page).getByRole("link", { name: "Form listesi" }).click();
  await expect(cardHeading(page, `${activeTpls.length + extraForms} form`)).toBeVisible();
  await expect(formItem(page, NEW_FORM)).toContainText(`E2E deneme notu · ${file.name}`);

  await page.context().clearCookies();
  await loginAs(page, "musteri");
  await page.goto("/formlar");
  await expect(formItem(page, NEW_FORM)).toHaveCount(1);
});

test("FRM-5 11+ formda bellek içi sayfalama; aramayla 1. sayfaya dönülür", async ({ page }) => {
  await loginAs(page, "admin");
  const need = 11 - (activeTpls.length + extraForms);
  for (let i = 1; i <= need; i++) {
    await addForm(page, `Sayfalama Formu ${i}`, docxFile(`sayfalama-${i}.docx`));
    extraForms++;
  }
  const total = activeTpls.length + extraForms;
  expect(total).toBeGreaterThan(10);

  await page.goto("/formlar");
  const nav = pagination(page);
  await expect(nav.getByText(`1–10 / ${total} form`)).toBeVisible();
  await expect(page.getByRole("main").getByRole("listitem")).toHaveCount(10);
  await nav.getByRole("button", { name: "Sonraki sayfa" }).click();
  await expect(nav.getByText(`11–${total} / ${total} form`)).toBeVisible();
  await expect(nav.getByRole("button", { name: "Sonraki sayfa" })).toBeDisabled();

  // her başlıkta geçen sözcükle arama: sonuç yine 10'dan fazla, ama 1. sayfadan başlar
  for (const t of activeTpls) expect(fold(t.title)).toContain("form");
  await searchBox(page).fill("form");
  await expect(cardHeading(page, `${total} / ${total} form`)).toBeVisible();
  await expect(nav.getByText(`1–10 / ${total} form`)).toBeVisible();
  await expect(nav.getByRole("button", { name: "Önceki sayfa" })).toBeDisabled();
});

test("FRM-6 Merkez (documents.manage) Sil onayıyla formu kaldırır; müşteride de görünmez", async ({ page }) => {
  const t = fx.formTemplates.savunma;
  await loginAs(page, "admin");
  await page.goto("/formlar");
  await expect(sectionTabs(page).getByRole("link", { name: "Form listesi" })).toBeVisible();
  await expect(sectionTabs(page).getByRole("link", { name: "Form ekle" })).toBeVisible();

  const del = formItem(page, t.title).getByRole("button", { name: `${t.title} — sil` });
  // Vazgeç: değişiklik yok
  await del.click();
  const dlg = page.getByRole("alertdialog");
  await expect(dlg.getByText(`“${t.title}” silinsin mi?`)).toBeVisible();
  await expect(dlg.getByText("Form şablonu ve dosyası kalıcı olarak silinir; müşteriler artık göremez. Bu işlem geri alınamaz.")).toBeVisible();
  await dlg.getByRole("button", { name: "Vazgeç" }).click();
  await expect(formItem(page, t.title)).toHaveCount(1);

  await del.click();
  await confirmWith(page, "Sil");
  await expect(formItem(page, t.title)).toHaveCount(0);
  extraForms--;

  await page.context().clearCookies();
  await loginAs(page, "musteri");
  await page.goto("/formlar");
  await expect(formItem(page, t.title)).toHaveCount(0);
  const gone = await fetchOutput(page.request, `/api/forms/${t.id}`);
  expect(gone.status).toBe(404);
});

test("FRM-8 Hiç form yokken 'Henüz form eklenmemiş'", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/formlar");
  const dels = page.getByRole("button", { name: /— sil$/ });
  for (let left = activeTpls.length + extraForms; left > 0; left--) {
    await expect(cardHeading(page, `${left} form`)).toBeVisible();
    await dels.first().click();
    await confirmWith(page, "Sil");
  }
  await expect(cardHeading(page, "0 form")).toBeVisible();
  await expect(page.getByText("Henüz form eklenmemiş")).toBeVisible();
  await expect(page.getByText("Merkez form eklediğinde burada görünür.")).toBeVisible();
  reseed();
});

test("FRM-2 Modül kapalı ya da forms.read yok → 404", async ({ page, browser }) => {
  // izin yok
  await loginAs(page, "musteriDar");
  await page.goto("/formlar");
  await expectNotFound(page);
  await page.context().clearCookies();
  await loginAs(page, "kisitli");
  await page.goto("/formlar");
  await expectNotFound(page);

  // modül kapalı: müşteri 404, merkez etkilenmez
  await setModule(browser, "formlar", false);
  try {
    await page.context().clearCookies();
    await loginAs(page, "musteri");
    await page.goto("/formlar");
    await expectNotFound(page);
    await page.context().clearCookies();
    await loginAs(page, "admin");
    await page.goto("/formlar");
    await expect(pageHeading(page, "Formlar")).toBeVisible();
  } finally {
    reseed();
  }
});

test("FRM-9 forms.read olup documents.manage olmayan merkez: listede Sil/sekme yok, /formlar/ekle 404", async ({ page, browser }) => {
  await setRolePerms(browser, { scope: "staff", roleName: fx.roles.kisitli.name, add: ["forms.read"] });
  try {
    await loginAs(page, "kisitli");
    await page.goto("/formlar");
    await expect(cardHeading(page, `${activeTpls.length} form`)).toBeVisible();
    await expect(sectionTabs(page)).toHaveCount(0);
    await expect(page.getByRole("button", { name: /— sil$/ })).toHaveCount(0);
    await page.goto("/formlar/ekle");
    await expectNotFound(page);
  } finally {
    reseed();
  }
});
