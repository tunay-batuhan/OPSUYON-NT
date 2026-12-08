-- =====================================================================================================================
-- OPSUYON | E2E test verisi (seed)
--
-- YALNIZCA TEST VERİTABANI İÇİN. scripts/seed.mjs tek işlem (transaction) içinde çalıştırır; tekrar çalıştırmak
-- güvenlidir (önce tüm uygulama verisini siler, sonra aynı veriyi yeniden yazar).
--
-- Kimlikler ve adlar tests-e2e/lib/fixtures.mjs ile birebir aynıdır (testler oradan okur). Burada bir şey
-- değişirse fixtures.mjs de değişmeli; seed/verify-pglite.mjs uyuşmazlığı yakalar.
--
-- TARİH KURALI: tarihler sabit yazılmaz, seed'in çalıştığı güne göre yazılır (Türkiye saatiyle bugün):
--   pg_temp.d(n)       = bugün + n gün                      (date)
--   pg_temp.ts(n, 'SS:DD') = bugün + n gün, o saatte (TR)    (timestamptz)
--   pg_temp.ago(dk)    = şu andan dk dakika önce             (timestamptz)
--   pg_temp.tago(dk)   = ago(dk), ama bugün 00:01'den (TR) önceye düşmez (ve şimdiyi geçmez): "bugün, dk dakika önce"
--                        anlamındaki kayıtlar için. Seed 00:00–00:15 arasında koşunca açık tur dünkü güne düşüyordu.
--   pg_temp.mstart(k)  = bu aydan k ay sonraki ayın 1'i;  pg_temp.py(k) / pg_temp.pm(k) = o ayın yılı / ayı
-- Böylece "süresi 5 ay sonra doluyor", "31 gün önce tamamlandı", "son 7 günde yüklenen belge" gibi durumlar her gün
-- aynı kalır. Test, seed ile aynı gün koşmalı.
--
-- Bölümler: 0 yardımcılar · 1 silme · 2 referans veri · 3 hesaplar · 4 firma/proje/erişim · 5 personel ·
-- 6 belgeler/formlar · 7 puantaj/vardiya/izin · 8 finans · 9 mesajlar · 10 devriye · 11 ziyaretçi ·
-- 12 iş planlama · 13 bordro · 14 teklif · 15 iletişim/uyarı · 16 işlem geçmişi
-- =====================================================================================================================

-- ---------------------------------------------------------------------------------------------------------------- 0
create or replace function pg_temp.d(n int) returns date language sql stable as
  $$ select (now() at time zone 'Europe/Istanbul')::date + n $$;
create or replace function pg_temp.ts(n int, hm text) returns timestamptz language sql stable as
  $$ select (pg_temp.d(n) + hm::time) at time zone 'Europe/Istanbul' $$;
create or replace function pg_temp.ago(m int) returns timestamptz language sql stable as
  $$ select now() - make_interval(mins => m) $$;
create or replace function pg_temp.tago(m int) returns timestamptz language sql stable as
  $$ select least(now(), greatest(pg_temp.ago(m), pg_temp.ts(0, '00:01'))) $$;
create or replace function pg_temp.mstart(k int) returns date language sql stable as
  $$ select (date_trunc('month', pg_temp.d(0)) + make_interval(months => k))::date $$;
create or replace function pg_temp.py(k int) returns smallint language sql stable as
  $$ select extract(year from pg_temp.mstart(k))::smallint $$;
create or replace function pg_temp.pm(k int) returns smallint language sql stable as
  $$ select extract(month from pg_temp.mstart(k))::smallint $$;

-- ---------------------------------------------------------------------------------------------------------------- 1
-- Uygulama verisi silinir. Referans tablolar (service_lines, permissions, roles, role_permissions,
-- document_categories, app_modules, shift_types, public_holidays, offer_settings) bölüm 2'de migration'ların
-- son hâline geri getirilir.
truncate table
  public.audit_logs, public.contact_messages, public.expiry_alert_dismissals,
  public.work_task_events, public.work_task_files, public.work_tasks,
  public.visitor_logs, public.patrol_pin_failures, public.patrol_scans, public.patrol_tours, public.patrol_pins, public.patrol_points,
  public.payroll_lines, public.payroll_runs, public.payroll_templates, public.pay_advances, public.pay_rates,
  public.offer_lines, public.offers, public.offer_settings,
  public.firm_ledger_entries, public.ledger_entries, public.ledger_statements, public.payments, public.invoices, public.imports,
  public.thread_reads, public.messages, public.threads,
  public.leave_records, public.leave_balances, public.timesheets, public.shift_assignments,
  public.form_templates, public.documents,
  public.personnel_private, public.personnel_assignments, public.personnel,
  public.staff_permission_overrides, public.member_permission_overrides, public.project_members,
  public.profiles, public.projects, public.organizations
restart identity cascade;

-- arayüzden açılmış (sistem dışı) roller
delete from public.roles where not is_system;

