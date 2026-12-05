// seed.sql'i internetsiz doğrular: bellek içi Postgres (PGlite) + Supabase taklidi.
//   node seed/verify-pglite.mjs                     → migration'lar + seed (2 kez) + denetimler
//   node seed/verify-pglite.mjs --write-reference   → seed.sql'deki REFERANS VERİ bloğunu migration'lardan yeniden üretir
// Hiçbir gerçek veritabanına bağlanmaz.
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createSupabaseLikeDb, applyMigrations, asUser } from "./pglite-supabase.mjs";
import * as fx from "../lib/fixtures.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SEED_FILE = path.join(HERE, "seed.sql");
const REF_BEGIN = "-- @@REFERENCE BEGIN@@";
const REF_END = "-- @@REFERENCE END@@";

const results = [];
function check(name, ok, detail = "") {
  results.push({ name, ok });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${!ok && detail ? `\n      ${detail}` : ""}`);
}
const stable = (v) => Array.isArray(v) ? v.map(stable)
  : v && typeof v === "object" && !(v instanceof Date) ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, stable(v[k])])) : v;
const eq = (a, b) => JSON.stringify(stable(a)) === JSON.stringify(stable(b));
/** Hata beklenen sorgu: savepoint içinde çalışır, işlem bozulmaz. Hata mesajını (yoksa null) döndürür. */
async function failing(q, sql, params = []) {
  await q.exec("savepoint expect_fail");
  try {
    await q.query(sql, params);
    await q.exec("release savepoint expect_fail");
    return null;
  } catch (e) {
    await q.exec("rollback to savepoint expect_fail");
    return e.message;
  }
}
process.on("unhandledRejection", (e) => { console.error(`HATA: ${e?.message ?? e}${e?.query ? `\n  sorgu: ${e.query}` : ""}`); process.exit(2); });

// ------------------------------------------------------------------------------------------- referans veri
const lit = (v) =>
  v === null || v === undefined ? "null"
  : typeof v === "boolean" || typeof v === "number" ? String(v)
  : Array.isArray(v) ? `array[${v.map(lit).join(", ")}]::text[]`
  : `'${String(v).replace(/'/g, "''")}'`;
const rows = async (db, sql) => (await db.query(sql)).rows;

