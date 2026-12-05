// Envanterdeki her senaryo ID'si ya bir testin başlığında ya da tests/kapsam-disi.json'da (gerekçesiyle) geçmeli.
// Kullanım: node scripts/kapsam.mjs [--ayrinti]
import { readFileSync, readdirSync, existsSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ENV_DIR = path.join(DIR, "..", "docs", "expo-gecis", "envanter");
const ID_RE = /\b(API-T\d+|[A-Z]{3}-\d+)\b/g;

const inventory = new Map(); // id -> file
for (const f of readdirSync(ENV_DIR).filter((f) => f.endsWith(".md"))) {
  const text = readFileSync(path.join(ENV_DIR, f), "utf8");
  // yalnız "Test senaryoları" bloklarındaki madde başı ID'ler
  for (const line of text.split("\n")) {
    const m = line.match(/^\s*(?:[-*]|\d+\.)\s*\**\s*(API-T\d+|[A-Z]{3}-\d+)\b/);
    if (m && !inventory.has(m[1])) inventory.set(m[1], f);
  }
}

function walk(d, ext = ".spec.ts") {
  return readdirSync(d).flatMap((n) => {
    const p = path.join(d, n);
    return statSync(p).isDirectory() ? walk(p, ext) : p.endsWith(ext) ? [p] : [];
  });
}
const covered = new Map();
const testsDir = path.join(DIR, "tests");
for (const f of existsSync(testsDir) ? walk(testsDir) : []) {
  const text = readFileSync(f, "utf8");
  for (const m of text.matchAll(/test(?:\.\w+)?\(\s*[`"']([^`"']+)/g)) {
    for (const id of m[1].matchAll(ID_RE)) covered.set(id[1], path.relative(DIR, f));
  }
}
// Her alan klasöründe bir kapsam-disi.json olabilir: { "MRK-12": "gerekçe", ... }
const excluded = {};
for (const f of existsSync(testsDir) ? walk(testsDir, "kapsam-disi.json") : []) Object.assign(excluded, JSON.parse(readFileSync(f, "utf8")));

const byFile = {};
const missing = [];
for (const [id, f] of inventory) {
  byFile[f] ??= { toplam: 0, test: 0, disi: 0, eksik: 0 };
  byFile[f].toplam++;
  if (covered.has(id)) byFile[f].test++;
  else if (excluded[id]) byFile[f].disi++;
  else { byFile[f].eksik++; missing.push(id); }
}
console.table(byFile);
const total = inventory.size;
const ok = [...inventory.keys()].filter((id) => covered.has(id) || excluded[id]).length;
console.log(`Kapsam: ${ok}/${total} senaryo (${((100 * ok) / Math.max(total, 1)).toFixed(1)}%)`);
const unknown = [...covered.keys()].filter((id) => !inventory.has(id));
if (unknown.length) console.log(`Envanterde olmayan ID kullanan testler: ${unknown.join(", ")}`);
if (process.argv.includes("--ayrinti") && missing.length) console.log(`Eksik: ${missing.join(", ")}`);
process.exitCode = missing.length ? 1 : 0;
