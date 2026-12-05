import { defineConfig, devices } from "@playwright/test";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { nextServerEnv, ROOT } from "./lib/env.mjs";

/**
 * TARGET=eski → bugünkü Next.js paneli (test veritabanıyla, port 3112)
 * TARGET=yeni → Expo web paneli (ileride)
 * Aynı test dosyaları iki hedefe karşı koşar.
 */
const target = process.env.TARGET ?? "eski";
const PORTS = { eski: 3112, yeni: 3113 } as const;
const port = PORTS[target as keyof typeof PORTS];
if (!port) throw new Error(`Bilinmeyen TARGET: ${target}`);

// E2E_LIST_ONLY=1: test listesini çıkarmak/tip denetimi için; sunucu ve veritabanı gerekmez.
const LIST_ONLY = process.env.E2E_LIST_ONLY === "1";

export default defineConfig({
  testDir: "./tests",
  globalSetup: LIST_ONLY ? undefined : "./lib/global-setup.ts",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60_000,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: `http://localhost:${port}`,
    locale: "tr-TR",
    timezoneId: "Europe/Istanbul",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [{ name: target, use: { ...devices["Desktop Chrome"] } }],
  webServer: LIST_ONLY
    ? undefined
    : [
        {
          // Canlıyla aynı davranış için üretim derlemesi (önce: npx next build). E2E_SERVER=dev ile geliştirme sunucusu.
          // Next.js zaman zaman güvenlik güncellemesi uyarısı gösterip ilk çalıştırmada çıkıyor ("Retry the same command
          // to continue"); ikinci çalıştırma devam eder. Bu yüzden komut bir kez yeniden denenir. Güncelleme kararı kullanıcıda.
          command: (process.env.E2E_SERVER === "dev" ? `npx next dev -p ${PORTS.eski}` : `npx next start -p ${PORTS.eski}`).replace(/^(.*)$/, "$1 || $1"),
          cwd: ROOT,
          env: { ...nextServerEnv(), NEXT_DIST_DIR: ".next-e2e" },
          url: `http://localhost:${PORTS.eski}/api/health`,
          timeout: 180_000,
          reuseExistingServer: false,
        },
        ...(target === "yeni"
          ? [{
              // Expo web (uygulama/dist) + aynı alan adında Next.js (API, PDF, /giris, tanıtım sitesi)
              command: `node scripts/yeni-sunucu.mjs ../uygulama/dist ${PORTS.yeni} http://localhost:${PORTS.eski}`,
              cwd: path.dirname(fileURLToPath(import.meta.url)),
              url: `http://localhost:${PORTS.yeni}/api/health`,
              timeout: 60_000,
              reuseExistingServer: false,
            }]
          : []),
      ],
});