/** Referans tabloları migration'ların son hâline döndüren SQL (seed.sql bölüm 2). */
async function referenceSql(db) {
  const out = [];
  const sl = await rows(db, `select code, name, description, icon, sort_order, is_active from public.service_lines order by sort_order, code`);
  out.push(`-- hizmet alanları
insert into public.service_lines (code, name, description, icon, sort_order, is_active) values
${sl.map((r) => `  (${[r.code, r.name, r.description, r.icon, r.sort_order, r.is_active].map(lit).join(", ")})`).join(",\n")}
on conflict (code) do update set name = excluded.name, description = excluded.description, icon = excluded.icon,
  sort_order = excluded.sort_order, is_active = excluded.is_active;`);

  const roles = await rows(db, `select code, name, scope, description from public.roles where is_system order by code`);
  out.push(`-- sistem rolleri (id projeye göre değişir: rol kodu üzerinden eşlenir)
insert into public.roles (code, name, scope, description, is_system) values
${roles.map((r) => `  (${[r.code, r.name, r.scope, r.description].map(lit).join(", ")}, true)`).join(",\n")}
on conflict (code) do update set name = excluded.name, description = excluded.description;`);

  const rp = await rows(db, `select r.code as role, rp.permission_code as p from public.role_permissions rp join public.roles r on r.id = rp.role_id where r.is_system order by r.code, rp.permission_code`);
  out.push(`-- sistem rollerinin yetkileri (testler rol yetkilerini değiştirmiş olabilir)
delete from public.role_permissions rp using public.roles r where r.id = rp.role_id and r.is_system;
insert into public.role_permissions (role_id, permission_code)
select r.id, x.p from (values
${rp.map((x) => `  (${lit(x.role)}, ${lit(x.p)})`).join(",\n")}
) as x(role_code, p) join public.roles r on r.code = x.role_code;`);

  const dc = await rows(db, `select code, name, scope, permission_code, requires_period, sort_order, is_active from public.document_categories order by sort_order, code`);
  out.push(`-- belge türleri
insert into public.document_categories (code, name, scope, permission_code, requires_period, sort_order, is_active) values
${dc.map((r) => `  (${[r.code, r.name, r.scope, r.permission_code, r.requires_period, r.sort_order, r.is_active].map(lit).join(", ")})`).join(",\n")}
on conflict (code) do update set name = excluded.name, scope = excluded.scope, permission_code = excluded.permission_code,
  requires_period = excluded.requires_period, sort_order = excluded.sort_order, is_active = excluded.is_active;`);

  const am = await rows(db, `select code, name, description, enabled, implemented, sort_order from public.app_modules order by sort_order, code`);
  out.push(`-- müşteri modülleri (testler açıp kapatabilir; arayüzden eklenip silinemez)
insert into public.app_modules (code, name, description, enabled, implemented, sort_order) values
${am.map((r) => `  (${[r.code, r.name, r.description, r.enabled, r.implemented, r.sort_order].map(lit).join(", ")})`).join(",\n")}
on conflict (code) do update set name = excluded.name, description = excluded.description, enabled = excluded.enabled,
  implemented = excluded.implemented, sort_order = excluded.sort_order;`);

  const st = await rows(db, `select code, name, to_char(start_time, 'HH24:MI') as s, to_char(end_time, 'HH24:MI') as e, color, is_off, sort_order, is_active from public.shift_types order by sort_order, code`);
  out.push(`-- vardiya türleri
delete from public.shift_types where code not in (${st.map((x) => lit(x.code)).join(", ")});
insert into public.shift_types (code, name, start_time, end_time, color, is_off, sort_order, is_active) values
${st.map((r) => `  (${lit(r.code)}, ${lit(r.name)}, ${r.s ? `${lit(r.s)}::time` : "null"}, ${r.e ? `${lit(r.e)}::time` : "null"}, ${[r.color, r.is_off, r.sort_order, r.is_active].map(lit).join(", ")})`).join(",\n")}
on conflict (code) do update set name = excluded.name, start_time = excluded.start_time, end_time = excluded.end_time,
  color = excluded.color, is_off = excluded.is_off, sort_order = excluded.sort_order, is_active = excluded.is_active;`);

  const ph = await rows(db, `select to_char(day, 'YYYY-MM-DD') as day, name, half from public.public_holidays order by day`);
  out.push(`-- resmi tatiller (İzin Yönetimi > Resmi tatiller ekranından değiştirilebilir)
delete from public.public_holidays;
insert into public.public_holidays (day, name, half) values
${ph.map((r) => `  (${lit(r.day)}, ${lit(r.name)}, ${r.half})`).join(",\n")};`);
  return out.join("\n\n");
}

/** Referans tabloların karşılaştırılabilir görüntüsü (zaman damgaları hariç). */
async function referenceSnapshot(db) {
  return {
    service_lines: await rows(db, `select code, name, description, icon, sort_order, is_active from public.service_lines order by code`),
    permissions: await rows(db, `select code, module, description, sort_order, customer_grantable from public.permissions order by code`),
    roles: await rows(db, `select id, code, name, scope, description, is_system from public.roles where is_system order by code`),
    role_permissions: await rows(db, `select r.code, rp.permission_code from public.role_permissions rp join public.roles r on r.id = rp.role_id where r.is_system order by 1, 2`),
    document_categories: await rows(db, `select * from public.document_categories order by code`),
    app_modules: await rows(db, `select code, name, description, enabled, implemented, sort_order from public.app_modules order by code`),
    shift_types: await rows(db, `select * from public.shift_types order by code`),
    public_holidays: await rows(db, `select day, name, half from public.public_holidays order by day`),
    offer_settings: await rows(db, `select fee_per_person, vat_rate, validity_days, services, letterhead_path, letterhead_top_mm, letterhead_bottom_mm, profit_pct, cost_params from public.offer_settings`),
  };
}

// ------------------------------------------------------------------------------------------- yardımcılar
function sqlError(e, sql) {
  const pos = Number(e.position);
  if (!pos || !sql) return e.message;
  const before = sql.slice(0, pos);
  const line = before.split("\n").length;
  return `${e.message} (seed.sql satır ${line}: ${sql.split("\n")[line - 1]?.trim()})${e.where ? `\n      ${e.where}` : ""}`;
}