-- test hesapları (Auth). Sabit 7 hesap silinmez, aşağıda güncellenir: açık oturumları reseed'den sonra da geçerli kalır
-- (testler girişi yeniden kullanır). Testlerin açtığı diğer hesaplar (cascade ile kimlik/oturumları) silinir.
delete from auth.users
 where email like '%@portal.opsuyon.com'
   and id not in (select ('10000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid from generate_series(1, 7) n);

-- ---------------------------------------------------------------------------------------------------------------- 2
-- REFERANS VERİ: migration'ların son hâli (seed/verify-pglite.mjs, seed sonrası bu tabloların taze migration
-- sonucuyla aynı olduğunu denetler; yeni bir migration bunları değiştirirse bu blok güncellenmeli).
-- @@REFERENCE BEGIN@@
-- hizmet alanları
insert into public.service_lines (code, name, description, icon, sort_order, is_active) values
  ('guvenlik', 'Güvenlik', 'Özel güvenlik personeli ve operasyon yönetimi', 'shield-check', 10, true),
  ('temizlik', 'Temizlik', 'Temizlik personeli ve operasyon yönetimi', 'sparkles', 20, true),
  ('kurumsal_tedarik', 'Kurumsal Tedarik', 'Kurumsal personel tedariği ve süreç takibi', 'briefcase', 30, false),
  ('danisma_tesis', 'Danışma', 'Danışma ve resepsiyon personeli yönetimi', 'concierge-bell', 40, true),
  ('tesis_yonetimi', 'Tesis Yönetimi', 'Tesis ve bina yönetimi hizmetleri', 'building-2', 45, true),
  ('teknik_personel', 'Teknik Personel', 'Teknik personel hizmetleri', 'wrench', 50, true)
on conflict (code) do update set name = excluded.name, description = excluded.description, icon = excluded.icon,
  sort_order = excluded.sort_order, is_active = excluded.is_active;

-- sistem rolleri (id projeye göre değişir: rol kodu üzerinden eşlenir)
insert into public.roles (code, name, scope, description, is_system) values
  ('accountant', 'Muhasebe', 'staff', 'Fatura, ödeme ve cari hesapları yönetir.', true),
  ('customer_finance', 'Firma Muhasebe', 'customer', 'Fatura, ödeme ve cari hesap görür.', true),
  ('customer_hr', 'Firma İK', 'customer', 'Personel, puantaj, izin, bordro ve evrak görür.', true),
  ('customer_manager', 'Firma Yöneticisi', 'customer', 'Firmanın projelerindeki tüm izinli bilgileri görür.', true),
  ('customer_viewer', 'Firma Görüntüleyici', 'customer', 'Temel proje ve personel bilgilerini görür.', true),
  ('manager', 'Merkez Yöneticisi', 'staff', 'Operasyonun tamamını yönetir; rol tanımı hariç.', true),
  ('operator', 'Operasyon Uzmanı', 'staff', 'Personel, puantaj, belge ve yazışmaları yönetir.', true),
  ('super_admin', 'Süper Yönetici', 'staff', 'Tüm yetkilere sahip; kontrolleri atlar.', true)
on conflict (code) do update set name = excluded.name, description = excluded.description;

-- sistem rollerinin yetkileri (testler rol yetkilerini değiştirmiş olabilir)
delete from public.role_permissions rp using public.roles r where r.id = rp.role_id and r.is_system;
insert into public.role_permissions (role_id, permission_code)
select r.id, x.p from (values
  ('accountant', 'documents.manage'),
  ('accountant', 'documents.read'),
  ('accountant', 'finance.manage'),
  ('accountant', 'invoices.read'),
  ('accountant', 'ledger.read'),
  ('accountant', 'messages.use'),
  ('accountant', 'offers.read'),
  ('accountant', 'organizations.read'),
  ('accountant', 'payments.read'),
  ('accountant', 'payroll.advances'),
  ('accountant', 'payroll.manage'),
  ('accountant', 'payroll.read'),
  ('accountant', 'payroll.run'),
  ('accountant', 'projects.read'),
  ('customer_finance', 'documents.read'),
  ('customer_finance', 'invoices.read'),
  ('customer_finance', 'ledger.read'),
  ('customer_finance', 'messages.use'),
  ('customer_finance', 'payments.read'),
  ('customer_finance', 'projects.read'),
  ('customer_hr', 'contracts.read'),
  ('customer_hr', 'defenses.read'),
  ('customer_hr', 'documents.read'),
  ('customer_hr', 'forms.read'),
  ('customer_hr', 'leaves.read'),
  ('customer_hr', 'messages.use'),
  ('customer_hr', 'payroll.advances'),
  ('customer_hr', 'payroll.read'),
  ('customer_hr', 'payroll.run'),
  ('customer_hr', 'personnel.accounts'),
  ('customer_hr', 'personnel.files.read'),
  ('customer_hr', 'personnel.read'),
  ('customer_hr', 'projects.read'),
  ('customer_hr', 'shifts.read'),
  ('customer_hr', 'tasks.assign'),
  ('customer_hr', 'tasks.read'),
  ('customer_hr', 'timesheets.read'),
  ('customer_hr', 'trainings.read'),
  ('customer_hr', 'uniform.read'),
  ('customer_hr', 'visitors.read'),
  ('customer_manager', 'assets.read'),
  ('customer_manager', 'contracts.read'),
  ('customer_manager', 'defenses.read'),
  ('customer_manager', 'documents.read'),
  ('customer_manager', 'emergency.read'),
  ('customer_manager', 'forms.read'),
  ('customer_manager', 'inspections.read'),
  ('customer_manager', 'invoices.read'),
  ('customer_manager', 'leaves.read'),
  ('customer_manager', 'ledger.read'),
  ('customer_manager', 'lostfound.manage'),
  ('customer_manager', 'lostfound.read'),
  ('customer_manager', 'messages.use'),
  ('customer_manager', 'patrol.read'),
  ('customer_manager', 'payments.read'),
  ('customer_manager', 'payroll.advances'),
  ('customer_manager', 'payroll.read'),
  ('customer_manager', 'payroll.run'),
  ('customer_manager', 'personnel.accounts'),
  ('customer_manager', 'personnel.files.read'),
  ('customer_manager', 'personnel.read'),
  ('customer_manager', 'projects.read'),
  ('customer_manager', 'risk.read'),
  ('customer_manager', 'shifts.read'),
  ('customer_manager', 'tasks.assign'),
  ('customer_manager', 'tasks.read'),
  ('customer_manager', 'timesheets.read'),
  ('customer_manager', 'trainings.read'),
  ('customer_manager', 'uniform.read'),
  ('customer_manager', 'visitors.read'),
  ('customer_manager', 'visitors.record'),
  ('customer_viewer', 'assets.read'),
  ('customer_viewer', 'emergency.read'),
  ('customer_viewer', 'leaves.read'),
  ('customer_viewer', 'lostfound.read'),
  ('customer_viewer', 'messages.use'),
  ('customer_viewer', 'personnel.read'),
  ('customer_viewer', 'projects.read'),
  ('customer_viewer', 'shifts.read'),
  ('customer_viewer', 'tasks.read'),
  ('customer_viewer', 'timesheets.read'),
  ('customer_viewer', 'visitors.read'),
  ('manager', 'assets.manage'),
  ('manager', 'assets.read'),
  ('manager', 'audit.read'),
  ('manager', 'contracts.read'),
  ('manager', 'defenses.read'),
  ('manager', 'documents.manage'),
  ('manager', 'documents.read'),
  ('manager', 'emergency.read'),
  ('manager', 'finance.manage'),
  ('manager', 'forms.read'),
  ('manager', 'imports.manage'),
  ('manager', 'inspections.read'),
  ('manager', 'invoices.read'),
  ('manager', 'leaves.manage'),
  ('manager', 'leaves.read'),
  ('manager', 'ledger.read'),
  ('manager', 'lostfound.manage'),
  ('manager', 'lostfound.read'),
  ('manager', 'messages.manage'),
  ('manager', 'messages.use'),
  ('manager', 'offers.manage'),
  ('manager', 'offers.read'),
  ('manager', 'organizations.manage'),
  ('manager', 'organizations.read'),
  ('manager', 'patrol.manage'),
  ('manager', 'patrol.read'),
  ('manager', 'payments.read'),
  ('manager', 'payroll.advances'),
  ('manager', 'payroll.manage'),
  ('manager', 'payroll.read'),
  ('manager', 'payroll.run'),
  ('manager', 'personnel.accounts'),
  ('manager', 'personnel.files.read'),
  ('manager', 'personnel.manage'),
  ('manager', 'personnel.personal.read'),
  ('manager', 'personnel.read'),
  ('manager', 'personnel.sensitive.read'),
  ('manager', 'projects.manage'),
  ('manager', 'projects.read'),
  ('manager', 'risk.read'),
  ('manager', 'shifts.manage'),
  ('manager', 'shifts.read'),
  ('manager', 'tasks.assign'),
  ('manager', 'tasks.read'),
  ('manager', 'timesheets.manage'),
  ('manager', 'timesheets.read'),
  ('manager', 'trainings.read'),
  ('manager', 'uniform.read'),
  ('manager', 'users.manage'),
  ('manager', 'users.read'),
  ('manager', 'visitors.read'),
  ('manager', 'visitors.record'),
  ('operator', 'assets.manage'),
  ('operator', 'assets.read'),
  ('operator', 'contracts.read'),
  ('operator', 'defenses.read'),
  ('operator', 'documents.manage'),
  ('operator', 'documents.read'),
  ('operator', 'emergency.read'),
  ('operator', 'forms.read'),
  ('operator', 'imports.manage'),
  ('operator', 'inspections.read'),
  ('operator', 'leaves.manage'),
  ('operator', 'leaves.read'),
  ('operator', 'lostfound.manage'),
  ('operator', 'lostfound.read'),
  ('operator', 'messages.manage'),
  ('operator', 'messages.use'),
  ('operator', 'organizations.read'),
  ('operator', 'patrol.manage'),
  ('operator', 'patrol.read'),
  ('operator', 'payroll.advances'),
  ('operator', 'payroll.read'),
  ('operator', 'payroll.run'),
  ('operator', 'personnel.accounts'),
  ('operator', 'personnel.files.read'),
  ('operator', 'personnel.manage'),
  ('operator', 'personnel.personal.read'),
  ('operator', 'personnel.read'),
  ('operator', 'personnel.sensitive.read'),
  ('operator', 'projects.read'),
  ('operator', 'risk.read'),
  ('operator', 'shifts.manage'),
  ('operator', 'shifts.read'),
  ('operator', 'tasks.assign'),
  ('operator', 'tasks.read'),
  ('operator', 'timesheets.manage'),
  ('operator', 'timesheets.read'),
  ('operator', 'trainings.read'),
  ('operator', 'uniform.read'),
  ('operator', 'users.read'),
  ('operator', 'visitors.read'),
  ('operator', 'visitors.record')
) as x(role_code, p) join public.roles r on r.code = x.role_code;

-- belge türleri
insert into public.document_categories (code, name, scope, permission_code, requires_period, sort_order, is_active) values
  ('sozlesme', 'Personel İş Sözleşmesi', 'personnel', 'contracts.read', false, 20, true),
  ('isg_evraklari', 'İSG Evrakları', 'personnel', 'personnel.files.read', false, 21, true),
  ('nufus_kimlik', 'Nüfus Cüzdanı / Güvenlik Kimliği', 'personnel', 'personnel.files.read', false, 22, true),
  ('ikametgah', 'İkametgah', 'personnel', 'personnel.files.read', false, 23, true),
  ('adli_sicil', 'Adli Sicil Kaydı', 'personnel', 'personnel.files.read', false, 24, true),
  ('saglik_raporu', 'Sağlık Raporu', 'personnel', 'personnel.files.read', false, 25, true),
  ('fazla_calisma_muvaffakat', 'Onam Formu: Fazla Çalışma Muvaffakatnamesi', 'personnel', 'personnel.files.read', false, 26, true),
  ('gece_calisma_muvaffakat', 'Onam Formu: Gece Çalışma Muvaffakatnamesi', 'personnel', 'personnel.files.read', false, 27, true),
  ('yillik_izin_muvaffakat', 'Onam Formu: Yıllık İzin Muvaffakatnamesi', 'personnel', 'personnel.files.read', false, 28, true),
  ('transfer_muvaffakat', 'Onam Formu: Transfer Muvaffakatnamesi', 'personnel', 'personnel.files.read', false, 29, true),
  ('bordro', 'Bordro (toplu)', 'project', 'payroll.read', true, 30, true),
  ('ozluk', 'Diğer Özlük Evrakları', 'personnel', 'personnel.files.read', false, 31, true),
  ('puantaj', 'Puantaj Dosyası (imzalı / Excel)', 'project', 'timesheets.read', true, 40, true),
  ('yillik_izin', 'İzin Evrakları', 'personnel', 'leaves.read', false, 50, true),
  ('kiyafet_ekipman', 'Kıyafet ve Ekipman Teslim Tutanağı', 'personnel', 'uniform.read', false, 52, true),
  ('savunma', 'Personel Savunması', 'personnel', 'defenses.read', false, 54, true),
  ('ihtar', 'Personel İhtarı', 'personnel', 'defenses.read', false, 55, true),
  ('denetim', 'Denetim Raporu', 'project', 'inspections.read', true, 56, true),
  ('egitim', 'Eğitim Belgesi', 'personnel', 'trainings.read', false, 57, true),
  ('risk_analizi', 'Risk Analizi Raporu', 'project', 'risk.read', false, 58, true),
  ('acil_durum', 'Acil Durum ve Tahliye Belgesi', 'project', 'emergency.read', false, 59, true),
  ('fatura', 'Fatura', 'project', 'invoices.read', true, 60, true),
  ('cari_ekstre', 'Cari Hesap Ekstresi (PDF)', 'project', 'ledger.read', true, 66, true),
  ('odeme', 'Ödeme / Dekont', 'project', 'payments.read', false, 70, false),
  ('diger', 'Diğer', 'project', 'documents.read', false, 99, true)
on conflict (code) do update set name = excluded.name, scope = excluded.scope, permission_code = excluded.permission_code,
  requires_period = excluded.requires_period, sort_order = excluded.sort_order, is_active = excluded.is_active;

-- müşteri modülleri (testler açıp kapatabilir; arayüzden eklenip silinemez)
insert into public.app_modules (code, name, description, enabled, implemented, sort_order) values
  ('personel_ozluk', 'Özlük Evrakları', 'Personel seçilince sırayla: iş sözleşmesi, İSG, kimlik, ikametgah, adli sicil, sağlık raporu, onam formları; PDF indir + Görüntüle', true, true, 20),
  ('personel_egitim', 'Eğitimler', 'Üst menüde ayrı sekme: personel seçilince katıldığı eğitimler; PDF indir + Görüntüle', true, true, 25),
  ('personel_bordro', 'Bordrolar', 'Üst menüde ayrı sekme (Personel altında değil); hizmet + ay + yıl filtresi, bordro altta görüntülenir', true, true, 30),
  ('personel_izin', 'Yıllık İzinler', 'Hak / kullanılan / kalan + personel izin formları', true, true, 40),
  ('formlar', 'Formlar', 'Form şablonları (izin talep, kıyafet teslim, savunma…); birkaç harfle arama, indirme', true, true, 45),
  ('personel_kiyafet', 'Kıyafet ve Ekipman', 'Teslim tutanakları (personel seçince)', true, true, 50),
  ('personel_savunma', 'Savunmalar ve İhtarlar', 'Üst menüde ayrı sekme; savunma tutanakları ve ihtarlar (personel seçince)', true, true, 60),
  ('puantaj', 'Puantaj', 'Hizmet + ay + yıl filtresi, PDF puantaj + indir', true, true, 70),
  ('denetimler', 'Denetimler', 'Tarih, gece/gündüz, denetim raporu PDF', true, true, 80),
  ('devriye', 'Devriye Sistemi (Demo)', 'Devriye turu: başlat/bitir QR''ı + proje PIN''i ile başlar, noktalar okutulur, bitirilir; atlanan noktalar raporlanır (kayıtlar 1 ay)', true, true, 85),
  ('cari_hesap', 'Cari Hesap', 'Son yüklenen cari ekstre (PDF)', true, true, 90),
  ('cari_faturalar', 'Faturalar (Cari Hesap altında)', 'Ay + yıl filtresi, fatura PDF', true, true, 100),
  ('risk_analizi', 'Risk Analizi Raporu', 'Menüde "Risk Analizi": merkezin yüklediği rapor satır satır listelenir, PDF indirilir', true, true, 105),
  ('acil_durum', 'Acil Durum ve Tahliye', 'Acil durum / tahliye planları ve tatbikat raporları (PDF)', false, true, 107),
  ('is_planlama', 'İş Planlama', 'Personele görev atama, personel onayı, tarih/saat, PDF', true, true, 115),
  ('ziyaretci', 'Ziyaretçi Takip', 'Ziyaretçi ve kargo defteri: giriş-çıkış, plaka, sakin onayı, teslimat, günlük rapor', true, true, 118),
  ('kayip_buluntu', 'Kayıp ve Buluntu', 'Bulunan eşya: fotoğraf, bulunduğu yer, sahibi, teslim alan, teslim tutanağı (PDF)', false, true, 119),
  ('demirbas', 'Demirbaş ve Varlık', 'Demirbaş listesi: zimmet, konum, bakım tarihleri, kullanım ömrü', false, true, 121),
  ('projeler', 'Projeler', 'Proje listesi ve proje sayfaları', false, true, 200),
  ('personel_sozlesme', 'Personel Sözleşmeleri (kalktı)', 'Kalktı: sözleşmeler artık Özlük Evrakları altında (1. sırada Personel İş Sözleşmesi)', false, true, 205),
  ('vardiya', 'Vardiya Planı (kaldırıldı)', 'Müşteri isteğiyle kaldırıldı; kod duruyor, menüde yok', false, true, 210),
  ('izin_yonetimi', 'İzin Yönetimi (kayıt ekranı)', 'İzin kayıtları ve evrak yükleme ekranı', false, true, 220),
  ('mesajlar', 'Mesajlar (menü)', 'Merkez ile yazışma menüsü (ana sayfada son mesajlar görünür)', false, true, 240),
  ('yaklasan_sozlesme', 'Yaklaşan Sözleşme (ana sayfa)', 'Müşteri ana sayfasındaki "Yaklaşan Sözleşme" kutusu ve bildirimi', false, true, 250),
  ('banka', 'Banka Entegrasyonu', 'Havale ile otomatik işlem (Faz 3)', false, false, 310),
  ('opsuyon_ai', 'Opsuyon AI (yardım asistanı)', 'Sağ altta açılan, portalın tüm ekranlarını ve işlevlerini bilen yardım asistanı. Yalnızca test aşaması için; canlıya çıkarken kapatın.', true, true, 400)
on conflict (code) do update set name = excluded.name, description = excluded.description, enabled = excluded.enabled,
  implemented = excluded.implemented, sort_order = excluded.sort_order;

-- vardiya türleri
delete from public.shift_types where code not in ('G', 'A', 'N', 'D', 'E', 'H', 'Y', 'R');
insert into public.shift_types (code, name, start_time, end_time, color, is_off, sort_order, is_active) values
  ('G', 'Gündüz (8 saat)', '08:00'::time, '16:00'::time, '#1f6fe5', false, 10, true),
  ('A', 'Akşam (8 saat)', '16:00'::time, '00:00'::time, '#f58a1f', false, 20, true),
  ('N', 'Gece (8 saat)', '00:00'::time, '08:00'::time, '#7c3aed', false, 30, true),
  ('D', 'Gündüz (12 saat)', '08:00'::time, '20:00'::time, '#0ea5e9', false, 40, true),
  ('E', 'Gece (12 saat)', '20:00'::time, '08:00'::time, '#4f46e5', false, 50, true),
  ('H', 'Haftalık izin', null, null, '#94a3b8', true, 60, true),
  ('Y', 'Yıllık izin', null, null, '#1fa255', true, 70, true),
  ('R', 'Raporlu', null, null, '#e11d48', true, 80, true)
on conflict (code) do update set name = excluded.name, start_time = excluded.start_time, end_time = excluded.end_time,
  color = excluded.color, is_off = excluded.is_off, sort_order = excluded.sort_order, is_active = excluded.is_active;

-- resmi tatiller (İzin Yönetimi > Resmi tatiller ekranından değiştirilebilir)
delete from public.public_holidays;
insert into public.public_holidays (day, name, half) values
  ('2025-01-01', 'Yılbaşı', false),
  ('2025-03-29', 'Ramazan Bayramı arifesi (öğleden sonra)', true),
  ('2025-03-30', 'Ramazan Bayramı 1. gün', false),
  ('2025-03-31', 'Ramazan Bayramı 2. gün', false),
  ('2025-04-01', 'Ramazan Bayramı 3. gün', false),
  ('2025-04-23', 'Ulusal Egemenlik ve Çocuk Bayramı', false),
  ('2025-05-01', 'Emek ve Dayanışma Günü', false),
  ('2025-05-19', 'Atatürk''ü Anma, Gençlik ve Spor Bayramı', false),
  ('2025-06-05', 'Kurban Bayramı arifesi (öğleden sonra)', true),
  ('2025-06-06', 'Kurban Bayramı 1. gün', false),
  ('2025-06-07', 'Kurban Bayramı 2. gün', false),
  ('2025-06-08', 'Kurban Bayramı 3. gün', false),
  ('2025-06-09', 'Kurban Bayramı 4. gün', false),
  ('2025-07-15', 'Demokrasi ve Milli Birlik Günü', false),
  ('2025-08-30', 'Zafer Bayramı', false),
  ('2025-10-28', 'Cumhuriyet Bayramı arifesi (öğleden sonra)', true),
  ('2025-10-29', 'Cumhuriyet Bayramı', false),
  ('2026-01-01', 'Yılbaşı', false),
  ('2026-03-19', 'Ramazan Bayramı arifesi (öğleden sonra)', true),
  ('2026-03-20', 'Ramazan Bayramı 1. gün', false),
  ('2026-03-21', 'Ramazan Bayramı 2. gün', false),
  ('2026-03-22', 'Ramazan Bayramı 3. gün', false),
  ('2026-04-23', 'Ulusal Egemenlik ve Çocuk Bayramı', false),
  ('2026-05-01', 'Emek ve Dayanışma Günü', false),
  ('2026-05-19', 'Atatürk''ü Anma, Gençlik ve Spor Bayramı', false),
  ('2026-05-26', 'Kurban Bayramı arifesi (öğleden sonra)', true),
  ('2026-05-27', 'Kurban Bayramı 1. gün', false),
  ('2026-05-28', 'Kurban Bayramı 2. gün', false),
  ('2026-05-29', 'Kurban Bayramı 3. gün', false),
  ('2026-05-30', 'Kurban Bayramı 4. gün', false),
  ('2026-07-15', 'Demokrasi ve Milli Birlik Günü', false),
  ('2026-08-30', 'Zafer Bayramı', false),
  ('2026-10-28', 'Cumhuriyet Bayramı arifesi (öğleden sonra)', true),
  ('2026-10-29', 'Cumhuriyet Bayramı', false),
  ('2027-01-01', 'Yılbaşı', false),
  ('2027-03-08', 'Ramazan Bayramı arifesi (öğleden sonra)', true),
  ('2027-03-09', 'Ramazan Bayramı 1. gün', false),
  ('2027-03-10', 'Ramazan Bayramı 2. gün', false),
  ('2027-03-11', 'Ramazan Bayramı 3. gün', false),
  ('2027-04-23', 'Ulusal Egemenlik ve Çocuk Bayramı', false),
  ('2027-05-01', 'Emek ve Dayanışma Günü', false),
  ('2027-05-15', 'Kurban Bayramı arifesi (öğleden sonra)', true),
  ('2027-05-16', 'Kurban Bayramı 1. gün', false),
  ('2027-05-17', 'Kurban Bayramı 2. gün', false),
  ('2027-05-18', 'Kurban Bayramı 3. gün', false),
  ('2027-05-19', 'Atatürk''ü Anma, Gençlik ve Spor Bayramı', false),
  ('2027-07-15', 'Demokrasi ve Milli Birlik Günü', false),
  ('2027-08-30', 'Zafer Bayramı', false),
  ('2027-10-28', 'Cumhuriyet Bayramı arifesi (öğleden sonra)', true),
  ('2027-10-29', 'Cumhuriyet Bayramı', false),
  ('2028-01-01', 'Yılbaşı', false),
  ('2028-04-23', 'Ulusal Egemenlik ve Çocuk Bayramı', false),
  ('2028-05-01', 'Emek ve Dayanışma Günü', false),
  ('2028-05-19', 'Atatürk''ü Anma, Gençlik ve Spor Bayramı', false),
  ('2028-07-15', 'Demokrasi ve Milli Birlik Günü', false),
  ('2028-08-30', 'Zafer Bayramı', false),
  ('2028-10-28', 'Cumhuriyet Bayramı arifesi (öğleden sonra)', true),
  ('2028-10-29', 'Cumhuriyet Bayramı', false),
  ('2029-01-01', 'Yılbaşı', false),
  ('2029-04-23', 'Ulusal Egemenlik ve Çocuk Bayramı', false),
  ('2029-05-01', 'Emek ve Dayanışma Günü', false),
  ('2029-05-19', 'Atatürk''ü Anma, Gençlik ve Spor Bayramı', false),
  ('2029-07-15', 'Demokrasi ve Milli Birlik Günü', false),
  ('2029-08-30', 'Zafer Bayramı', false),
  ('2029-10-28', 'Cumhuriyet Bayramı arifesi (öğleden sonra)', true),
  ('2029-10-29', 'Cumhuriyet Bayramı', false),
  ('2030-01-01', 'Yılbaşı', false),
  ('2030-04-23', 'Ulusal Egemenlik ve Çocuk Bayramı', false),
  ('2030-05-01', 'Emek ve Dayanışma Günü', false),
  ('2030-05-19', 'Atatürk''ü Anma, Gençlik ve Spor Bayramı', false),
  ('2030-07-15', 'Demokrasi ve Milli Birlik Günü', false),
  ('2030-08-30', 'Zafer Bayramı', false),
  ('2030-10-28', 'Cumhuriyet Bayramı arifesi (öğleden sonra)', true),
  ('2030-10-29', 'Cumhuriyet Bayramı', false);
-- @@REFERENCE END@@

-- teklif varsayılanları (tek satır; sütun varsayılanları migration'ların son hâlidir)
insert into public.offer_settings (id) values (true) on conflict (id) do nothing;

-- ---------------------------------------------------------------------------------------------------------------- 3
-- Hesaplar: Supabase'in SQL ile kullanıcı açma kalıbı. Uygulama hesabı auth.admin.createUser(email_confirm: true,
-- user_metadata: {username, full_name}) ile açar; kısıtlanan hesabı Auth'ta da yasaklar (ban_duration 876000h).
with u(id, username, full_name, banned, created_days) as (values
  ('10000000-0000-4000-8000-000000000001'::uuid, 'test_admin',        'Deniz Kaplan', false, -400),
  ('10000000-0000-4000-8000-000000000002'::uuid, 'test_kisitli',      'Serkan Aksoy',  false, -200),
  ('10000000-0000-4000-8000-000000000003'::uuid, 'test_musteri',      'Murat Erdem',   false, -380),
  ('10000000-0000-4000-8000-000000000004'::uuid, 'test_musteri_dar',  'Derya Tan',     false, -190),
  ('10000000-0000-4000-8000-000000000005'::uuid, 'test_personel',     'Ahmet Yılmaz',  false, -60),
  ('10000000-0000-4000-8000-000000000006'::uuid, 'test_personel_ilk', 'Ayşe Demir',    false, -1),
  ('10000000-0000-4000-8000-000000000007'::uuid, 'test_pasif',        'Pınar Sezer',   true,  -300)
)
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, banned_until, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change,
  email_change_token_current, phone_change, phone_change_token, reauthentication_token
)
select '00000000-0000-0000-0000-000000000000'::uuid, u.id, 'authenticated', 'authenticated',
       u.username || '@portal.opsuyon.com',
       extensions.crypt('Test-1234!x', extensions.gen_salt('bf')),
       pg_temp.ts(u.created_days, '09:00'),
       '{"provider": "email", "providers": ["email"]}'::jsonb,
       jsonb_build_object('username', u.username, 'full_name', u.full_name, 'email_verified', true),
       case when u.banned then now() + interval '876000 hours' end,
       pg_temp.ts(u.created_days, '09:00'), pg_temp.ts(u.created_days, '09:00'),
       '', '', '', '', '', '', '', ''
  from u
