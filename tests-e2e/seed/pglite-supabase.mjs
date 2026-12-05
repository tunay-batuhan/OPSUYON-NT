// Bellek içi Postgres (PGlite) + Supabase taklidi: migration'lar ve seed.sql internet ve Docker olmadan denenir.
// Hiçbir gerçek veritabanına bağlanmaz. verify-pglite.mjs kullanır.
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { citext } from "@electric-sql/pglite/contrib/citext";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const REPO = path.resolve(HERE, "../..");
export const MIGRATIONS_DIR = path.join(REPO, "supabase/migrations");

/**
 * Supabase'in sağladıkları (yalnızca migration'ların ve seed'in dokunduğu kadarı):
 *  - roller: anon, authenticated, service_role (BYPASSRLS), authenticator
 *  - şemalar: extensions (pgcrypto, citext), auth, storage, cron
 *  - auth.users / auth.identities: seed'in yazdığı gerçek Supabase sütunları
 *  - auth.uid() / auth.jwt() / auth.role(): request.jwt.claim.sub ve request.jwt.claims GUC'larından
 *  - storage.buckets / storage.objects (RLS açık), cron.schedule (işlem yapmaz)
 *  - public şemasındaki Supabase varsayılan yetkileri
 */
const BOOTSTRAP = /* sql */ `
create role anon nologin noinherit;
create role authenticated nologin noinherit;
create role service_role nologin noinherit bypassrls;
create role authenticator noinherit;
grant anon, authenticated, service_role to authenticator;

create schema if not exists extensions;
grant usage on schema extensions to public;
create extension if not exists pgcrypto with schema extensions;

grant usage on schema public to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables    to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;

-- ---------- auth ----------
create schema auth;
grant usage on schema auth to anon, authenticated, service_role;

create table auth.users (
  instance_id                 uuid,
  id                          uuid primary key,
  aud                         varchar(255),
  role                        varchar(255),
  email                       varchar(255),
  encrypted_password          varchar(255),
  email_confirmed_at          timestamptz,
  invited_at                  timestamptz,
  confirmation_token          varchar(255),
  confirmation_sent_at        timestamptz,
  recovery_token              varchar(255),
  recovery_sent_at            timestamptz,
  email_change_token_new      varchar(255),
  email_change                varchar(255),
  email_change_sent_at        timestamptz,
  last_sign_in_at             timestamptz,
  raw_app_meta_data           jsonb,
  raw_user_meta_data          jsonb,
  is_super_admin              boolean,
  created_at                  timestamptz,
  updated_at                  timestamptz,
  phone                       text unique default null,
  phone_confirmed_at          timestamptz,
  phone_change                text default '',
  phone_change_token          varchar(255) default '',
  phone_change_sent_at        timestamptz,
  confirmed_at                timestamptz generated always as (least(email_confirmed_at, phone_confirmed_at)) stored,
  email_change_token_current  varchar(255) default '',
  email_change_confirm_status smallint default 0,
  banned_until                timestamptz,
  reauthentication_token      varchar(255) default '',
  reauthentication_sent_at    timestamptz,
  is_sso_user                 boolean not null default false,
  deleted_at                  timestamptz,
  is_anonymous                boolean not null default false
);

create table auth.identities (
  provider_id     text not null,
  user_id         uuid not null references auth.users (id) on delete cascade,
  identity_data   jsonb not null,
  provider        text not null,
  last_sign_in_at timestamptz,
  created_at      timestamptz,
  updated_at      timestamptz,
  email           text generated always as (lower(identity_data ->> 'email')) stored,
  id              uuid primary key default gen_random_uuid(),
  unique (provider_id, provider)
);

create or replace function auth.uid() returns uuid language sql stable as $$
  select coalesce(
    nullif(current_setting('request.jwt.claim.sub', true), ''),
    nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub'
  )::uuid
$$;
create or replace function auth.role() returns text language sql stable as $$
  select coalesce(
    nullif(current_setting('request.jwt.claim.role', true), ''),
    nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role'
  )::text
$$;
create or replace function auth.jwt() returns jsonb language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb
$$;
grant execute on all functions in schema auth to anon, authenticated, service_role;

-- ---------- storage ----------
create schema storage;
grant usage on schema storage to anon, authenticated, service_role;
create table storage.buckets (
  id                 text primary key,
  name               text not null unique,
  owner              uuid,
  public             boolean default false,
  file_size_limit    bigint,
  allowed_mime_types text[],
  created_at         timestamptz default now(),
  updated_at         timestamptz default now()
);
create table storage.objects (
  id         uuid primary key default gen_random_uuid(),
  bucket_id  text references storage.buckets (id),
  name       text,
  owner      uuid,
  metadata   jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  unique (bucket_id, name)
);
alter table storage.objects enable row level security;
alter table storage.buckets enable row level security;
grant select, insert, update, delete on storage.objects, storage.buckets to authenticated, service_role;

-- ---------- cron (pg_cron yok: migration'lar DO bloğunda hatayı yakalar; schedule yine de tanımlı) ----------
create schema cron;
create or replace function cron.schedule(job_name text, schedule text, command text)
returns bigint language sql as $$ select 0::bigint $$;
`;

export async function createSupabaseLikeDb() {
  const db = await PGlite.create({ extensions: { citext, pgcrypto } });
  await db.exec(BOOTSTRAP);
  return db;
}

export function migrationFiles() {
  return readdirSync(MIGRATIONS_DIR).filter((f) => f.endsWith(".sql")).sort();
}

export async function applyMigrations(db, { log = () => {} } = {}) {
  const files = migrationFiles();
  for (const f of files) {
    const sql = readFileSync(path.join(MIGRATIONS_DIR, f), "utf8");
    try {
      await db.exec(sql);
    } catch (e) {
      throw new Error(`Migration başarısız: ${f}\n${e.message}`);
    }
    log(f);
  }
  return files.length;
}

/** Bir kullanıcı gibi sorgu: role authenticated + JWT GUC'ları; işlem sonunda geri alınır. */
export async function asUser(db, userId, fn) {
  await db.exec("begin");
  try {
    await db.exec("set local role authenticated");
    const claims = JSON.stringify({ sub: userId, role: "authenticated" });
    await db.query(`select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true)`, [userId, claims]);
    return await fn(db);
  } finally {
    await db.exec("rollback");
  }
}
