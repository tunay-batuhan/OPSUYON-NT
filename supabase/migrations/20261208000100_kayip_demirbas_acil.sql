-- Müşteri istekleri (Kadir, 29 Kasım / 4 Aralık): yalnız web panelinde (telefon uygulaması bu modülleri göstermez).
--   · Personel kartı: "Ayrıldı" durumunda ayrılış tarihi elle girilir + ayrılış açıklaması
--   · Kayıp ve Buluntu: bulunan eşya, fotoğraf, bulunduğu yer, sahibi, teslim alan, teslim tutanağı (PDF)
--   · Demirbaş ve Varlık: zimmet (personel), konum, bakım tarihleri, kullanım ömrü
--   · Acil Durum ve Tahliye: acil durum / tahliye planı, tatbikat raporu… (Risk Analizi gibi belge listesi)
-- Yeni modüller müşteride KAPALI başlar (Merkez › Roller ve yetkiler › Müşteri modülleri'nden açılır); merkez her zaman görür.

-- ---------- personel: ayrılış açıklaması ----------
-- Açıklama kişisel bilgi gibi korunur: tablodan okunmaz (sütun izni yok), yalnız personnel_personal görünümünden ve
-- "personelin kişisel bilgilerini gör" yetkisiyle (müşterilere verilemez).
alter table public.personnel add column if not exists termination_note text check (char_length(termination_note) <= 500);

create or replace view public.personnel_personal
with (security_barrier = true) as
  select p.id as personnel_id, p.phone, p.email, p.birth_date, p.birth_place, p.hometown, p.address, p.marital_status,
         p.height_cm, p.weight_kg, p.pants_size, p.shirt_size, p.coat_size, p.shoe_size,
         p.emergency_phone, p.emergency_contact_name, p.notes, p.metadata, p.termination_note
    from public.personnel p
   where app.can_access_personnel(p.id, 'personnel.personal.read');
revoke all on public.personnel_personal from public, anon;
grant select on public.personnel_personal to authenticated;

-- ---------- izinler ----------
insert into public.permissions (code, module, description, sort_order, customer_grantable) values
  ('lostfound.read',   'kayip_buluntu', 'Kayıp ve buluntu eşya kayıtlarını görüntüle, teslim tutanağını indir', 110, true),
  ('lostfound.manage', 'kayip_buluntu', 'Bulunan eşya kaydı gir, düzenle, sahibine teslim et, sil',             111, true),
  ('assets.read',      'demirbas',      'Demirbaş ve varlıkları görüntüle (zimmet, konum, bakım, ömür)',        120, true),
  ('assets.manage',    'demirbas',      'Demirbaş ekle, düzenle, zimmetle, sil',                                121, true),
  ('emergency.read',   'belgeler',      'Acil durum ve tahliye belgelerini görüntüle ve indir',                  54,  true)
on conflict (code) do nothing;

insert into public.role_permissions (role_id, permission_code)
select r.id, p.code
  from (values
    ('manager',  'lostfound.read'), ('manager',  'lostfound.manage'), ('manager',  'assets.read'), ('manager',  'assets.manage'), ('manager',  'emergency.read'),
    ('operator', 'lostfound.read'), ('operator', 'lostfound.manage'), ('operator', 'assets.read'), ('operator', 'assets.manage'), ('operator', 'emergency.read'),
    ('customer_manager', 'lostfound.read'), ('customer_manager', 'lostfound.manage'), ('customer_manager', 'assets.read'), ('customer_manager', 'emergency.read'),
    ('customer_viewer',  'lostfound.read'), ('customer_viewer',  'assets.read'),      ('customer_viewer',  'emergency.read')
  ) as p(role_code, code)
  join public.roles r on r.code = p.role_code
on conflict do nothing;

insert into public.app_modules (code, name, description, enabled, implemented, sort_order) values
  ('kayip_buluntu', 'Kayıp ve Buluntu',      'Bulunan eşya: fotoğraf, bulunduğu yer, sahibi, teslim alan, teslim tutanağı (PDF)', false, true, 119),
  ('demirbas',      'Demirbaş ve Varlık',    'Demirbaş listesi: zimmet, konum, bakım tarihleri, kullanım ömrü',                    false, true, 121),
  ('acil_durum',    'Acil Durum ve Tahliye', 'Acil durum / tahliye planları ve tatbikat raporları (PDF)',                          false, true, 107)
on conflict (code) do nothing;

-- ---------- belge türü: acil durum ----------
insert into public.document_categories (code, name, scope, permission_code, requires_period, sort_order) values
  ('acil_durum', 'Acil Durum ve Tahliye Belgesi', 'project', 'emergency.read', false, 59)
on conflict (code) do nothing;

-- ---------- Kayıp ve Buluntu ----------
create table public.lost_items (
  id             uuid primary key default gen_random_uuid(),
  project_id     uuid not null references public.projects (id) on delete restrict,
  found_at       timestamptz not null default now(),
  item           text not null check (char_length(item) between 2 and 200),        -- eşyanın tanımı
  location       text not null check (char_length(location) between 1 and 200),    -- bulunduğu yer
  found_by       text check (char_length(found_by) <= 120),                         -- bulan kişi
  photo_path     text check (char_length(photo_path) <= 300),                       -- Storage (documents kovası)
  status         text not null default 'bekliyor' check (status in ('bekliyor', 'teslim_edildi', 'elden_cikarildi')),
  owner_name     text check (char_length(owner_name) <= 120),                       -- eşyanın sahibi
  receiver_name  text check (char_length(receiver_name) <= 120),                    -- teslim alan
  receiver_phone text check (char_length(receiver_phone) <= 30),
  delivered_at   timestamptz,
  delivered_by   text check (char_length(delivered_by) <= 120),                     -- teslim eden görevli
  note           text check (char_length(note) <= 500),
  created_by     uuid references public.profiles (id) on delete set null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint lost_items_delivered check (status <> 'teslim_edildi' or (receiver_name is not null and delivered_at is not null))
);
create index lost_items_project_time_idx on public.lost_items (project_id, found_at desc);
create trigger lost_items_updated_at before update on public.lost_items
  for each row execute function app.set_updated_at();

alter table public.lost_items enable row level security;
create policy lost_items_read on public.lost_items for select to authenticated
  using (app.has_project_permission(project_id, 'lostfound.read'));
create policy lost_items_insert on public.lost_items for insert to authenticated
  with check (app.has_project_permission(project_id, 'lostfound.manage'));
create policy lost_items_update on public.lost_items for update to authenticated
  using (app.has_project_permission(project_id, 'lostfound.manage'))
  with check (app.has_project_permission(project_id, 'lostfound.manage'));
create policy lost_items_delete on public.lost_items for delete to authenticated
  using (app.has_project_permission(project_id, 'lostfound.manage'));
create trigger audit_lost_items after insert or update or delete on public.lost_items
  for each row execute function app.audit_row();

-- ---------- Demirbaş ve Varlık ----------
create table public.assets (
  id                    uuid primary key default gen_random_uuid(),
  project_id            uuid not null references public.projects (id) on delete restrict,
  name                  text not null check (char_length(name) between 2 and 160),
  category              text not null default 'diger'
                          check (category in ('mobilya', 'bilgisayar', 'elektronik', 'cihaz', 'ekipman', 'arac', 'diger')),
  asset_code            text check (char_length(asset_code) <= 60),                 -- demirbaş / seri no
  location              text check (char_length(location) <= 160),
  personnel_id          uuid references public.personnel (id) on delete set null,   -- zimmetli personel
  assigned_at           date,
  purchase_date         date,
  useful_life_years     smallint check (useful_life_years between 1 and 50),
  last_maintenance_date date,
  next_maintenance_date date,
  status                text not null default 'kullanimda' check (status in ('kullanimda', 'depoda', 'arizali', 'hurda')),
  note                  text check (char_length(note) <= 500),
  created_by            uuid references public.profiles (id) on delete set null,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);
create index assets_project_idx on public.assets (project_id, name);
create index assets_personnel_idx on public.assets (personnel_id) where personnel_id is not null;
create trigger assets_updated_at before update on public.assets
  for each row execute function app.set_updated_at();

alter table public.assets enable row level security;
create policy assets_read on public.assets for select to authenticated
  using (app.has_project_permission(project_id, 'assets.read'));
create policy assets_insert on public.assets for insert to authenticated
  with check (app.has_project_permission(project_id, 'assets.manage'));
create policy assets_update on public.assets for update to authenticated
  using (app.has_project_permission(project_id, 'assets.manage'))
  with check (app.has_project_permission(project_id, 'assets.manage'));
create policy assets_delete on public.assets for delete to authenticated
  using (app.has_project_permission(project_id, 'assets.manage'));
create trigger audit_assets after insert or update or delete on public.assets
  for each row execute function app.audit_row();
