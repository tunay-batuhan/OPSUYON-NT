-- =====================================================================================================
-- OPSUYON TEST VERİTABANI KURULUMU
-- Yalnızca ESKİ projede (ssczvhaeeunszqzdffyz) SQL Editor'de bir kez çalıştırılır.
-- CANLI PROJEDE ÇALIŞTIRMAYIN: public şemasındaki her şeyi siler.
-- (Koruma: veritabanında iş planlama tablosu varsa ve bu kurulum daha önce yapılmamışsa durur.
--  Canlı projede bu tablo var, eski projede yok.)
--
-- Ne yapar: public ve app şemalarını boşaltır, testlerin migration ve test verisi yükleyebilmesi için
-- yalnızca service_role anahtarıyla çağrılabilen iki yardımcı fonksiyon açar. Tabloları kurmaz;
-- migration'ları test betiği (npm run db:push) bu fonksiyonlarla uygular.
-- =====================================================================================================

do $guard$
begin
  if to_regclass('public.work_tasks') is not null and to_regnamespace('e2e') is null then
    raise exception 'DURDURULDU: Bu veritabanı canlı veritabanına benziyor (work_tasks tablosu var, test kurulumu yok). Hiçbir şey silinmedi.';
  end if;
end
$guard$;

drop schema if exists app cascade;
drop schema if exists public cascade;
drop schema if exists e2e cascade;

create schema public;
grant usage on schema public to postgres, anon, authenticated, service_role;
grant all on schema public to postgres, service_role;
alter default privileges in schema public grant all on tables to postgres, anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to postgres, anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to postgres, anon, authenticated, service_role;

create schema e2e;
create table e2e.applied_migrations (
  name text primary key,
  applied_at timestamptz not null default now()
);

-- Komut çalıştırır (çok komutlu metin olabilir). Tek işlem: hata olursa hiçbir şey kalmaz.
create function public.e2e_exec(sql text) returns void
language plpgsql security definer set search_path = public, extensions
as $f$
begin
  execute sql;
end
$f$;

-- Sorgu sonucunu JSON dizi olarak döner (SELECT ya da RETURNING'li komut).
create function public.e2e_query(sql text) returns jsonb
language plpgsql security definer set search_path = public, extensions
as $f$
declare r jsonb;
begin
  execute format('with q as (%s) select coalesce(jsonb_agg(to_jsonb(q)), ''[]''::jsonb) from q', sql) into r;
  return r;
end
$f$;

revoke all on function public.e2e_exec(text) from public, anon, authenticated;
revoke all on function public.e2e_query(text) from public, anon, authenticated;
grant execute on function public.e2e_exec(text) to service_role;
grant execute on function public.e2e_query(text) to service_role;

notify pgrst, 'reload schema';

select 'Test veritabanı kurulumu tamam. Şimdi: cd tests-e2e && npm run db:push && npm run seed' as sonuc;