async function runSeed(db, sql) {
  await db.exec("begin");
  try {
    await db.exec(sql);
    await db.exec("commit");
  } catch (e) {
    await db.exec("rollback");
    throw new Error(sqlError(e, sql));
  }
}

const APP_TABLES = Object.keys(fx.counts);
async function tableCounts(db) {
  const out = {};
  for (const t of APP_TABLES) out[t] = (await rows(db, `select count(*)::int as n from public.${t}`))[0].n;
  return out;
}
async function tableIds(db) {
  const out = {};
  for (const t of APP_TABLES) {
    const hasId = (await rows(db, `select 1 from information_schema.columns where table_schema = 'public' and table_name = '${t}' and column_name = 'id'`)).length;
    if (hasId) out[t] = (await rows(db, `select id::text as id from public.${t} order by 1`)).map((r) => r.id);
  }
  return out;
}

// ------------------------------------------------------------------------------------------- akış
const t0 = Date.now();
const db = await createSupabaseLikeDb();
const migrated = await applyMigrations(db);
check(`${migrated} migration PGlite'ta uygulandı`, migrated > 0);

const ref = await referenceSql(db);
let seedSql = readFileSync(SEED_FILE, "utf8");
const bi = seedSql.indexOf(REF_BEGIN);
const ei = seedSql.indexOf(REF_END);
if (process.argv.includes("--write-reference")) {
  if (bi < 0 || ei < 0) throw new Error("seed.sql içinde REFERENCE işaretleri yok");
  seedSql = `${seedSql.slice(0, bi + REF_BEGIN.length)}\n${ref}\n${seedSql.slice(ei)}`;
  writeFileSync(SEED_FILE, seedSql);
  console.log("seed.sql referans bloğu yeniden yazıldı.");
}
const block = bi >= 0 && ei >= 0 ? seedSql.slice(seedSql.indexOf(REF_BEGIN) + REF_BEGIN.length, seedSql.indexOf(REF_END)).trim() : "";
check("seed.sql referans bloğu migration'ların son hâliyle aynı", block === ref.trim(),
  "Yeni migration referans veriyi değiştirmiş: node seed/verify-pglite.mjs --write-reference");

const snapBefore = await referenceSnapshot(db);

let counts1, ids1;
for (const run of [1, 2]) {
  try {
    await runSeed(db, seedSql);
    check(`seed.sql ${run}. çalıştırma hatasız`, true);
  } catch (e) {
    check(`seed.sql ${run}. çalıştırma hatasız`, false, e.message);
    process.exit(1);
  }
  const c = await tableCounts(db);
  const ids = await tableIds(db);
  if (run === 1) { counts1 = c; ids1 = ids; }
  else {
    check("idempotent: 2. çalıştırmada satır sayıları aynı", eq(c, counts1), JSON.stringify(Object.entries(c).filter(([k, v]) => counts1[k] !== v)));
    check("idempotent: 2. çalıştırmada kimlikler aynı", eq(ids, ids1));
  }
}

// tablo sayıları
const counts = await tableCounts(db);
const wrong = Object.entries(fx.counts).filter(([t, n]) => counts[t] !== n).map(([t, n]) => `${t}: beklenen ${n}, olan ${counts[t]}`);
check(`satır sayıları fixtures.counts ile aynı (${APP_TABLES.length} tablo)`, wrong.length === 0, wrong.join("; "));

// referans tablolar seed sonrası değişmedi
const snapAfter = await referenceSnapshot(db);
for (const k of Object.keys(snapBefore)) {
  check(`referans tablo korunuyor: ${k}`, eq(snapBefore[k], snapAfter[k]));
}

