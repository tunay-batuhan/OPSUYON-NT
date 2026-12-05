/**
 * Projeler + Personel (müşteri paneli) alanı yardımcıları.
 * Yalnızca erişilebilir seçiciler (getByRole / getByLabel / getByText / getByPlaceholder) kullanır; aynı dosyalar
 * eski (Next.js) ve yeni (Expo web) panelde koşar. Sınıf adı, CSS / etiket seçicisi, data-* KULLANILMAZ.
 *
 * SEED: aşağıdaki `SEED` nesnesi seed/seed.sql'in yazdığı ama lib/fixtures.mjs'te bulunmayan değerleri taşır
 * (adres/not, atamalar, belgeler, puantaj, izin, ekstre…). Bunlar fixtures.mjs'e taşınmalı; taşınınca buradan silinir.
 */
import path from "node:path";
import type { Browser, Locator, Page } from "@playwright/test";
import { E2E_DIR, expect, fx, loginAs, reseed, type UserKey, settled } from "../../lib/harness";

// ================================================================================================ temel
/** Düz metni RegExp içinde güvenle kullanmak için kaçışlar. */
export const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Alan etiketi eşleyicisi: zorunlu alanlarda etiket "*" içerir, filtre çubuğunda <label> seçenek metinlerini de
 * kapsar ("HizmetTümüGüvenlik…"). "Ay" ile "Ayrılan", "Ad" ile "Adres" karışmaz.
 */
export const L = (label: string) => new RegExp(`^\\s*${esc(label)}(?:\\s*\\*)?(?![ a-zçğıöşü0-9])`);
export const field = (scope: Page | Locator, label: string) => scope.getByLabel(L(label));

export type ProjectKey = keyof typeof fx.projects;
export type PersonKey = keyof typeof fx.personnel;
export type OrgKey = keyof typeof fx.organizations;
export const P = fx.projects as Record<ProjectKey, (typeof fx.projects)[ProjectKey]>;
export const PER = fx.personnel as Record<PersonKey, (typeof fx.personnel)[PersonKey] & { fullName: string }>;
export const ORG = fx.organizations as Record<OrgKey, (typeof fx.organizations)[OrgKey]>;
export const orgOf = (p: ProjectKey) => ORG[P[p].org as OrgKey];
export const fullName = (k: PersonKey) => PER[k].fullName;

/** /projeler/{id}[/alt] */
export const prjUrl = (p: ProjectKey, sub = "") => `/projeler/${P[p].id}${sub ? `/${sub}` : ""}`;

// ================================================================================================ tarih / biçim
export const today = () => fx.trToday() as string;
export const day = (n: number) => fx.addDays(n) as string;
/** YYYY-MM-DD → GG.AA.YYYY */
export const dmy = (iso: string) => fx.fmtDate(iso) as string;
export const thisYear = () => Number(today().slice(0, 4));
export const period = (k = 0) => fx.period(k) as { year: number; month: number };
export const monthName = (m: number) => (fx.TR_MONTHS as string[])[m - 1];
/** formatPeriod: "Eylül 2026" */
export const periodLabel = (p: { year: number; month: number }) => `${monthName(p.month)} ${p.year}`;
/** formatMoney (tr-TR, TRY) */
export const money = (n: number) => new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" }).format(n);
/** formatNumber (tr-TR, en fazla 2 ondalık) */
export const num = (n: number) => new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 2 }).format(n);
/** Tarih bu takvim yılında mı (izin kayıtlarının yıl sınırı). */
export const inThisYear = (iso: string) => iso.slice(0, 4) === String(thisYear());

/** src/lib/leave-law.ts tenureLabel kopyası (İşe giriş altındaki kıdem etiketi). */
export function tenureLabel(hireIso: string, at: Date = new Date()): string {
  const h = new Date(hireIso);
  let months = (at.getFullYear() - h.getFullYear()) * 12 + (at.getMonth() - h.getMonth());
  if (at.getDate() < h.getDate()) months--;
  if (months < 0) return "henüz başlamadı";
  const y = Math.floor(months / 12), mo = months % 12;
  return [y ? `${y} yıl` : "", mo ? `${mo} ay` : ""].filter(Boolean).join(" ") || "1 aydan az";
}

/** Türkçe sıralama (localeCompare 'tr'). */
export const trSort = (xs: string[]) => [...xs].sort((a, b) => a.localeCompare(b, "tr"));

// ================================================================================================ referans veri
/** Hizmet alanı adları (service_lines; seed referans bloğu). */
export const LINES: Record<string, string> = {
  guvenlik: "Güvenlik", temizlik: "Temizlik", kurumsal_tedarik: "Kurumsal Tedarik", danisma_tesis: "Danışma",
  tesis_yonetimi: "Tesis Yönetimi", teknik_personel: "Teknik Personel",
};
/** Pasif hizmet alanları (is_active = false). */
export const INACTIVE_LINES = ["kurumsal_tedarik"];
export const lineOf = (p: ProjectKey) => LINES[P[p].serviceLine];

/** Proje durum etiketleri (rozet). */
export const STATUS = { active: "Aktif", paused: "Duraklatıldı", closed: "Pasif" } as const;
/** Projeyi düzenle formundaki "Durum" seçenekleri. */
export const STATUS_OPTION = { active: "Aktif", paused: "Duraklatıldı", closed: "Pasif (proje bitti; müşteri erişimi kapanır)" } as const;

/** Müşteri ekranları (app_modules.name). */
export const MODULES = {
  projeler: "Projeler",
  personel_ozluk: "Özlük Evrakları",
  personel_egitim: "Eğitimler",
  personel_izin: "Yıllık İzinler",
  personel_kiyafet: "Kıyafet ve Ekipman",
  personel_savunma: "Savunmalar ve İhtarlar",
} as const;
export type ModuleCode = keyof typeof MODULES;

