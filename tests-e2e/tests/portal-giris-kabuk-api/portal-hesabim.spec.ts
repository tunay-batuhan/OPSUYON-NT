// Personel portalı: /hesabim (ilk giriş parolası, parola değiştirme, çıkış).
// test_personel_ilk (Ayşe) PRT-33'te parolasını değiştirir; test_personel (Ahmet) PRT-34'te (en sonda).
import type { Page } from "@playwright/test";
import { test, expect, fx, freshData, loginAs, submitLogin, exactLabel } from "../../lib/harness";
import { expectPath, expectRedirect, loginWith, portalTabs, sql } from "./_helpers";

freshData();

const NEW_PASSWORD = "Yeni-Parola-2026";
const newField = (page: Page) => page.getByLabel(exactLabel("Yeni parola"));
const confirmField = (page: Page) => page.getByLabel(exactLabel("Yeni parola (tekrar)"));

test("PRT-30 Geçici parolalı personel girişte Parolanızı belirleyin ekranına gelir; ad / kullanıcı adı tablosu yok", async ({ page }) => {
  await loginAs(page, "personelIlk");
  await expectPath(page, "/hesabim", "?ilk=1");
  await expect(page.getByRole("heading", { name: "Parolanızı belirleyin", level: 1 })).toBeVisible();
  await expect(
    page.getByText(`Hoş geldiniz ${fx.personnel.ayse.firstName}. Size verilen parola geçicidir; devam etmek için kendi parolanızı belirleyin.`),
  ).toBeVisible();
  await expect(page.getByText("Ad soyad", { exact: true })).toHaveCount(0);
  await expect(page.getByText(fx.users.personelIlk.username, { exact: true })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Yeni parola", level: 2 })).toBeVisible();
  await expect(page.getByText("En az 8 karakter", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Parolamı kaydet ve devam et" })).toBeVisible();
});

test("PRT-31 Parola kuralları: 7 karakter, farklı tekrar, 73 karakter", async ({ page }) => {
  await loginAs(page, "personelIlk");
  const save = page.getByRole("button", { name: "Parolamı kaydet ve devam et" });

  await newField(page).fill("1234567");
  await confirmField(page).fill("1234567");
  await save.click();
  await expect(page.getByRole("alert").filter({ hasText: "Parola en az 8 karakter olmalı" })).toBeVisible();

  await newField(page).fill("Parola-12345");
  await confirmField(page).fill("Parola-12346");
  await save.click();
  await expect(page.getByRole("alert").filter({ hasText: "Parolalar eşleşmiyor" })).toBeVisible();

  const long = "a".repeat(73);
  await newField(page).fill(long);
  await confirmField(page).fill(long);
  await save.click();
  await expect(page.getByRole("alert").filter({ hasText: "Parola en fazla 72 karakter olabilir" })).toBeVisible();

  await newField(page).fill("Parola-12345");
  await confirmField(page).fill("");
  await save.click();
  await expect(page.getByRole("alert").filter({ hasText: "Parolayı tekrar girin" })).toBeVisible();
  await expectPath(page, "/hesabim", "?ilk=1");
});

test("PRT-32 Geçici parolanın aynısı girilince: Yeni parola eskisinden farklı olmalı.", async ({ page }) => {
  await loginAs(page, "personelIlk");
  await newField(page).fill(fx.users.personelIlk.password);
  await confirmField(page).fill(fx.users.personelIlk.password);
  await page.getByRole("button", { name: "Parolamı kaydet ve devam et" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Yeni parola eskisinden farklı olmalı." })).toBeVisible();
  await expectPath(page, "/hesabim", "?ilk=1");
});

test("PRT-33 Geçerli yeni parola: Görevlerim'e geçer, sekmeler görünür; eski parola reddedilir, yenisi kabul edilir", async ({ page }) => {
  const u = fx.users.personelIlk;
  await loginAs(page, "personelIlk");
  await newField(page).fill(NEW_PASSWORD);
  await confirmField(page).fill(NEW_PASSWORD);
  await page.getByRole("button", { name: "Parolamı kaydet ve devam et" }).click();
  await expectPath(page, "/gorevlerim");
  await expect(portalTabs(page).getByRole("link")).toHaveText(["Görevlerim", "Hesabım"]);
  const [{ must }] = await sql<{ must: boolean }>("select must_change_password as must from public.profiles where id = $1", [u.id]);
  expect(must).toBe(false);

  await page.context().clearCookies();
  await submitLogin(page, u.username, u.password);
  await expect(page.getByRole("alert").filter({ hasText: "Kullanıcı adı veya parola hatalı." })).toBeVisible();
  await expectPath(page, "/giris");

  await loginWith(page, u.username, NEW_PASSWORD, "/gorevlerim");
});

test("PRT-35 Parolası belirlenmiş personel /hesabim?ilk=1: başlık Hesabım, kart başlığı Yeni parola, düğme Parolayı değiştir", async ({ page }) => {
  // Mevcut tutarsızlık korunur (envanter BELIRSIZ-9)
  await loginAs(page, "personel");
  await page.goto("/hesabim?ilk=1");
  await expect(page.getByRole("heading", { name: "Hesabım", level: 1 })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Yeni parola", level: 2 })).toBeVisible();
  await expect(page.getByRole("button", { name: "Parolayı değiştir" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Parolamı kaydet ve devam et" })).toHaveCount(0);
});

test("PRT-36 Sayfadaki Çıkış yap ana sayfaya götürür", async ({ page }) => {
  await loginAs(page, "personel");
  await page.goto("/hesabim");
  await page.getByRole("main").getByRole("button", { name: "Çıkış yap" }).click();
  await expectPath(page, "/");
  await expectRedirect(page, "/hesabim", "/");
});

test("PRT-34 Normal personel /hesabim: ad ve kullanıcı adı görünür; parola değişince Parolanız güncellendi. ve sayfada kalır", async ({ page }) => {
  const u = fx.users.personel;
  await loginAs(page, "personel");
  await portalTabs(page).getByRole("link", { name: "Hesabım" }).click();
  await expectPath(page, "/hesabim");
  await expect(page.getByRole("heading", { name: "Hesabım", level: 1 })).toBeVisible();
  await expect(page.getByText("Ad soyad", { exact: true })).toBeVisible();
  await expect(page.getByRole("main").getByText(u.fullName, { exact: true })).toBeVisible();
  await expect(page.getByText("Kullanıcı adı", { exact: true })).toBeVisible();
  await expect(page.getByText(u.username, { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Parolayı değiştir", level: 2 })).toBeVisible();

  await newField(page).fill(NEW_PASSWORD);
  await confirmField(page).fill(NEW_PASSWORD);
  await page.getByRole("button", { name: "Parolayı değiştir" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Parolanız güncellendi." })).toBeVisible();
  await expectPath(page, "/hesabim");
  await expect(portalTabs(page)).toBeVisible();
});
