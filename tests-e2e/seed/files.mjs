// Seed'deki kayıtların işaret ettiği dosyaları Supabase Storage'a yükler (küçük yer tutucular).
// Yollar veritabanından okunur (seed.sql tek kaynaktır): belgeler, form şablonları, görev dosyaları, cari dosyaları,
// firma logosu, Excel ekstreleri ve içe aktarma dosyaları. Gizli anahtar yalnızca TEST projesine (loadTestEnv) gider.
//   node seed/files.mjs      (ya da scripts/seed.mjs içinden uploadSeedFiles())
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";
import { loadTestEnv, ROOT } from "../lib/env.mjs";

const BUCKET = "documents"; // 20261013000400_documents.sql açar; yoksa aynı ayarlarla açılır

const MIME = {
  pdf: "application/pdf",
  png: "image/png",
  jpg: "image/jpeg",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};

// 1×1 şeffaf PNG
const PNG_1X1 = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGD4DwABBAEAwS2OUAAAAABJRU5ErkJggg==",
  "base64",
);

/** pdf-lib'in standart yazı tipi Türkçe harfleri kodlayamaz: ASCII'ye çevrilir. */
const ascii = (s) =>
  s.replace(/[çÇğĞıİöÖşŞüÜâÂ]/g, (c) => ({ ç: "c", Ç: "C", ğ: "g", Ğ: "G", ı: "i", İ: "I", ö: "o", Ö: "O", ş: "s", Ş: "S", ü: "u", Ü: "U", â: "a", Â: "A" })[c])
    .replace(/[^\x20-\x7e]/g, "?");

const rootRequire = createRequire(path.join(ROOT, "package.json"));

async function makePdf(title) {
  try {
    const { PDFDocument, StandardFonts } = rootRequire("pdf-lib");
    const doc = await PDFDocument.create();
    doc.setTitle(ascii(title));
    doc.setCreationDate(new Date(0));
    doc.setModificationDate(new Date(0));
    const page = doc.addPage([595, 842]); // A4
    const font = await doc.embedFont(StandardFonts.Helvetica);
    page.drawText("OPSUYON test belgesi", { x: 50, y: 780, size: 18, font });
    page.drawText(ascii(title), { x: 50, y: 750, size: 12, font });
    return Buffer.from(await doc.save());
  } catch {
    // kök node_modules yoksa: el yazımı tek sayfalık geçerli PDF
    const body = `BT /F1 14 Tf 50 780 Td (OPSUYON test belgesi: ${ascii(title).replace(/[()\\]/g, "")}) Tj ET`;
    const objs = [
      "<< /Type /Catalog /Pages 2 0 R >>",
      "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
      "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
      `<< /Length ${body.length} >>\nstream\n${body}\nendstream`,
      "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    ];
    let pdf = "%PDF-1.4\n";
    const offs = [];
    objs.forEach((o, i) => { offs.push(pdf.length); pdf += `${i + 1} 0 obj\n${o}\nendobj\n`; });
    const xref = pdf.length;
    pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offs.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}`;
    pdf += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
    return Buffer.from(pdf, "latin1");
  }
}

async function makeXlsx(title) {
  const ExcelJS = rootRequire("exceljs");
  const wb = new ExcelJS.Workbook();
  wb.created = new Date(0);
  wb.modified = new Date(0);
  const ws = wb.addWorksheet("Sayfa1");
  ws.addRow(["OPSUYON test dosyası"]);
  ws.addRow([title]);
  return Buffer.from(await wb.xlsx.writeBuffer());
}

async function makeFile(ext, title) {
  if (ext === "png" || ext === "jpg") return PNG_1X1;
  if (ext === "xlsx") return makeXlsx(title);
  return makePdf(title);
}

/** Veritabanındaki tüm dosya yolları: [{ path, title }]. */
async function collectObjects(sb) {
  const out = [];
  const take = async (table, cols, map) => {
    const { data, error } = await sb.from(table).select(cols);
    if (error) throw new Error(`${table} okunamadı: ${error.message}`);
    for (const r of data ?? []) {
      const o = map(r);
      if (o?.path) out.push(o);
    }
  };
  await take("documents", "storage_bucket, storage_path, title", (r) => (r.storage_bucket === BUCKET ? { path: r.storage_path, title: r.title } : null));
  await take("form_templates", "storage_bucket, storage_path, title", (r) => (r.storage_bucket === BUCKET ? { path: r.storage_path, title: r.title } : null));
  await take("work_task_files", "storage_path, file_name", (r) => ({ path: r.storage_path, title: r.file_name }));
  await take("firm_ledger_entries", "file_path, file_name", (r) => ({ path: r.file_path, title: r.file_name }));
  await take("organizations", "logo_path, name", (r) => ({ path: r.logo_path, title: r.name }));
  await take("ledger_statements", "storage_path, file_name", (r) => ({ path: r.storage_path, title: r.file_name }));
  await take("imports", "storage_path, file_name", (r) => ({ path: r.storage_path, title: r.file_name }));
  return out;
}

export async function uploadSeedFiles(env = loadTestEnv(), { log = console.log } = {}) {
  const sb = createClient(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY, { auth: { persistSession: false, autoRefreshToken: false } });

  const { data: bucket } = await sb.storage.getBucket(BUCKET);
  if (!bucket) {
    const { error } = await sb.storage.createBucket(BUCKET, { public: false, fileSizeLimit: 52428800 });
    if (error) throw new Error(`'${BUCKET}' kovası açılamadı: ${error.message}`);
    log(`'${BUCKET}' kovası açıldı (migration açmamıştı).`);
  }

  const objects = await collectObjects(sb);
  const byExt = {};
  let failed = 0;
  for (const o of objects) {
    const ext = (o.path.split(".").pop() ?? "pdf").toLowerCase();
    const body = await makeFile(ext, o.title ?? o.path);
    const { error } = await sb.storage.from(BUCKET).upload(o.path, body, { contentType: MIME[ext] ?? "application/octet-stream", upsert: true });
    if (error) {
      failed++;
      log(`  yüklenemedi: ${o.path} (${error.message})`);
      continue;
    }
    byExt[ext] = (byExt[ext] ?? 0) + 1;
  }
  log(`Storage '${BUCKET}': ${objects.length - failed}/${objects.length} dosya yüklendi ${JSON.stringify(byExt)}`);
  if (failed) throw new Error(`${failed} dosya yüklenemedi`);
  return { total: objects.length, byExt };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  uploadSeedFiles().catch((e) => {
    console.error(`HATA: ${e.message}`);
    process.exit(1);
  });
}
