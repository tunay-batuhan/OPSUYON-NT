-- Proje kullanıcısı (özel yetkiler) — 13 Aralık.
--
-- Personel kartından açılan "panel hesabı": müşteri (projede personnel.accounts yetkisi olan) ya da merkez, projedeki
-- bir personele panel girişi açar ve hangi bölümleri göreceğini tek tek seçer (Ziyaretçi Takip, İş Planlama, Devriye…).
-- Hesap kind = 'customer', projenin firmasına bağlı, yalnızca o projeye üye. Rolün kendisinin HİÇ yetkisi yoktur;
-- seçilen yetkiler member_permission_overrides'a (is_allowed = true) yazılır. Hiçbiri seçilmezse "sıfır yetkili" hesap.
-- Mevcut kurallar aynen geçerli: üye projeyle aynı firmada olmalı (validate_project_member), yalnızca müşteriye
-- verilebilen yetkiler verilebilir (guard_member_override).
-- Mevcut satırlar değişmez; yalnız ayrılma tetikleyicisi panel hesabını da kapatacak şekilde genişler. Sistem rolü: arayüzden silinmez, test seed'i de silmez.

insert into public.roles (code, name, scope, description, is_system) values
  ('customer_custom', 'Proje Kullanıcısı (özel yetkiler)', 'customer',
   'Personel kartından açılan panel hesabı; yetkileri kişiye özel seçilir. Rolün kendi yetkisi yoktur.', true)
on conflict (code) do nothing;

-- Ayrılan personelin panel hesabı da kapanır (personel hesabıyla birlikte). Tetikleyici aynı; yalnız gövde genişler.
create or replace function app.personnel_account_follow_status()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if new.status = 'terminated' and old.status is distinct from 'terminated' then
    update public.profiles set is_active = false where personnel_id = new.id and kind = 'personnel' and is_active;
    update public.profiles set is_active = false
      where kind = 'customer' and metadata->>'panel_personnel_id' = new.id::text and is_active;
  end if;
  return new;
end;
$$;
