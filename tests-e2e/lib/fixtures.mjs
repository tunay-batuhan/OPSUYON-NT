// Sabit test verisi: testler buradaki adları, kimlikleri ve beklenen değerleri kullanır, metin sabiti yazmaz.
// seed/seed.sql bu dosyadaki kimliklerle aynı satırları yazar; seed/verify-pglite.mjs ikisinin uyuştuğunu denetler.
//
// TARİH KURALI: seed tarihleri sabit değil, seed'in çalıştığı güne (Türkiye saatiyle "bugün") göre yazılır:
//   SQL: pg_temp.d(n) = (now() at time zone 'Europe/Istanbul')::date + n
//   JS : addDays(n)   = trToday() + n
// Böylece "süresi 5 ay sonra doluyor", "31 gün önce bitti" gibi durumlar her gün aynı kalır. Testler tarihleri
// addDays()/period() ile hesaplar. Seed ile test aynı gün çalışmalı (gece yarısını geçen koşuda tarihler bir gün kayar).

export const PASSWORD = "Test-1234!x";
export const EMAIL_DOMAIN = "portal.opsuyon.com";
export const TZ = "Europe/Istanbul";

/** Sabit UUID: aile (2 hex) + sıra. Ör. id("30", 1) = 30000000-0000-4000-8000-000000000001 */
export const id = (fam, n) => `${fam}000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

// ---------------------------------------------------------------- tarih yardımcıları
/** Türkiye saatiyle bugün, YYYY-MM-DD. */
export function trToday(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}
/** Bugün + n gün, YYYY-MM-DD (seed'deki pg_temp.d(n) ile aynı). */
export function addDays(n, now = new Date()) {
  const [y, m, d] = trToday(now).split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}
/** Bu aydan k ay önce/sonra: { year, month } (seed'deki pg_temp.py(k)/pg_temp.pm(k)). */
export function period(k = 0, now = new Date()) {
  const [y, m] = trToday(now).split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1 + k, 1));
  return { year: dt.getUTCFullYear(), month: dt.getUTCMonth() + 1 };
}
/** YYYY-MM-DD → GG.AA.YYYY (arayüzdeki tarih biçimi). */
export const fmtDate = (iso) => iso.split("-").reverse().join(".");
export const TR_MONTHS = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];

// ---------------------------------------------------------------- roller
export const roles = {
  // sistem rolleri (migration'lar yazar; id projeye göre değişir, kodla eşleyin)
  superAdmin: { code: "super_admin", name: "Süper Yönetici", scope: "staff" },
  customerManager: { code: "customer_manager", name: "Firma Yöneticisi", scope: "customer" },
  customerViewer: { code: "customer_viewer", name: "Firma Görüntüleyici", scope: "customer" },
  // seed'in açtığı özel roller
  kisitli: {
    id: id("42", 1), code: "test_kisitli_rol", name: "Kısıtlı Merkez (Test)", scope: "staff",
    permissions: ["organizations.read", "personnel.read", "projects.read", "tasks.read"],
  },
  musteriDar: {
    id: id("42", 2), code: "test_musteri_dar_rol", name: "Firma Dar (Test)", scope: "customer",
    permissions: ["messages.use", "personnel.read", "projects.read"],
  },
};

// ---------------------------------------------------------------- firmalar
export const organizations = {
  anadolu: { id: id("20", 1), name: "Anadolu Yapı A.Ş.", legalName: "Anadolu Yapı ve Yatırım A.Ş.", taxNo: "1234567890", status: "active", contactName: "Murat Erdem", logoPath: `organizations/logo/${id("20", 1)}-${id("f0", 1)}.png` },
  bogazici: { id: id("20", 2), name: "Boğaziçi Tesis Yönetimi Ltd. Şti.", legalName: "Boğaziçi Tesis Yönetimi Limited Şirketi", taxNo: "2345678901", status: "active", contactName: "Derya Tan" },
  camlica: { id: id("20", 3), name: "Çamlıca Lojistik A.Ş.", legalName: "Çamlıca Lojistik ve Depolama A.Ş.", taxNo: "3456789012", status: "suspended", contactName: "Okan Şimşek" },
  ege: { id: id("20", 4), name: "Ege Danışmanlık Ltd. Şti.", legalName: "Ege Danışmanlık Limited Şirketi", taxNo: "4567890123", status: "archived", contactName: "İrem Güneş" },
  firat: { id: id("20", 5), name: "Fırat Enerji A.Ş.", legalName: "Fırat Enerji Üretim A.Ş.", taxNo: "5678901234", status: "active", contactName: "Cem Bulut" },
};

// ---------------------------------------------------------------- projeler
// endDays: bitiş tarihi = addDays(endDays). Yaklaşan sözleşme kutusu: bugün..+60 gün arası aktif projeler.
export const projects = {
  alfa: { id: id("30", 1), org: "anadolu", code: "ANP-GVN", name: "Anadolu Plaza Güvenlik", serviceLine: "guvenlik", status: "active", startDays: -400, endDays: 30 },
  beta: { id: id("30", 2), org: "anadolu", code: "ANP-TMZ", name: "Anadolu Plaza Temizlik", serviceLine: "temizlik", status: "active", startDays: -300, endDays: 200 },
  gama: { id: id("30", 3), org: "anadolu", code: "AND-DNS", name: "Anadolu Depo Danışma", serviceLine: "danisma_tesis", status: "closed", startDays: -500, endDays: -10 },
  delta: { id: id("30", 4), org: "bogazici", code: "BGR-GVN", name: "Boğaziçi Rezidans Güvenlik", serviceLine: "guvenlik", status: "active", startDays: -200, endDays: 61 },
  epsilon: { id: id("30", 5), org: "camlica", code: "CML-TSY", name: "Çamlıca Depo Tesis Yönetimi", serviceLine: "tesis_yonetimi", status: "paused", startDays: -100, endDays: null },
  zeta: { id: id("30", 6), org: "bogazici", code: "BGO-KTD", name: "Boğaziçi Ofis Tedarik", serviceLine: "kurumsal_tedarik", status: "active", startDays: -600, endDays: null },
};

// ---------------------------------------------------------------- personel
// healthDays / securityDays: sağlık raporu / güvenlik kimliği bitişi = addDays(n). null = girilmemiş.
const personnelBase = {
  ahmet: { id: id("40", 1), no: "P-0001", firstName: "Ahmet", lastName: "Yılmaz", title: "Güvenlik Görevlisi", serviceLine: "guvenlik", org: "anadolu", status: "active", hireDays: -1160, project: "alfa", healthDays: 150, securityDays: 400, mealCardNo: "YK-1001" },
  mehmet: { id: id("40", 2), no: "P-0002", firstName: "Mehmet", lastName: "Öztürk", title: "Güvenlik Görevlisi", serviceLine: "guvenlik", org: "anadolu", status: "active", hireDays: -700, project: "alfa", healthDays: 0, securityDays: -10, mealCardNo: "YK-1002" },
  ayse: { id: id("40", 3), no: "P-0003", firstName: "Ayşe", lastName: "Demir", title: "Temizlik Personeli", serviceLine: "temizlik", org: "anadolu", status: "active", hireDays: -200, project: "beta", healthDays: null, securityDays: null, mealCardNo: null },
  fatma: { id: id("40", 4), no: "P-0004", firstName: "Fatma", lastName: "Kaya", title: "Temizlik Personeli", serviceLine: "temizlik", org: "anadolu", status: "active", hireDays: -900, project: "beta", healthDays: 215, securityDays: null, mealCardNo: "YK-1004" },
  hasan: { id: id("40", 5), no: "P-0005", firstName: "Hasan", lastName: "Çelik", title: "Güvenlik Görevlisi", serviceLine: "guvenlik", org: "anadolu", status: "terminated", hireDays: -1500, project: null, healthDays: -30, securityDays: null, mealCardNo: null },
  zeynep: { id: id("40", 6), no: "P-0006", firstName: "Zeynep", lastName: "Arslan", title: "Danışma Görevlisi", serviceLine: "danisma_tesis", org: "anadolu", status: "active", hireDays: -20, project: "alfa", futureStartDays: 7, healthDays: null, securityDays: null, mealCardNo: null },
  emre: { id: id("40", 7), no: "P-0007", firstName: "Emre", lastName: "Şahin", title: "Teknisyen", serviceLine: "teknik_personel", org: null, status: "passive", hireDays: -50, project: null, healthDays: null, securityDays: null, mealCardNo: null },
  can: { id: id("40", 8), no: "P-0008", firstName: "Can", lastName: "Aydın", title: "Güvenlik Görevlisi", serviceLine: "guvenlik", org: "bogazici", status: "active", hireDays: -400, project: "delta", healthDays: null, securityDays: null, mealCardNo: null },
  elif: { id: id("40", 9), no: "P-0009", firstName: "Elif", lastName: "Koç", title: "Güvenlik Amiri", serviceLine: "guvenlik", org: "bogazici", status: "active", hireDays: -800, project: "delta", healthDays: 100, securityDays: null, mealCardNo: null },
  burak: { id: id("40", 10), no: "P-0010", firstName: "Burak", lastName: "Yıldız", title: "Tedarik Uzmanı", serviceLine: "kurumsal_tedarik", org: "bogazici", status: "active", hireDays: -600, project: "zeta", healthDays: null, securityDays: null, mealCardNo: null },
  selin: { id: id("40", 11), no: "P-0011", firstName: "Selin", lastName: "Polat", title: "Tesis Teknisyeni", serviceLine: "tesis_yonetimi", org: "camlica", status: "active", hireDays: -90, project: "epsilon", healthDays: null, securityDays: null, mealCardNo: null },
};
/** @template T @param {T} base */
const withFullName = (base) => /** @type {{ [K in keyof T]: T[K] & { fullName: string } }} */ (
  Object.fromEntries(Object.entries(base).map(([k, p]) => [k, { ...p, fullName: `${p.firstName} ${p.lastName}` }]))
);
export const personnel = withFullName(personnelBase);

// ---------------------------------------------------------------- kullanıcılar
const email = (u) => `${u}@${EMAIL_DOMAIN}`;
export const users = {
  admin: {
    id: id("10", 1), username: "test_admin", email: email("test_admin"), password: PASSWORD, kind: "staff", role: "super_admin",
    fullName: "Deniz Kaplan", active: true, home: "/merkez",
  },
  kisitli: {
    id: id("10", 2), username: "test_kisitli", email: email("test_kisitli"), password: PASSWORD, kind: "staff", role: "test_kisitli_rol",
    fullName: "Serkan Aksoy", active: true, home: "/merkez",
    // rolündeki 4 görüntüleme yetkisi + kişiye özel izin: audit.read
    staffOverrides: [{ permission: "audit.read", allowed: true }],
  },
  musteri: {
    id: id("10", 3), username: "test_musteri", email: email("test_musteri"), password: PASSWORD, kind: "customer", role: "customer_manager",
    fullName: "Murat Erdem", org: "anadolu", projects: ["alfa", "beta"], active: true, home: "/panel",
  },
  musteriDar: {
    id: id("10", 4), username: "test_musteri_dar", email: email("test_musteri_dar"), password: PASSWORD, kind: "customer", role: "test_musteri_dar_rol",
    fullName: "Derya Tan", org: "bogazici", projects: ["delta"], active: true, home: "/panel",
    // rolü: projects.read, personnel.read, messages.use; üyelik istisnası personnel.read'i ENGELLER
    memberOverrides: [{ project: "delta", permission: "personnel.read", allowed: false }],
  },
  personel: {
    id: id("10", 5), username: "test_personel", email: email("test_personel"), password: PASSWORD, kind: "personnel", role: null,
    fullName: "Ahmet Yılmaz", personnel: "ahmet", mustChangePassword: false, active: true, home: "/gorevlerim",
  },
  personelIlk: {
    id: id("10", 6), username: "test_personel_ilk", email: email("test_personel_ilk"), password: PASSWORD, kind: "personnel", role: null,
    fullName: "Ayşe Demir", personnel: "ayse", mustChangePassword: true, active: true, home: "/hesabim?ilk=1",
  },
  pasif: {
    id: id("10", 7), username: "test_pasif", email: email("test_pasif"), password: PASSWORD, kind: "customer", role: "customer_viewer",
    fullName: "Pınar Sezer", org: "anadolu", projects: ["alfa"], active: false, banned: true, home: null,
    // Uygulama hesabı kısıtlarken Auth'ta da yasaklar (ban_duration 876000h): giriş genel hata mesajıyla reddedilir.
    loginError: "Kullanıcı adı veya parola hatalı.",
  },
};
/** Silinmiş bir hesap (işlem geçmişinde "@silinmiş hesap"): profili yok. */
export const DELETED_ACTOR_ID = id("10", 99);

// ---------------------------------------------------------------- iş planlama (görevler)
export const tasks = {
  // saha görevleri: Ahmet Yılmaz (test_personel), Anadolu Plaza Güvenlik
  bekleyen: { id: id("60", 1), title: "Otopark kamera kontrolü", status: "pending", personnel: "ahmet", project: "alfa", plannedDays: 1, plannedTime: "09:00" },
  tarihsiz: { id: id("60", 2), title: "Yangın tüpü sayımı", status: "pending", personnel: "ahmet", project: "alfa", plannedDays: null },
  sorunlu: { id: id("60", 3), title: "Bariyer arızası bildirimi", status: "issue", personnel: "ahmet", project: "alfa", issueNote: "Bariyer kumandası çalışmıyor, yedek kumanda yok." },
  kabul: { id: id("60", 4), title: "Gece devriye rotası güncellemesi", status: "accepted", personnel: "ahmet", project: "alfa", plannedDays: 2, plannedTime: "14:00" },
  onayBekleyen: { id: id("60", 5), title: "Giriş kapısı ziyaretçi defteri düzeni", status: "accepted", finished: true, personnel: "ahmet", project: "alfa", finishNote: "Defter yenilendi." },
  tamamYeni: { id: id("60", 6), title: "Acil durum tatbikatı", status: "done", personnel: "ahmet", project: "alfa", completedDays: -3 },
  tamamEski: { id: id("60", 7), title: "Eski kartların iadesi", status: "done", personnel: "ahmet", project: "alfa", completedDays: -31 },
  iptal: { id: id("60", 8), title: "Asansör bakım refakati", status: "cancelled", personnel: "ahmet", project: "alfa" },
  mehmetBekleyen: { id: id("60", 9), title: "Lobi güvenlik kontrolü", status: "pending", personnel: "mehmet", project: "alfa" },
  ayseBekleyen: { id: id("60", 10), title: "Ofis katı derin temizlik", status: "pending", personnel: "ayse", project: "beta", plannedDays: 1, plannedTime: "08:30" },
  fatmaKabul: { id: id("60", 11), title: "Cam silme", status: "accepted", personnel: "fatma", project: "beta", plannedDays: 3, plannedTime: "10:00" },
  canBekleyen: { id: id("60", 12), title: "Site girişi nöbet devri", status: "pending", personnel: "can", project: "delta" },
  // merkez görevleri: test_admin → test_kisitli
  merkezBekleyen: { id: id("60", 13), title: "Aylık personel raporunu hazırla", status: "pending", assignee: "kisitli", createdBy: "admin", plannedDays: 5, plannedTime: "17:00" },
  merkezKabul: { id: id("60", 14), title: "Firma ziyaret planı", status: "accepted", assignee: "kisitli", createdBy: "admin" },
  merkezTamam: { id: id("60", 15), title: "Sözleşme arşivini düzenle", status: "done", assignee: "kisitli", createdBy: "admin", completedDays: -2 },
};

// ---------------------------------------------------------------- teklifler (numara: OPS-<yıl>-000n, yıl = bugünün yılı)
export const offerNo = (n, now = new Date()) => `OPS-${trToday(now).slice(0, 4)}-${String(n).padStart(4, "0")}`;
export const offers = {
  kabul1: { id: id("90", 1), n: 1, customer: "Anadolu Yapı A.Ş.", status: "accepted", withComparison: true, people: 6, monthlyBase: 220000, monthlyVat: 44000, offerTotal: 30000, monthlyProfit: 14000, yearlyProfit: 168000 },
  kabul2: { id: id("90", 2), n: 2, customer: "Kartal Plaza Yönetimi", status: "accepted", withComparison: true, people: 10, monthlyBase: 380000, monthlyVat: 76000, offerTotal: 60000, monthlyProfit: 16000, yearlyProfit: 192000 },
  red: { id: id("90", 3), n: 3, customer: "Maltepe Konutları Sitesi", status: "rejected", withComparison: true, people: 3, monthlyBase: 84000, monthlyVat: 16800, offerTotal: 22500, monthlyProfit: -5700, yearlyProfit: -68400, createdByDeleted: true },
  taslakKarsilastirmasiz: { id: id("90", 4), n: 4, customer: "Ümraniye Lojistik Merkezi", status: "draft", withComparison: false, people: 2, monthlyBase: 84000, monthlyVat: 16800, offerTotal: 0, monthlyProfit: 0, yearlyProfit: 0 },
  taslak: { id: id("90", 5), n: 5, customer: "Şişli İş Merkezi", status: "draft", withComparison: true, people: 1, monthlyBase: 55000, monthlyVat: 11000, offerTotal: 7500, monthlyProfit: 3500, yearlyProfit: 42000 },
  gonderildi: { id: id("90", 6), n: 6, customer: "Göztepe Özel Hastanesi", status: "sent", withComparison: true, people: 8, monthlyBase: 270000, monthlyVat: 54000, offerTotal: 44000, monthlyProfit: 10000, yearlyProfit: 120000 },
};
export const NEXT_OFFER_SEQ = 7;

// ---------------------------------------------------------------- cari hesap (firma bazlı)
export const firmLedger = {
  anadolu: { invoiced: 15000, collected: 12000, balance: 3000, entries: 3, fileName: "fatura.pdf" },
  bogazici: { invoiced: 3000, collected: 4000, balance: -1000, entries: 2 },
  camlica: { invoiced: 2500, collected: 2500, balance: 0, entries: 2 },
  ege: { invoiced: 1500, collected: 0, balance: 1500, entries: 1 },
  firat: { invoiced: 0, collected: 0, balance: 0, entries: 0 },
};
/** Proje bazlı (Excel) ekstre: account_statement(alfa) son bakiyesi ve satır sayısı. */
export const projectLedger = { alfa: { rows: 4, closing: 6500 }, delta: { rows: 2, closing: -500 } };

// ---------------------------------------------------------------- devriye
export const patrol = {
  alfa: {
    pin: "4826", tourCode: "DVR-ALFA-TUR",
    points: [
      { code: "DVR-ALFA-N01", name: "Ana giriş kapısı" },
      { code: "DVR-ALFA-N02", name: "B Blok otopark" },
      { code: "DVR-ALFA-N03", name: "Yangın merdiveni" },
    ],
    inactivePoint: { code: "DVR-ALFA-N09", name: "Eski kulübe" },
    // tur 1 bitti (3/3), tur 2 zaman aşımı (1/3), tur 3 açık (seed'den 15 dk önce başladı; son okutmadan 1 saat sonra kendiliğinden kapanır)
    tours: { bitti: id("81", 1), zamanAsimi: id("81", 2), acik: id("81", 3) },
  },
  delta: {
    pin: "7351", tourCode: "DVR-BGR-TUR",
    points: [
      { code: "DVR-BGR-N01", name: "Site ana kapı" },
      { code: "DVR-BGR-N02", name: "Havuz arkası" },
    ],
    tours: { bitti: id("81", 4) },
  },
};

// ---------------------------------------------------------------- formlar
export const formTemplates = {
  izin: { id: id("51", 1), title: "Yıllık İzin Talep Formu", active: true },
  kiyafet: { id: id("51", 2), title: "Kıyafet Teslim Formu", active: true },
  savunma: { id: id("51", 3), title: "Savunma Tutanağı Formu", active: true },
  eski: { id: id("51", 4), title: "Eski Personel Bilgi Formu", active: false },
};

// ---------------------------------------------------------------- mesajlar
export const threads = {
  geceVardiyasi: { id: id("70", 1), project: "alfa", subject: "Gece vardiyası personel değişikliği", status: "open", messages: 3 },
  malzeme: { id: id("70", 2), project: "beta", subject: "Temizlik malzemesi talebi", status: "closed", messages: 2 },
  ziyaretci: { id: id("70", 3), project: "delta", subject: "Ziyaretçi kayıt düzeni", status: "open", messages: 2 },
};

// ---------------------------------------------------------------- iletişim talepleri (yalnızca Süper Yönetici)
export const contactMessages = {
  yeni: { id: id("c3", 1), fullName: "Gökhan Er", topic: "teklif", status: "yeni" },
  okundu: { id: id("c3", 2), fullName: "Sibel Aslan", topic: "demo", status: "okundu" },
  yanitlandi: { id: id("c3", 3), fullName: "Kaan Uysal", topic: "destek", status: "yanitlandi" },
};

// ---------------------------------------------------------------- bordro (maaş hesaplama ekranları kapalı; tablolar API için dolu)
export const payroll = {
  runs: {
    alfaGecenAy: { id: id("a0", 1), project: "alfa", periodOffset: -1, status: "approved" },
    alfaBuAy: { id: id("a0", 2), project: "alfa", periodOffset: 0, status: "draft" },
    betaGecenAy: { id: id("a0", 3), project: "beta", periodOffset: -1, status: "draft" },
  },
  // tetikleyicinin hesapladığı (onaylı dönem) değerler
  lines: {
    ahmetGecenAy: { id: id("a1", 1), earningsTotal: 36500, advanceTotal: 1500, netPaid: 35000, mealCardPaid: 1500, bankPaid: 33500 },
  },
};

// ---------------------------------------------------------------- sayılar
/** Seed sonrası tablo satır sayıları (verify-pglite ve scripts/seed.mjs denetler). */
export const counts = {
  organizations: 5,
  projects: 6,
  profiles: 7,
  project_members: 4,
  member_permission_overrides: 1,
  staff_permission_overrides: 1,
  personnel: 11,
  personnel_private: 3,
  personnel_assignments: 11,
  documents: 40,
  form_templates: 4,
  timesheets: 8,
  shift_assignments: 17,
  leave_balances: 3,
  leave_records: 7,
  imports: 3,
  invoices: 2,
  payments: 1,
  ledger_statements: 3,
  ledger_entries: 8,
  firm_ledger_entries: 8,
  threads: 3,
  messages: 7,
  thread_reads: 4,
  patrol_pins: 2,
  patrol_points: 8,
  patrol_tours: 4,
  patrol_scans: 13,
  patrol_pin_failures: 0,
  visitor_logs: 10,
  work_tasks: 15,
  work_task_files: 3,
  work_task_events: 33,
  pay_rates: 4,
  pay_advances: 3,
  payroll_runs: 3,
  payroll_lines: 6,
  payroll_templates: 0,
  offers: 6,
  offer_lines: 9,
  offer_settings: 1,
  contact_messages: 3,
  expiry_alert_dismissals: 1,
  audit_logs: 8,
};

/**
 * RLS ile görünen satır sayıları (kullanıcı oturumuyla, doğrudan tablo sorgusu). verify-pglite bunları denetler;
 * arayüz testleri de liste uzunluklarını buradan alabilir.
 */
export const visible = {
  admin: { projects: 6, organizations: 5, offers: 6, profiles: 7, work_tasks: 15, firm_ledger_entries: 8, audit_logs: 8 },
  kisitli: { projects: 6, organizations: 5, offers: 0, profiles: 1, firm_ledger_entries: 0, audit_logs: 8, personnel_private: 0, personnel_personal: 0, threads: 0, work_tasks: 15 },
  musteri: { projects: 2, organizations: 1, personnel: 6, work_tasks: 11, firm_ledger_entries: 3, threads: 2, offers: 0, profiles: 1, visitor_logs: 8, patrol_tours: 3 },
  musteriDar: { projects: 1, organizations: 1, personnel: 0, work_tasks: 0, firm_ledger_entries: 0, threads: 1, documents: 0 },
  personel: { projects: 0, work_tasks: 8, personnel: 0, offers: 0, threads: 0 },
  personelIlk: { projects: 0, work_tasks: 1 },
  pasif: { projects: 0, organizations: 0, work_tasks: 0 },
};

/** my_notification_counts() sonuçları (RPC; uygulama bunlara görev / süre uyarılarını ekler). */
export const notificationRpc = {
  admin: { unread_threads: 1, upcoming_contracts: 1, new_documents: 0 },
  musteri: { unread_threads: 1, upcoming_contracts: 1, new_documents: 2 },
  musteriDar: { unread_threads: 1, upcoming_contracts: 0, new_documents: 0 },
};

/** Süre uyarıları (sağlık raporu / güvenlik kimliği bitişi ≤ 6 ay, ayrılan hariç). Admin bugün 1 tanesini kapattı. */
export const expiryAlerts = {
  all: [
    { personnel: "ahmet", kind: "health_report" },
    { personnel: "mehmet", kind: "health_report" },
    { personnel: "mehmet", kind: "security_card" },
    { personnel: "elif", kind: "health_report" },
  ],
  dismissedByAdmin: [{ personnel: "mehmet", kind: "security_card" }],
};