on conflict (id) do update set
  email = excluded.email, encrypted_password = excluded.encrypted_password, email_confirmed_at = excluded.email_confirmed_at,
  raw_app_meta_data = excluded.raw_app_meta_data, raw_user_meta_data = excluded.raw_user_meta_data,
  banned_until = excluded.banned_until, created_at = excluded.created_at, updated_at = excluded.updated_at;

insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select u.id, u.id, u.id::text,
       jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true, 'phone_verified', false),
       'email', null, u.created_at, u.created_at
  from auth.users u
 where u.email like '%@portal.opsuyon.com'
on conflict do nothing;

-- ---------------------------------------------------------------------------------------------------------------- 4
insert into public.organizations (id, name, legal_name, tax_office, tax_no, address, phone, email, contact_name, status, notes, logo_path, created_at) values
  ('20000000-0000-4000-8000-000000000001', 'Anadolu Yapı A.Ş.', 'Anadolu Yapı ve Yatırım A.Ş.', 'Kozyatağı', '1234567890',
   'Ataşehir Bulvarı No: 12, Ataşehir / İstanbul', '0216 555 01 01', 'info@anadoluyapi.example', 'Murat Erdem', 'active',
   'İki projeli ana test firması.', 'organizations/logo/20000000-0000-4000-8000-000000000001-f0000000-0000-4000-8000-000000000001.png', pg_temp.ts(-420, '10:00')),
  ('20000000-0000-4000-8000-000000000002', 'Boğaziçi Tesis Yönetimi Ltd. Şti.', 'Boğaziçi Tesis Yönetimi Limited Şirketi', 'Beşiktaş', '2345678901',
   'Barbaros Bulvarı No: 45, Beşiktaş / İstanbul', '0212 555 02 02', 'iletisim@bogazicitesis.example', 'Derya Tan', 'active',
   null, null, pg_temp.ts(-620, '10:00')),
  ('20000000-0000-4000-8000-000000000003', 'Çamlıca Lojistik A.Ş.', 'Çamlıca Lojistik ve Depolama A.Ş.', 'Üsküdar', '3456789012',
   'Libadiye Caddesi No: 7, Üsküdar / İstanbul', '0216 555 03 03', 'muhasebe@camlicalojistik.example', 'Okan Şimşek', 'suspended',
   'Ödeme gecikmesi nedeniyle askıda.', null, pg_temp.ts(-150, '10:00')),
  ('20000000-0000-4000-8000-000000000004', 'Ege Danışmanlık Ltd. Şti.', 'Ege Danışmanlık Limited Şirketi', 'Konak', '4567890123',
   'Cumhuriyet Bulvarı No: 101, Konak / İzmir', '0232 555 04 04', 'info@egedanismanlik.example', 'İrem Güneş', 'archived',
   'Sözleşme sona erdi.', null, pg_temp.ts(-800, '10:00')),
  ('20000000-0000-4000-8000-000000000005', 'Fırat Enerji A.Ş.', 'Fırat Enerji Üretim A.Ş.', 'Çankaya', '5678901234',
   'Eskişehir Yolu No: 3, Çankaya / Ankara', '0312 555 05 05', 'bilgi@firatenerji.example', 'Cem Bulut', 'active',
   'Henüz projesi yok.', null, pg_temp.ts(-30, '10:00'));

insert into public.projects (id, organization_id, service_line, code, name, address, status, start_date, end_date, notes, created_at) values
  ('30000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', 'guvenlik', 'ANP-GVN', 'Anadolu Plaza Güvenlik',
   'Ataşehir Bulvarı No: 12, Ataşehir / İstanbul', 'active', pg_temp.d(-400), pg_temp.d(30), 'Sözleşme 30 gün içinde bitiyor.', pg_temp.ts(-400, '09:00')),
  ('30000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000001', 'temizlik', 'ANP-TMZ', 'Anadolu Plaza Temizlik',
   'Ataşehir Bulvarı No: 12, Ataşehir / İstanbul', 'active', pg_temp.d(-300), pg_temp.d(200), null, pg_temp.ts(-300, '09:00')),
  ('30000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000001', 'danisma_tesis', 'AND-DNS', 'Anadolu Depo Danışma',
   'Tuzla Organize Sanayi, Tuzla / İstanbul', 'closed', pg_temp.d(-500), pg_temp.d(-10), 'Sözleşmesi bitti.', pg_temp.ts(-500, '09:00')),
  ('30000000-0000-4000-8000-000000000004', '20000000-0000-4000-8000-000000000002', 'guvenlik', 'BGR-GVN', 'Boğaziçi Rezidans Güvenlik',
   'Barbaros Bulvarı No: 45, Beşiktaş / İstanbul', 'active', pg_temp.d(-200), pg_temp.d(61), null, pg_temp.ts(-200, '09:00')),
  ('30000000-0000-4000-8000-000000000005', '20000000-0000-4000-8000-000000000003', 'tesis_yonetimi', 'CML-TSY', 'Çamlıca Depo Tesis Yönetimi',
   'Libadiye Caddesi No: 7, Üsküdar / İstanbul', 'paused', pg_temp.d(-100), null, 'Firma askıda olduğu için durduruldu.', pg_temp.ts(-100, '09:00')),
  ('30000000-0000-4000-8000-000000000006', '20000000-0000-4000-8000-000000000002', 'kurumsal_tedarik', 'BGO-KTD', 'Boğaziçi Ofis Tedarik',
   'Levent Plaza, Beşiktaş / İstanbul', 'active', pg_temp.d(-600), null, 'Pasif hizmet alanında (Kurumsal Tedarik) eski proje.', pg_temp.ts(-600, '09:00'));

-- özel roller (rol yönetimi ekranından açılmış gibi)
insert into public.roles (id, code, name, scope, description, is_system) values
  ('42000000-0000-4000-8000-000000000001', 'test_kisitli_rol', 'Kısıtlı Merkez (Test)', 'staff', 'Yalnızca birkaç görüntüleme yetkisi.', false),
  ('42000000-0000-4000-8000-000000000002', 'test_musteri_dar_rol', 'Firma Dar (Test)', 'customer', 'Proje, personel ve mesaj; en dar müşteri rolü.', false);
insert into public.role_permissions (role_id, permission_code) values
  ('42000000-0000-4000-8000-000000000001', 'organizations.read'),
  ('42000000-0000-4000-8000-000000000001', 'personnel.read'),
  ('42000000-0000-4000-8000-000000000001', 'projects.read'),
  ('42000000-0000-4000-8000-000000000001', 'tasks.read'),
  ('42000000-0000-4000-8000-000000000002', 'messages.use'),
  ('42000000-0000-4000-8000-000000000002', 'personnel.read'),
  ('42000000-0000-4000-8000-000000000002', 'projects.read');

-- personel kartları (personel hesapları profillerden önce gerekir)
insert into public.personnel (
  id, employee_no, first_name, last_name, title, service_line, organization_id, phone, email, hire_date, termination_date, status,
  birth_date, birth_place, hometown, address, marital_status, height_cm, weight_kg, pants_size, shirt_size, coat_size, shoe_size,
  emergency_phone, emergency_contact_name, meal_card_no, health_report_until, security_card_until, notes, created_at
) values
  ('40000000-0000-4000-8000-000000000001', 'P-0001', 'Ahmet', 'Yılmaz', 'Güvenlik Görevlisi', 'guvenlik', '20000000-0000-4000-8000-000000000001',
   '0532 100 00 01', 'ahmet.yilmaz@example.com', pg_temp.d(-1160), null, 'active',
   (pg_temp.d(-100) - interval '30 years')::date, 'Kayseri', 'Kayseri', 'Barbaros Mah. Lale Sok. No: 5, Ataşehir / İstanbul', 'evli', 178, 80, '34', 'L', 'L', '43',
   '0532 200 00 01', 'Hatice Yılmaz', 'YK-1001', pg_temp.d(150), pg_temp.d(400), 'Personel hesabı var (test_personel).', pg_temp.ts(-1160, '09:00')),
  ('40000000-0000-4000-8000-000000000002', 'P-0002', 'Mehmet', 'Öztürk', 'Güvenlik Görevlisi', 'guvenlik', '20000000-0000-4000-8000-000000000001',
   '0532 100 00 02', null, pg_temp.d(-700), null, 'active',
   (pg_temp.d(-50) - interval '52 years')::date, 'Sivas', 'Sivas', 'Küçükbakkalköy Mah. No: 18, Ataşehir / İstanbul', 'evli', 172, 85, '36', 'XL', 'XL', '42',
   '0532 200 00 02', 'Emine Öztürk', 'YK-1002', pg_temp.d(0), pg_temp.d(-10), null, pg_temp.ts(-700, '09:00')),
  ('40000000-0000-4000-8000-000000000003', 'P-0003', 'Ayşe', 'Demir', 'Temizlik Personeli', 'temizlik', '20000000-0000-4000-8000-000000000001',
   '0532 100 00 03', null, pg_temp.d(-200), null, 'active',
   (pg_temp.d(-10) - interval '27 years')::date, 'Ordu', 'Ordu', 'İçerenköy Mah. No: 9, Ataşehir / İstanbul', 'bekar', 165, 58, '28', 'S', 'M', '38',
   '0532 200 00 03', 'Zehra Demir', null, null, null, 'Personel hesabı var, ilk girişte parola değiştirecek (test_personel_ilk).', pg_temp.ts(-200, '09:00')),
  ('40000000-0000-4000-8000-000000000004', 'P-0004', 'Fatma', 'Kaya', 'Temizlik Personeli', 'temizlik', '20000000-0000-4000-8000-000000000001',
   '0532 100 00 04', null, pg_temp.d(-900), null, 'active',
   (pg_temp.d(-200) - interval '41 years')::date, 'Trabzon', 'Trabzon', null, 'evli', null, null, null, null, null, null,
   null, null, 'YK-1004', pg_temp.d(215), null, null, pg_temp.ts(-900, '09:00')),
  ('40000000-0000-4000-8000-000000000005', 'P-0005', 'Hasan', 'Çelik', 'Güvenlik Görevlisi', 'guvenlik', '20000000-0000-4000-8000-000000000001',
   null, null, pg_temp.d(-1500), pg_temp.d(-60), 'terminated',
   null, null, null, null, null, null, null, null, null, null, null,
   null, null, null, pg_temp.d(-30), null, 'Ayrıldı.', pg_temp.ts(-1500, '09:00')),
  ('40000000-0000-4000-8000-000000000006', 'P-0006', 'Zeynep', 'Arslan', 'Danışma Görevlisi', 'danisma_tesis', '20000000-0000-4000-8000-000000000001',
   '0532 100 00 06', null, pg_temp.d(-20), null, 'active',
   null, null, null, null, null, null, null, null, null, null, null,
   null, null, null, null, null, 'Ataması 7 gün sonra başlıyor.', pg_temp.ts(-20, '09:00')),
  ('40000000-0000-4000-8000-000000000007', 'P-0007', 'Emre', 'Şahin', 'Teknisyen', 'teknik_personel', null,
   null, null, pg_temp.d(-50), null, 'passive',
   null, null, null, null, null, null, null, null, null, null, null,
   null, null, null, null, null, null, pg_temp.ts(-50, '09:00')),
  ('40000000-0000-4000-8000-000000000008', 'P-0008', 'Can', 'Aydın', 'Güvenlik Görevlisi', 'guvenlik', '20000000-0000-4000-8000-000000000002',
   '0532 100 00 08', null, pg_temp.d(-400), null, 'active',
   (pg_temp.d(-300) - interval '35 years')::date, 'İzmir', 'İzmir', null, 'bekar', null, null, null, null, null, null,
   null, null, null, null, null, null, pg_temp.ts(-400, '09:00')),
  ('40000000-0000-4000-8000-000000000009', 'P-0009', 'Elif', 'Koç', 'Güvenlik Amiri', 'guvenlik', '20000000-0000-4000-8000-000000000002',
   '0532 100 00 09', null, pg_temp.d(-800), null, 'active',
   (pg_temp.d(-30) - interval '38 years')::date, 'Bursa', 'Bursa', null, 'evli', null, null, null, null, null, null,
   null, null, null, pg_temp.d(100), null, null, pg_temp.ts(-800, '09:00')),
  ('40000000-0000-4000-8000-000000000010', 'P-0010', 'Burak', 'Yıldız', 'Tedarik Uzmanı', 'kurumsal_tedarik', '20000000-0000-4000-8000-000000000002',
   null, null, pg_temp.d(-600), null, 'active',
   null, null, null, null, null, null, null, null, null, null, null,
   null, null, null, null, null, null, pg_temp.ts(-600, '09:00')),
  ('40000000-0000-4000-8000-000000000011', 'P-0011', 'Selin', 'Polat', 'Tesis Teknisyeni', 'tesis_yonetimi', '20000000-0000-4000-8000-000000000003',
   null, null, pg_temp.d(-90), null, 'active',
   null, null, null, null, null, null, null, null, null, null, null,
   null, null, null, null, null, null, pg_temp.ts(-90, '09:00'));