/** Yetki açıklamaları (permissions.description; rol düzenleme ekranındaki onay kutusu adları). */
export const PERMS = {
  "projects.read": "Proje bilgilerini görüntüle",
  "personnel.read": "Proje personel listesini görüntüle",
  "personnel.files.read": "Özlük evraklarını görüntüle / indir",
  "personnel.accounts": "Personel hesaplarını aç, parolasını sıfırla, kapat",
  "contracts.read": "Personel sözleşmelerini görüntüle / indir",
  "payroll.read": "Bordroları görüntüle / indir",
  "timesheets.read": "Puantajları görüntüle / indir",
  "timesheets.manage": "Puantaj kayıtlarını yönet",
  "leaves.read": "Yıllık izin durumlarını görüntüle",
  "leaves.manage": "İzin kayıtlarını yönet",
  "documents.read": "Genel belgeleri görüntüle / indir",
  "documents.manage": "Belge yükle / sil / görünürlüğünü ayarla",
  "ledger.read": "Cari hesap ekstresini görüntüle",
  "finance.manage": "Fatura / ödeme kayıtlarını yönet",
  "imports.manage": "Excel içe aktarma işlemleri",
  "messages.use": "Merkez ile yazış",
  "uniform.read": "Kıyafet ve ekipman tutanaklarını görüntüle",
  "defenses.read": "Savunma tutanaklarını görüntüle",
  "trainings.read": "Personelin eğitim belgelerini görüntüle ve indir",
} as const;
export type PermCode = keyof typeof PERMS;

/** Belge kategorileri (document_categories; seed referans bloğu). */
export const CATS = {
  sozlesme: { name: "Personel İş Sözleşmesi", scope: "personnel", perm: "contracts.read", period: false },
  isg_evraklari: { name: "İSG Evrakları", scope: "personnel", perm: "personnel.files.read", period: false },
  nufus_kimlik: { name: "Nüfus Cüzdanı / Güvenlik Kimliği", scope: "personnel", perm: "personnel.files.read", period: false },
  ikametgah: { name: "İkametgah", scope: "personnel", perm: "personnel.files.read", period: false },
  adli_sicil: { name: "Adli Sicil Kaydı", scope: "personnel", perm: "personnel.files.read", period: false },
  saglik_raporu: { name: "Sağlık Raporu", scope: "personnel", perm: "personnel.files.read", period: false },
  fazla_calisma_muvaffakat: { name: "Onam Formu: Fazla Çalışma Muvaffakatnamesi", scope: "personnel", perm: "personnel.files.read", period: false },
  gece_calisma_muvaffakat: { name: "Onam Formu: Gece Çalışma Muvaffakatnamesi", scope: "personnel", perm: "personnel.files.read", period: false },
  yillik_izin_muvaffakat: { name: "Onam Formu: Yıllık İzin Muvaffakatnamesi", scope: "personnel", perm: "personnel.files.read", period: false },
  transfer_muvaffakat: { name: "Onam Formu: Transfer Muvaffakatnamesi", scope: "personnel", perm: "personnel.files.read", period: false },
  bordro: { name: "Bordro (toplu)", scope: "project", perm: "payroll.read", period: true },
  ozluk: { name: "Diğer Özlük Evrakları", scope: "personnel", perm: "personnel.files.read", period: false },
  puantaj: { name: "Puantaj Dosyası (imzalı / Excel)", scope: "project", perm: "timesheets.read", period: true },
  yillik_izin: { name: "İzin Evrakları", scope: "personnel", perm: "leaves.read", period: false },
  kiyafet_ekipman: { name: "Kıyafet ve Ekipman Teslim Tutanağı", scope: "personnel", perm: "uniform.read", period: false },
  savunma: { name: "Personel Savunması", scope: "personnel", perm: "defenses.read", period: false },
  ihtar: { name: "Personel İhtarı", scope: "personnel", perm: "defenses.read", period: false },
  denetim: { name: "Denetim Raporu", scope: "project", perm: "inspections.read", period: true },
  egitim: { name: "Eğitim Belgesi", scope: "personnel", perm: "trainings.read", period: false },
  risk_analizi: { name: "Risk Analizi Raporu", scope: "project", perm: "risk.read", period: false },
  fatura: { name: "Fatura", scope: "project", perm: "invoices.read", period: true },
  cari_ekstre: { name: "Cari Hesap Ekstresi (PDF)", scope: "project", perm: "ledger.read", period: true },
  diger: { name: "Diğer", scope: "project", perm: "documents.read", period: false },
} as const;
export type CatCode = keyof typeof CATS;
export const CAT_ORDER = Object.keys(CATS) as CatCode[];

/** Özlük evrak listesi (FILE_SECTIONS, src/components/personnel-file.tsx): sıra no, ad, kategori. */
export const FILE_SECTIONS: { no: string; label: string; code: CatCode }[] = [
  { no: "1", label: "Personel İş Sözleşmesi", code: "sozlesme" },
  { no: "2", label: "İSG Evrakları", code: "isg_evraklari" },
  { no: "3", label: "Nüfus Cüzdanı / Güvenlik Kimliği", code: "nufus_kimlik" },
  { no: "4", label: "İkametgah", code: "ikametgah" },
  { no: "5", label: "Adli Sicil Kaydı", code: "adli_sicil" },
  { no: "6", label: "Sağlık Raporu", code: "saglik_raporu" },
  { no: "7-1", label: "Fazla Çalışma Muvaffakatnamesi", code: "fazla_calisma_muvaffakat" },
  { no: "7-2", label: "Gece Çalışma Muvaffakatnamesi", code: "gece_calisma_muvaffakat" },
  { no: "7-3", label: "Yıllık İzin Muvaffakatnamesi", code: "yillik_izin_muvaffakat" },
  { no: "7-4", label: "Transfer Muvaffakatnamesi", code: "transfer_muvaffakat" },
];
export const ONAM_GROUP = "Onam Formları";
export const OTHER_FILES = { no: "8", label: "Diğer Özlük Evrakları", code: "ozluk" as CatCode };

/** İzin türü etiketleri (LEAVE_TYPE_INFO). */
export const LEAVE_LABEL: Record<string, string> = {
  yillik: "Yıllık İzin", ucretsiz: "Ücretsiz İzin", raporlu: "Raporlu (İstirahat)", mazeret: "Mazeret İzni", babalik: "Babalık İzni",
};

// ================================================================================================ seed (fixtures'ta yok)
type Doc = {
  n: number; project: ProjectKey; person: PersonKey | null; cat: CatCode; title: string; file: string;
  periodK?: number; inspDays?: number; visible: boolean; createdDays: number;
};
const d = (
  n: number, project: ProjectKey, person: PersonKey | null, cat: CatCode, title: string, file: string,
  visible: boolean, createdDays: number, extra: { periodK?: number; inspDays?: number } = {},
): Doc => ({ n, project, person, cat, title, file, visible, createdDays, ...extra });

