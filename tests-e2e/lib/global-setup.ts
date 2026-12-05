import { execFileSync } from "node:child_process";
import { E2E_DIR } from "./harness";

/** Koşu başında tam seed (veritabanı + Storage dosyaları). Spec dosyaları ayrıca reseed() ile yalnız veritabanını yeniler. */
export default function globalSetup() {
  execFileSync("node", ["scripts/seed.mjs"], { cwd: E2E_DIR, stdio: "inherit" });
}
