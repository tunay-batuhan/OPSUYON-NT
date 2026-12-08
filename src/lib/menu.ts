import { canAnywhere, isSuperAdmin, type CurrentUser } from "@/lib/auth";
import type { NavChild, NavItem } from "@/components/nav";
import { PAYROLL_CALC_ENABLED } from "@/lib/payroll-shared";

type Def = NavItem & { anyOf?: string[]; staffOnly?: boolean; /** yalnızca Süper Yönetici */ superOnly?: boolean };

/**
 * Alt sayfalar sol menüde açılır liste değil, sayfanın üstünde SEKME olarak görünür (Tunay, 6 Kasım).
 * Sol menüdeki öğe ilk sekmeye gider; sekmeleri <SectionTabs section="..."> çizer (aynı tanımlar).
 */
export type Section = "personel" | "devriye" | "cari";

export function sectionPages(section: Section, user: CurrentUser, on: Set<string>): NavChild[] {
  const can = (perm: string) => canAnywhere(user, perm);
  const customer = user.kind === "customer";
  if (section === "personel") {
    if (!customer) return [];
    const pages: (NavChild & { ok: boolean })[] = [
      { href: "/personel", label: "Tüm Personel", exact: true, ok: can("personnel.read") },
      // Özlük Evrakları: iş sözleşmeleri de burada (Personel Sözleşmeleri sekmesi kalktı)
      { href: "/personel/ozluk", label: "Özlük Evrakları", ok: on.has("personel_ozluk") && (can("personnel.files.read") || can("contracts.read")) },
      { href: "/personel/izinler", label: "Yıllık İzinler", ok: on.has("personel_izin") && can("leaves.read") },
      { href: "/personel/kiyafet", label: "Kıyafet ve Ekipman", ok: on.has("personel_kiyafet") && can("uniform.read") },
    ];
    return pages.filter((p) => p.ok).map(({ href, label, exact }) => ({ href, label, exact }));
  }
  if (section === "devriye") {
    if (customer && !on.has("devriye")) return [];
    const pages: (NavChild & { ok: boolean })[] = [
      { href: "/devriye/rapor", label: "Devriye Kayıtları", ok: can("patrol.read") },
      // proje seçilir; noktalar, etiketler ve PIN o projenin ekranında birlikte yönetilir
      { href: "/devriye/noktalar", label: "Noktalar ve PIN", ok: !customer && can("patrol.manage") },
    ];
    return pages.filter((p) => p.ok).map(({ href, label, exact }) => ({ href, label, exact }));
  }
  // cari (firma bazlı): merkezde Cari Hesap + Fatura girişi + Tahsilat girişi; müşteride Cari Hesap
  // (18 Kasım: ayrı "Faturalar" menüsü / sekmesi kaldırıldı; fatura ve dosyası cari hareketlerinde görülür)
  const pages: (NavChild & { ok: boolean })[] = customer
    ? [
        { href: "/cari-hesap", label: "Cari Hesap", exact: true, ok: on.has("cari_hesap") && can("ledger.read") },
      ]
    : [
        { href: "/cari-hesap", label: "Cari Hesap", exact: true, ok: can("ledger.read") },
        { href: "/cari-hesap/fatura-ekle", label: "Fatura girişi", ok: can("finance.manage") },
        { href: "/cari-hesap/tahsilat-ekle", label: "Tahsilat girişi", ok: can("finance.manage") },
      ];
  return pages.filter((p) => p.ok).map(({ href, label, exact }) => ({ href, label, exact }));
}

/**
 * Bordrolar bölümünün sekmeleri: yüklenen bordrolar ve (merkez) bordro ekle — Puantaj gibi dosya yüklenir.
 * Sistem içinde maaş hesaplama (maaş bordrosu, avanslar, ücret tanımları, bordro şablonu) 23 Kasım 2026'da
 * müşteri isteğiyle kapatıldı; ekranları duruyor, PAYROLL_CALC_ENABLED ile yeniden açılır.
 */
export function payrollPages(user: CurrentUser): NavChild[] {
  const can = (perm: string) => canAnywhere(user, perm);
  const staff = user.kind === "staff";
  const pages: (NavChild & { ok: boolean })[] = [
    { href: "/bordrolar", label: "Bordrolar", exact: true, ok: can("payroll.read") || (staff && can("documents.manage")) },
    { href: "/bordrolar/ekle", label: "Bordro ekle", ok: staff && can("documents.manage") },
    ...(PAYROLL_CALC_ENABLED
      ? [
          { href: "/bordrolar/maas", label: "Maaş bordrosu", ok: can("payroll.run") || can("payroll.read") },
          { href: "/bordrolar/avans", label: "Avanslar", ok: can("payroll.advances") || can("payroll.read") },
          { href: "/bordrolar/ucretler", label: "Ücret tanımları", ok: can("payroll.manage") || can("payroll.read") },
          { href: "/bordrolar/sablon", label: "Bordro şablonu", ok: staff && can("payroll.manage") },
        ]
      : []),
  ];
  return pages.filter((p) => p.ok).map(({ href, label, exact }) => ({ href, label, exact }));
}

