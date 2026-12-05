import "~/lib/web-temel";
import "../global.css";
import { useEffect, useState } from "react";
import { Platform } from "react-native";
import { Slot, useSegments } from "expo-router";

/**
 * Kök düzen. Web çıktısı "static" (app.json): her adres `expo export` sırasında HTML'e çizilir.
 *  - (site) = tanıtım sitesi ("/", /hakkimizda, /iletisim, yasal metinler): sunucuda TAM çizilir (arama motoru içeriği
 *    ve sayfa başına meta etiketlerini HTML'de görür, eski Next.js sayfaları gibi); tarayıcıda aynı ağaç hydrate edilir.
 *  - Diğer her şey (panel, portal, /giris, /d/<kod>, 404): eski SPA gibi yalnız tarayıcıda çizilir. Sunucu boş kök
 *    üretir (oturum ve veri isteyen ekranlar derlemede çalışmaz); tarayıcı ilk karede de boş çizer ki hydrate uyuşsun,
 *    hemen ardından ekranı kurar. Bu yüzden bu sayfaların HTML'leri birbirinin yerine geçebilir: sunucu, kendine ait
 *    dosyası olmayan adreslere (/merkez/firmalar/<id> …) ortak kabuğu (+not-found.html) verir (tests-e2e/scripts/yeni-sunucu.mjs).
 * Sayfa başlığı, açıklama, robots vb. her rotanın `generateMetadata`'sından gelir (yalnız derlemede, <head>'e yazılır).
 */
const web = Platform.OS === "web";
/** Statik HTML'den mi açıldı (expo-router'ın hydrate bayrağı)? Değilse (geliştirme sunucusu, telefon) bekleme yok. */
const hydrating = typeof window !== "undefined" && Boolean((globalThis as { __EXPO_ROUTER_HYDRATE__?: unknown }).__EXPO_ROUTER_HYDRATE__);

export default function RootLayout() {
  const prerendered = useSegments()[0] === "(site)";
  const [mounted, setMounted] = useState(() => !web || (typeof window !== "undefined" && !hydrating));
  useEffect(() => setMounted(true), []);
  return prerendered || mounted ? <Slot /> : null;
}