export const SEED = {
  /** projects.address / notes */
  projects: {
    alfa: { address: "Ataşehir Bulvarı No: 12, Ataşehir / İstanbul", notes: "Sözleşme 30 gün içinde bitiyor." },
    beta: { address: "Ataşehir Bulvarı No: 12, Ataşehir / İstanbul", notes: null },
    gama: { address: "Tuzla Organize Sanayi, Tuzla / İstanbul", notes: "Sözleşmesi bitti." },
    delta: { address: "Barbaros Bulvarı No: 45, Beşiktaş / İstanbul", notes: null },
    epsilon: { address: "Libadiye Caddesi No: 7, Üsküdar / İstanbul", notes: "Firma askıda olduğu için durduruldu." },
    zeta: { address: "Levent Plaza, Beşiktaş / İstanbul", notes: "Pasif hizmet alanında (Kurumsal Tedarik) eski proje." },
  } as Record<ProjectKey, { address: string; notes: string | null }>,

  /** personnel_assignments (id ailesi "41"): başlangıç/bitiş gün farkı; endDays null = aktif. */
  assignments: [
    { n: 1, person: "ahmet", project: "alfa", position: "Güvenlik Görevlisi", startDays: -400, endDays: null },
    { n: 2, person: "mehmet", project: "alfa", position: "Güvenlik Görevlisi", startDays: -380, endDays: null },
    { n: 3, person: "ayse", project: "beta", position: "Temizlik Personeli", startDays: -200, endDays: null },
    { n: 4, person: "fatma", project: "beta", position: "Temizlik Personeli", startDays: -300, endDays: null },
    { n: 5, person: "hasan", project: "alfa", position: "Güvenlik Görevlisi", startDays: -1000, endDays: -60 },
    { n: 6, person: "zeynep", project: "alfa", position: "Danışma Görevlisi", startDays: 7, endDays: null },
    { n: 7, person: "can", project: "delta", position: "Güvenlik Görevlisi", startDays: -200, endDays: null },
    { n: 8, person: "elif", project: "delta", position: "Güvenlik Amiri", startDays: -200, endDays: null },
    { n: 9, person: "burak", project: "zeta", position: "Tedarik Uzmanı", startDays: -600, endDays: null },
    { n: 10, person: "selin", project: "epsilon", position: "Tesis Teknisyeni", startDays: -90, endDays: null },
    { n: 11, person: "ahmet", project: "gama", position: "Danışma Görevlisi", startDays: -700, endDays: -401 },
  ] as { n: number; person: PersonKey; project: ProjectKey; position: string; startDays: number; endDays: number | null }[],

  /** documents (id ailesi "50"). PDF 2048 B, XLSX 6144 B. */
  docs: [
    d(1, "alfa", "ahmet", "sozlesme", "Personel İş Sözleşmesi", "is-sozlesmesi.pdf", true, -20),
    d(2, "alfa", "ahmet", "isg_evraklari", "İSG Evrakları", "isg-evraklari.pdf", true, -20),
    d(3, "alfa", "ahmet", "nufus_kimlik", "Nüfus Cüzdanı", "nufus-cuzdani.pdf", true, -20),
    d(4, "alfa", "ahmet", "ikametgah", "İkametgah Belgesi", "ikametgah.pdf", true, -20),
    d(5, "alfa", "ahmet", "adli_sicil", "Adli Sicil Kaydı", "adli-sicil.pdf", true, -20),
    d(6, "alfa", "ahmet", "saglik_raporu", "Sağlık Raporu", "saglik-raporu.pdf", true, -20),
    d(7, "alfa", "ahmet", "fazla_calisma_muvaffakat", "Fazla Çalışma Muvaffakatnamesi", "fazla-calisma.pdf", true, -20),
    d(8, "alfa", "ahmet", "gece_calisma_muvaffakat", "Gece Çalışma Muvaffakatnamesi", "gece-calisma.pdf", true, -20),
    d(9, "alfa", "ahmet", "yillik_izin_muvaffakat", "Yıllık İzin Muvaffakatnamesi", "yillik-izin-muvaffakat.pdf", true, -20),
    d(10, "alfa", "ahmet", "transfer_muvaffakat", "Transfer Muvaffakatnamesi", "transfer.pdf", true, -20),
    d(11, "alfa", "ahmet", "egitim", "Temel Güvenlik Eğitimi", "temel-guvenlik-egitimi.pdf", true, -19),
    d(12, "alfa", "ahmet", "egitim", "İlk Yardım Eğitimi", "ilk-yardim-egitimi.pdf", true, -19),
    d(13, "alfa", "ahmet", "kiyafet_ekipman", "Kıyafet ve Ekipman Teslim Tutanağı", "kiyafet-teslim.pdf", true, -19),
    d(14, "alfa", "ahmet", "savunma", "Geç Kalma Savunması", "gec-kalma-savunmasi.pdf", true, -18),
    d(15, "alfa", "ahmet", "ihtar", "Yazılı İhtar", "yazili-ihtar.pdf", true, -18),
    d(16, "alfa", "ahmet", "yillik_izin", "Yıllık İzin Formu", "yillik-izin-formu.pdf", true, -13),
    d(17, "alfa", "mehmet", "sozlesme", "Personel İş Sözleşmesi", "is-sozlesmesi.pdf", true, -20),
    d(18, "alfa", "mehmet", "nufus_kimlik", "Nüfus Cüzdanı", "nufus-cuzdani.pdf", true, -20),
    d(19, "alfa", "mehmet", "saglik_raporu", "Sağlık Raporu", "saglik-raporu.pdf", true, -20),
    d(20, "alfa", "mehmet", "egitim", "Yangın Eğitimi", "yangin-egitimi.pdf", true, -19),
    d(21, "alfa", "mehmet", "savunma", "Nöbet Terki Savunması", "nobet-terki-savunmasi.pdf", false, -18),
    d(22, "beta", "fatma", "sozlesme", "Personel İş Sözleşmesi", "is-sozlesmesi.pdf", true, -20),
    d(23, "delta", "can", "sozlesme", "Personel İş Sözleşmesi", "is-sozlesmesi.pdf", true, -20),
    d(24, "delta", "can", "egitim", "Temel Güvenlik Eğitimi", "temel-guvenlik-egitimi.pdf", true, -19),
    d(25, "alfa", null, "bordro", "Güvenlik Bordrosu", "bordro.pdf", true, -15, { periodK: -1 }),
    d(26, "alfa", null, "bordro", "Güvenlik Bordrosu", "bordro.xlsx", true, -45, { periodK: -2 }),
    d(27, "alfa", "ahmet", "bordro", "Ahmet Yılmaz Bordrosu", "ahmet-yilmaz-bordro.pdf", true, -15, { periodK: -1 }),
    d(28, "alfa", null, "puantaj", "İmzalı Puantaj", "puantaj.pdf", true, -15, { periodK: -1 }),
    d(29, "alfa", null, "denetim", "Gece Denetim Raporu", "gece-denetim.pdf", true, -9, { inspDays: -9 }),
    d(30, "alfa", null, "denetim", "Gündüz Denetim Raporu", "gunduz-denetim.pdf", true, -2, { inspDays: -2 }),
    d(31, "alfa", null, "risk_analizi", "Yıllık Risk Analizi Raporu", "risk-analizi.pdf", true, -30),
    d(32, "alfa", null, "diger", "İç Değerlendirme Notu", "ic-degerlendirme.pdf", false, -12),
    d(33, "alfa", null, "cari_ekstre", "Cari Hesap Ekstresi", "cari-ekstre.pdf", true, -14, { periodK: -1 }),
    d(34, "alfa", null, "fatura", "Hizmet Faturası", "fatura.pdf", true, -14, { periodK: -1 }),
    d(35, "beta", null, "bordro", "Temizlik Bordrosu", "bordro.pdf", true, -15, { periodK: -1 }),
    d(36, "beta", null, "denetim", "Gündüz Denetim Raporu", "gunduz-denetim.pdf", true, -10, { inspDays: -10 }),
    d(37, "delta", null, "bordro", "Güvenlik Bordrosu", "bordro.pdf", true, -15, { periodK: -1 }),
    d(38, "delta", null, "risk_analizi", "Yıllık Risk Analizi Raporu", "risk-analizi.pdf", true, -30),
    d(39, "delta", null, "denetim", "Gece Denetim Raporu", "gece-denetim.pdf", true, -4, { inspDays: -4 }),
    d(40, "alfa", null, "diger", "Hizmet Sözleşmesi", "hizmet-sozlesmesi.pdf", true, -2),
  ] as Doc[],

  /** timesheets: dönem (ay farkı) → satırlar (çalışılan, izin, devamsızlık, fazla mesai, not). */
  timesheets: {
    alfa: {
      0: [
        { person: "ahmet", worked: 22, leave: 0, absence: 0, overtime: 6, note: null },
        { person: "mehmet", worked: 20, leave: 1, absence: 1, overtime: 0, note: null },
      ],
      [-1]: [
        { person: "ahmet", worked: 26, leave: 3, absence: 0, overtime: 12, note: "Yıllık izin 3 gün." },
        { person: "mehmet", worked: 25, leave: 1, absence: 0, overtime: 4, note: null },
      ],
    },
    beta: {
      0: [
        { person: "ayse", worked: 18, leave: 1, absence: 0, overtime: 0, note: null },
        { person: "fatma", worked: 22, leave: 0, absence: 0, overtime: 2, note: null },
      ],
    },
    delta: {
      [-1]: [
        { person: "can", worked: 26, leave: 0, absence: 0, overtime: 8, note: null },
        { person: "elif", worked: 24, leave: 2, absence: 0, overtime: 0, note: null },
      ],
    },
  } as Partial<Record<ProjectKey, Record<number, { person: PersonKey; worked: number; leave: number; absence: number; overtime: number; note: string | null }[]>>>,

  /** leave_balances (bu yıl, metadata.manual = true): hak / devreden / kullanılan. */
  leaveBalances: {
    ahmet: { entitled: 14, carried: 2, used: 3 },
    mehmet: { entitled: 20, carried: 0, used: 22 },
    can: { entitled: 14, carried: 0, used: 4 },
  } as Partial<Record<PersonKey, { entitled: number; carried: number; used: number }>>,

  /** leave_records: tür, başlangıç/bitiş gün farkı, gün. */
  leaveRecords: [
    { person: "ahmet", type: "yillik", start: -12, end: -10, days: 3 },
    { person: "ahmet", type: "babalik", start: -40, end: -36, days: 5 },
    { person: "mehmet", type: "raporlu", start: -5, end: -5, days: 1 },
    { person: "mehmet", type: "yillik", start: -80, end: -51, days: 22 },
    { person: "ayse", type: "mazeret", start: -3, end: -3, days: 1 },
    { person: "fatma", type: "ucretsiz", start: -20, end: -16, days: 5 },
    { person: "can", type: "yillik", start: 10, end: 13, days: 4 },
  ] as { person: PersonKey; type: string; start: number; end: number; days: number }[],

  /** imports (alfa): dosya, tür, durum, toplam/başarılı/hatalı. null = seed'de boş (ekranda "—"); 0 ekranda "0". */
  imports: [
    { file: "puantaj.xlsx", kind: "Puantaj", status: "Tamamlandı", total: 2, ok: 2, failed: 0 },
    { file: "izinler.xlsx", kind: "Yıllık izin bakiyesi", status: "Başarısız", total: 3, ok: 0, failed: 3 },
    { file: "personel-listesi.xlsx", kind: "Personel listesi", status: "İşleniyor", total: null, ok: null, failed: null },
  ] as { file: string; kind: string; status: string; total: number | null; ok: number | null; failed: number | null }[],

  /** ledger_statements / ledger_entries. Bakiye: closing; satırlar: tür, belge no, borç, alacak, bakiye. */
  ledger: {
    alfa: {
      current: { file: "ekstre-guncel.xlsx", rows: 4, closing: 6500, asOfDays: -5 },
      previous: [{ file: "ekstre-onceki.xlsx", rows: 2, closing: 8000 }],
      entries: [
        { kind: "Borç", ref: "FT-102", debit: 12000, credit: 0, balance: 12000 },
        { kind: "Alacak", ref: "HV-12", debit: 0, credit: 9000, balance: 3000 },
        { kind: "Borç", ref: "FT-103", debit: 8000, credit: 0, balance: 11000 },
        { kind: "Alacak", ref: "HV-13", debit: 0, credit: 4500, balance: 6500 },
      ],
    },
    delta: {
      current: { file: "ekstre.xlsx", rows: 2, closing: -500, asOfDays: null as number | null },
      previous: [] as { file: string; rows: number; closing: number }[],
      entries: [
        { kind: "Borç", ref: "FT-201", debit: 3000, credit: 0, balance: 3000 },
        { kind: "Alacak", ref: "HV-21", debit: 0, credit: 3500, balance: -500 },
      ],
    },
  },
};