insert into public.personnel_private (personnel_id, national_id, iban) values
  ('40000000-0000-4000-8000-000000000001', '10000000146', 'TR12 0001 0000 0000 0000 0000 01'),
  ('40000000-0000-4000-8000-000000000002', '20000000292', 'TR12 0001 0000 0000 0000 0000 02'),
  ('40000000-0000-4000-8000-000000000008', '30000000378', 'TR12 0001 0000 0000 0000 0000 08');

-- profiller: uygulamanın eklediği sütunlar (users.ts createAccount, personnel-accounts.ts createPersonnelAccount)
insert into public.profiles (id, username, full_name, kind, organization_id, staff_role_id, personnel_id, phone, is_active, must_change_password, last_login_at, created_at) values
  ('10000000-0000-4000-8000-000000000001', 'test_admin', 'Deniz Kaplan', 'staff', null,
   (select id from public.roles where code = 'super_admin'), null, '0532 000 00 01', true, false, pg_temp.ago(60), pg_temp.ts(-400, '09:00')),
  ('10000000-0000-4000-8000-000000000002', 'test_kisitli', 'Serkan Aksoy', 'staff', null,
   '42000000-0000-4000-8000-000000000001', null, null, true, false, pg_temp.ts(-2, '09:10'), pg_temp.ts(-200, '09:00')),
  ('10000000-0000-4000-8000-000000000003', 'test_musteri', 'Murat Erdem', 'customer', '20000000-0000-4000-8000-000000000001',
   null, null, '0532 000 00 03', true, false, pg_temp.ts(-1, '08:30'), pg_temp.ts(-380, '09:00')),
  ('10000000-0000-4000-8000-000000000004', 'test_musteri_dar', 'Derya Tan', 'customer', '20000000-0000-4000-8000-000000000002',
   null, null, null, true, false, pg_temp.ts(-10, '14:00'), pg_temp.ts(-190, '09:00')),
  ('10000000-0000-4000-8000-000000000005', 'test_personel', 'Ahmet Yılmaz', 'personnel', null,
   null, '40000000-0000-4000-8000-000000000001', null, true, false, pg_temp.ts(-1, '07:50'), pg_temp.ts(-60, '09:00')),
  ('10000000-0000-4000-8000-000000000006', 'test_personel_ilk', 'Ayşe Demir', 'personnel', null,
   null, '40000000-0000-4000-8000-000000000003', null, true, true, null, pg_temp.ts(-1, '09:00')),
  ('10000000-0000-4000-8000-000000000007', 'test_pasif', 'Pınar Sezer', 'customer', '20000000-0000-4000-8000-000000000001',
   null, null, null, false, false, pg_temp.ts(-90, '11:00'), pg_temp.ts(-300, '09:00'));

insert into public.project_members (id, project_id, user_id, role_id, created_at) values
  ('43000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000003',
   (select id from public.roles where code = 'customer_manager'), pg_temp.ts(-380, '09:05')),
  ('43000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000003',
   (select id from public.roles where code = 'customer_manager'), pg_temp.ts(-300, '09:05')),
  ('43000000-0000-4000-8000-000000000003', '30000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000004',
   '42000000-0000-4000-8000-000000000002', pg_temp.ts(-190, '09:05')),
  ('43000000-0000-4000-8000-000000000004', '30000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000007',
   (select id from public.roles where code = 'customer_viewer'), pg_temp.ts(-300, '09:05'));

-- dar müşteri: rolündeki personnel.read bu üyelikte engellenir
insert into public.member_permission_overrides (member_id, permission_code, is_allowed) values
  ('43000000-0000-4000-8000-000000000003', 'personnel.read', false);
-- kısıtlı merkez kullanıcısı: rolünde olmayan işlem geçmişi kişiye özel açılır
insert into public.staff_permission_overrides (user_id, permission_code, is_allowed) values
  ('10000000-0000-4000-8000-000000000002', 'audit.read', true);

-- ---------------------------------------------------------------------------------------------------------------- 5
-- atamalar: bir personelin en fazla 1 açık (end_date boş) ataması olur
insert into public.personnel_assignments (id, personnel_id, project_id, position, shift, start_date, end_date, created_at) values
  ('41000000-0000-4000-8000-000000000011', '40000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000003', 'Danışma Görevlisi', 'Gündüz', pg_temp.d(-700), pg_temp.d(-401), pg_temp.ts(-700, '09:00')),
  ('41000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', 'Güvenlik Görevlisi', 'Gündüz', pg_temp.d(-400), null, pg_temp.ts(-400, '09:00')),
  ('41000000-0000-4000-8000-000000000002', '40000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000001', 'Güvenlik Görevlisi', 'Gece', pg_temp.d(-380), null, pg_temp.ts(-380, '09:00')),
  ('41000000-0000-4000-8000-000000000003', '40000000-0000-4000-8000-000000000003', '30000000-0000-4000-8000-000000000002', 'Temizlik Personeli', 'Gündüz', pg_temp.d(-200), null, pg_temp.ts(-200, '09:00')),
  ('41000000-0000-4000-8000-000000000004', '40000000-0000-4000-8000-000000000004', '30000000-0000-4000-8000-000000000002', 'Temizlik Personeli', 'Gündüz', pg_temp.d(-300), null, pg_temp.ts(-300, '09:00')),
  ('41000000-0000-4000-8000-000000000005', '40000000-0000-4000-8000-000000000005', '30000000-0000-4000-8000-000000000001', 'Güvenlik Görevlisi', 'Gece', pg_temp.d(-1000), pg_temp.d(-60), pg_temp.ts(-1000, '09:00')),
  ('41000000-0000-4000-8000-000000000006', '40000000-0000-4000-8000-000000000006', '30000000-0000-4000-8000-000000000001', 'Danışma Görevlisi', 'Gündüz', pg_temp.d(7), null, pg_temp.ts(-20, '09:00')),
  ('41000000-0000-4000-8000-000000000007', '40000000-0000-4000-8000-000000000008', '30000000-0000-4000-8000-000000000004', 'Güvenlik Görevlisi', 'Gündüz', pg_temp.d(-200), null, pg_temp.ts(-200, '09:00')),
  ('41000000-0000-4000-8000-000000000008', '40000000-0000-4000-8000-000000000009', '30000000-0000-4000-8000-000000000004', 'Güvenlik Amiri', 'Gündüz', pg_temp.d(-200), null, pg_temp.ts(-200, '09:00')),
  ('41000000-0000-4000-8000-000000000009', '40000000-0000-4000-8000-000000000010', '30000000-0000-4000-8000-000000000006', 'Tedarik Uzmanı', null, pg_temp.d(-600), null, pg_temp.ts(-600, '09:00')),
  ('41000000-0000-4000-8000-000000000010', '40000000-0000-4000-8000-000000000011', '30000000-0000-4000-8000-000000000005', 'Tesis Teknisyeni', 'Gündüz', pg_temp.d(-90), null, pg_temp.ts(-90, '09:00'));

-- ---------------------------------------------------------------------------------------------------------------- 6
-- Belgeler. Yol: {project_id}/{kategori}/{belge_id}-{dosya}.{uzantı} (seed/files.mjs bu yollara yer tutucu yükler).
-- Ahmet Yılmaz: 10/10 zorunlu özlük evrakı (yeşil). Mehmet Öztürk: 3/10. Ayşe Demir: hiç yok (kırmızı).
-- Son 7 günde yüklenenler: 30 ve 40 (müşteri "yeni belge" bildirimi = 2). Gizli: 21 ve 32.
insert into public.documents (
  id, project_id, personnel_id, category_code, title, storage_path, file_name, mime_type, size_bytes,
  period_year, period_month, customer_visible, uploaded_by, metadata, created_at
)
select ('50000000-0000-4000-8000-' || lpad(x.n::text, 12, '0'))::uuid,
       x.project_id::uuid, x.personnel_id::uuid, x.cat, x.title,
       x.project_id || '/' || x.cat || '/50000000-0000-4000-8000-' || lpad(x.n::text, 12, '0') || '-' || x.stem || '.' || x.ext,
       x.stem || '.' || x.ext,
       case x.ext when 'pdf' then 'application/pdf' else 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' end,
       case x.ext when 'pdf' then 2048 else 6144 end,
       case when x.insp is not null then extract(year from pg_temp.d(x.insp))::smallint when x.pk is not null then pg_temp.py(x.pk) end,
       case when x.insp is not null then extract(month from pg_temp.d(x.insp))::smallint when x.pk is not null then pg_temp.pm(x.pk) end,
       x.visible, '10000000-0000-4000-8000-000000000001'::uuid,
       case when x.insp is not null
            then jsonb_build_object('inspection_date', to_char(pg_temp.d(x.insp), 'YYYY-MM-DD'), 'inspection_shift', x.shift)
            else '{}'::jsonb end,
       pg_temp.ts(x.created_days, '11:00') + make_interval(mins => x.n)
  from (values
    -- n, proje, personel, kategori, başlık, dosya, uzantı, dönem (ay farkı), denetim günü, vardiya, müşteri görür, yükleme günü
    (1,  '30000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', 'sozlesme',                 'Personel İş Sözleşmesi',            'is-sozlesmesi',           'pdf', null::int, null::int, null, true,  -20),
    (2,  '30000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', 'isg_evraklari',            'İSG Evrakları',                     'isg-evraklari',           'pdf', null, null, null, true,  -20),
    (3,  '30000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', 'nufus_kimlik',             'Nüfus Cüzdanı',                     'nufus-cuzdani',           'pdf', null, null, null, true,  -20),
    (4,  '30000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', 'ikametgah',                'İkametgah Belgesi',                 'ikametgah',               'pdf', null, null, null, true,  -20),
    (5,  '30000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', 'adli_sicil',               'Adli Sicil Kaydı',                  'adli-sicil',              'pdf', null, null, null, true,  -20),
    (6,  '30000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', 'saglik_raporu',            'Sağlık Raporu',                     'saglik-raporu',           'pdf', null, null, null, true,  -20),
    (7,  '30000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', 'fazla_calisma_muvaffakat', 'Fazla Çalışma Muvaffakatnamesi',    'fazla-calisma',           'pdf', null, null, null, true,  -20),
    (8,  '30000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', 'gece_calisma_muvaffakat',  'Gece Çalışma Muvaffakatnamesi',     'gece-calisma',            'pdf', null, null, null, true,  -20),
    (9,  '30000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', 'yillik_izin_muvaffakat',   'Yıllık İzin Muvaffakatnamesi',      'yillik-izin-muvaffakat',  'pdf', null, null, null, true,  -20),
    (10, '30000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', 'transfer_muvaffakat',      'Transfer Muvaffakatnamesi',         'transfer',                'pdf', null, null, null, true,  -20),
    (11, '30000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', 'egitim',                   'Temel Güvenlik Eğitimi',            'temel-guvenlik-egitimi',  'pdf', null, null, null, true,  -19),
    (12, '30000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', 'egitim',                   'İlk Yardım Eğitimi',                'ilk-yardim-egitimi',      'pdf', null, null, null, true,  -19),
    (13, '30000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', 'kiyafet_ekipman',          'Kıyafet ve Ekipman Teslim Tutanağı', 'kiyafet-teslim',         'pdf', null, null, null, true,  -19),
    (14, '30000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', 'savunma',                  'Geç Kalma Savunması',               'gec-kalma-savunmasi',     'pdf', null, null, null, true,  -18),
    (15, '30000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', 'ihtar',                    'Yazılı İhtar',                      'yazili-ihtar',            'pdf', null, null, null, true,  -18),
    (16, '30000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', 'yillik_izin',              'Yıllık İzin Formu',                 'yillik-izin-formu',       'pdf', null, null, null, true,  -13),
    (17, '30000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000002', 'sozlesme',                 'Personel İş Sözleşmesi',            'is-sozlesmesi',           'pdf', null, null, null, true,  -20),
    (18, '30000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000002', 'nufus_kimlik',             'Nüfus Cüzdanı',                     'nufus-cuzdani',           'pdf', null, null, null, true,  -20),
    (19, '30000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000002', 'saglik_raporu',            'Sağlık Raporu',                     'saglik-raporu',           'pdf', null, null, null, true,  -20),
    (20, '30000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000002', 'egitim',                   'Yangın Eğitimi',                    'yangin-egitimi',          'pdf', null, null, null, true,  -19),
    (21, '30000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000002', 'savunma',                  'Nöbet Terki Savunması',             'nobet-terki-savunmasi',   'pdf', null, null, null, false, -18),
    (22, '30000000-0000-4000-8000-000000000002', '40000000-0000-4000-8000-000000000004', 'sozlesme',                 'Personel İş Sözleşmesi',            'is-sozlesmesi',           'pdf', null, null, null, true,  -20),
    (23, '30000000-0000-4000-8000-000000000004', '40000000-0000-4000-8000-000000000008', 'sozlesme',                 'Personel İş Sözleşmesi',            'is-sozlesmesi',           'pdf', null, null, null, true,  -20),
    (24, '30000000-0000-4000-8000-000000000004', '40000000-0000-4000-8000-000000000008', 'egitim',                   'Temel Güvenlik Eğitimi',            'temel-guvenlik-egitimi',  'pdf', null, null, null, true,  -19),
    (25, '30000000-0000-4000-8000-000000000001', null, 'bordro',       'Güvenlik Bordrosu',           'bordro',                 'pdf',  -1,   null, null,     true,  -15),
    (26, '30000000-0000-4000-8000-000000000001', null, 'bordro',       'Güvenlik Bordrosu',           'bordro',                 'xlsx', -2,   null, null,     true,  -45),
    (27, '30000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', 'bordro', 'Ahmet Yılmaz Bordrosu', 'ahmet-yilmaz-bordro', 'pdf', -1, null, null, true, -15),
    (28, '30000000-0000-4000-8000-000000000001', null, 'puantaj',      'İmzalı Puantaj',              'puantaj',                'pdf',  -1,   null, null,     true,  -15),
    (29, '30000000-0000-4000-8000-000000000001', null, 'denetim',      'Gece Denetim Raporu',         'gece-denetim',           'pdf',  null, -9,   'gece',   true,  -9),
    (30, '30000000-0000-4000-8000-000000000001', null, 'denetim',      'Gündüz Denetim Raporu',       'gunduz-denetim',         'pdf',  null, -2,   'gunduz', true,  -2),
    (31, '30000000-0000-4000-8000-000000000001', null, 'risk_analizi', 'Yıllık Risk Analizi Raporu',  'risk-analizi',           'pdf',  null, null, null,     true,  -30),
    (32, '30000000-0000-4000-8000-000000000001', null, 'diger',        'İç Değerlendirme Notu',       'ic-degerlendirme',       'pdf',  null, null, null,     false, -12),
    (33, '30000000-0000-4000-8000-000000000001', null, 'cari_ekstre',  'Cari Hesap Ekstresi',         'cari-ekstre',            'pdf',  -1,   null, null,     true,  -14),
    (34, '30000000-0000-4000-8000-000000000001', null, 'fatura',       'Hizmet Faturası',             'fatura',                 'pdf',  -1,   null, null,     true,  -14),
    (35, '30000000-0000-4000-8000-000000000002', null, 'bordro',       'Temizlik Bordrosu',           'bordro',                 'pdf',  -1,   null, null,     true,  -15),
    (36, '30000000-0000-4000-8000-000000000002', null, 'denetim',      'Gündüz Denetim Raporu',       'gunduz-denetim',         'pdf',  null, -10,  'gunduz', true,  -10),
    (37, '30000000-0000-4000-8000-000000000004', null, 'bordro',       'Güvenlik Bordrosu',           'bordro',                 'pdf',  -1,   null, null,     true,  -15),
    (38, '30000000-0000-4000-8000-000000000004', null, 'risk_analizi', 'Yıllık Risk Analizi Raporu',  'risk-analizi',           'pdf',  null, null, null,     true,  -30),
    (39, '30000000-0000-4000-8000-000000000004', null, 'denetim',      'Gece Denetim Raporu',         'gece-denetim',           'pdf',  null, -4,   'gece',   true,  -4),
    (40, '30000000-0000-4000-8000-000000000001', null, 'diger',        'Hizmet Sözleşmesi',           'hizmet-sozlesmesi',      'pdf',  null, null, null,     true,  -2)
  ) as x(n, project_id, personnel_id, cat, title, stem, ext, pk, insp, shift, visible, created_days);

