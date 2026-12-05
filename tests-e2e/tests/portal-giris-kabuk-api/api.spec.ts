// API sözleşmesi (src/app/api/**). Oturumlu istekler: page.request (loginAs sonrası) ya da ayrı cihaz bağlamının
// request'i; oturumsuz istekler: `request` fiksürü. Durum, içerik türü, önbellek başlıkları ve JSON biçimi denetlenir.
import type { APIRequestContext, Browser } from "@playwright/test";
import { test, expect, fx, freshData, loginAs, fetchOutput, pdfPageCount, type UserKey } from "../../lib/harness";
import { deviceAs, expectedCounts, makeXlsx, restoreSeedFiles, seedX, setModule, sql } from "./_helpers";

freshData();

/** Verilen kullanıcının oturumuyla API isteği yapan bağlam; iş bitince kapatılır. */
async function asUser<T>(browser: Browser, user: UserKey, fn: (r: APIRequestContext) => Promise<T>): Promise<T> {
  const { context } = await deviceAs(browser, user);
  try {
    return await fn(context.request);
  } finally {
    await context.close();
  }
}
const headers = async (r: APIRequestContext, url: string) => (await r.get(url, { maxRedirects: 0 })).headers();
const isPdf = async (o: Awaited<ReturnType<typeof fetchOutput>>) => {
  expect(o.status).toBe(200);
  expect(o.contentType).toContain("application/pdf");
  expect(await pdfPageCount(o.body!)).toBeGreaterThan(0);
};
const REDIRECT = [302, 307];
const today = fx.trToday();

// ------------------------------------------------------------------------------------------------ oturum / sağlık / sayaç
test("API-T1 /api/session: oturumsuz {href:null}, merkez /merkez, personel /gorevlerim; private, no-store", async ({ request, browser }) => {
  const anon = await request.get("/api/session");
  expect(anon.status()).toBe(200);
  expect(anon.headers()["content-type"]).toContain("application/json");
  expect(anon.headers()["cache-control"]).toBe("private, no-store");
  expect(await anon.json()).toEqual({ href: null });

  for (const [user, href] of [["admin", "/merkez"], ["musteri", "/panel"], ["personel", "/gorevlerim"]] as const) {
    await asUser(browser, user, async (r) => {
      const res = await r.get("/api/session");
      expect(res.headers()["cache-control"]).toBe("private, no-store");
      expect(await res.json()).toEqual({ href });
    });
  }
});

test("API-T2 /api/health: 200, ready:true, env yalnız bool değerler (gizli değer yok)", async ({ request }) => {
  const res = await request.get("/api/health");
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toContain("application/json");
  const body = await res.json();
  expect(Object.keys(body).sort()).toEqual(["env", "ready", "supabase"]);
  expect(body.ready).toBe(true);
  expect(body.supabase).toBe("ok");
  const values = Object.values(body.env as Record<string, unknown>);
  expect(values.length).toBeGreaterThan(0);
  for (const v of values) expect(typeof v).toBe("boolean");
});

test("API-T3 /api/notifications/count: oturumsuz 401 JSON; oturumlu 7 alanlı JSON ve total diğerlerinin toplamı", async ({ request, page }) => {
  const anon = await request.get("/api/notifications/count");
  expect(anon.status()).toBe(401);
  expect(anon.headers()["content-type"]).toContain("application/json");
  // kaynak: 401 yanıtında "no-store" (private yok)
  expect(anon.headers()["cache-control"]).toBe("no-store");
  expect(await anon.json()).toEqual({ error: "Unauthorized" });

  await loginAs(page, "admin");
  const res = await page.request.get("/api/notifications/count");
  expect(res.status()).toBe(200);
  expect(res.headers()["cache-control"]).toBe("private, no-store");
  const c = await res.json();
  expect(Object.keys(c).sort()).toEqual(
    ["contact_messages", "expiry_alerts", "new_documents", "task_alerts", "total", "unread_threads", "upcoming_contracts"],
  );
  const { total, ...rest } = c as Record<string, number>;
  expect(total).toBe(Object.values(rest).reduce((a, b) => a + b, 0));
  expect(c).toEqual(expectedCounts("admin"));
});