// Auth: hesaplar, parola, yasaklı hesap, kimlik kaydı
{
  const au = await rows(db, `select u.id::text, u.email, u.aud, u.role, u.email_confirmed_at is not null as confirmed, u.banned_until > now() as banned,
      u.encrypted_password = extensions.crypt('${fx.PASSWORD.replace(/'/g, "''")}', u.encrypted_password) as pw_ok,
      (select count(*)::int from auth.identities i where i.user_id = u.id and i.provider = 'email' and i.provider_id = u.id::text) as idents,
      u.confirmation_token = '' and u.recovery_token = '' and u.email_change_token_new = '' and u.email_change = '' as tokens_ok
    from auth.users u order by u.email`);
  const byId = Object.fromEntries(au.map((r) => [r.id, r]));
  const bad = [];
  for (const [k, u] of Object.entries(fx.users)) {
    const r = byId[u.id];
    if (!r) { bad.push(`${k}: auth.users satırı yok`); continue; }
    if (r.email !== u.email) bad.push(`${k}: e-posta ${r.email}`);
    if (!r.pw_ok) bad.push(`${k}: parola eşleşmiyor`);
    if (!r.confirmed || r.aud !== "authenticated" || r.role !== "authenticated") bad.push(`${k}: onay/aud/rol`);
    if (r.idents !== 1) bad.push(`${k}: identity ${r.idents}`);
    if (!r.tokens_ok) bad.push(`${k}: token sütunları boş metin değil`);
    if (Boolean(r.banned) !== Boolean(u.banned)) bad.push(`${k}: banned=${r.banned}`);
  }
  check(`auth.users + auth.identities: ${au.length} hesap, ortak parola, yasaklı hesap`, bad.length === 0 && au.length === Object.keys(fx.users).length, bad.join("; "));
}