-- form şablonları (tüm müşterilere ortak). Yol: forms/{id}-{dosya}.pdf
insert into public.form_templates (id, title, description, storage_path, file_name, mime_type, size_bytes, sort_order, is_active, uploaded_by, created_at) values
  ('51000000-0000-4000-8000-000000000001', 'Yıllık İzin Talep Formu', 'Personelin yıllık izin talebi için doldurulur.',
   'forms/51000000-0000-4000-8000-000000000001-yillik-izin-talep-formu.pdf', 'yillik-izin-talep-formu.pdf', 'application/pdf', 2048, 10, true, '10000000-0000-4000-8000-000000000001', pg_temp.ts(-60, '10:00')),
  ('51000000-0000-4000-8000-000000000002', 'Kıyafet Teslim Formu', 'Kıyafet ve ekipman tesliminde imzalatılır.',
   'forms/51000000-0000-4000-8000-000000000002-kiyafet-teslim-formu.pdf', 'kiyafet-teslim-formu.pdf', 'application/pdf', 2048, 20, true, '10000000-0000-4000-8000-000000000001', pg_temp.ts(-59, '10:00')),
  ('51000000-0000-4000-8000-000000000003', 'Savunma Tutanağı Formu', null,
   'forms/51000000-0000-4000-8000-000000000003-savunma-tutanagi.pdf', 'savunma-tutanagi.pdf', 'application/pdf', 2048, 30, true, '10000000-0000-4000-8000-000000000001', pg_temp.ts(-58, '10:00')),
  ('51000000-0000-4000-8000-000000000004', 'Eski Personel Bilgi Formu', 'Kullanımdan kaldırıldı.',
   'forms/51000000-0000-4000-8000-000000000004-eski-personel-bilgi-formu.pdf', 'eski-personel-bilgi-formu.pdf', 'application/pdf', 2048, 40, false, '10000000-0000-4000-8000-000000000001', pg_temp.ts(-200, '10:00'));

-- ---------------------------------------------------------------------------------------------------------------- 7
-- puantaj: bu ay (pm(0)) ve geçen ay (pm(-1))
insert into public.timesheets (id, project_id, personnel_id, period_year, period_month, worked_days, leave_days, absence_days, overtime_hours, daily, note) values
  ('c2000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', pg_temp.py(0),  pg_temp.pm(0),  22, 0, 0, 6,  '{"1": "G", "2": "G", "3": "G"}', null),
  ('c2000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', pg_temp.py(-1), pg_temp.pm(-1), 26, 3, 0, 12, '{}', 'Yıllık izin 3 gün.'),
  ('c2000000-0000-4000-8000-000000000003', '30000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000002', pg_temp.py(0),  pg_temp.pm(0),  20, 1, 1, 0,  '{}', null),
  ('c2000000-0000-4000-8000-000000000004', '30000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000002', pg_temp.py(-1), pg_temp.pm(-1), 25, 1, 0, 4,  '{}', null),
  ('c2000000-0000-4000-8000-000000000005', '30000000-0000-4000-8000-000000000002', '40000000-0000-4000-8000-000000000003', pg_temp.py(0),  pg_temp.pm(0),  18, 1, 0, 0,  '{}', null),
  ('c2000000-0000-4000-8000-000000000006', '30000000-0000-4000-8000-000000000002', '40000000-0000-4000-8000-000000000004', pg_temp.py(0),  pg_temp.pm(0),  22, 0, 0, 2,  '{}', null),
  ('c2000000-0000-4000-8000-000000000007', '30000000-0000-4000-8000-000000000004', '40000000-0000-4000-8000-000000000008', pg_temp.py(-1), pg_temp.pm(-1), 26, 0, 0, 8,  '{}', null),
  ('c2000000-0000-4000-8000-000000000008', '30000000-0000-4000-8000-000000000004', '40000000-0000-4000-8000-000000000009', pg_temp.py(-1), pg_temp.pm(-1), 24, 2, 0, 0,  '{}', null);

-- vardiya planı: bugünden 7 gün (alfa: Ahmet + Mehmet), 3 gün (delta: Can)
insert into public.shift_assignments (project_id, personnel_id, work_date, shift_code)
select x.project_id::uuid, x.personnel_id::uuid, pg_temp.d(g.i), substr(x.codes, g.i + 1, 1)
  from (values
    ('30000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', 'GGAANHH'),
    ('30000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000002', 'NNHGGAA'),
    ('30000000-0000-4000-8000-000000000004', '40000000-0000-4000-8000-000000000008', 'DEH')
  ) as x(project_id, personnel_id, codes)
  cross join lateral generate_series(0, length(x.codes) - 1) as g(i);

-- yıllık izin bakiyeleri (bu yıl). metadata.manual = true: uygulamanın otomatik eşitlemesi bu satırları değiştirmez.
-- Mehmet Öztürk'ün bakiyesi eksi (kırmızı). Fatma Kaya'nın satırı yok (izin ekranı açılınca kıdemden hesaplanır).
insert into public.leave_balances (id, personnel_id, year, entitled_days, carried_days, used_days, metadata) values
  ('c1000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', pg_temp.py(0), 14, 2, 3,  '{"manual": true}'),
  ('c1000000-0000-4000-8000-000000000002', '40000000-0000-4000-8000-000000000002', pg_temp.py(0), 20, 0, 22, '{"manual": true}'),
  ('c1000000-0000-4000-8000-000000000003', '40000000-0000-4000-8000-000000000008', pg_temp.py(0), 14, 0, 4,  '{"manual": true}');

-- izin kayıtları: geçmiş / gelecek, yıllıktan düşen ve düşmeyen türler, 1 günlük ve çok günlük
insert into public.leave_records (id, personnel_id, project_id, leave_type, start_date, end_date, return_date, days, note, document_id, created_by, created_at) values
  ('c0000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', 'yillik',  pg_temp.d(-12), pg_temp.d(-10), pg_temp.d(-9), 3,  'Ailevi nedenler.', '50000000-0000-4000-8000-000000000016', '10000000-0000-4000-8000-000000000001', pg_temp.ts(-13, '10:00')),
  ('c0000000-0000-4000-8000-000000000002', '40000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', 'babalik', pg_temp.d(-40), pg_temp.d(-36), pg_temp.d(-35), 5, 'Doğum izni (babalık).', null, '10000000-0000-4000-8000-000000000001', pg_temp.ts(-41, '10:00')),
  ('c0000000-0000-4000-8000-000000000003', '40000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000001', 'raporlu', pg_temp.d(-5),  pg_temp.d(-5),  pg_temp.d(-4), 1,  'Sağlık raporu.', null, '10000000-0000-4000-8000-000000000001', pg_temp.ts(-5, '10:00')),
  ('c0000000-0000-4000-8000-000000000004', '40000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000001', 'yillik',  pg_temp.d(-80), pg_temp.d(-51), pg_temp.d(-50), 22, 'Yaz izni.', null, '10000000-0000-4000-8000-000000000001', pg_temp.ts(-81, '10:00')),
  ('c0000000-0000-4000-8000-000000000005', '40000000-0000-4000-8000-000000000003', '30000000-0000-4000-8000-000000000002', 'mazeret', pg_temp.d(-3),  pg_temp.d(-3),  pg_temp.d(-2), 1,  null, null, '10000000-0000-4000-8000-000000000001', pg_temp.ts(-3, '10:00')),
  ('c0000000-0000-4000-8000-000000000006', '40000000-0000-4000-8000-000000000004', '30000000-0000-4000-8000-000000000002', 'ucretsiz',pg_temp.d(-20), pg_temp.d(-16), pg_temp.d(-15), 5,  null, null, '10000000-0000-4000-8000-000000000001', pg_temp.ts(-21, '10:00')),
  ('c0000000-0000-4000-8000-000000000007', '40000000-0000-4000-8000-000000000008', '30000000-0000-4000-8000-000000000004', 'yillik',  pg_temp.d(10),  pg_temp.d(13),  pg_temp.d(14), 4,  'Planlanmış izin.', null, '10000000-0000-4000-8000-000000000001', pg_temp.ts(-2, '10:00'));

-- Excel içe aktarma geçmişi: tamamlandı / başarısız / işleniyor
insert into public.imports (id, project_id, kind, file_name, storage_path, status, total_rows, success_rows, error_rows, errors, created_by, created_at, completed_at) values
  ('b5000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', 'timesheet', 'puantaj.xlsx',
   '30000000-0000-4000-8000-000000000001/imports/b5000000-0000-4000-8000-000000000001-puantaj.xlsx', 'completed', 2, 2, 0, '[]',
   '10000000-0000-4000-8000-000000000001', pg_temp.ts(-10, '10:00'), pg_temp.ts(-10, '10:01')),
  ('b5000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000001', 'leave', 'izinler.xlsx',
   '30000000-0000-4000-8000-000000000001/imports/b5000000-0000-4000-8000-000000000002-izinler.xlsx', 'failed', 3, 0, 3,
   '[{"row": 2, "message": "Personel bulunamadı"}, {"row": 3, "message": "Tarih geçersiz"}, {"row": 4, "message": "Personel bulunamadı"}]',
   '10000000-0000-4000-8000-000000000001', pg_temp.ts(-6, '10:00'), pg_temp.ts(-6, '10:01')),
  ('b5000000-0000-4000-8000-000000000003', '30000000-0000-4000-8000-000000000001', 'personnel', 'personel-listesi.xlsx',
   '30000000-0000-4000-8000-000000000001/imports/b5000000-0000-4000-8000-000000000003-personel-listesi.xlsx', 'processing', null, null, null, '[]',
   '10000000-0000-4000-8000-000000000001', pg_temp.ts(-1, '10:00'), null);

-- ---------------------------------------------------------------------------------------------------------------- 8
-- Firma bazlı cari hesap (fatura / tahsilat). Bakiye = fatura − tahsilat.
--   Anadolu 15.000 − 12.000 = 3.000 (borçlu) · Boğaziçi 3.000 − 4.000 = −1.000 (alacaklı) · Çamlıca 2.500 − 2.500 = 0
--   (hesap kapalı) · Ege (arşiv) 1.500 · Fırat hareketsiz. İlk faturada dosya var (ledger/{firma}/…).
insert into public.firm_ledger_entries (id, organization_id, kind, entry_date, entry_time, description, amount, file_path, file_name, file_mime, file_size, created_by, created_at) values
  ('b2000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', 'fatura',   pg_temp.d(-32), '09:30', 'Ekim hizmeti', 10000,
   'ledger/20000000-0000-4000-8000-000000000001/f0000000-0000-4000-8000-000000000002-fatura.pdf', 'fatura.pdf', 'application/pdf', 2048,
   '10000000-0000-4000-8000-000000000001', pg_temp.ts(-32, '09:31')),
  ('b2000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000001', 'fatura',   pg_temp.d(-28), '10:00', 'Ek hizmet bedeli', 5000, null, null, null, null, '10000000-0000-4000-8000-000000000001', pg_temp.ts(-28, '10:01')),
  ('b2000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000001', 'tahsilat', pg_temp.d(-23), '15:45', 'Havale - Ekim ödemesi', 12000, null, null, null, null, '10000000-0000-4000-8000-000000000001', pg_temp.ts(-23, '15:46')),
  ('b2000000-0000-4000-8000-000000000004', '20000000-0000-4000-8000-000000000002', 'fatura',   pg_temp.d(-20), '11:00', 'Kasım hizmeti', 3000, null, null, null, null, '10000000-0000-4000-8000-000000000001', pg_temp.ts(-20, '11:01')),
  ('b2000000-0000-4000-8000-000000000005', '20000000-0000-4000-8000-000000000002', 'tahsilat', pg_temp.d(-18), '09:00', 'Avans tahsilatı', 4000, null, null, null, null, '10000000-0000-4000-8000-000000000001', pg_temp.ts(-18, '09:01')),
  ('b2000000-0000-4000-8000-000000000006', '20000000-0000-4000-8000-000000000003', 'fatura',   pg_temp.d(-40), '14:00', 'Depo hizmeti', 2500, null, null, null, null, '10000000-0000-4000-8000-000000000001', pg_temp.ts(-40, '14:01')),
  ('b2000000-0000-4000-8000-000000000007', '20000000-0000-4000-8000-000000000003', 'tahsilat', pg_temp.d(-35), '16:30', 'EFT', 2500, null, null, null, null, '10000000-0000-4000-8000-000000000001', pg_temp.ts(-35, '16:31')),
  ('b2000000-0000-4000-8000-000000000008', '20000000-0000-4000-8000-000000000004', 'fatura',   pg_temp.d(-60), '12:00', 'Danışmanlık bedeli', 1500, null, null, null, null, '10000000-0000-4000-8000-000000000001', pg_temp.ts(-60, '12:01'));

