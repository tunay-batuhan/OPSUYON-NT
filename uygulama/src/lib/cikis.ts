import { Platform } from "react-native";
import { Yonlendirme, eylem } from "./api";
import { git } from "./gezinme";

/**
 * Çıkış: eski paneldeki <form action={logoutAction}> ile aynı server action; "/"ya yönlendirir. "/" panel dışı
 * olduğundan git() tam sayfa geçişle tanıtım sitesine (Next.js) gider ve uygulama bellekten atılır. Geçmişe yeni kayıt
 * eklenir (eski: server action redirect = push); geri tuşu panel adresini yeniden açar, oturum olmadığı için kabuk
 * loader'ı yine "/"ya yönlendirir (bfcache'ten dönüş web-temel'de yeniden yüklenir).
 */
export async function cikisYap() {
  // telefonda tanıtım sitesi yok: çıkıştan sonra giriş ekranı (git() "/"yı da oraya çevirir)
  if (Platform.OS !== "web") {
    try {
      await eylem("auth.logoutAction");
    } catch {
      /* yönlendirme ya da ağ hatası: oturum yine de kapanmış sayılır, giriş ekranına dönülür */
    }
    return git("/giris", { replace: true });
  }
  try {
    await eylem("auth.logoutAction");
  } catch (e) {
    if (e instanceof Yonlendirme) return git(e.yol, { replace: false });
    throw e;
  }
  git("/", { replace: false });
}