// fixtures ↔ veritabanı adları
{
  const bad = [];
  const prof = Object.fromEntries((await rows(db, `select p.id::text, p.username::text, p.full_name, p.kind, p.is_active, p.must_change_password, p.personnel_id::text, p.organization_id::text, r.code as role
      from public.profiles p left join public.roles r on r.id = p.staff_role_id`)).map((r) => [r.id, r]));
  for (const [k, u] of Object.entries(fx.users)) {
    const p = prof[u.id];
    if (!p) { bad.push(`profil yok: ${k}`); continue; }
    if (p.username !== u.username || p.full_name !== u.fullName || p.kind !== u.kind || p.is_active !== u.active) bad.push(`profil alanı: ${k}`);
    if (u.kind === "staff" && p.role !== u.role) bad.push(`merkez rolü: ${k} ${p.role}`);
    if (u.kind === "personnel" && (p.personnel_id !== fx.personnel[u.personnel].id || p.must_change_password !== u.mustChangePassword)) bad.push(`personel hesabı: ${k}`);
    if (u.kind === "customer" && p.organization_id !== fx.organizations[u.org].id) bad.push(`firma: ${k}`);
  }
  const mem = await rows(db, `select m.user_id::text, m.project_id::text, r.code from public.project_members m join public.roles r on r.id = m.role_id`);
  for (const [k, u] of Object.entries(fx.users)) {
    if (u.kind !== "customer") continue;
    const mine = mem.filter((m) => m.user_id === u.id);
    if (!eq(mine.map((m) => m.project_id).sort(), u.projects.map((p) => fx.projects[p].id).sort())) bad.push(`üyelik projeleri: ${k}`);
    if (mine.some((m) => m.code !== u.role)) bad.push(`üyelik rolü: ${k}`);
  }
  const orgs = Object.fromEntries((await rows(db, `select id::text, name, status, tax_no, contact_name, logo_path from public.organizations`)).map((r) => [r.id, r]));
  for (const [k, o] of Object.entries(fx.organizations)) {
    const r = orgs[o.id];
    if (!r || r.name !== o.name || r.status !== o.status || r.tax_no !== o.taxNo || r.contact_name !== o.contactName || (r.logo_path ?? undefined) !== o.logoPath) bad.push(`firma: ${k}`);
  }
  const prj = Object.fromEntries((await rows(db, `select id::text, organization_id::text as org, code, name, service_line, status,
      end_date - (now() at time zone 'Europe/Istanbul')::date as end_days, start_date - (now() at time zone 'Europe/Istanbul')::date as start_days from public.projects`)).map((r) => [r.id, r]));
  for (const [k, p] of Object.entries(fx.projects)) {
    const r = prj[p.id];
    if (!r || r.name !== p.name || r.code !== p.code || r.status !== p.status || r.service_line !== p.serviceLine || r.org !== fx.organizations[p.org].id
      || r.end_days !== p.endDays || r.start_days !== p.startDays) bad.push(`proje: ${k}`);
  }
  const per = Object.fromEntries((await rows(db, `select p.id::text, p.employee_no, p.full_name, p.title, p.service_line, p.status, p.organization_id::text as org, p.meal_card_no,
      p.hire_date - (now() at time zone 'Europe/Istanbul')::date as hire_days,
      p.health_report_until - (now() at time zone 'Europe/Istanbul')::date as health_days,
      p.security_card_until - (now() at time zone 'Europe/Istanbul')::date as security_days,
      (select pr.id::text from public.personnel_assignments a join public.projects pr on pr.id = a.project_id where a.personnel_id = p.id and a.end_date is null) as active_project,
      (select a.start_date - (now() at time zone 'Europe/Istanbul')::date from public.personnel_assignments a where a.personnel_id = p.id and a.end_date is null) as active_start_days
    from public.personnel p`)).map((r) => [r.id, r]));
  for (const [k, p] of Object.entries(fx.personnel)) {
    const r = per[p.id];
    if (!r) { bad.push(`personel yok: ${k}`); continue; }
    const want = { no: p.no, name: p.fullName, title: p.title, sl: p.serviceLine, st: p.status, org: p.org ? fx.organizations[p.org].id : null, hire: p.hireDays,
      health: p.healthDays, sec: p.securityDays, meal: p.mealCardNo, proj: p.project ? fx.projects[p.project].id : null, fs: p.futureStartDays ?? null };
    const got = { no: r.employee_no, name: r.full_name, title: r.title, sl: r.service_line, st: r.status, org: r.org, hire: r.hire_days,
      health: r.health_days, sec: r.security_days, meal: r.meal_card_no, proj: r.active_project, fs: p.futureStartDays != null ? r.active_start_days : null };
    if (!eq(want, got)) bad.push(`personel ${k}: ${JSON.stringify(got)}`);
  }
  for (const [k, r] of Object.entries(fx.roles)) {
    if (!r.id) continue;
    const perms = (await rows(db, `select permission_code as p from public.role_permissions where role_id = '${r.id}' order by 1`)).map((x) => x.p);
    const row = (await rows(db, `select code, name, scope from public.roles where id = '${r.id}'`))[0];
    if (!row || row.code !== r.code || row.name !== r.name || row.scope !== r.scope || !eq(perms, [...r.permissions].sort())) bad.push(`rol: ${k}`);
  }
  const tasks = Object.fromEntries((await rows(db, `select id::text, title, status, personnel_id::text, project_id::text, assignee_id::text, finished_by_personnel_at is not null as fin,
      planned_date - (now() at time zone 'Europe/Istanbul')::date as pd, to_char(planned_time, 'HH24:MI') as pt, issue_note, finish_note,
      ((completed_at at time zone 'Europe/Istanbul')::date - (now() at time zone 'Europe/Istanbul')::date) as cd from public.work_tasks`)).map((r) => [r.id, r]));
  for (const [k, t] of Object.entries(fx.tasks)) {
    const r = tasks[t.id];
    const ok = r && r.title === t.title && r.status === t.status
      && (t.personnel ? r.personnel_id === fx.personnel[t.personnel].id && r.project_id === fx.projects[t.project].id : r.assignee_id === fx.users[t.assignee].id)
      && (t.plannedDays === undefined || r.pd === t.plannedDays) && (t.plannedTime === undefined || r.pt === t.plannedTime)
      && (t.issueNote === undefined || r.issue_note === t.issueNote) && (t.finishNote === undefined || r.finish_note === t.finishNote)
      && (t.finished === undefined || r.fin === t.finished) && (t.completedDays === undefined || r.cd === t.completedDays);
    if (!ok) bad.push(`görev ${k}: ${JSON.stringify(r)}`);
  }
  const offers = Object.fromEntries((await rows(db, `select id::text, offer_no, customer_name, status, with_comparison, total_people, monthly_base::float8 as mb, monthly_vat::float8 as mv,
      offer_total::float8 as ot, monthly_profit::float8 as mp, yearly_profit::float8 as yp, created_by is null as no_creator, decided_at is not null as decided from public.offers`)).map((r) => [r.id, r]));
  for (const [k, o] of Object.entries(fx.offers)) {
    const r = offers[o.id];
    const ok = r && r.offer_no === fx.offerNo(o.n) && r.customer_name === o.customer && r.status === o.status && r.with_comparison === o.withComparison
      && r.total_people === o.people && r.mb === o.monthlyBase && r.mv === o.monthlyVat && r.ot === o.offerTotal && r.mp === o.monthlyProfit && r.yp === o.yearlyProfit
      && r.no_creator === Boolean(o.createdByDeleted) && r.decided === ["accepted", "rejected"].includes(o.status);
    if (!ok) bad.push(`teklif ${k}: ${JSON.stringify(r)}`);
  }
  const lines = await rows(db, `select offer_id::text, sum(people)::int as people, sum(monthly_total)::float8 as total from public.offer_lines group by 1`);
  for (const [k, o] of Object.entries(fx.offers)) {
    const l = lines.find((x) => x.offer_id === o.id);
    if (!l || l.people !== o.people || l.total !== o.monthlyBase) bad.push(`teklif satırları ${k}`);
  }
  const seq = (await rows(db, `select nextval('public.offer_no_seq')::int as n`))[0].n;
  if (seq !== fx.NEXT_OFFER_SEQ) bad.push(`teklif sırası ${seq}`);
  await db.query(`select setval('public.offer_no_seq', ${fx.NEXT_OFFER_SEQ - 1}, true)`);
  const bal = await rows(db, `select o.id::text, coalesce(b.total_invoiced, 0)::float8 as inv, coalesce(b.total_collected, 0)::float8 as col, coalesce(b.balance, 0)::float8 as bal, coalesce(b.entry_count, 0) as n
      from public.organizations o left join public.firm_ledger_balances b on b.organization_id = o.id`);
  for (const [k, f] of Object.entries(fx.firmLedger)) {
    const r = bal.find((x) => x.id === fx.organizations[k].id);
    if (!r || r.inv !== f.invoiced || r.col !== f.collected || r.bal !== f.balance || r.n !== f.entries) bad.push(`cari ${k}: ${JSON.stringify(r)}`);
  }
  for (const [code, pt] of Object.entries(fx.patrol)) {
    const pid = fx.projects[code].id;
    const pin = (await rows(db, `select pin from public.patrol_pins where project_id = '${pid}'`))[0]?.pin;
    const pts = await rows(db, `select code, name, kind, is_active from public.patrol_points where project_id = '${pid}' order by sort_order`);
    const want = [{ code: pt.tourCode, kind: "tur", is_active: true }, ...pt.points.map((p) => ({ code: p.code, name: p.name, kind: "nokta", is_active: true }))];
    if (pt.inactivePoint) want.push({ ...pt.inactivePoint, kind: "nokta", is_active: false });
    if (pin !== pt.pin || pts.length !== want.length || want.some((w, i) => w.code !== pts[i].code || w.kind !== pts[i].kind || w.is_active !== pts[i].is_active || (w.name && w.name !== pts[i].name))) bad.push(`devriye ${code}`);
    for (const [kind, tid] of Object.entries(pt.tours)) {
      const t = (await rows(db, `select end_kind, ended_at is null as open from public.patrol_tours where id = '${tid}'`))[0];
      const want2 = { bitti: "bitti", zamanAsimi: "zaman_asimi", acik: null }[kind];
      if (!t || t.end_kind !== want2 || t.open !== (kind === "acik")) bad.push(`tur ${code}.${kind}`);
    }
  }
  for (const [k, f] of Object.entries(fx.formTemplates)) {
    const r = (await rows(db, `select title, is_active from public.form_templates where id = '${f.id}'`))[0];
    if (!r || r.title !== f.title || r.is_active !== f.active) bad.push(`form ${k}`);
  }
  for (const [k, t] of Object.entries(fx.threads)) {
    const r = (await rows(db, `select subject, status, project_id::text, (select count(*)::int from public.messages m where m.thread_id = t.id) as n from public.threads t where id = '${t.id}'`))[0];
    if (!r || r.subject !== t.subject || r.status !== t.status || r.project_id !== fx.projects[t.project].id || r.n !== t.messages) bad.push(`konu ${k}`);
  }
  for (const [k, c] of Object.entries(fx.contactMessages)) {
    const r = (await rows(db, `select full_name, topic, status from public.contact_messages where id = '${c.id}'`))[0];
    if (!r || r.full_name !== c.fullName || r.topic !== c.topic || r.status !== c.status) bad.push(`iletişim ${k}`);
  }
  for (const [k, r0] of Object.entries(fx.payroll.runs)) {
    const p = fx.period(r0.periodOffset);
    const r = (await rows(db, `select project_id::text, period_year, period_month, status from public.payroll_runs where id = '${r0.id}'`))[0];
    if (!r || r.project_id !== fx.projects[r0.project].id || r.period_year !== p.year || r.period_month !== p.month || r.status !== r0.status) bad.push(`bordro dönemi ${k}`);
  }
  for (const [k, l] of Object.entries(fx.payroll.lines)) {
    const r = (await rows(db, `select earnings_total::float8 as e, advance_total::float8 as a, net_paid::float8 as n, meal_card_paid::float8 as m, bank_paid::float8 as b from public.payroll_lines where id = '${l.id}'`))[0];
    if (!r || r.e !== l.earningsTotal || r.a !== l.advanceTotal || r.n !== l.netPaid || r.m !== l.mealCardPaid || r.b !== l.bankPaid) bad.push(`bordro satırı ${k}: ${JSON.stringify(r)}`);
  }
  check("fixtures.mjs ↔ veritabanı (kullanıcı, firma, proje, personel, rol, görev, teklif, cari, devriye, form, mesaj, bordro)", bad.length === 0, bad.join("\n      "));
}

