/**
 * Yönlendirme: panel adresleri uygulama içinde (expo-router), diğerleri (tanıtım sitesi "/", /giris, /d/...)
 * web'de tam sayfa geçişle Next.js'e gider.
 */
import { Platform } from "react-native";
import { router } from "expo-router";

/** Yeni panelin sunduğu adresler (tests-e2e/scripts/yeni-sunucu.mjs ile aynı liste). */
export const PANEL = /^\/(giris|panel|merkez|projeler|mesajlar|personel|puantaj|vardiya|izinler|sozlesmeler|bordrolar|faturalar|cari-hesap|bildirimler|profil|ara|is-planlama|teklifler|gorevlerim|bordrolarim|hesabim|ziyaretciler|ziyaretci-defteri|devriye|egitimler|savunmalar|formlar|denetimler|risk-analizi|acil-durum|kayip-buluntu|demirbas)(\/|$)/;

/**
 * Telefonda olmayan adresler: tanıtım sitesi ve QR devriye sayfası (/d/<kod>; QR'ı telefonun kamerası tarayıcıda
 * açar). Bu adreslere (ör. oturumsuz isteğin "/" yönlendirmesi) giriş ekranı açılır. Personel portalı 1.1'den beri
 * telefonda var (2026-12-08 kararı: web ile telefon aynı).
 */
export const TELEFON_DISI = /^\/d(\/|$)/;

export function git(yol: string, { replace = true }: { replace?: boolean } = {}) {
  const pathname = yol.split(/[?#]/)[0];
  if (Platform.OS !== "web" && (!PANEL.test(pathname) || TELEFON_DISI.test(pathname))) {
    router.replace("/giris");
    return;
  }
  if (Platform.OS === "web" && !PANEL.test(pathname)) {
    if (replace) window.location.replace(yol);
    else window.location.assign(yol);
    return;
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  if (replace) router.replace(yol as any);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  else router.push(yol as any);
}

/**
 * Çapaya in (eski panelde "/izinler#bakiyeler" gibi adresler: tarayıcı sayfa gelince o kartı başa kaydırır).
 * expo-router çapayı arama parametresi gibi taşıdığı için adrese konmaz; gezinmeden sonra ekran verisi yerleşince
 * (yükleme iskeleti kalkınca) id'si verilen öğeye kaydırılır. Web dışında ve 10 sn'de bulunamazsa bir şey yapmaz.
 */
export function capaya(id: string) {
  if (Platform.OS !== "web") return;
  const until = Date.now() + 10_000;
  const busy = () => document.querySelector('[role="status"][aria-label="Yükleniyor"]') !== null;
  let frames = 0;
  const tick = () => {
    if (Date.now() > until) return;
    // önce birkaç kare: yeni adres işlenip iskelet çizilsin (eski içerikteki aynı id'ye kaydırılmasın)
    if (frames++ < 3) return void requestAnimationFrame(tick);
    const el = document.getElementById(id);
    if (!el || busy()) return void setTimeout(tick, 50);
    el.scrollIntoView({ block: "start" });
  };
  requestAnimationFrame(tick);
}