-- Proje bazlı Excel ekstresi (eski cari ekranı; account_statement RPC'si güncel ekstreyi döndürür)
insert into public.ledger_statements (id, project_id, file_name, storage_path, row_count, closing_balance, as_of_date, is_current, created_by, created_at) values
  ('b0000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', 'ekstre-onceki.xlsx',
   '30000000-0000-4000-8000-000000000001/imports/b0000000-0000-4000-8000-000000000001-ekstre-onceki.xlsx', 2, 8000, pg_temp.d(-60), false, '10000000-0000-4000-8000-000000000001', pg_temp.ts(-60, '10:00')),
  ('b0000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000001', 'ekstre-guncel.xlsx',
   '30000000-0000-4000-8000-000000000001/imports/b0000000-0000-4000-8000-000000000002-ekstre-guncel.xlsx', 4, 6500, pg_temp.d(-5), true, '10000000-0000-4000-8000-000000000001', pg_temp.ts(-5, '10:00')),
  ('b0000000-0000-4000-8000-000000000003', '30000000-0000-4000-8000-000000000004', 'ekstre.xlsx',
   '30000000-0000-4000-8000-000000000004/imports/b0000000-0000-4000-8000-000000000003-ekstre.xlsx', 2, -500, pg_temp.d(-7), true, '10000000-0000-4000-8000-000000000001', pg_temp.ts(-7, '10:00'));
insert into public.ledger_entries (id, statement_id, project_id, row_no, entry_date, ref_no, description, debit, credit, balance) values
  ('b1000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', 1, pg_temp.d(-90), 'FT-101', 'Hizmet faturası', 10000, 0, 10000),
  ('b1000000-0000-4000-8000-000000000002', 'b0000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', 2, pg_temp.d(-70), 'HV-11',  'Havale', 0, 2000, 8000),
  ('b1000000-0000-4000-8000-000000000003', 'b0000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000001', 1, pg_temp.d(-40), 'FT-102', 'Hizmet faturası', 12000, 0, 12000),
  ('b1000000-0000-4000-8000-000000000004', 'b0000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000001', 2, pg_temp.d(-30), 'HV-12',  'Havale', 0, 9000, 3000),
  ('b1000000-0000-4000-8000-000000000005', 'b0000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000001', 3, pg_temp.d(-15), 'FT-103', 'Hizmet faturası', 8000, 0, 11000),
  ('b1000000-0000-4000-8000-000000000006', 'b0000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000001', 4, pg_temp.d(-6),  'HV-13',  'Havale', 0, 4500, 6500),
  ('b1000000-0000-4000-8000-000000000007', 'b0000000-0000-4000-8000-000000000003', '30000000-0000-4000-8000-000000000004', 1, pg_temp.d(-20), 'FT-201', 'Hizmet faturası', 3000, 0, 3000),
  ('b1000000-0000-4000-8000-000000000008', 'b0000000-0000-4000-8000-000000000003', '30000000-0000-4000-8000-000000000004', 2, pg_temp.d(-10), 'HV-21',  'Havale', 0, 3500, -500);

-- eski proje bazlı fatura / ödeme tabloları (arayüz artık kullanmıyor; işlem geçmişi ve geriye uyum için)
insert into public.invoices (id, project_id, invoice_no, issue_date, due_date, period_year, period_month, subtotal, vat_rate, vat_amount, total, status, document_id, notes) values
  ('b3000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', 'ANP-001', pg_temp.mstart(0), pg_temp.mstart(0) + 30, pg_temp.py(-1), pg_temp.pm(-1), 50000, 20, 10000, 60000, 'issued', '50000000-0000-4000-8000-000000000034', 'Aylık güvenlik hizmeti'),
  ('b3000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000001', 'ANP-002', pg_temp.d(0), null, pg_temp.py(0), pg_temp.pm(0), 10000, 20, 2000, 12000, 'draft', null, 'Taslak');
insert into public.payments (id, project_id, invoice_id, paid_on, amount, method, reference, notes) values
  ('b4000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', 'b3000000-0000-4000-8000-000000000001', pg_temp.d(-3), 60000, 'havale', 'HV-2001', null);

-- ---------------------------------------------------------------------------------------------------------------- 9
insert into public.threads (id, project_id, subject, status, created_by, created_at) values
  ('70000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', 'Gece vardiyası personel değişikliği', 'open',   '10000000-0000-4000-8000-000000000003', pg_temp.ts(-3, '10:00')),
  ('70000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000002', 'Temizlik malzemesi talebi',          'closed', '10000000-0000-4000-8000-000000000003', pg_temp.ts(-15, '11:00')),
  ('70000000-0000-4000-8000-000000000003', '30000000-0000-4000-8000-000000000004', 'Ziyaretçi kayıt düzeni',             'open',   '10000000-0000-4000-8000-000000000004', pg_temp.ts(-5, '16:00'));
-- gönderen adı ve türü tetikleyiciyle profilden dolar; konunun son mesaj zamanı tetikleyiciyle güncellenir
insert into public.messages (id, thread_id, sender_id, body, created_at) values
  ('71000000-0000-4000-8000-000000000001', '70000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000003', 'Merhaba, gece vardiyasındaki personelin değişmesini rica ediyoruz.', pg_temp.ts(-3, '10:00')),
  ('71000000-0000-4000-8000-000000000002', '70000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'Talebinizi aldık, yarın yeni personel başlayacak.', pg_temp.ts(-3, '14:30')),
  ('71000000-0000-4000-8000-000000000003', '70000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000003', 'Teşekkürler, yeni personel hangi saatte gelecek?', pg_temp.ts(-1, '09:15')),
  ('71000000-0000-4000-8000-000000000004', '70000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000003', 'Temizlik malzemeleri azaldı, gönderebilir misiniz?', pg_temp.ts(-15, '11:00')),
  ('71000000-0000-4000-8000-000000000005', '70000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001', 'Malzemeler bugün gönderildi.', pg_temp.ts(-14, '09:00')),
  ('71000000-0000-4000-8000-000000000006', '70000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000004', 'Ziyaretçi defterinin dijital hâli ne zaman kullanılacak?', pg_temp.ts(-5, '16:00')),
  ('71000000-0000-4000-8000-000000000007', '70000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000001', 'Önümüzdeki hafta devreye alıyoruz.', pg_temp.ts(-2, '10:00'));
-- okunma: admin 1. konuyu müşterinin son mesajından önce okudu (1 okunmamış); müşteri 2. konuyu okumadı (1 okunmamış);
-- dar müşteri 3. konuyu okumadı (1 okunmamış)
insert into public.thread_reads (thread_id, user_id, last_read_at) values
  ('70000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', pg_temp.ts(-3, '14:31')),
  ('70000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001', pg_temp.ts(-14, '09:01')),
  ('70000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000001', pg_temp.ts(-2, '10:01')),
  ('70000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000003', pg_temp.ts(-1, '09:16'));

-- --------------------------------------------------------------------------------------------------------------- 10
-- Devriye: proje PIN'i, başlat/bitir etiketi (kind 'tur', önce eklenir: tetikleyici rastgele kodlu ikincisini açmasın), noktalar
insert into public.patrol_pins (project_id, pin) values
  ('30000000-0000-4000-8000-000000000001', '4826'),
  ('30000000-0000-4000-8000-000000000004', '7351');
insert into public.patrol_points (id, project_id, name, code, kind, sort_order, is_active, lat, lng, created_at) values
  ('80000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', 'Devriye başlat / bitir', 'DVR-ALFA-TUR', 'tur', -1, true, null, null, pg_temp.ts(-60, '10:00')),
  ('80000000-0000-4000-8000-000000000006', '30000000-0000-4000-8000-000000000004', 'Devriye başlat / bitir', 'DVR-BGR-TUR',  'tur', -1, true, null, null, pg_temp.ts(-60, '10:00'));
insert into public.patrol_points (id, project_id, name, code, kind, sort_order, is_active, lat, lng, created_at) values
  ('80000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000001', 'Ana giriş kapısı', 'DVR-ALFA-N01', 'nokta', 10, true,  40.992310, 29.124450, pg_temp.ts(-60, '10:01')),
  ('80000000-0000-4000-8000-000000000003', '30000000-0000-4000-8000-000000000001', 'B Blok otopark',   'DVR-ALFA-N02', 'nokta', 20, true,  40.992710, 29.125010, pg_temp.ts(-60, '10:02')),
  ('80000000-0000-4000-8000-000000000004', '30000000-0000-4000-8000-000000000001', 'Yangın merdiveni', 'DVR-ALFA-N03', 'nokta', 30, true,  null, null, pg_temp.ts(-60, '10:03')),
  ('80000000-0000-4000-8000-000000000005', '30000000-0000-4000-8000-000000000001', 'Eski kulübe',      'DVR-ALFA-N09', 'nokta', 90, false, null, null, pg_temp.ts(-60, '10:04')),
  ('80000000-0000-4000-8000-000000000007', '30000000-0000-4000-8000-000000000004', 'Site ana kapı',    'DVR-BGR-N01',  'nokta', 10, true,  41.043100, 29.006200, pg_temp.ts(-60, '10:05')),
  ('80000000-0000-4000-8000-000000000008', '30000000-0000-4000-8000-000000000004', 'Havuz arkası',     'DVR-BGR-N02',  'nokta', 20, true,  null, null, pg_temp.ts(-60, '10:06'));

-- turlar: bitti (3/3) · zaman aşımı (1/3, iki nokta atlandı) · açık (bugün, seed'den 15 dk önce başladı; tago) · delta bitti (2/2)
insert into public.patrol_tours (id, project_id, personnel_id, person_name, token_hash, started_at, last_scan_at, ended_at, end_kind, points_total, points_done, missed) values
  ('81000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', 'Ahmet Yılmaz',
   encode(sha256(convert_to('seed-tur-1', 'UTF8')), 'hex'), pg_temp.ts(-1, '22:00'), pg_temp.ts(-1, '22:40'), pg_temp.ts(-1, '22:40'), 'bitti', 3, 3, '[]'),
  ('81000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000002', 'Mehmet Öztürk',
   encode(sha256(convert_to('seed-tur-2', 'UTF8')), 'hex'), pg_temp.ts(-2, '23:00'), pg_temp.ts(-2, '23:15'), pg_temp.ts(-2, '23:15') + interval '1 hour', 'zaman_asimi', 3, 1,
   '["B Blok otopark", "Yangın merdiveni"]'),
  ('81000000-0000-4000-8000-000000000003', '30000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', 'Ahmet Yılmaz',
   encode(sha256(convert_to('seed-tur-3', 'UTF8')), 'hex'), pg_temp.tago(15), pg_temp.tago(5), null, null, 3, 1, '[]'),
  ('81000000-0000-4000-8000-000000000004', '30000000-0000-4000-8000-000000000004', '40000000-0000-4000-8000-000000000008', 'Can Aydın',
   encode(sha256(convert_to('seed-tur-4', 'UTF8')), 'hex'), pg_temp.ts(-1, '21:00'), pg_temp.ts(-1, '21:30'), pg_temp.ts(-1, '21:30'), 'bitti', 2, 2, '[]');
insert into public.patrol_scans (id, project_id, point_id, personnel_id, tour_id, scanned_at, lat, lng, accuracy_m, distance_m) values
  ('82000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', '80000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', '81000000-0000-4000-8000-000000000001', pg_temp.ts(-1, '22:00'), null, null, null, null),
  ('82000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000001', '80000000-0000-4000-8000-000000000002', '40000000-0000-4000-8000-000000000001', '81000000-0000-4000-8000-000000000001', pg_temp.ts(-1, '22:10'), 40.992320, 29.124460, 12, 1),
  ('82000000-0000-4000-8000-000000000003', '30000000-0000-4000-8000-000000000001', '80000000-0000-4000-8000-000000000003', '40000000-0000-4000-8000-000000000001', '81000000-0000-4000-8000-000000000001', pg_temp.ts(-1, '22:20'), 40.994000, 29.128000, 30, 288),
  ('82000000-0000-4000-8000-000000000004', '30000000-0000-4000-8000-000000000001', '80000000-0000-4000-8000-000000000004', '40000000-0000-4000-8000-000000000001', '81000000-0000-4000-8000-000000000001', pg_temp.ts(-1, '22:30'), null, null, null, null),
  ('82000000-0000-4000-8000-000000000005', '30000000-0000-4000-8000-000000000001', '80000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', '81000000-0000-4000-8000-000000000001', pg_temp.ts(-1, '22:40'), null, null, null, null),
  ('82000000-0000-4000-8000-000000000006', '30000000-0000-4000-8000-000000000001', '80000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000002', '81000000-0000-4000-8000-000000000002', pg_temp.ts(-2, '23:00'), null, null, null, null),
  ('82000000-0000-4000-8000-000000000007', '30000000-0000-4000-8000-000000000001', '80000000-0000-4000-8000-000000000002', '40000000-0000-4000-8000-000000000002', '81000000-0000-4000-8000-000000000002', pg_temp.ts(-2, '23:15'), null, null, null, null),
  ('82000000-0000-4000-8000-000000000008', '30000000-0000-4000-8000-000000000001', '80000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', '81000000-0000-4000-8000-000000000003', pg_temp.tago(15), null, null, null, null),
  ('82000000-0000-4000-8000-000000000009', '30000000-0000-4000-8000-000000000001', '80000000-0000-4000-8000-000000000003', '40000000-0000-4000-8000-000000000001', '81000000-0000-4000-8000-000000000003', pg_temp.tago(5), null, null, null, null),
  ('82000000-0000-4000-8000-000000000010', '30000000-0000-4000-8000-000000000004', '80000000-0000-4000-8000-000000000006', '40000000-0000-4000-8000-000000000008', '81000000-0000-4000-8000-000000000004', pg_temp.ts(-1, '21:00'), null, null, null, null),
  ('82000000-0000-4000-8000-000000000011', '30000000-0000-4000-8000-000000000004', '80000000-0000-4000-8000-000000000007', '40000000-0000-4000-8000-000000000008', '81000000-0000-4000-8000-000000000004', pg_temp.ts(-1, '21:10'), null, null, null, null),
  ('82000000-0000-4000-8000-000000000012', '30000000-0000-4000-8000-000000000004', '80000000-0000-4000-8000-000000000008', '40000000-0000-4000-8000-000000000008', '81000000-0000-4000-8000-000000000004', pg_temp.ts(-1, '21:20'), null, null, null, null),
  ('82000000-0000-4000-8000-000000000013', '30000000-0000-4000-8000-000000000004', '80000000-0000-4000-8000-000000000006', '40000000-0000-4000-8000-000000000008', '81000000-0000-4000-8000-000000000004', pg_temp.ts(-1, '21:30'), null, null, null, null);

-- --------------------------------------------------------------------------------------------------------------- 11
-- Ziyaretçi / kargo defteri (alfa 8, delta 2). İçeride: 1, 7, 8. Onay bekleyen: 2. Reddedilen: 3. Çıktı: 4.
-- Kargo bekleyen: 5, 10. Teslim edilen: 6. 7 ve 8 personel hesabının kendi kayıtları (10 dk / 31 dk önce; silme 30 dk içinde).
-- "Bugün" anlamındaki kayıtlar tago() kullanır (gece yarısından sonra seed'lenince düne düşmez). 8 (31 dk) bilerek ago():
-- 30 dk silme sınırını aşmış olması "bugün"den önemli; 00:00–00:31 arası seed'de dünün defterine düşer, testi (silme
-- düğmesi yok) yine geçer. 1, 5, 6 (20 sa / 1 gün / 3 gün önce) zaten gün sınırına bağlı olmayan geçmiş kayıtlar.
insert into public.visitor_logs (id, project_id, kind, full_name, phone, plate, destination, approval, courier, package_count, note, entered_at, exited_at, delivered_at, delivered_to, personnel_id, created_by) values
  ('83000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', 'ziyaretci', 'Okan Bayram', '0532 111 22 33', '34ABC123', 'A Blok Daire 12', 'onaylandi', null, 1, null,
   pg_temp.ago(20 * 60), null, null, null, null, '10000000-0000-4000-8000-000000000003'),
  ('83000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000001', 'ziyaretci', 'Gül Aksu', '0533 222 33 44', null, 'B Blok Daire 5', 'bekliyor', null, 1, 'Sakine ulaşılamadı.',
   pg_temp.tago(120), null, null, null, null, '10000000-0000-4000-8000-000000000003'),
  ('83000000-0000-4000-8000-000000000003', '30000000-0000-4000-8000-000000000001', 'ziyaretci', 'Tarık Er', null, '06XYZ789', 'Yönetim Ofisi', 'reddedildi', null, 1, 'Sakin onay vermedi.',
   pg_temp.tago(300), null, null, null, null, '10000000-0000-4000-8000-000000000003'),
  ('83000000-0000-4000-8000-000000000004', '30000000-0000-4000-8000-000000000001', 'ziyaretci', 'Nalan Ekin', '0535 444 55 66', null, 'C Blok Daire 8', 'onaylandi', null, 1, null,
   pg_temp.tago(240), pg_temp.tago(60), null, null, '40000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000005'),
  ('83000000-0000-4000-8000-000000000005', '30000000-0000-4000-8000-000000000001', 'kargo', null, null, null, 'A Blok Daire 3', null, 'Yurtiçi Kargo', 2, null,
   pg_temp.ago(24 * 60), null, null, null, '40000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000005'),
  ('83000000-0000-4000-8000-000000000006', '30000000-0000-4000-8000-000000000001', 'kargo', 'Kurye Ali', null, null, 'B Blok Daire 7', null, 'Aras Kargo', 1, null,
   pg_temp.ago(3 * 24 * 60), null, pg_temp.ago(2 * 24 * 60), 'Sevgi Uçar', '40000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000005'),
  ('83000000-0000-4000-8000-000000000007', '30000000-0000-4000-8000-000000000001', 'ziyaretci', 'Hakan Yurt', null, null, 'A Blok Daire 1', 'onaylandi', null, 1, null,
   pg_temp.tago(10), null, null, null, '40000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000005'),
  ('83000000-0000-4000-8000-000000000008', '30000000-0000-4000-8000-000000000001', 'ziyaretci', 'Seda Oral', null, '34DEF456', 'D Blok Daire 4', 'onaylandi', null, 1, null,
   pg_temp.ago(31), null, null, null, '40000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000005'),
  ('83000000-0000-4000-8000-000000000009', '30000000-0000-4000-8000-000000000004', 'ziyaretci', 'Levent Kara', null, null, 'Rezidans Lobi', 'onaylandi', null, 1, null,
   pg_temp.tago(180), pg_temp.tago(120), null, null, '40000000-0000-4000-8000-000000000008', null),
  ('83000000-0000-4000-8000-000000000010', '30000000-0000-4000-8000-000000000004', 'kargo', null, null, null, 'Daire 21', null, 'MNG Kargo', 1, null,
   pg_temp.tago(360), null, null, null, '40000000-0000-4000-8000-000000000008', null);

-- --------------------------------------------------------------------------------------------------------------- 12
-- İş Planlama. Tetikleyici eklemede yalnızca 'pending' / 'accepted' kabul eder; diğer durumlar güncellemeyle verilir,
-- zaman damgaları en sonda sabitlenir. Olay geçmişi tetikleyicinin yazdıkları silinip sabit sırayla yeniden yazılır.
insert into public.work_tasks (id, project_id, personnel_id, assignee_id, title, job, description, location, planned_date, planned_time, status, created_by, created_at) values
  ('60000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', null, 'Otopark kamera kontrolü', 'Güvenlik Görevlisi',
   'B Blok otopark kameralarının açısını ve kaydını kontrol edin.', 'B Blok otopark', pg_temp.d(1), '09:00', 'pending', '10000000-0000-4000-8000-000000000001', pg_temp.ts(-2, '10:00')),
  ('60000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', null, 'Yangın tüpü sayımı', 'Güvenlik Görevlisi',
   'Tüm katlardaki yangın tüplerini sayın, son kontrol tarihlerini yazın.', 'Tüm bloklar', null, null, 'pending', '10000000-0000-4000-8000-000000000001', pg_temp.ts(-2, '10:05')),
  ('60000000-0000-4000-8000-000000000003', '30000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', null, 'Bariyer arızası bildirimi', 'Güvenlik Görevlisi',
   'Giriş bariyerini test edin.', 'Ana giriş', pg_temp.d(0), '08:00', 'pending', '10000000-0000-4000-8000-000000000001', pg_temp.ts(-2, '10:10')),
  ('60000000-0000-4000-8000-000000000004', '30000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', null, 'Gece devriye rotası güncellemesi', 'Güvenlik Görevlisi',
   null, 'Site geneli', pg_temp.d(2), '14:00', 'accepted', '10000000-0000-4000-8000-000000000001', pg_temp.ts(-2, '10:15')),
  ('60000000-0000-4000-8000-000000000005', '30000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', null, 'Giriş kapısı ziyaretçi defteri düzeni', 'Güvenlik Görevlisi',
   'Defteri yenileyin ve eski defteri yönetime teslim edin.', 'Ana giriş', pg_temp.d(-1), '10:00', 'accepted', '10000000-0000-4000-8000-000000000001', pg_temp.ts(-4, '10:00')),
  ('60000000-0000-4000-8000-000000000006', '30000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', null, 'Acil durum tatbikatı', 'Güvenlik Görevlisi',
   null, 'Toplanma alanı', pg_temp.d(-3), '11:00', 'pending', '10000000-0000-4000-8000-000000000001', pg_temp.ts(-6, '10:00')),
  ('60000000-0000-4000-8000-000000000007', '30000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', null, 'Eski kartların iadesi', 'Güvenlik Görevlisi',
   null, 'Yönetim ofisi', pg_temp.d(-31), '10:00', 'pending', '10000000-0000-4000-8000-000000000001', pg_temp.ts(-35, '10:00')),
  ('60000000-0000-4000-8000-000000000008', '30000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', null, 'Asansör bakım refakati', 'Güvenlik Görevlisi',
   null, 'C Blok', pg_temp.d(4), '13:00', 'pending', '10000000-0000-4000-8000-000000000001', pg_temp.ts(-3, '10:00')),
  ('60000000-0000-4000-8000-000000000009', '30000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000002', null, 'Lobi güvenlik kontrolü', 'Güvenlik Görevlisi',
   null, 'Lobi', null, null, 'pending', '10000000-0000-4000-8000-000000000001', pg_temp.ts(-1, '10:00')),
  ('60000000-0000-4000-8000-000000000010', '30000000-0000-4000-8000-000000000002', '40000000-0000-4000-8000-000000000003', null, 'Ofis katı derin temizlik', 'Temizlik Personeli',
   '5. kat ofislerinin halı ve cam temizliği.', '5. kat', pg_temp.d(1), '08:30', 'pending', '10000000-0000-4000-8000-000000000003', pg_temp.ts(-1, '11:00')),
  ('60000000-0000-4000-8000-000000000011', '30000000-0000-4000-8000-000000000002', '40000000-0000-4000-8000-000000000004', null, 'Cam silme', 'Temizlik Personeli',
   null, 'Giriş katı', pg_temp.d(3), '10:00', 'accepted', '10000000-0000-4000-8000-000000000003', pg_temp.ts(-1, '11:05')),
  ('60000000-0000-4000-8000-000000000012', '30000000-0000-4000-8000-000000000004', '40000000-0000-4000-8000-000000000008', null, 'Site girişi nöbet devri', 'Güvenlik Görevlisi',
   null, 'Site girişi', null, null, 'pending', '10000000-0000-4000-8000-000000000001', pg_temp.ts(-1, '12:00')),
  ('60000000-0000-4000-8000-000000000013', null, null, '10000000-0000-4000-8000-000000000002', 'Aylık personel raporunu hazırla', null,
   'Tüm projelerin personel sayılarını özetleyin.', null, pg_temp.d(5), '17:00', 'pending', '10000000-0000-4000-8000-000000000001', pg_temp.ts(-1, '09:00')),
  ('60000000-0000-4000-8000-000000000014', null, null, '10000000-0000-4000-8000-000000000002', 'Firma ziyaret planı', null,
   null, null, null, null, 'pending', '10000000-0000-4000-8000-000000000001', pg_temp.ts(-3, '09:00')),
  ('60000000-0000-4000-8000-000000000015', null, null, '10000000-0000-4000-8000-000000000002', 'Sözleşme arşivini düzenle', null,
   null, null, null, null, 'pending', '10000000-0000-4000-8000-000000000001', pg_temp.ts(-6, '09:00'));

update public.work_tasks set status = 'issue', issue_note = 'Bariyer kumandası çalışmıyor, yedek kumanda yok.'
 where id = '60000000-0000-4000-8000-000000000003';
update public.work_tasks set status = 'accepted'
 where id in ('60000000-0000-4000-8000-000000000006', '60000000-0000-4000-8000-000000000007', '60000000-0000-4000-8000-000000000014', '60000000-0000-4000-8000-000000000015');
update public.work_tasks set finished_by_personnel_at = now(), finish_note = 'Defter yenilendi.'
 where id = '60000000-0000-4000-8000-000000000005';
update public.work_tasks set finished_by_personnel_at = now(), finish_note = 'Arşiv klasörlere ayrıldı.'
 where id = '60000000-0000-4000-8000-000000000015';
update public.work_tasks set finished_by_personnel_at = now()
 where id in ('60000000-0000-4000-8000-000000000006', '60000000-0000-4000-8000-000000000007');
update public.work_tasks set status = 'done', completed_by = '10000000-0000-4000-8000-000000000001'
 where id in ('60000000-0000-4000-8000-000000000006', '60000000-0000-4000-8000-000000000007', '60000000-0000-4000-8000-000000000015');
update public.work_tasks set status = 'cancelled'
 where id = '60000000-0000-4000-8000-000000000008';

-- zaman damgaları (durum değişmediği için tetikleyici dokunmaz)
update public.work_tasks t set
  accepted_at = x.accepted_at, issue_at = x.issue_at, finished_by_personnel_at = x.finished_at, completed_at = x.completed_at
  from (values
    ('60000000-0000-4000-8000-000000000003'::uuid, null::timestamptz, pg_temp.ts(-1, '07:45'), null::timestamptz, null::timestamptz),
    ('60000000-0000-4000-8000-000000000004', pg_temp.ts(-1, '08:00'), null, null, null),
    ('60000000-0000-4000-8000-000000000005', pg_temp.ts(-3, '09:00'), null, pg_temp.ts(-1, '18:00'), null),
    ('60000000-0000-4000-8000-000000000006', pg_temp.ts(-5, '09:00'), null, pg_temp.ts(-3, '15:00'), pg_temp.ts(-3, '16:00')),
    ('60000000-0000-4000-8000-000000000007', pg_temp.ts(-34, '09:00'), null, pg_temp.ts(-31, '15:00'), pg_temp.ts(-31, '16:00')),
    ('60000000-0000-4000-8000-000000000011', pg_temp.ts(-1, '11:05'), null, null, null),
    ('60000000-0000-4000-8000-000000000014', pg_temp.ts(-2, '10:00'), null, null, null),
    ('60000000-0000-4000-8000-000000000015', pg_temp.ts(-5, '10:00'), null, pg_temp.ts(-2, '12:00'), pg_temp.ts(-2, '15:00'))
  ) as x(id, accepted_at, issue_at, finished_at, completed_at)
 where t.id = x.id;

-- görev dosyaları. Yol: tasks/{task_id}/{dosya_id}-{ad}.{uzantı}
insert into public.work_task_files (id, task_id, stage, storage_path, file_name, mime_type, size_bytes, uploaded_by, created_at) values
  ('61000000-0000-4000-8000-000000000001', '60000000-0000-4000-8000-000000000001', 'assign',
   'tasks/60000000-0000-4000-8000-000000000001/61000000-0000-4000-8000-000000000001-kamera-plani.pdf', 'kamera-plani.pdf', 'application/pdf', 2048,
   '10000000-0000-4000-8000-000000000001', pg_temp.ts(-2, '10:01')),
  ('61000000-0000-4000-8000-000000000002', '60000000-0000-4000-8000-000000000003', 'issue',
   'tasks/60000000-0000-4000-8000-000000000003/61000000-0000-4000-8000-000000000002-bariyer.png', 'bariyer.png', 'image/png', 1024,
   '10000000-0000-4000-8000-000000000005', pg_temp.ts(-1, '07:46')),
  ('61000000-0000-4000-8000-000000000003', '60000000-0000-4000-8000-000000000005', 'finish',
   'tasks/60000000-0000-4000-8000-000000000005/61000000-0000-4000-8000-000000000003-defter.png', 'defter.png', 'image/png', 1024,
   '10000000-0000-4000-8000-000000000005', pg_temp.ts(-1, '18:01'));

truncate table public.work_task_events restart identity;
insert into public.work_task_events (task_id, actor_id, actor_name, kind, note, created_at)
select e.task_id, e.actor_id, p.full_name, e.kind, e.note, e.at
  from (
    select t.id as task_id, t.created_by as actor_id, 'created'::text as kind, t.title as note, t.created_at as at, 1 as ord from public.work_tasks t
    union all
    select t.id, coalesce(t.assignee_id, (select pr.id from public.profiles pr where pr.personnel_id = t.personnel_id)), 'accepted', null, t.accepted_at, 2
      from public.work_tasks t where t.accepted_at is not null and t.id <> '60000000-0000-4000-8000-000000000011'
    union all
    select t.id, (select pr.id from public.profiles pr where pr.personnel_id = t.personnel_id), 'issue', t.issue_note, t.issue_at, 3
      from public.work_tasks t where t.status = 'issue'
    union all
    select t.id, coalesce(t.assignee_id, (select pr.id from public.profiles pr where pr.personnel_id = t.personnel_id)), 'finished', t.finish_note, t.finished_by_personnel_at, 4
      from public.work_tasks t where t.finished_by_personnel_at is not null
    union all
    select t.id, t.completed_by, 'completed', null, t.completed_at, 5 from public.work_tasks t where t.status = 'done'
    union all
    select t.id, '10000000-0000-4000-8000-000000000001'::uuid, 'cancelled', null, t.created_at + interval '1 day', 6
      from public.work_tasks t where t.status = 'cancelled'
    union all
    select f.task_id, f.uploaded_by, 'file', f.file_name, f.created_at, 7 from public.work_task_files f
  ) e
  left join public.profiles p on p.id = e.actor_id
 order by e.at, e.task_id, e.ord;

-- --------------------------------------------------------------------------------------------------------------- 13
-- Bordro (maaş hesaplama ekranları uygulamada kapalı: PAYROLL_CALC_ENABLED = false; tablolar API ve ileri kullanım için)
insert into public.pay_rates (personnel_id, net_salary, transport_monthly, overtime_monthly, meal_monthly, extra_monthly, extra_label, updated_by) values
  ('40000000-0000-4000-8000-000000000001', 30000, 2000, 3000, 1500, 0,    null,           '10000000-0000-4000-8000-000000000001'),
  ('40000000-0000-4000-8000-000000000002', 32000, 2000, 0,    1500, 1000, 'Emekli farkı', '10000000-0000-4000-8000-000000000001'),
  ('40000000-0000-4000-8000-000000000003', 28000, 1500, 0,    1500, 0,    null,           '10000000-0000-4000-8000-000000000001'),
  ('40000000-0000-4000-8000-000000000004', 28000, 1500, 0,    1500, 0,    null,           '10000000-0000-4000-8000-000000000001');
-- avanslar (dönem, ödeme tarihinden tetikleyiciyle dolar; onaylanacak döneme onaydan ÖNCE girilir)
insert into public.pay_advances (id, personnel_id, project_id, paid_on, period_year, period_month, amount, note, created_by, created_at) values
  ('a2000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', pg_temp.mstart(-1) + 9,  0, 1, 1500, 'Ay ortası avans', '10000000-0000-4000-8000-000000000003', pg_temp.ts(-25, '10:00')),
  ('a2000000-0000-4000-8000-000000000002', '40000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000001', pg_temp.mstart(-1) + 14, 0, 1, 2000, null, '10000000-0000-4000-8000-000000000001', pg_temp.ts(-20, '10:00')),
  ('a2000000-0000-4000-8000-000000000003', '40000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', pg_temp.mstart(0),       0, 1, 1000, null, '10000000-0000-4000-8000-000000000003', pg_temp.ts(-1, '10:00'));
insert into public.payroll_runs (id, project_id, period_year, period_month, created_by, created_at) values
  ('a0000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', pg_temp.py(-1), pg_temp.pm(-1), '10000000-0000-4000-8000-000000000001', pg_temp.ts(-10, '10:00')),
  ('a0000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000001', pg_temp.py(0),  pg_temp.pm(0),  '10000000-0000-4000-8000-000000000001', pg_temp.ts(-1, '10:00')),
  ('a0000000-0000-4000-8000-000000000003', '30000000-0000-4000-8000-000000000002', pg_temp.py(-1), pg_temp.pm(-1), '10000000-0000-4000-8000-000000000003', pg_temp.ts(-9, '10:00'));
-- satır tutarlarını tetikleyici hesaplar (ücret tanımı + avans)
insert into public.payroll_lines (id, run_id, personnel_id, missing_days) values
  ('a1000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', 0),
  ('a1000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000002', 2),
  ('a1000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000002', '40000000-0000-4000-8000-000000000001', 1),
  ('a1000000-0000-4000-8000-000000000004', 'a0000000-0000-4000-8000-000000000002', '40000000-0000-4000-8000-000000000002', 0),
  ('a1000000-0000-4000-8000-000000000005', 'a0000000-0000-4000-8000-000000000003', '40000000-0000-4000-8000-000000000003', 0),
  ('a1000000-0000-4000-8000-000000000006', 'a0000000-0000-4000-8000-000000000003', '40000000-0000-4000-8000-000000000004', 1);
-- geçen ayın alfa bordrosu onaylı (kilitli)
update public.payroll_runs set status = 'approved' where id = 'a0000000-0000-4000-8000-000000000001';
update public.payroll_runs set approved_by = '10000000-0000-4000-8000-000000000001', approved_at = now() - interval '1 day'
 where id = 'a0000000-0000-4000-8000-000000000001';

-- --------------------------------------------------------------------------------------------------------------- 14
-- Teklifler: 2 kabul, 1 red (eksi kâr, hazırlayan hesap silinmiş), 2 taslak (biri karşılaştırmasız), 1 gönderildi.
-- Kâr payı %0, OPSUYON bedeli KDV'siz (cost_params boş = eski kayıt kuralı fee_vat 0):
--   teklif = kişi × kişi başı bedel; aylık net kâr = KDV − teklif; yıllık = aylık × 12.
insert into public.offers (
  id, offer_no, kind, customer_name, contact_name, phone, email, address, notes, vat_rate, fee_per_person, profit_pct, valid_until, status,
  with_comparison, total_people, monthly_base, monthly_vat, offer_total, vat_saving, profit_share_total, monthly_profit, yearly_profit,
  cost_params, created_by, created_at
) values
  ('90000000-0000-4000-8000-000000000001', 'OPS-' || to_char(pg_temp.d(0), 'YYYY') || '-0001', 'teklif', 'Anadolu Yapı A.Ş.', 'Murat Erdem', '0216 555 01 01', 'info@anadoluyapi.example', 'Ataşehir / İstanbul', null,
   20, 5000, 0, pg_temp.d(-10), 'accepted', true, 6, 220000, 44000, 30000, 14000, 0, 14000, 168000, null, '10000000-0000-4000-8000-000000000001', pg_temp.ts(-40, '10:00')),
  ('90000000-0000-4000-8000-000000000002', 'OPS-' || to_char(pg_temp.d(0), 'YYYY') || '-0002', 'teklif', 'Kartal Plaza Yönetimi', 'Selim Kurt', '0216 555 11 11', null, 'Kartal / İstanbul', null,
   20, 6000, 0, pg_temp.d(0), 'accepted', true, 10, 380000, 76000, 60000, 16000, 0, 16000, 192000, null, '10000000-0000-4000-8000-000000000001', pg_temp.ts(-30, '10:00')),
  ('90000000-0000-4000-8000-000000000003', 'OPS-' || to_char(pg_temp.d(0), 'YYYY') || '-0003', 'teklif', 'Maltepe Konutları Sitesi', 'Aylin Şen', null, null, 'Maltepe / İstanbul', 'Fiyat yüksek bulundu.',
   20, 7500, 0, pg_temp.d(5), 'rejected', true, 3, 84000, 16800, 22500, -5700, 0, -5700, -68400, null, null, pg_temp.ts(-25, '10:00')),
  ('90000000-0000-4000-8000-000000000004', 'OPS-' || to_char(pg_temp.d(0), 'YYYY') || '-0004', 'teklif', 'Ümraniye Lojistik Merkezi', null, null, null, null, null,
   20, 7500, 0, pg_temp.d(27), 'draft', false, 2, 84000, 16800, 0, 0, 0, 0, 0, null, '10000000-0000-4000-8000-000000000001', pg_temp.ts(-3, '10:00')),
  ('90000000-0000-4000-8000-000000000005', 'OPS-' || to_char(pg_temp.d(0), 'YYYY') || '-0005', 'teklif', 'Şişli İş Merkezi', 'Volkan Ateş', '0212 555 22 22', 'yonetim@sisliis.example', 'Şişli / İstanbul', null,
   20, 7500, 0, pg_temp.d(29), 'draft', true, 1, 55000, 11000, 7500, 3500, 0, 3500, 42000, null, '10000000-0000-4000-8000-000000000001', pg_temp.ts(-1, '10:00')),
  ('90000000-0000-4000-8000-000000000006', 'OPS-' || to_char(pg_temp.d(0), 'YYYY') || '-0006', 'teklif', 'Göztepe Özel Hastanesi', 'Dr. Nihat Usta', '0216 555 33 33', null, 'Kadıköy / İstanbul', null,
   20, 5500, 0, pg_temp.d(23), 'sent', true, 8, 270000, 54000, 44000, 10000, 0, 10000, 120000, null, '10000000-0000-4000-8000-000000000001', pg_temp.ts(-7, '10:00'));
-- karar zamanı (tetikleyici eklemede şimdiye ayarlar)
update public.offers o set decided_at = x.at
  from (values
    ('90000000-0000-4000-8000-000000000001'::uuid, pg_temp.ts(-35, '15:00')),
    ('90000000-0000-4000-8000-000000000002', pg_temp.ts(-20, '15:00')),
    ('90000000-0000-4000-8000-000000000003', pg_temp.ts(-22, '15:00'))
  ) as x(id, at)
 where o.id = x.id;
insert into public.offer_lines (id, offer_id, service, people, unit_price, monthly_total, profit_unit, cost, sort_order) values
  ('91000000-0000-4000-8000-000000000001', '90000000-0000-4000-8000-000000000001', 'Güvenlik',        4,  40000, 160000, 0, null, 0),
  ('91000000-0000-4000-8000-000000000002', '90000000-0000-4000-8000-000000000001', 'Temizlik',        2,  30000, 60000,  0, null, 1),
  ('91000000-0000-4000-8000-000000000003', '90000000-0000-4000-8000-000000000002', 'Güvenlik',        8,  38000, 304000, 0, null, 0),
  ('91000000-0000-4000-8000-000000000004', '90000000-0000-4000-8000-000000000002', 'Bahçıvan',        2,  38000, 76000,  0, null, 1),
  ('91000000-0000-4000-8000-000000000005', '90000000-0000-4000-8000-000000000003', 'Temizlik',        3,  28000, 84000,  0, null, 0),
  ('91000000-0000-4000-8000-000000000006', '90000000-0000-4000-8000-000000000004', 'Güvenlik',        2,  42000, 84000,  0, null, 0),
  ('91000000-0000-4000-8000-000000000007', '90000000-0000-4000-8000-000000000005', 'Teknik Personel', 1,  55000, 55000,  0, null, 0),
  ('91000000-0000-4000-8000-000000000008', '90000000-0000-4000-8000-000000000006', 'Temizlik',        5,  30000, 150000, 0, null, 0),
  ('91000000-0000-4000-8000-000000000009', '90000000-0000-4000-8000-000000000006', 'Güvenlik',        3,  40000, 120000, 0, null, 1);
-- yeni teklif numarası 0007'den devam eder
select setval('public.offer_no_seq', 6, true);

-- --------------------------------------------------------------------------------------------------------------- 15
insert into public.contact_messages (id, full_name, company, email, phone, topic, message, status, handled_by, handled_at, created_at) values
  ('c3000000-0000-4000-8000-000000000001', 'Gökhan Er', 'Er İnşaat', 'gokhan.er@example.com', '0532 999 00 01', 'teklif',
   'Sitemiz için güvenlik ve temizlik hizmeti teklifi almak istiyoruz.', 'yeni', null, null, pg_temp.ts(-1, '15:20')),
  ('c3000000-0000-4000-8000-000000000002', 'Sibel Aslan', null, 'sibel.aslan@example.com', null, 'demo',
   'Müşteri panelini görmek için demo rica ediyorum.', 'okundu', '10000000-0000-4000-8000-000000000001', pg_temp.ts(-4, '09:00'), pg_temp.ts(-5, '13:40')),
  ('c3000000-0000-4000-8000-000000000003', 'Kaan Uysal', 'Uysal Market', 'kaan.uysal@example.com', '0533 999 00 03', 'destek',
   'Şifremi unuttum, nasıl sıfırlayabilirim?', 'yanitlandi', '10000000-0000-4000-8000-000000000001', pg_temp.ts(-19, '10:00'), pg_temp.ts(-20, '18:05'));

-- süre uyarısı: admin, Mehmet Öztürk'ün güvenlik kimliği uyarısını BUGÜN kapattı (yarın yeniden çıkar)
insert into public.expiry_alert_dismissals (user_id, personnel_id, kind, dismissed_on, printed) values
  ('10000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000002', 'security_card', pg_temp.d(0), false);

-- --------------------------------------------------------------------------------------------------------------- 16
-- İşlem geçmişi: seed'in kendi eklemelerinin tetikleyici kayıtları silinir, sabit 8 kayıt yazılır (1 ay saklanır).
truncate table public.audit_logs restart identity;
insert into public.audit_logs (at, actor_id, actor_note, action, table_name, record_id, old_data, new_data) values
  (pg_temp.ts(-6, '10:00'), '10000000-0000-4000-8000-000000000001', null, 'INSERT', 'organizations', '20000000-0000-4000-8000-000000000005',
   null, '{"id": "20000000-0000-4000-8000-000000000005", "name": "Fırat Enerji A.Ş.", "status": "active", "tax_no": "5678901234"}'),
  (pg_temp.ts(-5, '11:30'), '10000000-0000-4000-8000-000000000001', null, 'UPDATE', 'projects', '30000000-0000-4000-8000-000000000001',
   '{"id": "30000000-0000-4000-8000-000000000001", "name": "Anadolu Plaza", "code": "ANP", "address": null, "notes": null, "status": "paused", "service_line": "guvenlik"}',
   '{"id": "30000000-0000-4000-8000-000000000001", "name": "Anadolu Plaza Güvenlik", "code": "ANP-GVN", "address": "Ataşehir Bulvarı No: 12, Ataşehir / İstanbul", "notes": "Sözleşme 30 gün içinde bitiyor.", "status": "active", "service_line": "guvenlik"}'),
  (pg_temp.ts(-4, '02:10'), null, 'Devriye okutması: Ahmet Yılmaz', 'UPDATE', 'patrol_points', '80000000-0000-4000-8000-000000000002',
   '{"id": "80000000-0000-4000-8000-000000000002", "name": "Ana giriş kapısı", "lat": null, "lng": null}',
   '{"id": "80000000-0000-4000-8000-000000000002", "name": "Ana giriş kapısı", "lat": 40.99231, "lng": 29.12445}'),
  (pg_temp.ts(-3, '00:05'), null, null, 'UPDATE', 'projects', '30000000-0000-4000-8000-000000000003',
   '{"id": "30000000-0000-4000-8000-000000000003", "name": "Anadolu Depo Danışma", "status": "active"}',
   '{"id": "30000000-0000-4000-8000-000000000003", "name": "Anadolu Depo Danışma", "status": "closed"}'),
  (pg_temp.ts(-2, '16:20'), '10000000-0000-4000-8000-000000000099', null, 'DELETE', 'documents', '50000000-0000-4000-8000-000000000099',
   '{"id": "50000000-0000-4000-8000-000000000099", "title": "Eski Sözleşme Taslağı", "category_code": "diger"}', null),
  (pg_temp.ts(-1, '09:45'), '10000000-0000-4000-8000-000000000003', null, 'INSERT', 'visitor_logs', '83000000-0000-4000-8000-000000000002',
   null, '{"id": "83000000-0000-4000-8000-000000000002", "kind": "ziyaretci", "full_name": "Gül Aksu", "destination": "B Blok Daire 5", "approval": "bekliyor"}'),
  (pg_temp.ts(-1, '13:00'), '10000000-0000-4000-8000-000000000001', null, 'INSERT', 'work_tasks', '60000000-0000-4000-8000-000000000013',
   null, '{"id": "60000000-0000-4000-8000-000000000013", "title": "Aylık personel raporunu hazırla", "status": "pending"}'),
  (pg_temp.ago(30), '10000000-0000-4000-8000-000000000001', null, 'UPDATE', 'app_modules', 'ziyaretci',
   '{"code": "ziyaretci", "enabled": false}', '{"code": "ziyaretci", "enabled": true}');

drop function pg_temp.pm(int);
drop function pg_temp.py(int);
drop function pg_temp.mstart(int);
drop function pg_temp.tago(int);
drop function pg_temp.ago(int);
drop function pg_temp.ts(int, text);
drop function pg_temp.d(int);