/** Belge kimliği: id("50", n). */
export const docId = (n: number) => fx.id("50", n) as string;
export const docsOf = (p: ProjectKey, opts: { customer?: boolean; cats?: CatCode[] } = {}) =>
  SEED.docs.filter((x) => x.project === p && (!opts.customer || x.visible) && (!opts.cats || opts.cats.includes(x.cat)));
/** Projede aktif (bitişi boş) atamalar. */
export const activeIn = (p: ProjectKey) => SEED.assignments.filter((a) => a.project === p && a.endDays === null);
export const endedIn = (p: ProjectKey) => SEED.assignments.filter((a) => a.project === p && a.endDays !== null);

/** Müşteri (test_musteri) projelerinde aktif ataması olan personel (/personel listesi), ada göre. */
export const musteriActivePeople = () =>
  trSort(
    SEED.assignments
      .filter((a) => (fx.users.musteri.projects as string[]).includes(a.project) && a.endDays === null)
      .map((a) => fullName(a.person)),
  );

/** /personel/[id] izin hesabı: Hak edilen, Kullanılan, Kalan. */
export function leaveCard(k: PersonKey) {
  const b = SEED.leaveBalances[k];
  const used = SEED.leaveRecords.filter((r) => r.person === k && r.type === "yillik" && inThisYear(day(r.start))).reduce((s, r) => s + r.days, 0);
  if (!b) return null;
  return { entitled: b.entitled + b.carried, used: b.used + used, remaining: b.entitled + b.carried - b.used - used };
}

