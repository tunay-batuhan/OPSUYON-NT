// TEST veritabanına sabit test verisini yükler: seed/seed.sql (tek işlem) + Storage yer tutucu dosyaları.
//   npm run seed                 (önce: npm run db:push)
// loadTestEnv() canlı projeyi gösteren bir .env.test.local'ı reddeder. Ek güvenlik: veritabanında test verisine
// benzemeyen çok sayıda kayıt varsa (yanlış veritabanı) --force verilmeden hiçbir şey silinmez.
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadTestEnv } from "../lib/env.mjs";
import { query, execScript } from "../lib/db.mjs";
import { counts as expected, users } from "../lib/fixtures.mjs";
import { uploadSeedFiles } from "../seed/files.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SEED_SQL = path.join(HERE, "../seed/seed.sql");
const FORCE = process.argv.includes("--force");
const SKIP_FILES = process.argv.includes("--no-files");
const QUIET = process.argv.includes("--quiet");

function fail(e) {
  console.error(`HATA: ${e.message}`);
  process.exit(1);
}

let env;
try {
  env = loadTestEnv(); // canlı proje koruması: önce bu
} catch (e) {
  fail(e);
}

async function seedDatabase() {
  // yanlış veritabanı koruması
  const testNames = Object.values(users).map((u) => u.username);
  const [guard] = await query(
    `select (select count(*)::int from public.organizations) as orgs,
            (select count(*)::int from public.profiles where username::text <> all($1::text[])) as foreign_profiles`,
    [testNames],
  );
  if (!FORCE && (guard.orgs > 50 || guard.foreign_profiles > 50)) {
    throw new Error(
      `Bu veritabanı test veritabanına benzemiyor (${guard.orgs} firma, test dışı ${guard.foreign_profiles} hesap). ` +
        "Hiçbir şey silinmedi. Eminseniz --force ile çalıştırın.",
    );
  }

  if (!QUIET) console.log("seed.sql yükleniyor (tek işlem)...");
  try {
    await execScript(readFileSync(SEED_SQL, "utf8"));
  } catch (e) {
    throw new Error(`seed.sql başarısız, hiçbir değişiklik kalmadı: ${e.message}${e.where ? `\n  ${e.where}` : ""}`);
  }

  // tablo başına satır sayısı (tek sorgu)
  const tables = Object.keys(expected);
  const [got] = await query(
    `select ${tables.map((t) => `(select count(*)::int from public.${t}) as "${t}"`).join(", ")},
            (select count(*)::int from auth.users where email like '%@portal.opsuyon.com') as "__auth"`,
  );
  let mismatch = 0;
  const lines = [];
  for (const [t, want] of Object.entries(expected)) {
    const n = got[t];
    const ok = n === want;
    if (!ok) mismatch++;
    lines.push(`  ${ok ? " " : "!"} ${t.padEnd(30)} ${String(n).padStart(4)}${ok ? "" : `  (beklenen ${want})`}`);
  }
  lines.push(`    ${"auth.users (test hesapları)".padEnd(30)} ${String(got.__auth).padStart(4)}`);
  if (!QUIET || mismatch) console.log(lines.join("\n"));
  if (mismatch) throw new Error(`${mismatch} tabloda satır sayısı fixtures.counts ile uyuşmuyor`);
}

try {
  await seedDatabase();
  if (!SKIP_FILES) await uploadSeedFiles(env);
  if (!QUIET) console.log("Seed tamam.");
} catch (e) {
  if (/relation "public\.[a-z_]+" does not exist/.test(e.message)) e.message += " (önce: npm run db:push)";
  fail(e);
}
