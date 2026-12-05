// /bordrolarim: personel bordro ekranı kaldırıldı (müşteri isteği); adres yönlendirme olarak yaşar.
import { test, fx, freshData, loginAs } from "../../lib/harness";
import { expectRedirect } from "./_helpers";

freshData();

test("PRT-60 Personel /bordrolarim → Görevlerim; parolasını değiştirmemişse → Hesabım ilk giriş", async ({ page }) => {
  await loginAs(page, "personel");
  await expectRedirect(page, "/bordrolarim", "/gorevlerim");
  await page.context().clearCookies();
  await loginAs(page, "personelIlk");
  await expectRedirect(page, "/bordrolarim", "/hesabim", "?ilk=1");
});

test("PRT-61 Merkez hesabı /bordrolarim → /merkez; oturumsuz → ana sayfa", async ({ page }) => {
  await expectRedirect(page, "/bordrolarim", "/");
  await loginAs(page, "admin");
  await expectRedirect(page, "/bordrolarim", fx.users.admin.home);
});