// ================================================================================================ gezinme
export async function openAs(page: Page, user: UserKey, url: string) {
  await loginAs(page, user);
  await page.goto(url);
}

/** Adres yolu (ve sorgu parametreleri) beklenen değere gelene kadar bekler. `null` = parametre yok. */
export async function expectPath(page: Page, pathname: string, query: Record<string, string | null> = {}) {
  await page.waitForURL(
    (u) => u.pathname === pathname && Object.entries(query).every(([k, v]) => u.searchParams.get(k) === v),
    { timeout: 30_000 },
  );
  await settled(page);
}

/** 404 sayfası (src/app/not-found.tsx). */
export async function expectNotFound(page: Page) {
  await expect(page.getByRole("heading", { name: "Sayfa bulunamadı" })).toBeVisible();
  await expect(page.getByText("Aradığınız sayfa yok ya da bu hesapta kullanıma açık değil.")).toBeVisible();
}
export async function gotoNotFound(page: Page, url: string) {
  await page.goto(url);
  await expectNotFound(page);
}

export const main = (page: Page) => page.getByRole("main");
export const pageHeading = (page: Page, name: string | RegExp) => page.getByRole("heading", { level: 1, name });
export const cardHeading = (scope: Page | Locator, name: string | RegExp) => scope.getByRole("heading", { level: 2, name });
export const sectionTabs = (page: Page) => page.getByRole("navigation", { name: "Bölümler" });
export const pagination = (page: Page) => page.getByRole("navigation", { name: "Sayfalama" });
export const pagingText = (first: number, last: number, total: number) => `${first}–${last} / ${total} kayıt`;

/** Bölüm sekmelerinin görünen adları (sırayla). */
export async function tabNames(page: Page): Promise<string[]> {
  const links = sectionTabs(page).getByRole("link");
  await expect(links.first()).toBeVisible(); // sayfa akışla gelir: anlık okumadan önce sekmeler beklenir
  return (await links.allInnerTexts()).map((t) => t.replace(/\s+/g, " ").trim());
}

/** Başlık satırında verilen sütun adı bulunan tablo. */
export const tableWith = (scope: Page | Locator, column: string) => {
  const root = typeof (scope as Locator).page === "function" ? (scope as Locator).page() : (scope as Page);
  return scope.getByRole("table").filter({ has: root.getByRole("columnheader", { name: column, exact: true }) });
};
/** Tablodaki (başlık hariç) veri satırları. */
export const dataRows = (table: Locator, hasText?: string | RegExp) => {
  const rows = table.getByRole("row").filter({ has: table.page().getByRole("cell") });
  return hasText ? rows.filter({ hasText }) : rows;
};
/** Bir satırın hücre metinleri. */
export async function cellTexts(row: Locator): Promise<string[]> {
  await expect(row.first()).toBeVisible(); // sayfa akışla gelir: satır yerleşmeden okunmaz
  return (await row.getByRole("cell").allInnerTexts()).map((t) => t.replace(/\s+/g, " ").trim());
}
/** Verilen sütunun hücre metinleri (veri satırları). */
export async function columnTexts(table: Locator, column: string): Promise<string[]> {
  // sayfa akışla gelir (yükleme iskeleti → tablo): anlık okumadan önce başlık satırı beklenir
  await expect(table.getByRole("columnheader").first()).toBeVisible();
  // innerText CSS'in "uppercase"ini uygular ("AD SOYAD"); başlık adı DOM metninden (textContent) okunur
  const headers = (await table.getByRole("columnheader").allTextContents()).map((t) => t.replace(/\s+/g, " ").trim());
  const i = headers.indexOf(column);
  expect(i, `"${column}" sütunu`).toBeGreaterThanOrEqual(0);
  const rows = dataRows(table);
  const out: string[] = [];
  for (let r = 0; r < (await rows.count()); r++) {
    const cells = rows.nth(r).getByRole("cell");
    out.push(((await cells.nth(i).innerText()) || "").replace(/\s+/g, " ").trim());
  }
  return out;
}