/**
 * Müşteri menüsü, müşterinin yazılı isteğine göre (docs/yol-haritasi.md):
 *   Ana Sayfa · Personel · Eğitimler · Bordrolar · Savunmalar ve İhtarlar · Formlar · Puantaj · Denetimler · Devriye Sistemi · Risk Analizi · Cari Hesap   (alt sayfalar sayfada sekme)
 * Her öğe bir "modül"dür; kapalı modüller menüde görünmez (Merkez → Müşteri modülleri).
 */
function customerMenu(user: CurrentUser, on: Set<string>, extra: MenuExtras): NavItem[] {
  const can = (perm: string) => canAnywhere(user, perm);
  const items: NavItem[] = [{ href: "/panel", label: "Ana Sayfa", icon: "home", exact: true }];

  if (on.has("projeler") && can("projects.read")) items.push({ href: "/projeler", label: "Projeler", icon: "projects", match: ["/projeler"] });

  // Personel: Tüm Personel / Özlük Evrakları / Yıllık İzinler / Kıyafet sayfanın üstünde sekme
  const personnel = sectionPages("personel", user, on);
  if (personnel.length) items.push({ href: personnel[0].href, label: "Personel", icon: "personnel", match: ["/personel"] });

  // Eğitimler, Bordrolar, Savunmalar ve İhtarlar: Personel altında değil, üst menüde ayrı sekmeler
  if (on.has("personel_egitim") && can("trainings.read")) items.push({ href: "/egitimler", label: "Eğitimler", icon: "training" });
  if (on.has("personel_bordro")) {
    const payroll = payrollPages(user);
    if (payroll.length) items.push({ href: payroll[0].href, label: "Bordrolar", icon: "payroll", match: ["/bordrolar"] });
  }
  if (on.has("personel_savunma") && can("defenses.read")) items.push({ href: "/savunmalar", label: "Savunmalar ve İhtarlar", icon: "defense" });
  if (on.has("is_planlama") && can("tasks.read")) items.push({ href: "/is-planlama", label: "İş Planlama", icon: "tasks", badge: alertBadge(extra.taskAlerts) });

  if (on.has("formlar") && can("forms.read")) items.push({ href: "/formlar", label: "Formlar", icon: "forms" });

  if (on.has("puantaj") && can("timesheets.read")) items.push({ href: "/puantaj", label: "Puantaj", icon: "timesheets" });
  if (on.has("izin_yonetimi") && can("leaves.read")) items.push({ href: "/izinler", label: "İzin Yönetimi", icon: "leaves" });
  if (on.has("denetimler") && can("inspections.read")) items.push({ href: "/denetimler", label: "Denetimler", icon: "inspections" });
  const patrol = sectionPages("devriye", user, on);
  if (patrol.length) items.push({ href: patrol[0].href, label: "Devriye Sistemi", icon: "patrol", match: ["/devriye"] });
  if (on.has("ziyaretci") && can("visitors.read")) items.push({ href: "/ziyaretciler", label: "Ziyaretçi Takip", icon: "visitors" });

  if (on.has("risk_analizi") && can("risk.read")) items.push({ href: "/risk-analizi", label: "Risk Analizi", icon: "risk" });
  // yalnız web (telefon uygulamasında bu ekranlar yok): kabuk verisi telefona giderken süzülür
  if (on.has("acil_durum") && can("emergency.read")) items.push({ href: "/acil-durum", label: "Acil Durum ve Tahliye", icon: "emergency", webOnly: true });
  if (on.has("kayip_buluntu") && can("lostfound.read")) items.push({ href: "/kayip-buluntu", label: "Kayıp ve Buluntu", icon: "lostfound", webOnly: true });
  if (on.has("demirbas") && can("assets.read")) items.push({ href: "/demirbas", label: "Demirbaş ve Varlık", icon: "assets", webOnly: true });

  const cari = sectionPages("cari", user, on);
  if (cari.length) items.push({ href: cari[0].href, label: "Cari Hesap", icon: "ledger", match: ["/cari-hesap"] });

  if (on.has("mesajlar") && (can("messages.use") || can("messages.manage"))) items.push({ href: "/mesajlar", label: "Mesajlar", icon: "messages" });
  return items;
}

