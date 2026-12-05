/**
 * Yalnız web: eski panelin kök düzeninin (src/app/layout.tsx + globals.css) karşılığı.
 *  - Sayfa düzeyi CSS (web.css): belge kayar, gövde rengi/yazı tipi, React Native Web metni üst öğeden yazı tipi alır.
 *  - <html lang="tr">: CSS "uppercase" Türkçe kurallarla (i → İ) çalışsın (eski paneldeki "YÖNETİM" gibi).
 *  - Yazı tipi Geist (eski panel next/font ile Geist kullanır): 400–800 ağırlıkları tek "Geist" ailesi altında.
 */
import "../web.css";
import { geistFontCss } from "./yazi-tipi";

if (typeof document !== "undefined") {
  document.documentElement.lang = "tr";

  // statik HTML (src/app/+html.tsx) tanımı zaten taşıyorsa tekrar eklenmez
  if (!document.getElementById("geist-font")) {
    const style = document.createElement("style");
    style.id = "geist-font";
    style.textContent = geistFontCss();
    document.head.appendChild(style);
  }

  // Geri/ileri önbelleğinden (bfcache) dönülen sayfa bellekteki eski durumu gösterir (ör. çıkıştan sonra geri tuşu →
  // panel). Eski panelde her gezinme sunucuya sorulduğu için olmazdı; burada sayfa yeniden yüklenir, loader'lar yönlendirir.
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) window.location.reload();
  });
}