test("API-T4 /api/assistant: oturumsuz 401 Oturum gerekli.; anahtar boşken boş soru da 503 (Soru boş. kontrolünden önce)", async ({ request, page }) => {
  const anon = await request.post("/api/assistant", { data: { messages: [{ role: "user", content: "Merhaba" }] } });
  expect(anon.status()).toBe(401);
  expect(await anon.json()).toEqual({ error: "Oturum gerekli." });

  await loginAs(page, "musteri");
  // Kaynak sırası: oturum → modül → anahtar → gövde. Testte CLAUDE_API_KEY boş olduğundan {messages:[]} 400 değil 503 döner;
  // "Soru boş." ve akışlı text/plain yanıt anahtarlı ortam ister (kapsam-disi: HARICI).
  const empty = await page.request.post("/api/assistant", { data: { messages: [] } });
  expect(empty.status()).toBe(503);
  expect(empty.headers()["content-type"]).toContain("application/json");
  expect(await empty.json()).toEqual({ error: "Asistan henüz yapılandırılmamış." });
});

// ------------------------------------------------------------------------------------------------ bordro
test("API-T5 Bordro satırı: personel 404, müşteri onaysız dönem 404, merkez PDF (attachment / goster=1 inline); oturumsuz 401", async ({ request, browser }) => {
  const approved = `/api/bordro/satir/${fx.payroll.lines.ahmetGecenAy.id}`;
  const draft = `/api/bordro/satir/${seedX.payrollLines.ahmetBuAy}`;
  expect((await fetchOutput(request, approved)).status).toBe(401);
  expect((await fetchOutput(request, "/api/bordro/satir/gecersiz")).status).toBe(404);
  // dönem listesi: oturumsuz da 404 (401 değil)
  expect((await fetchOutput(request, `/api/bordro/donem/${fx.payroll.runs.alfaGecenAy.id}`)).status).toBe(404);

  await asUser(browser, "personel", async (r) => {
    expect((await fetchOutput(r, approved)).status).toBe(404);
    expect((await fetchOutput(r, `/api/bordro/donem/${fx.payroll.runs.alfaGecenAy.id}`)).status).toBe(404);
  });
  await asUser(browser, "musteri", async (r) => {
    expect((await fetchOutput(r, draft)).status).toBe(404);
    expect((await fetchOutput(r, `/api/bordro/donem/${fx.payroll.runs.alfaBuAy.id}`)).status).toBe(404);
    const ok = await fetchOutput(r, approved);
    await isPdf(ok);
  });
  await asUser(browser, "admin", async (r) => {
    const att = await fetchOutput(r, approved);
    await isPdf(att);
    expect(att.filename).toMatch(/^bordro-.+\.pdf$/);
    const h = await headers(r, approved);
    expect(h["content-disposition"]).toMatch(/^attachment;/);
    expect(h["cache-control"]).toBe("private, no-store");
    expect((await headers(r, `${approved}?goster=1`))["content-disposition"]).toMatch(/^inline;/);
    // merkez taslak dönemi de alır
    await isPdf(await fetchOutput(r, draft));
    const xlsx = await fetchOutput(r, `/api/bordro/donem/${fx.payroll.runs.alfaGecenAy.id}?format=xlsx`);
    expect(xlsx.status).toBe(200);
    expect(xlsx.contentType).toContain("spreadsheetml");
    expect(xlsx.filename).toMatch(/^maas-bordrosu-.+\.xlsx$/);
  });
});

// ------------------------------------------------------------------------------------------------ belgeler
test("API-T6 Belge indirme: başka müşterinin belgesi 404; kendi belgesi Storage adresine yönlenir (dosya adıyla); oturumsuz 401", async ({ request, browser }) => {
  test.setTimeout(120_000);
  await restoreSeedFiles(); // SZL-5 sözleşmeleri silip dosyalarını Storage'dan kaldırır; reseed dosyaları geri koymaz
  const own = seedX.documents.ahmetSozlesme;
  const other = seedX.documents.deltaSozlesme;
  const anon = await fetchOutput(request, `/api/documents/${own.id}`);
  expect(anon.status).toBe(401);

  await asUser(browser, "musteri", async (r) => {
    expect((await fetchOutput(r, `/api/documents/${other.id}`)).status).toBe(404);
    expect((await fetchOutput(r, `/api/documents/${seedX.documents.mehmetGizliSavunma.id}`)).status).toBe(404);
    const res = await r.get(`/api/documents/${own.id}`, { maxRedirects: 0 });
    expect(REDIRECT).toContain(res.status());
    expect(res.headers()["cache-control"]).toBe("private, no-store");
    const loc = new URL(res.headers()["location"]);
    expect(loc.searchParams.get("download")).toBe(own.fileName);
    // yönlenilen adres dosyayı verir
    const file = await r.get(loc.href);
    expect(file.status()).toBe(200);
  });
  await asUser(browser, "musteriDar", async (r) => {
    expect((await fetchOutput(r, `/api/documents/${own.id}`)).status).toBe(404);
  });
});