/** Merkez menüsü: yönetim ekranları (müşterinin göreceği belgeleri merkez yükler). */
function staffMenu(user: CurrentUser, extra: MenuExtras): NavItem[] {
  const payroll = payrollPages(user);
  const defs: Def[] = [
    { href: "/merkez", label: "Ana Sayfa", icon: "home", exact: true },
    // Doğrudan merkez sayfalarına: /projeler ve /personel merkez kullanıcısını sunucuda yönlendirir; o yönlendirme
    // ikinci bir sayfa geçişi demek (ilerleme çubuğu iki kez, iki farklı iskelet görünüyordu).
    { href: "/merkez/projeler", label: "Projeler", icon: "projects", anyOf: ["projects.read"], match: ["/projeler", "/merkez/projeler"] },
    { href: "/merkez/personel", label: "Personel", icon: "personnel", anyOf: ["personnel.read"], match: ["/personel", "/merkez/personel"] },
    // Eğitimler: müşteridekiyle aynı liste + "Eğitim ekle" (evrak ekleme ekranı, kategori Eğitim seçili)
    { href: "/egitimler", label: "Eğitimler", icon: "training", anyOf: ["trainings.read"] },
    { href: "/puantaj", label: "Puantaj", icon: "timesheets", anyOf: ["timesheets.read"] },
    { href: "/izinler", label: "İzin Yönetimi", icon: "leaves", anyOf: ["leaves.read"] },
    ...(payroll.length ? [{ href: payroll[0].href, label: "Bordrolar", icon: "payroll" as const, match: ["/bordrolar"] }] : []),
    // her merkez kullanıcısı görür: saha görevlerini görme yetkisi olmasa da kendisine atanan merkez görevleri buradadır
    { href: "/is-planlama", label: "İş Planlama", icon: "tasks", badge: alertBadge(extra.taskAlerts) },
    { href: "/formlar", label: "Formlar", icon: "forms", anyOf: ["forms.read"] },
    { href: "/denetimler", label: "Denetimler", icon: "inspections", anyOf: ["inspections.read"] },
    { href: "/devriye/rapor", label: "Devriye Sistemi", icon: "patrol", anyOf: ["patrol.read", "patrol.manage"], match: ["/devriye"] },
    { href: "/ziyaretciler", label: "Ziyaretçi Takip", icon: "visitors", anyOf: ["visitors.read"] },
    { href: "/risk-analizi", label: "Risk Analizi", icon: "risk", anyOf: ["risk.read"] },
    { href: "/acil-durum", label: "Acil Durum ve Tahliye", icon: "emergency", anyOf: ["emergency.read"], webOnly: true },
    { href: "/kayip-buluntu", label: "Kayıp ve Buluntu", icon: "lostfound", anyOf: ["lostfound.read"], webOnly: true },
    { href: "/demirbas", label: "Demirbaş ve Varlık", icon: "assets", anyOf: ["assets.read"], webOnly: true },
    { href: "/cari-hesap", label: "Cari Hesap", icon: "ledger", anyOf: ["ledger.read"], match: ["/cari-hesap"] },
    { href: "/mesajlar", label: "Mesajlar", icon: "messages", anyOf: ["messages.use", "messages.manage"] },
    // satış: müşterinin yanında tabletten teklif (yalnızca merkez)
    { href: "/teklifler", label: "Teklifler", icon: "offers", anyOf: ["offers.read", "offers.manage"] },
    { href: "/merkez/firmalar", label: "Firmalar", icon: "organizations", anyOf: ["organizations.read"], group: "Yönetim" },
    { href: "/merkez/kullanicilar", label: "Kullanıcılar & hesaplar", icon: "users", anyOf: ["users.read"], group: "Yönetim" },
    { href: "/merkez/yetkiler", label: "Roller ve yetkiler", icon: "modules", anyOf: ["access.manage"], group: "Yönetim", match: ["/merkez/yetkiler", "/merkez/moduller"] },
    { href: "/merkez/islem-gecmisi", label: "İşlem geçmişi", icon: "audit", anyOf: ["audit.read"], group: "Yönetim" },
    // web sitesindeki iletişim formundan gelen mesajlar (şimdilik yalnızca Süper Yönetici; sayfa da sunucuda denetler)
    { href: "/merkez/iletisim-talepleri", label: "İletişim talepleri", icon: "inbox", group: "Yönetim", superOnly: true },
  ];
  return defs
    .filter((d) => (!d.anyOf || d.anyOf.some((p) => canAnywhere(user, p))) && (!d.superOnly || isSuperAdmin(user)))
    .map((d) => {
      // Devriye alt sayfaları (Rapor, Noktalar, Yeni nokta) sayfada sekme; menüdeki öğe ilk sekmeye gider
      const href = d.icon === "patrol" ? (sectionPages("devriye", user, new Set())[0]?.href ?? d.href) : d.href;
      return { href, label: d.label, icon: d.icon, exact: d.exact, group: d.group, match: d.match, badge: d.badge, webOnly: d.webOnly };
    });
}

export type MenuExtras = { /** İş Planlama: ilgilenilmesi gereken görev sayısı */ taskAlerts?: number };

const alertBadge = (n?: number) => (n ? String(n > 99 ? "99+" : n) : undefined);

export function menuFor(user: CurrentUser, enabledModules: Set<string>, extra: MenuExtras = {}): NavItem[] {
  if (user.kind === "personnel") return [];
  return user.kind === "customer" ? customerMenu(user, enabledModules, extra) : staffMenu(user, extra);
}
