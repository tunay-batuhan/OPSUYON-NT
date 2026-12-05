/**
 * Profil: /profil. Kaynak: src/app/(app)/profil/page.tsx, src/components/forms/profile-forms.tsx,
 * src/components/forms/form.tsx (PasswordField), src/app/actions/auth.ts (changeOwnPassword, logoutAction).
 */
import type { Page } from "@playwright/test";
import { expect, freshData, fx, reseed, submitLogin, test, exactLabel } from "../../lib/harness";
import { esc, expectPath, openAs, pageHeading } from "./_helpers";

freshData();

/** Hesap bilgileri satırı (dt + dd aynı satırda; metinleri bitişik). */
const infoRow = (page: Page, label: string, value: string) =>
  page.getByText(new RegExp(`^\\s*${esc(label)}\\s*${esc(value)}\\s*$`));
const newPw = (page: Page) => page.getByLabel(exactLabel("Yeni parola"));
const confirmPw = (page: Page) => page.getByLabel(exactLabel("Yeni parola (tekrar)"));
const submit = (page: Page) => page.getByRole("button", { name: "Parolayı değiştir" });

test("PRF-1 Merkezde 'Merkez' rozeti + rol adı; müşteride 'Müşteri' + Firma satırı", async ({ page }) => {
  const a = fx.users.admin;
  await openAs(page, "admin", "/profil");
  await expect(pageHeading(page, "Profil")).toBeVisible();
  await expect(page.getByText("Hesap bilgileriniz ve parola değişikliği.")).toBeVisible();
  await expect(page.getByRole("main").getByText("Merkez", { exact: true }).first()).toBeVisible();
  await expect(infoRow(page, "Ad soyad", a.fullName)).toBeVisible();
  await expect(infoRow(page, "Kullanıcı adı", `@${a.username}`)).toBeVisible();
  await expect(infoRow(page, "Hesap türü", fx.roles.superAdmin.name)).toBeVisible();
  await expect(page.getByRole("term").filter({ hasText: /^Firma$/ })).toHaveCount(0);
  await expect(page.getByText("Bilgileri merkez yönetir.")).toBeVisible();

  await page.context().clearCookies();
  const m = fx.users.musteri;
  await openAs(page, "musteri", "/profil");
  await expect(page.getByRole("main").getByText("Müşteri", { exact: true }).first()).toBeVisible();
  await expect(infoRow(page, "Hesap türü", "Müşteri")).toBeVisible();
  await expect(infoRow(page, "Firma", fx.organizations[m.org as keyof typeof fx.organizations].name)).toBeVisible();
  await expect(infoRow(page, "Ad soyad", m.fullName)).toBeVisible();
});

test("PRF-2 Telefonu boş kullanıcıda Telefon '—'", async ({ page }) => {
  await openAs(page, "kisitli", "/profil"); // seed: telefonu yok
  await expect(infoRow(page, "Telefon", "—")).toBeVisible();
  await expect(infoRow(page, "Hesap türü", fx.roles.kisitli.name)).toBeVisible();
});

test("PRF-3 7 karakterlik parola → 'Parola en az 8 karakter olmalı'", async ({ page }) => {
  await openAs(page, "kisitli", "/profil");
  await expect(page.getByText("En az 8 karakter", { exact: true })).toBeVisible();
  await newPw(page).fill("1234567");
  await confirmPw(page).fill("1234567");
  await submit(page).click();
  await expect(page.getByRole("alert").filter({ hasText: "Parola en az 8 karakter olmalı" })).toBeVisible();
});

test("PRF-4 Farklı parolalar → 'Parolalar eşleşmiyor'; tekrar boş → 'Parolayı tekrar girin'", async ({ page }) => {
  await openAs(page, "kisitli", "/profil");
  await newPw(page).fill("Abcdefgh-1");
  await confirmPw(page).fill("Abcdefgh-2");
  await submit(page).click();
  await expect(page.getByRole("alert").filter({ hasText: "Parolalar eşleşmiyor" })).toBeVisible();

  await page.reload();
  await newPw(page).fill("Abcdefgh-1");
  await submit(page).click();
  await expect(page.getByRole("alert").filter({ hasText: "Parolayı tekrar girin" })).toBeVisible();
});

test("PRF-5 73 karakterlik parola → 'Parola en fazla 72 karakter olabilir'", async ({ page }) => {
  await openAs(page, "kisitli", "/profil");
  const long = "a".repeat(73);
  await newPw(page).fill(long);
  await confirmPw(page).fill(long);
  await submit(page).click();
  await expect(page.getByRole("alert").filter({ hasText: "Parola en fazla 72 karakter olabilir" })).toBeVisible();
});

test("PRF-8 Göz düğmesi parolayı gösterir / gizler", async ({ page }) => {
  await openAs(page, "kisitli", "/profil");
  await newPw(page).fill("Gizli-Parola-1");
  await expect(newPw(page)).toHaveAttribute("type", "password");
  await page.getByRole("button", { name: "Parolayı göster" }).first().click();
  await expect(newPw(page)).toHaveAttribute("type", "text");
  await expect(newPw(page)).toHaveValue("Gizli-Parola-1");
  await page.getByRole("button", { name: "Parolayı gizle" }).click();
  await expect(newPw(page)).toHaveAttribute("type", "password");
});

test("PRF-7 Mevcut parolanın aynısı → 'Yeni parola eskisinden farklı olmalı.'", async ({ page }) => {
  await openAs(page, "kisitli", "/profil");
  await newPw(page).fill(fx.users.kisitli.password);
  await confirmPw(page).fill(fx.users.kisitli.password);
  await submit(page).click();
  await expect(page.getByRole("alert").filter({ hasText: "Yeni parola eskisinden farklı olmalı." })).toBeVisible();
});

test("PRF-6 Geçerli yeni parola → 'Parolanız güncellendi.'; yeni parolayla giriş", async ({ page }) => {
  const next = "Yeni-Parola-2026!";
  await openAs(page, "kisitli", "/profil");
  await newPw(page).fill(next);
  await confirmPw(page).fill(next);
  await submit(page).click();
  await expect(page.getByRole("status").filter({ hasText: "Parolanız güncellendi." })).toBeVisible();
  await expect(newPw(page)).toHaveValue("");

  await page.context().clearCookies();
  await submitLogin(page, fx.users.kisitli.username, next);
  await expectPath(page, fx.users.kisitli.home);
  reseed(); // parola seed'deki hâline döner
});

test("PRF-9 Dar ekranda 'Çıkış yap' → /; oturum kapanır", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openAs(page, "musteri", "/profil");
  await page.getByRole("button", { name: "Çıkış yap" }).click();
  await expectPath(page, "/");
  await page.goto("/profil");
  await expectPath(page, "/");
  await expect(pageHeading(page, "Profil")).toHaveCount(0);
});