/**
 * Etiket + değer çifti (istatistik kutusu, tanım listesi dt/dd, özet hücresi): ayrı paragraflarda durur ve erişilebilir
 * adı yoktur. İkisini birlikte içeren en küçük öğe bulunur ("Aktif personel" + "3").
 */
export const pair = (scope: Page | Locator, label: string, value: string | number, tail = "") =>
  scope.getByText(new RegExp(`^\\s*${esc(label)}\\s*${esc(String(value))}(?![\\d.,])\\s*${tail ? esc(tail) : ""}`)).first();
/** Yalnızca etiketin var olup olmadığı (değer ne olursa olsun) için. */
export const pairLabel = (scope: Page | Locator, label: string) =>
  scope.getByText(new RegExp(`^\\s*${esc(label)}\\s*\\S`)).first();

export const confirmDialog = (page: Page) => page.getByRole("alertdialog");
export async function confirmWith(page: Page, label: string) {
  const dlg = confirmDialog(page);
  await expect(dlg).toBeVisible();
  await dlg.getByRole("button", { name: label, exact: true }).click();
  await expect(dlg).toBeHidden();
}
export const statusMsg = (scope: Page | Locator, text: string | RegExp) => scope.getByRole("status").filter({ hasText: text });
export const alertMsg = (scope: Page | Locator, text: string | RegExp) => scope.getByRole("alert").filter({ hasText: text });

/** Aranabilir seçim kutusu (role=combobox): yazar ve seçeneği seçer. */
export async function chooseOption(scope: Page | Locator, label: string, option: string | RegExp, typed?: string) {
  const page = typeof (scope as Locator).page === "function" ? (scope as Locator).page() : (scope as Page);
  const box = scope.getByRole("combobox", { name: L(label) });
  await box.click();
  const text = typed ?? (typeof option === "string" ? option : undefined);
  if (text) await box.fill(text);
  await page.getByRole("listbox", { name: "Seçenekler" }).getByRole("option", { name: option }).first().click();
}
/** Aranabilir seçim kutusunun tüm seçenekleri (liste açılarak). */
export async function comboOptions(scope: Page | Locator, label: string): Promise<string[]> {
  const page = typeof (scope as Locator).page === "function" ? (scope as Locator).page() : (scope as Page);
  await scope.getByRole("combobox", { name: L(label) }).click();
  const list = page.getByRole("listbox", { name: "Seçenekler" });
  await expect(list).toBeVisible();
  const names = (await list.getByRole("option").allInnerTexts()).map((t) => t.replace(/\s+/g, " ").trim());
  await page.keyboard.press("Escape");
  return names;
}
/** Yerel <select> (role=combobox) seçenek metinleri. */
export async function selectOptions(select: Locator): Promise<string[]> {
  await expect(select).toBeVisible(); // sayfa akışla gelir: kutu yerleşmeden okunmaz
  return (await select.getByRole("option").allInnerTexts()).map((t) => t.trim());
}
/** Yerel <select>'te seçili seçenek. */
export const expectSelected = (select: Locator, label: string) =>
  expect(select.getByRole("option", { name: label, exact: true, selected: true })).toHaveCount(1);

/** Filtre çubuğunu doldurup “Filtrele”ye basar. */
export async function applyFilters(scope: Page | Locator, f: { selects?: Record<string, string>; texts?: Record<string, string> }) {
  for (const [label, option] of Object.entries(f.selects ?? {})) await field(scope, label).selectOption({ label: option });
  for (const [label, text] of Object.entries(f.texts ?? {})) await field(scope, label).fill(text);
  const page = "page" in scope ? scope.page() : scope;
  const before = page.url();
  await scope.getByRole("button", { name: "Filtrele", exact: true }).click();
  await page.waitForURL((u) => u.href !== before, { timeout: 5_000 }).catch(() => {}); // aynı süzgeçte adres değişmez
  await settled(page);
}

// ================================================================================================ yönetici işlemleri
/** Ayrı bir tarayıcı bağlamında yönetici (test_admin) olarak iş yapar; testin kendi oturumuna dokunmaz. */
export async function asAdmin<T>(browser: Browser, fn: (page: Page) => Promise<T>): Promise<T> {
  const ctx = await browser.newContext({ locale: "tr-TR", timezoneId: "Europe/Istanbul" });
  const page = await ctx.newPage();
  try {
    await loginAs(page, "admin");
    return await fn(page);
  } finally {
    await ctx.close();
  }
}

/** Müşteri ekranını (app_modules) açar/kapatır: Roller ve yetkiler › Müşteri ekranları. */
export async function setModule(browser: Browser, code: ModuleCode, enabled: boolean) {
  await asAdmin(browser, async (page) => {
    await page.goto("/merkez/yetkiler/musteri-ekranlari");
    const name = MODULES[code];
    const toggle = page.getByRole("switch", { name: new RegExp(`^${esc(name)} (aç|kapat)$`) });
    if ((await toggle.getAttribute("aria-checked")) !== String(enabled)) {
      await toggle.click();
      // yavaş test veritabanında anahtarın sunucu işlemi 5 sn'yi aşabiliyor (PRJ-67'de beforeAll bu yüzden kırıldı)
      await expect(page.getByRole("switch", { name: `${name} ${enabled ? "kapat" : "aç"}` })).toBeVisible({ timeout: 20_000 });
    }
  });
}

/** Rol yetkilerini değiştirir (Roller ve yetkiler › Merkez/Müşteri rolleri › rol). reseed() eski hâline döndürür. */
export async function setRolePerms(
  browser: Browser,
  opts: { scope: "staff" | "customer"; roleName: string; add?: PermCode[]; remove?: PermCode[] },
) {
  await asAdmin(browser, async (page) => {
    await page.goto(opts.scope === "staff" ? "/merkez/yetkiler/merkez-rolleri" : "/merkez/yetkiler/musteri-rolleri");
    await page.getByRole("link", { name: opts.roleName, exact: true }).first().click();
    for (const code of opts.add ?? []) await page.getByRole("checkbox", { name: PERMS[code], exact: true }).check();
    for (const code of opts.remove ?? []) await page.getByRole("checkbox", { name: PERMS[code], exact: true }).uncheck();
    await page.getByRole("button", { name: "Rolü kaydet" }).click();
    // sayfada başka bir status da var; kaydın bittiği kesin mesajla anlaşılır (bağlam erken kapanırsa kayıt yarıda kalır)
    await expect(page.getByRole("status").filter({ hasText: "Rol kaydedildi." })).toBeVisible({ timeout: 20_000 });
  });
}