test("API-T7 Önizlenemeyen .xlsx /view: bilgi sayfası ve İndir bağlantısı; görsel: sığdırılmış sayfa, ?ham=1 görselin kendisi", async ({ page }) => {
  const xlsx = seedX.documents.alfaBordroXlsx;
  await loginAs(page, "admin");
  const info = await page.goto(`/api/documents/${xlsx.id}/view`);
  expect(info?.headers()["content-type"]).toContain("text/html");
  expect(info?.headers()["cache-control"]).toBe("private, no-store");
  await expect(page.getByText(xlsx.fileName, { exact: true })).toBeVisible();
  await expect(page.getByText("Bu dosya türü sayfada görüntülenemez. İndirerek açabilirsiniz.")).toBeVisible();
  await expect(page.getByRole("link", { name: "İndir" })).toHaveAttribute("href", `/api/documents/${xlsx.id}`);

  // Seed'de görsel belge (documents) yok: aynı streamInline yolu görev dosyası (PNG) ile denetlenir
  const png = seedX.taskFiles.bariyer;
  const view = await page.goto(`/api/is-planlama/dosya/${png.id}?goster=1`);
  expect(view?.headers()["content-type"]).toContain("text/html");
  await expect(page.getByRole("img", { name: png.fileName })).toBeVisible();
  const raw = await page.request.get(`/api/is-planlama/dosya/${png.id}?goster=1&ham=1`);
  expect(raw.status()).toBe(200);
  expect(raw.headers()["content-type"]).toContain("image/png");
  expect(raw.headers()["content-disposition"]).toBe(`inline; filename*=UTF-8''${encodeURIComponent(png.fileName)}`);
  expect(raw.headers()["x-content-type-options"]).toBe("nosniff");
  expect(raw.headers()["cache-control"]).toBe("private, no-store");
});

