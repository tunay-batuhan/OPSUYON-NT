// Test kuyruğu: aynı anda yalnızca bir test turu (tek test veritabanı, sabit portlar).
// Kullanım: node scripts/kos.mjs <eski|yeni> [playwright argümanları...]
//   eski → bugünkü Next.js paneli (port 3112)
//   yeni → Expo web (önce uygulama/dist'e dışa aktarılır) + Next.js API (3113 → 3112)
// Ortam: E2E_SERVER=start (varsayılan: kilit altında o anki koddan üretim derlemesi, .next-e2e) | dev (geliştirme sunucusu;
//   dosya değişince sayfaları yeniler, başka ajanlar kod yazarken testleri bozar)
import { mkdirSync, rmSync, writeFileSync, readFileSync, existsSync, readdirSync } from "node:fs";
import { spawnSync, execSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const LOCK = path.join(DIR, ".kilit");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
const portBusy = (p) => { try { execSync(`lsof -i :${p} -t`, { stdio: "pipe" }); return true; } catch { return false; } };

const [target, ...args] = process.argv.slice(2);
if (!["eski", "yeni"].includes(target)) { console.error("kullanım: node scripts/kos.mjs <eski|yeni> [playwright argümanları]"); process.exit(2); }

// Sıra: ilk gelen ilk koşar. Her bekleyen .sira/<zaman>-<pid> bileti bırakır; yalnızca en eski canlı bilet kilidi dener.
const QUEUE = path.join(DIR, ".sira");
mkdirSync(QUEUE, { recursive: true });
const ticket = path.join(QUEUE, `${String(Date.now()).padStart(15, "0")}-${process.pid}`);
writeFileSync(ticket, "");
const dropTicket = () => rmSync(ticket, { force: true });
const myTurn = () => {
  for (const f of readdirSync(QUEUE).sort()) {
    const pid = Number(f.split("-")[1]);
    if (pid === process.pid) return true;
    if (alive(pid)) return false;
    rmSync(path.join(QUEUE, f), { force: true }); // ölü bilet
  }
  return true;
};

// kilit al (sahibi ölmüşse devral)
for (let announced = false; ; ) {
  if (!myTurn()) {
    if (!announced) { console.log("test kuyruğu: sırada bekleniyor..."); announced = true; }
    await wait(5000);
    continue;
  }
  try { mkdirSync(LOCK); writeFileSync(path.join(LOCK, "pid"), String(process.pid)); dropTicket(); break; }
  catch {
    const pidFile = path.join(LOCK, "pid");
    const owner = existsSync(pidFile) ? Number(readFileSync(pidFile, "utf8")) : 0;
    if (owner && !alive(owner)) { rmSync(LOCK, { recursive: true, force: true }); continue; }
    if (!announced) { console.log(`test kuyruğu: başka bir tur sürüyor (pid ${owner}), bekleniyor...`); announced = true; }
    await wait(5000);
  }
}
const release = () => { rmSync(LOCK, { recursive: true, force: true }); dropTicket(); };
process.on("exit", release);
process.on("SIGINT", () => process.exit(130));
process.on("SIGTERM", () => process.exit(143));

// kilitsiz başlatılmış bir tur portları tutuyorsa bekle
while (portBusy(3112) || portBusy(3113)) await wait(5000);

const SERVER = process.env.E2E_SERVER ?? "start";
if (SERVER === "start") {
  // Kodun bu anki hâlini dondur: test sırasında değişen dosyalar koşan turu etkilemez. NEXT_PUBLIC_* de test projesi.
  const { nextServerEnv, loadTestEnv } = await import("../lib/env.mjs");
  const te = loadTestEnv();
  console.log("Next.js derleniyor (.next-e2e)...");
  const build = () => spawnSync("npx", ["next", "build"], {
    cwd: path.join(DIR, ".."), stdio: "inherit",
    env: { ...process.env, ...nextServerEnv(te), NEXT_DIST_DIR: ".next-e2e", NEXT_PUBLIC_SUPABASE_URL: te.SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: te.SUPABASE_PUBLIC_KEY, NEXT_TELEMETRY_DISABLED: "1" },
  });
  // Next.js güncelleme uyarısı ilk çalıştırmayı durdurabiliyor ("Retry the same command"); bir kez yeniden dene.
  let b = build();
  if (b.status !== 0) b = build();
  if (b.status !== 0) process.exit(b.status ?? 1);
}

if (target === "yeni") {
  console.log("Expo web dışa aktarılıyor...");
  const r = spawnSync("npx", ["expo", "export", "-p", "web", "--output-dir", "dist"], { cwd: path.join(DIR, "..", "uygulama"), stdio: "inherit" });
  if (r.status !== 0) process.exit(r.status ?? 1);
}

const r = spawnSync("npx", ["playwright", "test", ...args], {
  cwd: DIR, stdio: "inherit",
  env: { ...process.env, TARGET: target, E2E_SERVER: SERVER },
});
process.exit(r.status ?? 1);
