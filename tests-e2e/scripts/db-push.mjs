// supabase/migrations klasöründeki migration'ları TEST veritabanına uygular.
//  - SUPABASE_DB_URL varsa: supabase db push (CLI).
//  - Yoksa: kurulum/test-db-kurulum.sql'in açtığı e2e_exec ile, henüz uygulanmamış dosyaları sırayla (her biri tek işlem).
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { loadTestEnv, ROOT } from "../lib/env.mjs";
import { mode, query, execScript, literal } from "../lib/db.mjs";

const env = loadTestEnv();

if (mode() === "pg") {
  const args = ["db", "push", "--db-url", env.SUPABASE_DB_URL, "--include-all", ...process.argv.slice(2)];
  console.log("Test veritabanına migration uygulanıyor (supabase db push)...");
  const r = spawnSync("supabase", args, { cwd: ROOT, stdio: "inherit" });
  process.exit(r.status ?? 1);
}

const dir = path.join(ROOT, "supabase", "migrations");
const files = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
const applied = new Set((await query("select name from e2e.applied_migrations")).map((r) => r.name));
const todo = files.filter((f) => !applied.has(f));
console.log(`${files.length} migration, ${applied.size} uygulanmış, ${todo.length} uygulanacak.`);
for (const f of todo) {
  const sql = readFileSync(path.join(dir, f), "utf8");
  process.stdout.write(`  ${f} ... `);
  try {
    await execScript(`${sql}\n;\ninsert into e2e.applied_migrations (name) values (${literal(f)});`);
    console.log("tamam");
  } catch (e) {
    console.log("HATA");
    console.error(e.message);
    process.exit(1);
  }
}
if (todo.length) await execScript("notify pgrst, 'reload schema';");
console.log("Migration'lar güncel.");