test("API-T8 Firma logosu: müşteri başka firma 403, kendi firması görsel; logosu olmayan firma 404; oturumsuz 401", async ({ request, browser }) => {
  const own = fx.organizations.anadolu;
  const other = fx.organizations.bogazici;
  expect((await fetchOutput(request, `/api/firma-logo/${own.id}`)).status).toBe(401);
  await asUser(browser, "musteri", async (r) => {
    const forbidden = await r.get(`/api/firma-logo/${other.id}`);
    expect(forbidden.status()).toBe(403);
    expect(await forbidden.text()).toBe("Forbidden");
    const logo = await r.get(`/api/firma-logo/${own.id}`);
    expect(logo.status()).toBe(200);
    expect(logo.headers()["content-type"]).toMatch(/^image\//);
    expect(logo.headers()["cache-control"]).toBe("private, max-age=300");
    expect(logo.headers()["content-security-policy"]).toBe("default-src 'none'");
  });
  await asUser(browser, "admin", async (r) => {
    expect((await r.get(`/api/firma-logo/${other.id}`)).status()).toBe(404);
    expect((await r.get(`/api/firma-logo/${own.id}`)).status()).toBe(200);
  });
});

// ------------------------------------------------------------------------------------------------ içe aktarma
test("API-T9 İçe aktarma: müşteri 403; .xls dönüştürme mesajı; 11 MB sınırı; önizleme {report} döner ve veritabanını değiştirmez", async ({ request, browser }) => {
  const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
  const form = (file: { name: string; mimeType: string; buffer: Buffer }) => ({
    file, project_id: fx.projects.alfa.id, type: "timesheet", mode: "preview",
    year: String(fx.period(0).year), month: String(fx.period(0).month),
  });
  const small = { name: "puantaj.xlsx", mimeType: XLSX, buffer: Buffer.from("x") };

  const anon = await request.post("/api/imports", { multipart: form(small) });
  expect(anon.status()).toBe(403);
  await asUser(browser, "musteri", async (r) => {
    const res = await r.post("/api/imports", { multipart: form(small) });
    expect(res.status()).toBe(403);
    expect(res.headers()["content-type"]).toContain("application/json");
    expect(await res.json()).toEqual({ error: "Bu işlem için yetkiniz yok." });
  });

  await asUser(browser, "admin", async (r) => {
    const xls = await r.post("/api/imports", { multipart: form({ name: "puantaj.xls", mimeType: "application/vnd.ms-excel", buffer: Buffer.from("x") }) });
    expect(xls.status()).toBe(400);
    expect(await xls.json()).toEqual({
      error: "Yalnızca .xlsx dosyaları desteklenir. Eski .xls veya .csv dosyasını Excel'de 'Farklı kaydet → Excel Çalışma Kitabı (.xlsx)' ile dönüştürün.",
    });

    const big = await r.post("/api/imports", { multipart: form({ name: "buyuk.xlsx", mimeType: XLSX, buffer: Buffer.alloc(11 * 1024 * 1024, 0) }) });
    expect(big.status()).toBe(400);
    expect(await big.json()).toEqual({ error: "Dosya 10 MB'tan büyük olamaz." });

    const badProject = await r.post("/api/imports", { multipart: { ...form(small), project_id: "x" } });
    expect(badProject.status()).toBe(400);
    expect(await badProject.json()).toEqual({ error: "Geçersiz proje." });

    const before = await sql<{ i: number; t: number }>(
      "select (select count(*) from public.imports)::int as i, (select count(*) from public.timesheets)::int as t",
    );
    const ahmet = fx.personnel.ahmet;
    const buffer = await makeXlsx([
      ["Sicil No", "Ad Soyad", "Çalışılan Gün", "İzin", "Devamsızlık", "Fazla Mesai (sa)"],
      [ahmet.no, ahmet.fullName, 22, 0, 0, 4],
    ]);
    const preview = await r.post("/api/imports", { multipart: form({ name: "puantaj.xlsx", mimeType: XLSX, buffer }) });
    expect(preview.status()).toBe(200);
    const body = await preview.json();
    expect(Object.keys(body)).toEqual(["report"]);
    expect(body.report).toMatchObject({ type: "timesheet", total: 1 });
    expect(Array.isArray(body.report.rows)).toBe(true);
    const after = await sql<{ i: number; t: number }>(
      "select (select count(*) from public.imports)::int as i, (select count(*) from public.timesheets)::int as t",
    );
    expect(after).toEqual(before);
  });
});

test("API-T10 İçe aktarma şablonu: type=foo 400 Geçersiz tür; type=timesheet opsuyon-timesheet-sablon.xlsx; yetkisiz 403", async ({ browser }) => {
  await asUser(browser, "musteri", async (r) => {
    const res = await r.get("/api/imports/template?type=timesheet");
    expect(res.status()).toBe(403);
    expect(await res.text()).toBe("Yetkisiz");
  });
  await asUser(browser, "admin", async (r) => {
    const bad = await r.get("/api/imports/template?type=foo");
    expect(bad.status()).toBe(400);
    expect(await bad.text()).toBe("Geçersiz tür");
    const ok = await fetchOutput(r, "/api/imports/template?type=timesheet");
    expect(ok.status).toBe(200);
    expect(ok.contentType).toContain("spreadsheetml");
    expect(ok.filename).toBe("opsuyon-timesheet-sablon.xlsx");
    expect((await headers(r, "/api/imports/template?type=timesheet"))["cache-control"]).toBe("private, no-store");
  });
});

// ------------------------------------------------------------------------------------------------ iş planlama
test("API-T11 Görev dosyası: personel kendi dosyasında yönlendirme / akış; başka personelin dosyası 404; oturumsuz 404", async ({ request, browser }) => {
  const f = seedX.taskFiles.kameraPlani;
  const url = `/api/is-planlama/dosya/${f.id}`;
  expect((await fetchOutput(request, url)).status).toBe(404);
  await asUser(browser, "personel", async (r) => {
    const res = await r.get(url, { maxRedirects: 0 });
    expect(REDIRECT).toContain(res.status());
    expect(res.headers()["cache-control"]).toBe("private, no-store");
    expect(new URL(res.headers()["location"]).searchParams.get("download")).toBe(f.fileName);
    const inline = await r.get(`${url}?goster=1`);
    expect(inline.status()).toBe(200);
    expect(inline.headers()["content-type"]).toContain("application/pdf");
    expect(inline.headers()["content-disposition"]).toBe(`inline; filename*=UTF-8''${encodeURIComponent(f.fileName)}`);
  });
  // Ayşe (başka personel): Ahmet'in görev dosyasını göremez
  await asUser(browser, "personelIlk", async (r) => {
    expect((await fetchOutput(r, url)).status).toBe(404);
    expect((await fetchOutput(r, `${url}?goster=1`)).status).toBe(404);
  });
});

test("API-T12 Görev PDF'i: personel kendi görevinde 200 PDF, başkasının görevinde 404; oturumsuz 401", async ({ request, browser }) => {
  const mine = `/api/is-planlama/${fx.tasks.bekleyen.id}/pdf`;
  expect((await fetchOutput(request, mine)).status).toBe(401);
  await asUser(browser, "personel", async (r) => {
    const ok = await fetchOutput(r, mine);
    await isPdf(ok);
    expect(ok.filename).toBe("gorev-otopark-kamera-kontrolu.pdf");
    expect((await headers(r, `${mine}?goster=1`))["content-disposition"]).toMatch(/^inline;/);
    expect((await fetchOutput(r, `/api/is-planlama/${fx.tasks.mehmetBekleyen.id}/pdf`)).status).toBe(404);
    expect((await fetchOutput(r, `/api/is-planlama/${fx.tasks.merkezBekleyen.id}/pdf`)).status).toBe(404);
  });
});

test("API-T13 İş planlama raporu: tasks.read izinsiz müşteri 404, is_planlama kapalıyken müşteri 404, merkez PDF", async ({ request, browser }) => {
  const url = "/api/is-planlama/rapor";
  expect((await fetchOutput(request, url)).status).toBe(404);
  await asUser(browser, "musteriDar", async (r) => expect((await fetchOutput(r, url)).status).toBe(404));
  await asUser(browser, "personel", async (r) => expect((await fetchOutput(r, url)).status).toBe(404));
  await setModule("is_planlama", false);
  try {
    await asUser(browser, "musteri", async (r) => expect((await fetchOutput(r, url)).status).toBe(404));
  } finally {
    await setModule("is_planlama", true);
  }
  await asUser(browser, "musteri", async (r) => isPdf(await fetchOutput(r, url)));
  await asUser(browser, "admin", async (r) => {
    const ok = await fetchOutput(r, url);
    await isPdf(ok);
    expect(ok.filename).toBe(`is-planlama-${today}.pdf`);
  });
});

// ------------------------------------------------------------------------------------------------ personel bildirim formları
test("API-T14 Personel bildirim formu: müşteri 403; tarih boşsa 400; doluysa inline PDF; yemek kartı numarası yoksa 400", async ({ request, browser }) => {
  const { ahmet, ayse } = fx.personnel;
  const url = (id: string, tur: string) => `/api/personel/${id}/form/${tur}`;
  expect((await fetchOutput(request, url(ahmet.id, "saglik-raporu"))).status).toBe(401);
  await asUser(browser, "musteri", async (r) => {
    const res = await r.get(url(ahmet.id, "saglik-raporu"));
    expect(res.status()).toBe(403);
    expect(await res.text()).toBe("Forbidden");
  });
  await asUser(browser, "personel", async (r) => expect((await r.get(url(ahmet.id, "saglik-raporu"))).status()).toBe(403));
  await asUser(browser, "admin", async (r) => {
    const noDate = await r.get(url(ayse.id, "saglik-raporu"));
    expect(noDate.status()).toBe(400);
    expect(await noDate.text()).toBe("Geçerlilik bitiş tarihi girilmemiş.");
    const noCard = await r.get(url(ayse.id, "yemek-karti"));
    expect(noCard.status()).toBe(400);
    expect(await noCard.text()).toBe("Yemek kartı numarası girilmemiş.");
    expect((await r.get(url(ahmet.id, "bilinmeyen"))).status()).toBe(404);

    const health = await fetchOutput(r, url(ahmet.id, "saglik-raporu"));
    await isPdf(health);
    expect(health.filename).toBe("saglik-raporu-bildirimi-ahmet-yilmaz.pdf");
    expect((await headers(r, url(ahmet.id, "saglik-raporu")))["content-disposition"]).toMatch(/^inline;/);
    const card = await fetchOutput(r, url(ahmet.id, "guvenlik-kimlik"));
    await isPdf(card);
    expect(card.filename).toBe("guvenlik-kimlik-bildirimi-ahmet-yilmaz.pdf");
    const meal = await fetchOutput(r, url(ahmet.id, "yemek-karti"));
    await isPdf(meal);
    expect(meal.filename).toBe("yemek-karti-teslim-ahmet-yilmaz.pdf");
  });
});

// ------------------------------------------------------------------------------------------------ cari hesap
test("API-T15 Cari hesap: cari_hesap kapalı müşteri 404; müşteri başka firma 404; merkez firma yoksa 400; ekstre ve dosya", async ({ request, browser }) => {
  test.setTimeout(120_000);
  await restoreSeedFiles(); // finans cari testleri kayıt silince dosya da Storage'dan gider; reseed dosyaları geri koymaz
  const { anadolu, bogazici } = fx.organizations;
  const file = `/api/ledger/files/${seedX.firmLedgerFile.id}`;
  expect((await fetchOutput(request, "/api/ledger/statement")).status).toBe(404);
  expect((await fetchOutput(request, file)).status).toBe(404);

  await setModule("cari_hesap", false);
  try {
    await asUser(browser, "musteri", async (r) => {
      expect((await fetchOutput(r, "/api/ledger/statement")).status).toBe(404);
      expect((await fetchOutput(r, file)).status).toBe(404);
    });
  } finally {
    await setModule("cari_hesap", true);
  }

  await asUser(browser, "musteri", async (r) => {
    expect((await fetchOutput(r, `/api/ledger/statement?firma=${bogazici.id}`)).status).toBe(404);
    const own = await fetchOutput(r, "/api/ledger/statement");
    await isPdf(own);
    expect(own.filename).toMatch(/^cari-ekstre-\d{4}-\d{2}-\d{2}_\d{4}-\d{2}-\d{2}\.pdf$/);
    const f = await r.get(file, { maxRedirects: 0 });
    expect(REDIRECT).toContain(f.status());
  });
  await asUser(browser, "musteriDar", async (r) => expect((await fetchOutput(r, "/api/ledger/statement")).status).toBe(404));
  await asUser(browser, "admin", async (r) => {
    const bad = await r.get("/api/ledger/statement");
    expect(bad.status()).toBe(400);
    expect(await bad.text()).toBe("Geçersiz istek");
    const bas = fx.addDays(-400);
    const ok = await fetchOutput(r, `/api/ledger/statement?firma=${anadolu.id}&bas=${bas}&bit=${today}`);
    await isPdf(ok);
    expect(ok.filename).toMatch(/^cari-ekstre-\d{4}-\d{2}-\d{2}_\d{4}-\d{2}-\d{2}\.pdf$/);
    expect((await headers(r, `/api/ledger/statement?firma=${anadolu.id}&goster=1`))["content-disposition"]).toMatch(/^inline;/);
  });
});

// ------------------------------------------------------------------------------------------------ devriye
test("API-T16 Devriye raporu: geçersiz proje 400; bas>bit yer değiştirir; çok uzun aralık 400; patrol.read olmayan projede 404", async ({ request, browser }) => {
  const alfa = fx.projects.alfa.id;
  const bad = await request.get(`/api/patrol/report?proje=x&tarih=${today}`);
  expect(bad.status()).toBe(400); // biçim denetimi oturumdan önce
  expect(await bad.text()).toBe("Geçersiz istek");
  expect((await request.get(`/api/patrol/report?proje=${alfa}`)).status()).toBe(400);
  expect((await request.get(`/api/patrol/report?proje=${alfa}&tarih=${today}`)).status()).toBe(401);

  await asUser(browser, "musteriDar", async (r) => {
    expect((await fetchOutput(r, `/api/patrol/report?proje=${alfa}&tarih=${today}`)).status).toBe(404);
  });
  await asUser(browser, "admin", async (r) => {
    const daily = await fetchOutput(r, `/api/patrol/report?proje=${alfa}&tarih=${today}`);
    await isPdf(daily);
    expect(daily.filename).toBe(`devriye-raporu-${today}.pdf`);

    const early = fx.addDays(-7);
    const swapped = await fetchOutput(r, `/api/patrol/report?proje=${alfa}&bas=${today}&bit=${early}`);
    await isPdf(swapped);
    expect(swapped.filename).toBe(`devriye-raporu-${early}_${today}.pdf`);

    const long = await r.get(`/api/patrol/report?proje=${alfa}&bas=${fx.addDays(-32)}&bit=${today}`);
    expect(long.status()).toBe(400);
    expect(await long.text()).toBe("Aralık çok uzun");
    // sınırda (31 gün) kabul edilir
    expect((await r.get(`/api/patrol/report?proje=${alfa}&bas=${fx.addDays(-31)}&bit=${today}`)).status()).toBe(200);
  });
  await asUser(browser, "musteri", async (r) => isPdf(await fetchOutput(r, `/api/patrol/report?proje=${alfa}&tarih=${today}`)));
});

// ------------------------------------------------------------------------------------------------ teklifler
test("API-T17 Teklif PDF'i ve raporu: müşteri ve offers.read izinsiz merkez 404; Süper Yönetici PDF", async ({ request, browser }) => {
  const offer = fx.offers.kabul1;
  const pdf = `/api/teklifler/${offer.id}/pdf`;
  expect((await fetchOutput(request, pdf)).status).toBe(404);
  for (const user of ["musteri", "kisitli"] as const) {
    await asUser(browser, user, async (r) => {
      expect((await fetchOutput(r, pdf)).status).toBe(404);
      expect((await fetchOutput(r, "/api/teklifler/rapor")).status).toBe(404);
    });
  }
  await asUser(browser, "admin", async (r) => {
    const one = await fetchOutput(r, pdf);
    await isPdf(one);
    expect(one.filename).toMatch(new RegExp(`^teklif-${fx.offerNo(offer.n)}-.+\\.pdf$`));
    const report = await fetchOutput(r, "/api/teklifler/rapor");
    await isPdf(report);
    expect(report.filename).toMatch(/^teklif-raporu-.+\.pdf$/);
  });
});

// ------------------------------------------------------------------------------------------------ ziyaretçiler
test("API-T18 Ziyaretçi raporu: personel 404; ziyaretci modülü kapalıyken müşteri 404; merkez ve müşteri PDF", async ({ request, browser }) => {
  // PDF başlığındaki süzgeç listesi doğrulanamaz (test altyapısında PDF metin çıkarıcı yok); dosya adı ve durum denetlenir.
  const url = "/api/ziyaretciler/rapor";
  expect((await fetchOutput(request, url)).status).toBe(404);
  await asUser(browser, "personel", async (r) => expect((await fetchOutput(r, url)).status).toBe(404));
  await setModule("ziyaretci", false);
  try {
    await asUser(browser, "musteri", async (r) => expect((await fetchOutput(r, url)).status).toBe(404));
  } finally {
    await setModule("ziyaretci", true);
  }
  await asUser(browser, "musteri", async (r) => isPdf(await fetchOutput(r, `${url}?proje=${fx.projects.alfa.id}`)));
  await asUser(browser, "admin", async (r) => {
    const day = await fetchOutput(r, url);
    await isPdf(day);
    expect(day.filename).toBe(`ziyaretci-raporu-${today}.pdf`);
    const from = fx.addDays(-3);
    const range = await fetchOutput(r, `${url}?bas=${today}&bit=${from}&tur=kargo&ara=Kargo`);
    await isPdf(range);
    expect(range.filename).toBe(`ziyaretci-raporu-${from}_${today}.pdf`);
  });
});