/** Veriyi seed hâline döndürür ve bu alanın ön koşulu olan "Projeler" müşteri ekranını açar (seed'de kapalı). */
export async function resetArea(browser: Browser) {
  reseed();
  await setModule(browser, "projeler", true);
}

/** Proje düzenleme formunu (Genel sekmesi, merkez) doldurup kaydeder. Sayfa yönetici oturumunda olmalı. */
export async function editProject(
  page: Page, p: ProjectKey | string,
  f: { name?: string; code?: string; status?: keyof typeof STATUS_OPTION; address?: string; start?: string; end?: string; notes?: string },
) {
  const id = p in P ? P[p as ProjectKey].id : p;
  await page.goto(`/projeler/${id}`);
  if (f.name !== undefined) await field(page, "Proje adı").fill(f.name);
  if (f.code !== undefined) await field(page, "Proje kodu").fill(f.code);
  if (f.status) await field(page, "Durum").selectOption({ label: STATUS_OPTION[f.status] });
  if (f.address !== undefined) await field(page, "Adres").fill(f.address);
  if (f.start !== undefined) await field(page, "Başlangıç").fill(f.start);
  if (f.end !== undefined) await field(page, "Bitiş").fill(f.end);
  if (f.notes !== undefined) await field(page, "Notlar").fill(f.notes);
  await page.getByRole("button", { name: "Kaydet", exact: true }).click();
  await expect(statusMsg(page, "Proje güncellendi.")).toBeVisible();
}
export const setProjectStatus = (browser: Browser, p: ProjectKey, status: keyof typeof STATUS_OPTION) =>
  asAdmin(browser, (page) => editProject(page, p, { status }));

/** Merkez › Projeler › Proje ekle ile yeni proje açar; proje kimliğini ve ?erisim değerini döner. */
export async function createProject(page: Page, o: { org: OrgKey; line: string; name: string; code?: string; address?: string }) {
  await page.goto("/merkez/projeler/ekle");
  await field(page, "Firma").selectOption({ label: ORG[o.org].name });
  await field(page, "Hizmet alanı").selectOption({ label: LINES[o.line] });
  await field(page, "Proje adı").fill(o.name);
  if (o.code) await field(page, "Proje kodu").fill(o.code);
  if (o.address) await field(page, "Adres").fill(o.address);
  await page.getByRole("button", { name: "Projeyi oluştur" }).click();
  await page.waitForURL((u) => /^\/projeler\/[0-9a-f-]{36}$/.test(u.pathname), { timeout: 30_000 });
  const u = new URL(page.url());
  return { id: u.pathname.split("/")[2], erisim: u.searchParams.get("erisim") };
}

/** Benzersiz kısa ek (aynı koşuda çakışmasın). */
export const uniq = () => Date.now().toString(36).slice(-5);

// ================================================================================================ dosyalar
export type UploadFile = { name: string; mimeType: string; buffer: Buffer };

/** En küçük geçerli PDF (1 sayfa). */
export function pdfFile(name = "test.pdf"): UploadFile {
  const objs = ["<</Type/Catalog/Pages 2 0 R>>", "<</Type/Pages/Kids[3 0 R]/Count 1>>", "<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>"];
  let body = "%PDF-1.4\n";
  const offsets: number[] = [];
  objs.forEach((o, i) => {
    offsets.push(body.length);
    body += `${i + 1} 0 obj${o}endobj\n`;
  });
  const xref = body.length;
  body += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  for (const off of offsets) body += `${String(off).padStart(10, "0")} 00000 n \n`;
  body += `trailer<</Size ${objs.length + 1}/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF\n`;
  return { name, mimeType: "application/pdf", buffer: Buffer.from(body, "latin1") };
}

export const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

/** exceljs (kökteki node_modules) ile tek sayfalık .xlsx üretir. */
export async function xlsxFile(rows: (string | number | null)[][], name = "dosya.xlsx", sheet = "Sayfa1"): Promise<UploadFile> {
  const mod = await import(path.join(E2E_DIR, "..", "node_modules", "exceljs", "excel.js"));
  const ExcelJS = mod.default ?? mod;
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet(sheet);
  for (const r of rows) ws.addRow(r);
  const buf = await wb.xlsx.writeBuffer();
  return { name, mimeType: XLSX_MIME, buffer: Buffer.from(buf as ArrayBuffer) };
}

/** .xlsx içeriğini okur: sayfa adları ve ilk sayfanın ilk satırı. */
export async function readXlsx(buf: Buffer): Promise<{ sheets: string[]; header: string[] }> {
  const mod = await import(path.join(E2E_DIR, "..", "node_modules", "exceljs", "excel.js"));
  const ExcelJS = mod.default ?? mod;
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf);
  const sheets = (wb.worksheets as { name: string }[]).map((w) => w.name);
  const first = wb.worksheets[0];
  const header: string[] = [];
  first.getRow(1).eachCell({ includeEmpty: false }, (c: { value: unknown }) => header.push(String(c.value ?? "").trim()));
  return { sheets, header };
}

// ================================================================================================ belgeler (yükleme)
/**
 * Yükleme formunun "Ay" (seçim) ve "Yıl" (metin) alanları. Filtre çubuğunda da "Ay" / "Yıl" seçimleri var ("Tümü"
 * görünümünde dönemli tür olduğu için her zaman). Filtre seçimlerinin erişilebilir adı da yalnız "Ay"dır (etiketin
 * içindeki kutunun kendi değeri ada girmez); ayırt edici olan filtrenin "Tümü" seçeneğidir. "Yıl": formda metin
 * kutusu, filtrede seçim.
 */
export const uploadAy = (page: Page) =>
  page.getByRole("combobox", { name: "Ay", exact: true }).filter({ hasNot: page.getByRole("option", { name: "Tümü", exact: true }) });
