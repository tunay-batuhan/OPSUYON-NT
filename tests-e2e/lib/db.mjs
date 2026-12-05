// Test veritabanına SQL erişimi. İki yol:
//  1) .env.test.local'da SUPABASE_DB_URL varsa doğrudan Postgres bağlantısı (pg).
//  2) Yoksa kurulum/test-db-kurulum.sql'in açtığı e2e_exec / e2e_query fonksiyonları (REST, secret key).
// loadTestEnv() canlı projeyi reddeder; bu modül yalnızca onun döndürdüğü adrese bağlanır.
import { loadTestEnv } from "./env.mjs";

let envCache;
const env = () => (envCache ??= loadTestEnv());

/** pg bağlantısı mı, REST mi. */
export const mode = () => (env().SUPABASE_DB_URL ? "pg" : "rest");

function sslFor(url) {
  const u = new URL(url);
  if (["localhost", "127.0.0.1", "::1"].includes(u.hostname) || u.searchParams.has("sslmode")) return undefined;
  return { rejectUnauthorized: false };
}

async function withPg(fn) {
  const pgMod = await import("pg");
  const pg = pgMod.default ?? pgMod;
  const client = new pg.Client({ connectionString: env().SUPABASE_DB_URL, ssl: sslFor(env().SUPABASE_DB_URL) });
  await client.connect();
  try {
    return await fn(client);
  } finally {
    await client.end();
  }
}

async function rpc(fn, sql) {
  const e = env();
  const res = await fetch(`${e.SUPABASE_URL}/rest/v1/rpc/${fn}`, {
    method: "POST",
    headers: {
      apikey: e.SUPABASE_SECRET_KEY,
      Authorization: `Bearer ${e.SUPABASE_SECRET_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ sql }),
  });
  const text = await res.text();
  if (!res.ok) {
    let msg = text;
    try {
      const j = JSON.parse(text);
      msg = [j.message, j.details, j.hint].filter(Boolean).join(" | ");
      if (j.code === "PGRST202") msg += " (test veritabanında kurulum yapılmamış: kurulum/test-db-kurulum.sql)";
    } catch {}
    throw new Error(`SQL hatası (${res.status}): ${msg}`);
  }
  return text ? JSON.parse(text) : null;
}

/** JS değerini SQL sabitine çevirir (yalnızca test veritabanı yardımcıları için). */
export function literal(v) {
  if (v === null || v === undefined) return "NULL";
  if (typeof v === "boolean") return v ? "true" : "false";
  if (typeof v === "number" || typeof v === "bigint") return String(v);
  if (v instanceof Date) return `'${v.toISOString()}'`;
  if (Array.isArray(v)) {
    const inner = v.map((x) => (x === null ? "NULL" : `"${String(x).replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`)).join(",");
    return `'{${inner.replace(/'/g, "''")}}'`;
  }
  if (typeof v === "object") return `'${JSON.stringify(v).replace(/'/g, "''")}'`;
  return `'${String(v).replace(/'/g, "''")}'`;
}

/** $1, $2 … yer tutucularını sabitlerle doldurur (büyükten küçüğe: $10, $1'i bozmasın). */
export function interpolate(text, params = []) {
  let out = text;
  for (let i = params.length; i >= 1; i--) out = out.replaceAll(`$${i}`, literal(params[i - 1]));
  return out;
}

const returnsRows = (sql) => /^\s*(select|with|values|table)\b/i.test(sql) || /\breturning\b/i.test(sql);

/** Tek sorgu; satırları döner (DML ise boş dizi). */
export async function query(text, params = []) {
  if (mode() === "pg") return withPg(async (c) => (await c.query(text, params)).rows);
  const sql = interpolate(text, params).trim().replace(/;\s*$/, "");
  if (returnsRows(sql)) return rpc("e2e_query", sql);
  await rpc("e2e_exec", `set local safeupdate.enabled = 0;\n${sql}`);
  return [];
}

/** Çok komutlu metni tek işlem olarak çalıştırır (hata olursa hiçbir şey kalmaz). */
export async function execScript(text) {
  if (mode() === "pg") {
    return withPg(async (c) => {
      await c.query("begin");
      try {
        await c.query(text);
        await c.query("commit");
      } catch (e) {
        await c.query("rollback");
        throw e;
      }
    });
  }
  // REST katmanı pg-safeupdate ile WHERE'siz UPDATE/DELETE'i engeller; migration ve seed bunları içerir.
  // Yalnızca bu işlem için kapatılır (set local).
  await rpc("e2e_exec", `set local safeupdate.enabled = 0;\n${text}`);
}
