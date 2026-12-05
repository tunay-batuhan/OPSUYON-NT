// Giriş ve giriş noktaları: /giris, /d/[code] (herkese açık devriye), tanıtım sitesindeki giriş düğmesi (/api/session).
import type { BrowserContext, Page } from "@playwright/test";
import { test, expect, fx, freshData, loginAs, submitLogin, reseed, exactLabel } from "../../lib/harness";
import {
  COORDS, expectPath, onDuty, phoneContext, pinField, recordRequests, seedX, setProfileFlags, sql, writes,
} from "./_helpers";

freshData();

const loginHeading = (page: Page) => page.getByRole("heading", { name: "Panele giriş", level: 1 });
const loginAlert = (page: Page, text: string) => page.getByRole("alert").filter({ hasText: text });

// ------------------------------------------------------------------------------------------------ /giris
test("GIR-20 Oturumsuz giriş sayfası: başlık, iki alan ve Giriş yap; üst çubukta Giriş Yap düğmesi yok", async ({ page }) => {
  await page.goto("/giris");
  await expect(loginHeading(page)).toBeVisible();
  await expect(page.getByText("Size tanımlanan kullanıcı adı ve parola ile giriş yapın. Hesabınıza tanımlı ekranlar otomatik açılır.")).toBeVisible();
  await expect(page.getByLabel("Kullanıcı adı")).toBeVisible();
  await expect(page.getByPlaceholder("ornek.kullanici")).toBeVisible();
  await expect(page.getByLabel(exactLabel("Parola"))).toBeVisible();
  await expect(page.getByRole("button", { name: "Giriş yap", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Giriş Yap", exact: true })).toHaveCount(0);
  await expect(page.getByText("Bağlantınız şifreli (HTTPS)")).toBeVisible();
});

test("GIR-21 Boş gönderimde alan hataları görünür ve sunucuya istek gitmez", async ({ page }) => {
  await page.goto("/giris");
  const w = writes(page);
  await page.getByRole("button", { name: "Giriş yap", exact: true }).click();
  await expect(page.getByText("Kullanıcı adınızı girin")).toBeVisible();
  await expect(page.getByText("Parolanızı girin")).toBeVisible();
  await page.waitForTimeout(1000);
  expect(w.seen).toEqual([]);
  await expectPath(page, "/giris");
});

test("GIR-22 Yanlış parola genel hata mesajı verir, sayfa girişte kalır", async ({ page }) => {
  await submitLogin(page, fx.users.admin.username, `${fx.PASSWORD}-yanlis`);
  await expect(loginAlert(page, "Kullanıcı adı veya parola hatalı.")).toBeVisible();
  await expectPath(page, "/giris");
});

test("GIR-23 Kullanıcı adı büyük harf ve baş/son boşlukla yazılsa da giriş başarılı", async ({ page }) => {
  const u = fx.users.admin.username as string;
  const mixed = u.charAt(0).toUpperCase() + u.slice(1, 5).toUpperCase() + u.slice(5);
  await submitLogin(page, `  ${mixed}  `, fx.users.admin.password);
  await expectPath(page, fx.users.admin.home);
});

test("GIR-24 Merkez girişi merkeze açılır ve son giriş zamanı güncellenir", async ({ page }) => {
  const [{ t0 }] = await sql<{ t0: string }>("select now() as t0");
  await submitLogin(page, fx.users.admin.username, fx.users.admin.password);
  await expectPath(page, fx.users.admin.home);
  const [{ fresh }] = await sql<{ fresh: boolean }>(
    "select coalesce(last_login_at >= $2::timestamptz, false) as fresh from public.profiles where id = $1",
    [fx.users.admin.id, t0],
  );
  expect(fresh).toBe(true);
});

test("GIR-25 Projesi olan müşteri paneline girer", async ({ page }) => {
  await submitLogin(page, fx.users.musteri.username, fx.users.musteri.password);
  await expectPath(page, fx.users.musteri.home);
});

test("GIR-26 Projesi olmayan müşteri reddedilir ve oturum açılmaz", async ({ page }) => {
  // dar müşterinin tek proje üyeliği kaldırılır (sonra seed geri yüklenir)
  await sql("delete from public.project_members where user_id = $1", [fx.users.musteriDar.id]);
  try {
    await submitLogin(page, fx.users.musteriDar.username, fx.users.musteriDar.password);
    await expect(loginAlert(page, "Hesabınıza henüz proje tanımlanmamış. Lütfen merkez ile iletişime geçin.")).toBeVisible();
    await expectPath(page, "/giris");
    await page.goto("/panel");
    await expectPath(page, "/");
  } finally {
    reseed();
  }
});

test("GIR-27 Uygulamada kısıtlanmış (Auth yasağı olmayan) hesap kısıtlama mesajı alır, oturum açılmaz", async ({ page }) => {
  await setProfileFlags("musteri", { is_active: false });
  try {
    await submitLogin(page, fx.users.musteri.username, fx.users.musteri.password);
    await expect(loginAlert(page, "Hesabınız kısıtlanmıştır. Lütfen merkez ile iletişime geçin.")).toBeVisible();
    await page.goto("/panel");
    await expectPath(page, "/");
  } finally {
    await setProfileFlags("musteri", { is_active: true });
  }
});

test("GIR-28 Panelden kısıtlanmış (Auth yasaklı) hesap genel hata mesajını alır", async ({ page }) => {
  await submitLogin(page, fx.users.pasif.username, fx.users.pasif.password);
  await expect(loginAlert(page, fx.users.pasif.loginError)).toBeVisible();
  await expectPath(page, "/giris");
});

test("GIR-29 Parolasını değiştirmesi gereken personel Hesabım ilk giriş ekranına, diğeri Görevlerim'e girer", async ({ page }) => {
  await submitLogin(page, fx.users.personelIlk.username, fx.users.personelIlk.password);
  await expectPath(page, "/hesabim", "?ilk=1");
  await page.context().clearCookies();
  await submitLogin(page, fx.users.personel.username, fx.users.personel.password);
  await expectPath(page, fx.users.personel.home);
});

test("GIR-31 Parola göz düğmesi alanı açık metin ve parola arasında çevirir, adı değişir", async ({ page }) => {
  await page.goto("/giris");
  const field = page.getByLabel(exactLabel("Parola"));
  await field.fill("gizli-parola");
  await expect(field).toHaveAttribute("type", "password");
  await page.getByRole("button", { name: "Parolayı göster" }).click();
  await expect(field).toHaveAttribute("type", "text");
  await expect(page.getByRole("button", { name: "Parolayı gizle" })).toBeVisible();
  await page.getByRole("button", { name: "Parolayı gizle" }).click();
  await expect(field).toHaveAttribute("type", "password");
  await expect(page.getByRole("button", { name: "Parolayı göster" })).toBeVisible();
});

test("GIR-32 Parola unutma ve demo bağlantıları iletişim sayfasının doğru konusuna gider", async ({ page }) => {
  await page.goto("/giris");
  await page.getByRole("link", { name: "Merkeze yazın" }).click();
  await expectPath(page, "/iletisim", "?konu=destek");
  await page.goto("/giris");
  await page.getByRole("link", { name: "Hesabınız yok mu? Demo isteyin" }).click();
  await expectPath(page, "/iletisim", "?konu=demo");
});

test.describe("dar ekran", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("GIR-33 Dar ekranda giriş formu tanıtım kartından önce gelir", async ({ page }) => {
    await page.goto("/giris");
    const form = await loginHeading(page).boundingBox();
    const promo = await page.getByRole("heading", { name: "Operasyonunuz tek ekranda, her an yanınızda" }).boundingBox();
    expect(form && promo).toBeTruthy();
    expect(form!.y).toBeLessThan(promo!.y);
  });
});

// ------------------------------------------------------------------------------------------------ site giriş düğmesi
test("GIR-70 Oturum çerezi olmayan ziyaretçide oturum sorgusu gitmez, düğme Giriş Yap", async ({ page }) => {
  const asked = recordRequests(page, (r) => new URL(r.url()).pathname === "/api/session");
  await page.goto("/");
  const btn = page.getByRole("link", { name: "Giriş Yap", exact: true });
  await expect(btn).toBeVisible();
  await expect(btn).toHaveAttribute("href", "/giris");
  await page.waitForLoadState("networkidle");
  expect(asked.seen).toEqual([]);
});

test("GIR-71 Geçerli oturumda düğme Panele git olur ve rolün ana sayfasına gider", async ({ page }) => {
  for (const key of ["admin", "personel"] as const) {
    await page.context().clearCookies();
    await loginAs(page, key);
    await page.goto("/");
    const btn = page.getByRole("link", { name: /^Panele git/ });
    await expect(btn).toBeVisible();
    await expect(btn).toHaveAttribute("href", fx.users[key].home);
    await btn.click();
    await expectPath(page, fx.users[key].home);
  }
});

// ------------------------------------------------------------------------------------------------ /d/[code]
// Sıra önemli: aynı "telefon" (çerez + yerel depolama) testler boyunca kullanılır; tur durumları birbirini izler.
// Hatalı PIN kilidi (GIR-54, 2. kısım) projeyi 10 dk kilitlediği için en sonda.
test.describe("devriye QR sayfası", () => {
  const delta = fx.patrol.delta;
  const alfa = fx.patrol.alfa;
  let phone: BrowserContext | undefined;
  let p: Page;

  const scansOf = async (code: string) =>
    (await sql<{ n: number }>(
      "select count(*)::int as n from public.patrol_scans s join public.patrol_points pp on pp.id = s.point_id where pp.code = $1",
      [code],
    ))[0].n;

  test.afterAll(async () => {
    await phone?.close();
  });

  test("GIR-50 Biçim dışı kod tanınmaz, sunucu işlemi çağrılmaz", async ({ page }) => {
    const w = writes(page);
    await page.goto("/d/abc");
    await expect(page.getByRole("heading", { name: "QR kodu tanınmadı" })).toBeVisible();
    await expect(page.getByText("Bu kod sistemde kayıtlı değil ya da devre dışı bırakılmış. Devriye noktasındaki etiketi okuttuğunuzdan emin olun.")).toBeVisible();
    await page.waitForTimeout(1000);
    expect(w.seen).toEqual([]);
  });

  test("GIR-51 Pasif noktanın kodu tanınmaz", async ({ page }) => {
    await page.goto(`/d/${alfa.inactivePoint.code}`);
    await expect(page.getByRole("heading", { name: "QR kodu tanınmadı" })).toBeVisible();
  });

  test("GIR-52 Küçük harf ve boşluklu kod normalize edilip doğru etiket açılır", async ({ page }) => {
    const messy = `${alfa.tourCode.toLowerCase().replace("-tur", "- tur")}`;
    await page.goto(`/d/${encodeURIComponent(messy)}`);
    await expect(page.getByRole("heading", { name: seedX.patrolTourLabelName, level: 1 })).toBeVisible();
    await expect(page.getByText(fx.projects.alfa.name, { exact: true })).toBeVisible();
  });

  test("GIR-58 Tur yokken nokta okutulursa Devriye başlatılmamış, kayıt oluşmaz", async ({ browser }) => {
    phone = await phoneContext(browser, COORDS.deltaGate);
    p = await phone.newPage();
    const before = await scansOf(delta.points[0].code);
    await p.goto(`/d/${delta.points[0].code}`);
    await expect(p.getByRole("heading", { name: delta.points[0].name, level: 1 })).toBeVisible();
    await expect(p.getByText("Devriye başlatılmamış")).toBeVisible();
    await expect(p.getByText(/Bu nokta kaydedilmedi\. Önce .Devriye başlat \/ bitir. QR kodunu okutup devriyeyi başlatın\./)).toBeVisible();
    await expect(p.getByText("1 saatten uzun okutma yapılmadıysa devriye kendiliğinden kapanmış olabilir.")).toBeVisible();
    expect(await scansOf(delta.points[0].code)).toBe(before);
  });

  test("GIR-53 Açık tur yokken başlat etiketi PIN formunu açar; 3 hanede Devam kapalı", async () => {
    await p.goto(`/d/${delta.tourCode}`);
    await expect(p.getByText("Devriye turu")).toBeVisible();
    await expect(p.getByText("Devriyeyi başlatmak için PIN'i girip adınızı seçin. Sonra noktalardaki QR kodlarını telefonunuzun kamerasıyla okutun.")).toBeVisible();
    await pinField(p).fill(delta.pin.slice(0, 3));
    await expect(p.getByRole("button", { name: "Devam", exact: true })).toBeDisabled();
    await pinField(p).fill(delta.pin);
    await expect(p.getByRole("button", { name: "Devam", exact: true })).toBeEnabled();
  });

  test("GIR-54 Yanlış PIN hata verir ve alan temizlenir", async () => {
    await p.goto(`/d/${delta.tourCode}`);
    await pinField(p).fill(delta.pin === "0000" ? "1111" : "0000");
    await p.getByRole("button", { name: "Devam", exact: true }).click();
    await expect(p.getByRole("alert").filter({ hasText: "PIN hatalı. Tekrar deneyin." })).toBeVisible();
    await expect(pinField(p)).toHaveValue("");
  });

  test("GIR-55 Doğru PIN bugünkü görevlileri listeler; ad seçilince devriye başlar, telefon anahtarı saklanır", async () => {
    await p.goto(`/d/${delta.tourCode}`);
    await pinField(p).fill(delta.pin);
    await p.getByRole("button", { name: "Devam", exact: true }).click();
    await expect(p.getByText("Adınızı seçin")).toBeVisible();
    const people = onDuty("delta");
    for (const person of people) await expect(p.getByRole("button", { name: person.fullName })).toBeVisible();
    // alfabetik sırada sonda olanı seç: GIR-62'de "Son seçiminiz" ile başa gelmesi görülsün
    const chosen = people[people.length - 1];
    await p.getByRole("button", { name: chosen.fullName }).click();
    await expect(p.getByText("Devriye başladı")).toBeVisible();
    await expect(p.getByText(chosen.fullName, { exact: true }).first()).toBeVisible();
    await expect(p.getByText(`Okutulacak noktalar (${delta.points.length})`)).toBeVisible();
    expect((await phone!.cookies()).some((c) => c.name === "opsuyon_devriye")).toBe(true);
    expect(await p.evaluate(() => localStorage.getItem("opsuyon:devriye:anahtar"))).not.toBeNull();
  });

  test("GIR-56 Aynı telefonda nokta QR'ı PIN sormadan kaydedilir, ilerleme 1/N", async () => {
    await p.goto(`/d/${delta.points[0].code}`);
    await expect(p.getByText("Nokta okutuldu", { exact: true })).toBeVisible();
    await expect(p.getByText(`1 / ${delta.points.length} nokta okutuldu`)).toBeVisible();
    await expect(p.getByText("Sonraki noktanın QR kodunu okutun.")).toBeVisible();
    await expect(pinField(p)).toHaveCount(0);
  });

  test("GIR-57 Aynı nokta hemen tekrar okutulunca Zaten kaydedildi", async () => {
    await p.goto(`/d/${delta.points[0].code}`);
    await expect(p.getByText("Zaten kaydedildi")).toBeVisible();
    await expect(p.getByText(`1 / ${delta.points.length} nokta okutuldu`)).toBeVisible();
  });

  test("GIR-60 Başlat etiketi tekrar okutulunca devriye sürer; eksikle Yine de bitir; anahtar silinir", async () => {
    await p.goto(`/d/${delta.tourCode}`);
    await expect(p.getByText("Devriye devam ediyor")).toBeVisible();
    await expect(p.getByText("Okutulmayan noktalar (1)")).toBeVisible();
    await expect(p.getByText("Devam edecekseniz bu sayfayı kapatıp noktaları okutmaya devam edin.")).toBeVisible();
    await p.getByRole("button", { name: "Devriyeyi bitir" }).click();
    await expect(p.getByText("1 nokta okutulmadı. Devriye yine de bitirilsin mi?")).toBeVisible();
    await expect(p.getByText("Okutulmayan noktalar raporda “atlandı” olarak görünür.")).toBeVisible();
    await p.getByRole("button", { name: "Yine de bitir" }).click();
    await expect(p.getByText("Devriye bitti — eksik nokta var")).toBeVisible();
    await expect(p.getByText("Atlanan noktalar (1)")).toBeVisible();
    await expect(p.getByText("Atlanan noktalar raporda görünür.")).toBeVisible();
    expect((await phone!.cookies()).some((c) => c.name === "opsuyon_devriye")).toBe(false);
    expect(await p.evaluate(() => localStorage.getItem("opsuyon:devriye:anahtar"))).toBeNull();
  });

  test("GIR-62 İkinci başlatmada son seçilen ad listenin başında Son seçiminiz ile görünür", async () => {
    await p.goto(`/d/${delta.tourCode}`);
    await pinField(p).fill(delta.pin);
    await p.getByRole("button", { name: "Devam", exact: true }).click();
    const people = onDuty("delta");
    const last = people[people.length - 1];
    const first = p.getByRole("listitem").first();
    await expect(first).toContainText(last.fullName);
    await expect(first).toContainText("Son seçiminiz");
    await expect(p.getByRole("button", { name: /Son seçiminiz/ })).toHaveCount(1);
  });

  test("GIR-61 Konum izni yokken nokta yine kaydedilir ve konumsuz kayıt notu görünür", async ({ browser }) => {
    const ctx = await phoneContext(browser); // konum izni verilmemiş
    try {
      const page = await ctx.newPage();
      await page.goto(`/d/${alfa.points[0].code}`);
      await expect(page.getByText("Nokta okutuldu", { exact: true })).toBeVisible({ timeout: 20_000 });
      await expect(page.getByText("Konum alınamadı; kayıt konumsuz yapıldı.")).toBeVisible();
      // anahtarsız tarayıcı: projedeki tek açık tura (seed tur 3) yazılır
      await expect(page.getByText(fx.personnel[seedX.alfaOpenTour.person].fullName, { exact: true }).first()).toBeVisible();
      await expect(page.getByText(`${seedX.alfaOpenTour.scanned.length + 1} / ${alfa.points.length} nokta okutuldu`)).toBeVisible();
    } finally {
      await ctx.close();
    }
  });

  test("GIR-63 Başkasının açık turu bu telefonda: Bu devriye X adına, yeni devriye bağlantısı PIN formunu açar", async ({ browser }) => {
    const ctx = await phoneContext(browser, COORDS.alfaGate);
    try {
      const page = await ctx.newPage();
      await page.goto(`/d/${alfa.tourCode}`);
      await expect(page.getByText("Devriye devam ediyor")).toBeVisible();
      const owner = fx.personnel[seedX.alfaOpenTour.person].fullName;
      await expect(page.getByText(new RegExp(`Bu devriye\\s*${owner}\\s*adına\\.`))).toBeVisible();
      await page.getByRole("button", { name: "Siz başka biriyseniz yeni devriye başlatın" }).click();
      await expect(page.getByText("Yeni devriye başlatmak için PIN'i girip adınızı seçin. Açık olan diğer devriye kapanmaz.")).toBeVisible();
      await expect(page.getByRole("button", { name: "Geri" })).toBeVisible();
      await pinField(page).fill(alfa.pin);
      await page.getByRole("button", { name: "Devam", exact: true }).click();
      // açık turu olmayan diğer görevli yeni devriye başlatır (GIR-59 için projede 2 açık tur olur)
      const other = onDuty("alfa").find((x) => x.fullName !== owner)!;
      await page.getByRole("button", { name: other.fullName }).click();
      await expect(page.getByText("Devriye başladı")).toBeVisible();
    } finally {
      await ctx.close();
    }
  });

  test("GIR-59 Projede iki açık tur varken anahtarsız tarayıcı: Hangi devriye? → PIN ve ad → kişinin turuna kaydedilir", async ({ browser }) => {
    const ctx = await phoneContext(browser, COORDS.alfaGate);
    try {
      const page = await ctx.newPage();
      const point = alfa.points[2];
      await page.goto(`/d/${point.code}`);
      await expect(page.getByText("Hangi devriye?")).toBeVisible();
      await expect(page.getByText(/Bu projede şu an 2 devriye sürüyor\. Bu nokta henüz kaydedilmedi/)).toBeVisible();
      await page.getByRole("button", { name: "PIN ve adımla kaydet" }).click();
      await expect(page.getByText("PIN ve adınızla devam edin; bu nokta sizin devriyenize kaydedilir.")).toBeVisible();
      await pinField(page).fill(alfa.pin);
      await page.getByRole("button", { name: "Devam", exact: true }).click();
      const owner = fx.personnel[seedX.alfaOpenTour.person].fullName;
      const other = onDuty("alfa").find((x) => x.fullName !== owner)!;
      await page.getByRole("button", { name: other.fullName }).click();
      await expect(page.getByText("Nokta okutuldu", { exact: true })).toBeVisible();
      await expect(page.getByText(other.fullName, { exact: true }).first()).toBeVisible();
      await expect(page.getByText(`1 / ${alfa.points.length} nokta okutuldu`)).toBeVisible();
    } finally {
      await ctx.close();
    }
  });

  test("GIR-54 Projede 5 hatalı PIN denemesinden sonra 10 dakikalık kilit mesajı", async ({ browser }) => {
    const ctx = await phoneContext(browser, COORDS.alfaGate);
    try {
      const page = await ctx.newPage();
      await page.goto(`/d/${alfa.tourCode}`);
      // iki açık tur var: başlatma notu açık tur sayısını söyler
      await expect(page.getByText("Bu projede şu an 2 devriye sürüyor. Kendi devriyenize devam etmek ya da yeni devriye başlatmak için PIN'i girip adınızı seçin.")).toBeVisible();
      const wrong = alfa.pin === "0000" ? "1111" : "0000";
      for (let i = 1; i <= 5; i++) {
        await pinField(page).fill(wrong);
        await page.getByRole("button", { name: "Devam", exact: true }).click();
        await expect(page.getByRole("alert").filter({ hasText: "PIN hatalı. Tekrar deneyin." })).toBeVisible();
        await expect(pinField(page)).toHaveValue("");
      }
      await pinField(page).fill(wrong);
      await page.getByRole("button", { name: "Devam", exact: true }).click();
      // kaynak (20261111000800_security_audit_fixes): kilit proje bazlı; envanterdeki "Bu noktada…" metni eski
      await expect(page.getByRole("alert").filter({ hasText: "Bu projede çok fazla hatalı PIN denendi. 10 dakika sonra tekrar deneyin." })).toBeVisible();
    } finally {
      await ctx.close();
    }
  });
});