export const uploadYil = (page: Page) => page.getByRole("textbox", { name: "Yıl", exact: true });
/** Filtre çubuğunun metin alanları (type=search). */
export const searchField = (scope: Page | Locator, label: string) => scope.getByRole("searchbox", { name: new RegExp(`^\\s*${esc(label)}`) });

/** Belge yükleme formunun dosya alanı (etiket "Dosya *"). */
export const docFileInput = (page: Page) => page.getByLabel(L("Dosya"));

/**
 * Projeler › Belgeler › Belge yükle (merkez). Sayfa yönetici oturumunda olmalı.
 * personnel: aranabilir "Personel" seçimi; inspection: denetim tarihi + vardiya; period: Ay / Yıl.
 */
export async function uploadDocument(
  page: Page,
  p: ProjectKey | string,
  o: {
    category: CatCode; title: string; file?: UploadFile; personnel?: string; visible?: boolean;
    inspection?: { date: string; shift: "Gece" | "Gündüz" }; period?: { month: number; year: number };
  },
) {
  const id = p in P ? P[p as ProjectKey].id : p;
  if (!new URL(page.url(), "http://x").pathname.endsWith(`/projeler/${id}/belgeler`)) await page.goto(`/projeler/${id}/belgeler`);
  // sayfa akışla gelir: form etkileşime hazır olmadan seçilen kategori React durumuna geçmeyebilir (PRJ-93'te
  // "Denetim tarihi" hiç çıkmadı). Türün kendi alanı görünene kadar seçim yinelenir.
  const dependent = o.inspection ? field(page, "Denetim tarihi") : o.period ? uploadAy(page) : o.personnel ? page.getByRole("combobox", { name: L("Personel") }) : null;
  await expect(async () => {
    await field(page, "Kategori").selectOption({ label: CATS[o.category].name });
    if (dependent) await expect(dependent).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout: 20_000 });
  await field(page, "Başlık").fill(o.title);
  if (o.personnel) await chooseOption(page, "Personel", o.personnel);
  if (o.inspection) {
    await field(page, "Denetim tarihi").fill(o.inspection.date);
    await field(page, "Vardiya").selectOption({ label: o.inspection.shift });
  }
  if (o.period) {
    await uploadAy(page).selectOption({ label: monthName(o.period.month) });
    await uploadYil(page).fill(String(o.period.year));
  }
  const file = o.file ?? pdfFile(`${o.title.toLocaleLowerCase("tr").replace(/[^a-z0-9]+/g, "-")}.pdf`);
  await docFileInput(page).setInputFiles(file);
  await expect(page.getByText(`${file.name} yüklendi`)).toBeVisible({ timeout: 30_000 });
  if (o.visible) await page.getByRole("checkbox", { name: "Müşteri bu belgeyi görebilsin (yetkisi varsa)" }).check();
  await page.getByRole("button", { name: "Belgeyi kaydet" }).click();
  await expect(statusMsg(page, "Belge yüklendi.")).toBeVisible({ timeout: 30_000 });
}

/** "Belge türü" çip grubu. */
export const typeChips = (page: Page) => page.getByRole("group", { name: "Belge türü" });
export const chip = (page: Page, label: string, n: number) => typeChips(page).getByRole("link", { name: `${label} (${n})`, exact: true });

// ================================================================================================ Excel aktar
export const IMPORT_TYPES = {
  timesheet: "Puantaj",
  leave: "Yıllık izin bakiyesi",
  personnel: "Personel listesi",
  ledger: "Cari hesap ekstresi",
} as const;
export type ImportType = keyof typeof IMPORT_TYPES;
/** Tür kartı (radyo, sr-only): erişilebilir adı "{başlık} {açıklama}". */
export const importRadio = (page: Page, t: ImportType) => page.getByRole("radio", { name: new RegExp(`^${esc(IMPORT_TYPES[t])}\\s`) });
export const IMPORT_DROP_TEXT = "Dosyayı sürükleyin veya seçmek için tıklayın (.xlsx, en fazla 10 MB)";
/** Sihirbazın dosya alanı: etiket ya yer tutucu metin ya da seçilen dosyanın adıdır. */
export const importFileInput = (page: Page) => page.getByLabel(new RegExp(`^\\s*(${esc(IMPORT_DROP_TEXT)}|\\S+\\.(xlsx|xls|csv))\\s*$`));
export const previewButton = (page: Page) => page.getByRole("button", { name: "Önizle ve doğrula" });
export const commitButton = (page: Page) => page.getByRole("button", { name: /^\d+ satırı içe aktar$/ });
/** Önizleme kutusu: "Toplam satır" + sayı. */
export const tile = (page: Page, label: string, n: number) => pair(page, label, n);

/** Excel aktar sihirbazıyla dosyayı önizler ve içe aktarır (merkez oturumu). Başarı kutusu metnini döner. */
export async function runImport(
  page: Page, p: ProjectKey | string, type: ImportType, file: UploadFile, period?: { month?: number; year?: number },
) {
  const id = p in P ? P[p as ProjectKey].id : p;
  await page.goto(`/projeler/${id}/aktar?tur=${type}`);
  await expect(importRadio(page, type)).toBeChecked();
  if (period?.month) await page.getByRole("combobox", { name: "Ay", exact: true }).selectOption({ label: monthName(period.month) });
  if (period?.year) await page.getByRole("combobox", { name: "Yıl", exact: true }).selectOption(String(period.year));
  await importFileInput(page).setInputFiles(file);
  await previewButton(page).click();
  await expect(commitButton(page)).toBeEnabled({ timeout: 60_000 });
  await commitButton(page).click();
  const done = page.getByRole("status").filter({ hasText: /satır içe aktarıldı/ });
  await expect(done).toBeVisible({ timeout: 60_000 });
  return (await done.innerText()).replace(/\s+/g, " ").trim();
}

/** Personel listesi aktarımı için satırlar (Sicil No, Ad, Soyad; ünvan/görev boş). */
export const newPeopleRows = (n: number, prefix: string) => [
  ["Sicil No", "Ad", "Soyad"],
  ...Array.from({ length: n }, (_, i) => [`${prefix}-${String(i + 1).padStart(2, "0")}`, `Deneme${String.fromCharCode(65 + i)}`, `Kişi${prefix}`]),
];
