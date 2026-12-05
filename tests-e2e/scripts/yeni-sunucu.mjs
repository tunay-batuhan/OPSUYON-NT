// Yeni panel (Expo web) test sunucusu. Expo çıktısı statiktir (app.json web.output "static"): her yolun kendi HTML'i.
//   Tanıtım sitesi   → kendi önceden çizilmiş sayfası (/ → index.html, /hakkimizda → hakkimizda.html …)
//   /d/<kod>         → d/[code].html (devriye QR sayfası; içerik tarayıcıda yüklenir)
//   /giris           → giris/index.html (varsa), diğer panel adresleri → +not-found.html (ortak boş kabuk; yol
//                      tarayıcıda çözülür. index.html artık ana sayfanın kendisi olduğu için kabuk olarak kullanılmaz)
//   Diğer her şey    → Next.js (API, eylem/veri köprüsü, PDF/Excel, robots.txt, sitemap.xml, manifest, simgeler, 404)
// Kullanım: node scripts/yeni-sunucu.mjs <expo-dist-klasörü> [port=3113] [next=http://localhost:3112]
import http from "node:http";
import net from "node:net";
import { createReadStream, existsSync, statSync } from "node:fs";
import path from "node:path";

const DIST = path.resolve(process.argv[2] ?? "../uygulama/dist");
const PORT = Number(process.argv[3] ?? 3113);
const NEXT = new URL(process.argv[4] ?? "http://localhost:3112");

/** Yeni panelin sunduğu adresler (eski panelin proxy.ts korumalı listesi + giriş). */
export const PANEL = /^\/(giris|panel|merkez|projeler|mesajlar|personel|puantaj|vardiya|izinler|sozlesmeler|bordrolar|faturalar|cari-hesap|bildirimler|profil|ara|is-planlama|teklifler|gorevlerim|bordrolarim|hesabim|ziyaretciler|ziyaretci-defteri|devriye|egitimler|savunmalar|formlar|denetimler|risk-analizi)(\/|$)/;

/** Tanıtım sitesinin sayfaları → statik çıktıdaki dosya (yalnız tam eşleşme: /api, /_expo, /assets yutulmaz). */
export const SITE = {
  "/": "index.html",
  "/hakkimizda": "hakkimizda.html",
  "/iletisim": "iletisim.html",
  "/cerez-politikasi": "cerez-politikasi.html",
  "/gizlilik-politikasi": "gizlilik-politikasi.html",
  "/kullanim-kosullari": "kullanim-kosullari.html",
  "/kvkk-aydinlatma-metni": "kvkk-aydinlatma-metni.html",
};
/** Devriye QR sayfası: /d/<kod> (tek parça). */
const PATROL = /^\/d\/[^/]+$/;
/** Panel adreslerinin ortak kabuğu (kök düzen panel ekranlarını sunucuda çizmez; tüm bu dosyalar özdeş gövdelidir). */
const SHELL = "+not-found.html";

const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".ico": "image/x-icon", ".svg": "image/svg+xml", ".ttf": "font/ttf", ".woff2": "font/woff2" };

function serveFile(res, file) {
  res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] ?? "application/octet-stream", "Cache-Control": "no-store" });
  createReadStream(file).pipe(res);
}

function proxy(req, res) {
  const opts = { hostname: NEXT.hostname, port: NEXT.port, path: req.url, method: req.method, headers: { ...req.headers, host: req.headers.host } };
  const up = http.request(opts, (r) => {
    res.writeHead(r.statusCode ?? 502, r.headers);
    r.pipe(res);
  });
  up.on("error", () => { res.writeHead(502); res.end("Next.js sunucusuna ulaşılamadı"); });
  req.pipe(up);
}

const server = http.createServer((req, res) => {
  const { pathname } = new URL(req.url, "http://x");
  if (pathname.startsWith("/_expo/") || pathname.startsWith("/assets/") || pathname === "/favicon.ico") {
    const file = path.join(DIST, decodeURIComponent(pathname));
    if (file.startsWith(DIST) && existsSync(file) && statSync(file).isFile()) return serveFile(res, file);
  }
  if (req.method === "GET") {
    const page = Object.hasOwn(SITE, pathname)
      ? SITE[pathname]
      : PATROL.test(pathname)
        ? "d/[code].html"
        : /^\/giris\/?$/.test(pathname) && existsSync(path.join(DIST, "giris", "index.html"))
          ? "giris/index.html"
          : PANEL.test(pathname)
            ? SHELL
            : null;
    if (page) return serveFile(res, path.join(DIST, page));
  }
  return proxy(req, res);
});

// WebSocket (next dev'in HMR bağlantısı): iletilmezse /giris gibi Next sayfaları geliştirme sunucusunda canlanmaz
// (form JS'siz GET olarak gönderilir). Ham TCP tüneli: istek satırı + başlıklar aynen, sonra iki yönlü akış.
server.on("upgrade", (req, socket, head) => {
  const up = net.connect(Number(NEXT.port), NEXT.hostname, () => {
    const lines = [`${req.method} ${req.url} HTTP/${req.httpVersion}`];
    for (let i = 0; i < req.rawHeaders.length; i += 2) lines.push(`${req.rawHeaders[i]}: ${req.rawHeaders[i + 1]}`);
    up.write(lines.join("\r\n") + "\r\n\r\n");
    if (head?.length) up.write(head);
    up.pipe(socket);
    socket.pipe(up);
  });
  up.on("error", () => socket.destroy());
  socket.on("error", () => up.destroy());
});

server.listen(PORT, () => console.log(`yeni panel: http://localhost:${PORT} (Expo: ${DIST}, Next: ${NEXT.origin})`));