// süre uyarıları (uygulamanın kuralı: ayrılan hariç, bitiş ≤ bugün + 6 ay)
{
  const today = fx.trToday();
  const [y, m, d] = today.split("-").map(Number);
  const limit = new Date(Date.UTC(y, m - 1 + 6, d)).toISOString().slice(0, 10);
  const r = await rows(db, `select p.id::text, k.kind from public.personnel p
      cross join lateral (values ('health_report', p.health_report_until), ('security_card', p.security_card_until)) as k(kind, until)
     where p.status <> 'terminated' and k.until is not null and k.until <= '${limit}' order by p.employee_no, k.kind`);
  const want = fx.expiryAlerts.all.map((a) => ({ id: fx.personnel[a.personnel].id, kind: a.kind }));
  check("süre uyarıları fixtures.expiryAlerts ile aynı", eq(r, want), JSON.stringify(r));
}

// ------------------------------------------------------------------------------------------- RLS
const userKeys = Object.keys(fx.visible);
for (const k of userKeys) {
  const u = fx.users[k];
  const got = await asUser(db, u.id, async (q) => {
    const out = {};
    for (const t of Object.keys(fx.visible[k])) {
      const col = t === "personnel" ? "id" : t === "personnel_personal" ? "personnel_id" : "*";
      out[t] = (await q.query(`select count(${col === "*" ? "*" : col})::int as n from public.${t}`)).rows[0].n;
    }
    return out;
  });
  check(`RLS ${u.username}: görünen satırlar ${JSON.stringify(fx.visible[k])}`, eq(got, fx.visible[k]), JSON.stringify(got));
}

