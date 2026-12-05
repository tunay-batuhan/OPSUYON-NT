// Test ortamı değişkenleri. Yalnızca ../.env.test.local okunur.
// Canlı veritabanına bağlanmayı kesin olarak reddeder.
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const FILE = path.join(ROOT, ".env.test.local");

/** Canlı Supabase projesi: test buna asla bağlanmaz. (Eski proje ssczvhaeeunszqzdffyz test veritabanı olarak kullanılıyor.) */
const FORBIDDEN_REFS = ["gnrjiuuprksvfkhaqxdl"];

// SUPABASE_DB_URL isteğe bağlı: yoksa SQL, kurulum/test-db-kurulum.sql'in açtığı fonksiyonlarla (REST) çalışır.
const REQUIRED = ["SUPABASE_URL", "SUPABASE_PUBLIC_KEY", "SUPABASE_SECRET_KEY"];

function parse(text) {
  const out = {};
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    let v = m[2];
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    out[m[1]] = v;
  }
  return out;
}

export function loadTestEnv() {
  if (!existsSync(FILE)) {
    throw new Error(`.env.test.local bulunamadı (${FILE}). Test projesinin bilgileri bu dosyaya yazılmalı.`);
  }
  const env = parse(readFileSync(FILE, "utf8"));
  const missing = REQUIRED.filter((k) => !env[k]);
  if (missing.length) throw new Error(`.env.test.local eksik alan: ${missing.join(", ")}`);
  for (const k of [...REQUIRED, "SUPABASE_DB_URL"]) {
    if (!env[k]) continue;
    for (const ref of FORBIDDEN_REFS) {
      if (env[k].includes(ref)) {
        throw new Error(`.env.test.local içindeki ${k} CANLI projeyi gösteriyor (${ref}). Testler canlıya bağlanmaz.`);
      }
    }
  }
  return env;
}

/** Next.js'i test veritabanıyla çalıştırmak için ortam: canlıyı gösteren .env dosyalarını ezer. */
export function nextServerEnv(env = loadTestEnv()) {
  return {
    SUPABASE_URL: env.SUPABASE_URL,
    SUPABASE_PUBLIC_KEY: env.SUPABASE_PUBLIC_KEY,
    SUPABASE_SECRET_KEY: env.SUPABASE_SECRET_KEY,
    // Asistan testte gerçek Claude API'sine gitmesin.
    CLAUDE_API_KEY: "",
    // Canlı sunucu (opsuyon.com) Europe/Istanbul saat diliminde çalışıyor; tarih biçimleri buna göre.
    TZ: "Europe/Istanbul",
  };
}

export { ROOT };