// müşteri yalnızca kendi projelerini görür (kimlik düzeyinde)
{
  const got = await asUser(db, fx.users.musteri.id, async (q) => (await q.query(`select id::text from public.projects order by id`)).rows.map((r) => r.id));
  check("RLS test_musteri: yalnızca Alfa + Beta (kapalı Gama ve başka firma görünmez)", eq(got, [fx.projects.alfa.id, fx.projects.beta.id]), JSON.stringify(got));
  const docs = await asUser(db, fx.users.musteri.id, async (q) => (await q.query(`select count(*)::int as n, count(*) filter (where not customer_visible)::int as hidden from public.documents`)).rows[0]);
  check("RLS test_musteri: gizli belge görünmez", docs.hidden === 0 && docs.n > 0, JSON.stringify(docs));
  const firm = await asUser(db, fx.users.musteri.id, async (q) => (await q.query(`select distinct organization_id::text as o from public.firm_ledger_movements`)).rows.map((r) => r.o));
  check("RLS test_musteri: cari hareketlerde yalnızca kendi firması", eq(firm, [fx.organizations.anadolu.id]), JSON.stringify(firm));
}
// personel yalnızca kendi görevlerini görür
{
  const got = await asUser(db, fx.users.personel.id, async (q) => (await q.query(`select distinct personnel_id::text as p from public.work_tasks`)).rows.map((r) => r.p));
  check("RLS test_personel: yalnızca kendi görevleri", eq(got, [fx.personnel.ahmet.id]), JSON.stringify(got));
  const mine = await asUser(db, fx.users.personel.id, async (q) => {
    const ok = (await q.query(`select public.task_respond($1, 'accept') as r`, [fx.tasks.bekleyen.id])).rows[0].r;
    const otherErr = await failing(q, `select public.task_respond($1, 'accept')`, [fx.tasks.mehmetBekleyen.id]);
    return { ok, otherErr };
  });
  check("test_personel: kendi görevini kabul eder, başkasınınkini edemez", mine.ok === "accepted" && /bulunamadı/.test(mine.otherErr ?? ""), JSON.stringify(mine));
}
// kısıtlı merkez: yetkisi olmayanı yapamaz
{
  const r = await asUser(db, fx.users.kisitli.id, async (q) => {
    const upd = (await q.query(`update public.organizations set name = name || ' x' where id = $1`, [fx.organizations.anadolu.id])).affectedRows;
    const insErr = await failing(q, `insert into public.offers (customer_name, vat_rate, fee_per_person) values ('Deneme', 20, 1000)`);
    const perms = (await q.query(`select public.my_global_permissions() as p`)).rows[0].p;
    return { upd, insErr, perms };
  });
  const wantPerms = [...fx.roles.kisitli.permissions, "audit.read"].sort();
  check("test_kisitli: firma güncelleyemez, teklif ekleyemez", r.upd === 0 && /row-level security/.test(r.insErr ?? ""), JSON.stringify({ upd: r.upd, insErr: r.insErr }));
  check("test_kisitli: my_global_permissions = rol + kişiye özel audit.read", eq(r.perms, wantPerms), JSON.stringify(r.perms));
}
// dar müşteri: üyelik istisnası personnel.read'i kapatır
{
  const p = await asUser(db, fx.users.musteriDar.id, async (q) => (await q.query(`select public.my_project_permissions($1) as p`, [fx.projects.delta.id])).rows[0].p);
  check("test_musteri_dar: delta yetkileri = projects.read + messages.use (personnel.read engelli)", eq(p, ["messages.use", "projects.read"]), JSON.stringify(p));
  const err = await asUser(db, fx.users.musteri.id, (q) =>
    failing(q, `insert into public.firm_ledger_entries (organization_id, kind, entry_date, amount) values ($1, 'tahsilat', current_date, 1)`, [fx.organizations.anadolu.id]));
  check("test_musteri: cari kaydı ekleyemez (finance.manage yok)", /row-level security/.test(err ?? ""), String(err));
}
// pasif hesap
{
  const p = await asUser(db, fx.users.pasif.id, async (q) => (await q.query(`select public.my_permission_union() as p`)).rows[0].p);
  check("test_pasif: hiçbir yetkisi yok", eq(p, []), JSON.stringify(p));
}
// bildirim RPC
for (const [k, want] of Object.entries(fx.notificationRpc)) {
  const got = await asUser(db, fx.users[k].id, async (q) => (await q.query(`select public.my_notification_counts() as c`)).rows[0].c);
  check(`my_notification_counts ${fx.users[k].username} = ${JSON.stringify(want)}`, eq(got, want), JSON.stringify(got));
}
// cari ekstre RPC
{
  const got = await asUser(db, fx.users.musteri.id, async (q) => (await q.query(`select count(*)::int as n, (array_agg(balance::float8 order by entry_date desc))[1] as last from public.account_statement($1)`, [fx.projects.alfa.id])).rows[0]);
  check(`account_statement(alfa) = ${fx.projectLedger.alfa.rows} satır, bakiye ${fx.projectLedger.alfa.closing}`, got.n === fx.projectLedger.alfa.rows && got.last === fx.projectLedger.alfa.closing, JSON.stringify(got));
}

const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} denetim geçti (${((Date.now() - t0) / 1000).toFixed(1)} sn).`);
process.exit(failed ? 1 : 0);
