/**
 * Ana sayfa (eski src/app/(site)/page.tsx): büyük logo + alt başlık, büyük "Giriş Yap / Panele git", sarı çizgili
 * slogan, hero (başlık + panel çizimi), hizmet alanı kartları, 7 simgeli şerit, özellikler, QR devriye, nasıl çalışır,
 * tazminat hesaplama, SSS, iletişim çağrısı. Statik HTML'e tam çizilir (arama motoru içeriği görür).
 * Hizmet alanları: HTML'de yedek liste (eski sayfanın veritabanına ulaşamadığında gösterdiği liste), tarayıcıda
 * eski sayfanın okuduğu aynı veri (site/hizmet-alanlari loader'ı, oturumsuz) gelince güncellenir.
 */
import { useEffect, useState } from "react";
import { Platform, Pressable, Text, View, type Role } from "react-native";
import {
  ArrowRight, BadgeCheck, BookOpen, CalendarCheck, CalendarDays, CalendarOff, ChevronDown, ClipboardCheck, FileStack, FileText, FolderOpen,
  Globe, Lock, MessageSquare, QrCode, Settings, ShieldCheck, Truck, UserRound, Users, type LucideIcon,
} from "lucide-react-native";
import { BRAND, BRAND_DOMAIN, BRAND_SLOGAN, BRAND_TAGLINE } from "@/lib/brand";
import { FALLBACK_SERVICE_LINES, lineTitle } from "@/lib/lines-shared";
import { faqLd, ldJson, organizationLd, websiteLd } from "@/lib/seo";
import type { ServiceLine } from "@/lib/types";
import { cn } from "~/components/cn";
import { DisLink } from "~/components/dis-link";
import { Ikon } from "~/components/icon";
import { Logo } from "~/components/logo";
import { AuthButton } from "~/components/site/auth-button";
import { JsonLd } from "~/components/site/page-hero";
import { PanelPreview } from "~/components/site/panel-preview";
import { PatrolShowcase } from "~/components/site/patrol-showcase";
import { SeveranceCalculator } from "~/components/site/severance-calculator";
import { DesktopNav, MobileNav } from "~/components/site/site-nav";
import { LineIcon, lineColor, toneColor } from "~/components/ui";
import { veri } from "~/lib/api";
import { sayfaMeta } from "~/lib/site-meta";

const web = Platform.OS === "web";

export function generateMetadata() {
  return sayfaMeta({
    title: `${BRAND} — ${BRAND_TAGLINE}`,
    absoluteTitle: true,
    description:
      "Güvenlik, temizlik, danışma ve tesis yönetimi personelinin özlük evrakı, puantaj, izin, bordro, fatura, cari hesap ve QR devriye süreçlerini tek panelde yönetin.",
    path: "/",
  });
}

/** Referans tasarımdaki (docs/tasarim-referans.jpg) alt şerit başlıkları. */
const strip: { icon: LucideIcon; label: string }[] = [
  { icon: UserRound, label: "Personel Tedariki" },
  { icon: Settings, label: "Operasyonel Yönetim" },
  { icon: Truck, label: "Personel Lojistiği" },
  { icon: FileText, label: "Özlük Evrakları ve Sözleşmeler" },
  { icon: CalendarDays, label: "Puantaj ve İzin Takibi" },
  { icon: FolderOpen, label: "Fatura ve Cari Hesap" },
  { icon: ShieldCheck, label: "Yasal Süreç Takibi" },
];

/** Yalnızca portalda GERÇEKTEN olan işlevler (src/lib/assistant/guide.ts ile tutarlı). */
const features: { icon: LucideIcon; title: string; text: string }[] = [
  {
    icon: Users,
    title: "Personel ve özlük evrakları",
    text: "Personel kartları, iş sözleşmeleri ve özlük evrakları kategorilere ayrılmış olarak tek yerde. Personel listesi Excel ile toplu aktarılabilir.",
  },
  {
    icon: CalendarCheck,
    title: "Puantaj",
    text: "Proje ve ay bazında puantaj dosyaları. Müşteri, kendi projelerinin puantajını panelinden görüntüler ve indirir.",
  },
  {
    icon: CalendarOff,
    title: "İzin yönetimi",
    text: "Yasal yıllık izin hakkı işe giriş ve doğum tarihinden hesaplanır; hafta tatili düşülür, kalan izin bakiyesi izlenir.",
  },
  {
    icon: BookOpen,
    title: "Bordro, fatura ve cari hesap",
    text: "Bordrolar hizmet bazında paylaşılır. Firma bazlı cari hesapta faturalar, tahsilatlar ve güncel bakiye birlikte görünür.",
  },
  {
    icon: QrCode,
    title: "QR devriye sistemi",
    text: "Uygulama kurmadan, görevlinin telefon kamerasıyla: tur başlatılır, noktalar okutulur, atlanan noktalar ve günlük rapor PDF olarak alınır.",
  },
  {
    icon: ClipboardCheck,
    title: "Denetim, savunma ve eğitim",
    text: "Saha denetimleri, savunma ve ihtar tutanakları, eğitim kayıtları, kıyafet ve ekipman teslimleri personel bazında saklanır.",
  },
  {
    icon: FileStack,
    title: "Risk analizi ve form şablonları",
    text: "Risk analizi belgeleri ve sık kullanılan form şablonları (izin talebi, kıyafet teslim, savunma tutanağı gibi) her an elinizin altında.",
  },
  {
    icon: MessageSquare,
    title: "Mesajlaşma ve bildirimler",
    text: "Müşteri ile yönetim merkezi arasında proje bazlı mesajlaşma; yeni mesaj ve belgeler için bildirim.",
  },
  {
    icon: Lock,
    title: "Rol bazlı yetki ve işlem geçmişi",
    text: "Her hesap yalnızca yetkili olduğu firma ve projeleri görür. Personelin kişisel bilgileri müşteri hesaplarına kapalıdır; değişiklikler kayıt altına alınır.",
  },
];

/** Özellik kartlarının simge renkleri (--tone-*); sırayla döner. */
const TONES = ["blue", "emerald", "violet", "amber", "teal", "rose"] as const;

const steps = [
  { title: "Tanışma ve kurulum", text: "İhtiyaçlarınızı dinleriz; firmanız, projeleriniz ve hizmet alanlarınız sisteme tanımlanır." },
  { title: "Personel ve evraklar", text: "Personel kartları ve özlük evrakları işlenir; mevcut listeler Excel ile toplu aktarılabilir." },
  { title: "Günlük operasyon", text: "Yönetim merkezi puantaj, izin, bordro, denetim ve devriye süreçlerini sistem üzerinden yürütür." },
  { title: "Anlık takip", text: "Size tanımlanan hesapla giriş yapar, projelerinizi, belgelerinizi ve cari hesabınızı panelden izlersiniz." },
];

/** Ürün hakkında gerçek sorular; cevaplar portalın bugünkü işleyişini anlatır. FAQPage JSON-LD de buradan. */
const faq = [
  {
    q: `${BRAND} nedir, kimler için uygundur?`,
    a: `${BRAND}; sitelerin, iş merkezlerinin, hastanelerin ve firmaların güvenlik, temizlik, danışma ve tesis yönetimi personeli süreçlerini tek panelde toplayan bir operasyon yönetim platformudur. Personel, evrak, puantaj, izin, bordro, fatura ve devriye bilgileri tek yerde tutulur.`,
  },
  {
    q: "Hesabımı nasıl açarım? Kendim kayıt olabilir miyim?",
    a: "Kendi kendine kayıt yoktur. Hesaplar yönetim merkezi tarafından açılır ve kullanıcı adı ile parola size iletilir. Parolanızı unutursanız merkez sıfırlar.",
  },
  {
    q: "Müşteri olarak hangi bilgileri görebilirim?",
    a: "Yalnızca kendi firmanızın, size erişim verilen projelerine ait bilgileri görürsünüz. Hangi ekranları göreceğiniz hesabınıza tanımlanan role bağlıdır. Personelin TC kimlik numarası, IBAN, adres ve telefon gibi kişisel bilgileri müşteri hesaplarına açılmaz.",
  },
  {
    q: "QR devriye sistemi için ek cihaz ya da uygulama gerekir mi?",
    a: "Hayır. Devriye noktalarına QR etiketleri asılır; görevli etiketleri kendi telefonunun kamerasıyla okutur. Tur, “Devriye başlat / bitir” etiketiyle ve proje PIN’iyle başlatılır. Atlanan noktalar ve günlük devriye raporu PDF olarak alınabilir.",
  },
  {
    q: "Mobil cihazlardan kullanılabilir mi?",
    a: "Evet. Platform tarayıcı üzerinden çalışır; bilgisayar, tablet ve telefondan kurulum gerektirmeden kullanılabilir.",
  },
  {
    q: "Yıllık izin hakları nasıl hesaplanır?",
    a: "Yasal yıllık izin hakkı personelin işe giriş ve doğum tarihinden hesaplanır. Yıllık izinde hafta tatili izin gününden sayılmaz; sistem önerir, gerekirse yönetici düzeltir. Mazeret ve raporlu izinler yıllık izin bakiyesinden düşmez.",
  },
  {
    q: "Verilerimiz nasıl korunuyor?",
    a: "Bağlantılar şifrelidir (HTTPS). Erişim kuralları veritabanı düzeyinde uygulanır: her hesap yalnızca yetkili olduğu kayıtları görebilir. Yapılan değişiklikler işlem geçmişine kaydedilir. Ayrıntılar Gizlilik Politikası ve KVKK Aydınlatma Metni’ndedir.",
  },
  {
    q: "Teklif veya demo nasıl alabilirim?",
    a: "İletişim sayfasındaki formu “Teklif” ya da “Demo talebi” konusuyla doldurmanız yeterli; size en kısa sürede dönüş yapılır.",
  },
];

/** <section aria-labelledby> / <section aria-label> karşılığı (bölge). */
function Section({ id, labelledBy, label, className, children }: { id?: string; labelledBy?: string; label?: string; className?: string; children: React.ReactNode }) {
  return (
    <View nativeID={id} role={"region" as Role} aria-labelledby={labelledBy} aria-label={label} className={className}>
      {children}
    </View>
  );
}

/** Bölüm üst başlığı (küçük, büyük harf). */
function Eyebrow({ children, className }: { children: string; className?: string }) {
  return <Text className={cn("text-sm font-semibold uppercase tracking-wider text-brand-hover", className)}>{children}</Text>;
}

/** Eski <details>/<summary> SSS kartı: başlık düğmesi açar/kapatır; cevap kapalıyken HTML'de durur (gizli). */
function FaqItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  return (
    <View className={cn("site-reveal rounded-2xl border border-border bg-surface px-5 shadow-sm transition-shadow", open && "shadow-card")}>
      <Pressable
        role="button"
        aria-expanded={open}
        onPress={() => setOpen((o) => !o)}
        className="flex cursor-pointer flex-row items-center justify-between gap-4 py-4"
      >
        <Text className="shrink font-medium text-navy">{q}</Text>
        <View className={cn("flex size-8 shrink-0 items-center justify-center rounded-full transition-colors", open ? "bg-brand" : "bg-brand-soft")}>
          <Ikon icon={ChevronDown} className={cn("size-4 transition-transform", open ? "rotate-180 text-white" : "text-brand-hover")} />
        </View>
      </Pressable>
      {(open || web) && <Text className={cn("pb-5 text-sm leading-relaxed text-fg/80", !open && "hidden")}>{a}</Text>}
    </View>
  );
}

function HomeHeader() {
  return (
    <View role="banner" className="relative mx-auto flex w-full max-w-6xl flex-row items-start justify-between gap-3 px-4 pt-5 sm:px-6 sm:pt-6">
      <View className="min-w-0 shrink">
        {/* telefonda orta boy logo (düğme ve menü aynı satıra sığsın), geniş ekranda büyük */}
        <View className="flex flex-row sm:hidden"><Logo gradientId="lm-ring-hm" /></View>
        <View className="hidden flex-row sm:flex"><Logo size="lg" gradientId="lm-ring-hd" /></View>
        <Text className="mt-1 pl-1 text-xs font-medium text-navy/80 sm:text-base">{BRAND_TAGLINE}</Text>
      </View>

      <View className="flex shrink-0 flex-col items-end gap-3">
        <View className="flex flex-row items-center gap-1.5 md:gap-4">
          <DesktopNav lg />
          <AuthButton className="sm:h-12 sm:px-8" textClassName="sm:text-base" />
          <MobileNav lg />
        </View>
        <View className="hidden max-w-xs md:flex">
          <Text className="text-right text-2xl font-semibold italic leading-snug text-navy">{BRAND_SLOGAN}</Text>
          <View aria-hidden className="mt-1 h-1 w-48 -rotate-2 rounded-full bg-accent md:ml-auto" />
        </View>
      </View>
    </View>
  );
}

function ServiceCard({ line }: { line: ServiceLine }) {
  const color = lineColor(line.code);
  return (
    <View
      role="listitem"
      nativeID={`hizmet-${line.code}`}
      className="site-reveal site-lift group relative flex min-h-44 scroll-mt-24 flex-col justify-between overflow-hidden rounded-2xl p-6 shadow-card"
      style={web ? ({ backgroundImage: `linear-gradient(140deg, ${color}, color-mix(in oklab, ${color} 70%, black))` } as object) : { backgroundColor: color }}
    >
      <View className="flex size-12 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/25 backdrop-blur-sm transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110">
        <LineIcon name={line.icon} className="size-7 text-white" />
      </View>
      <View className="relative">
        <Text role="heading" aria-level={3} className="text-lg font-semibold leading-snug text-white">{lineTitle(line.name)}</Text>
        {line.description ? <Text className="mt-1 text-sm leading-snug text-white/90">{line.description}</Text> : null}
      </View>
      <View aria-hidden className="pointer-events-none absolute -bottom-12 -right-10 size-36 rounded-full bg-white/10 transition-transform duration-500 group-hover:scale-125" />
      <View aria-hidden className="pointer-events-none absolute -right-4 -top-8 size-20 rounded-full bg-white/5" />
    </View>
  );
}

export default function Home() {
  const [lines, setLines] = useState<ServiceLine[]>(FALLBACK_SERVICE_LINES);
  useEffect(() => {
    let live = true;
    veri<{ lines: ServiceLine[] }>("site/hizmet-alanlari")
      .then((d) => {
        if (live && d?.lines?.length) setLines(d.lines);
      })
      .catch(() => {
        // ulaşılamazsa yedek liste kalır (eski sayfadaki gibi)
      });
    return () => {
      live = false;
    };
  }, []);

  return (
    <View className="hero-glow flex-1">
      <JsonLd json={ldJson(organizationLd(), websiteLd(), faqLd(faq))} />

      {/* ---------------- Üst kısım: büyük logo + alt başlık | menü + büyük Giriş Yap + slogan ---------------- */}
      <HomeHeader />

      <View role="main" nativeID="icerik" tabIndex={-1} className="focus:outline-none">
        {/* ---------------- Hero: başlık + panel çizimi ---------------- */}
        <Section labelledBy="baslik" className="relative">
          {web && <View aria-hidden className="site-grid pointer-events-none absolute inset-0" />}
          <View aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
            <View className="site-blob absolute -left-20 top-10 size-72 rounded-full bg-brand/15" />
            <View className="site-blob-2 absolute right-0 top-40 size-80 rounded-full bg-accent/20" />
          </View>
          <View
            className={cn(
              "relative mx-auto w-full max-w-6xl items-center gap-12 px-6 pb-14 pt-10 sm:pt-14 lg:gap-14 lg:pb-20",
              web ? "grid lg:grid-cols-[1.05fr_1fr]" : "flex flex-col",
            )}
          >
            <View className="site-rise w-full">
              <View className="flex flex-row">
                <View className="flex flex-row items-center gap-2 rounded-full border border-brand/20 bg-surface/80 px-3.5 py-1.5 shadow-sm backdrop-blur">
                  <View className="relative flex size-2">
                    <View className="absolute inline-flex size-full animate-ping rounded-full bg-brand opacity-60" />
                    <View className="relative inline-flex size-2 rounded-full bg-brand" />
                  </View>
                  <Text className="text-xs font-semibold text-brand-hover sm:text-sm">Tek panelde personel operasyonu</Text>
                </View>
              </View>
              <Text
                nativeID="baslik"
                role="heading"
                aria-level={1}
                className="mt-5 text-[1.85rem] font-bold leading-[1.18] tracking-tight text-navy sm:text-4xl lg:text-[2.7rem]"
              >
                Site ve Firmaların <Text className="site-mark">Personel Tedarik</Text>, Operasyonel Yönetim, Personel Lojistiği ve{" "}
                <Text className="text-brand-hover">Yasal Süreçlerin</Text> Takibi.
              </Text>
              <Text className="mt-5 max-w-xl text-base leading-relaxed text-fg/80 sm:text-lg">
                Özlük evrakından puantaja, izinden bordroya, QR devriyeden cari hesaba kadar bütün süreçler tek yerde. Müşteriniz
                kendi projelerini panelinden anlık izler.
              </Text>
              <View className="mt-7 flex flex-row flex-wrap items-center gap-3">
                <DisLink
                  href="/iletisim?konu=demo"
                  className="inline-flex h-12 flex-row items-center gap-2 rounded-xl bg-brand px-6 shadow-[0_8px_20px_-6px_color-mix(in_oklab,var(--brand)_70%,transparent)] transition hover:-translate-y-0.5 hover:bg-brand-hover"
                >
                  <Text className="text-base font-semibold text-white">Teklif veya demo isteyin</Text>
                  <Ikon icon={ArrowRight} className="size-5 text-white" />
                </DisLink>
                <View className="inline-flex h-12 flex-row items-center gap-2.5 rounded-xl bg-accent px-5 shadow-card">
                  <Ikon icon={Globe} className="size-5 text-accent-fg" />
                  <Text className="text-base font-bold text-accent-fg">{BRAND_DOMAIN}</Text>
                </View>
              </View>
              <View role="list" className="mt-7 flex flex-row flex-wrap gap-x-6 gap-y-2">
                {["Tarayıcıdan, kurulumsuz", "Rol bazlı yetki", "Uygulamasız QR devriye"].map((t) => (
                  <View role="listitem" key={t} className="flex flex-row items-center gap-1.5">
                    <Ikon icon={BadgeCheck} className="size-4 text-success" />
                    <Text className="text-sm font-medium text-fg/80">{t}</Text>
                  </View>
                ))}
              </View>
            </View>
            <View className="site-rise-3 hidden w-full md:flex md:px-8 lg:px-0">
              <PanelPreview />
            </View>
          </View>
        </Section>

        {/* ---------------- Hizmet alanları (renkli kartlar) ---------------- */}
        <Section labelledBy="hizmetler" className="relative mx-auto w-full max-w-6xl px-6 pb-14">
          <View className="site-reveal flex flex-row flex-wrap items-end justify-between gap-3">
            <View className="min-w-0 shrink">
              <Eyebrow>Hizmet alanlarımız</Eyebrow>
              <Text nativeID="hizmetler" role="heading" aria-level={2} className="mt-1 scroll-mt-24 text-2xl font-bold tracking-tight text-navy sm:text-3xl">
                Her hizmet hattı kendi düzeninde
              </Text>
            </View>
            <Text className="max-w-sm text-sm text-fg/75">Projeler hizmet alanına göre ayrılır; personel, evrak ve raporlar o alanın altında toplanır.</Text>
          </View>
          <View role="list" className={cn("mt-7 gap-4", web ? "grid grid-cols-[repeat(auto-fit,minmax(12rem,1fr))]" : "flex flex-col")}>
            {lines.map((line) => (
              <ServiceCard key={line.code} line={line} />
            ))}
          </View>
        </Section>

        {/* ---------------- 7 simgeli şerit ---------------- */}
        <Section label="Hizmet kapsamımız" className="border-y border-border bg-surface">
          <View role="list" className={cn("mx-auto w-full max-w-6xl gap-x-4 gap-y-7 px-6 py-9", web ? "grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7" : "flex flex-row flex-wrap")}>
            {strip.map(({ icon, label }) => (
              <View role="listitem" key={label} className={cn("site-reveal group flex flex-col items-center gap-2.5", !web && "w-[45%]")}>
                <View className="flex size-14 items-center justify-center rounded-2xl bg-brand-soft transition-colors group-hover:bg-brand">
                  <Ikon icon={icon} className="size-7 text-brand group-hover:text-white" />
                </View>
                <Text className="text-center text-sm font-medium text-navy">{label}</Text>
              </View>
            ))}
          </View>
        </Section>

        {/* ---------------- Özellikler ---------------- */}
        <Section id="ozellikler" labelledBy="ozellikler-baslik" className="scroll-mt-6 bg-bg">
          <View className="mx-auto w-full max-w-6xl px-6 py-16 lg:py-20">
            <View className="site-reveal mx-auto max-w-2xl items-center">
              <Eyebrow className="text-center">Özellikler</Eyebrow>
              <Text nativeID="ozellikler-baslik" role="heading" aria-level={2} className="mt-2 text-center text-3xl font-bold tracking-tight text-navy sm:text-4xl">
                Operasyonun her adımı tek panelde
              </Text>
              <Text className="mt-3 text-center text-fg/80">
                Yönetim merkezi işi yürütür; müşteri kendi projelerini, belgelerini ve cari hesabını aynı yerden izler.
              </Text>
            </View>
            <View role="list" className={cn("mt-12 gap-5", web ? "grid sm:grid-cols-2 lg:grid-cols-3" : "flex flex-col")}>
              {features.map(({ icon, title, text }, i) => {
                const tone = TONES[i % TONES.length];
                return (
                  <View
                    role="listitem"
                    key={title}
                    className="site-reveal site-lift group relative overflow-hidden rounded-2xl border border-border bg-surface p-6 shadow-card hover:border-transparent"
                  >
                    <View
                      aria-hidden
                      className="absolute inset-x-0 top-0 h-1 origin-left scale-x-0 transition-transform duration-300 group-hover:scale-x-100"
                      style={{ backgroundColor: toneColor(tone) }}
                    />
                    <View aria-hidden className="flex size-12 items-center justify-center rounded-xl" style={{ backgroundColor: toneColor(tone, true) }}>
                      <Ikon icon={icon} className="size-6" color={toneColor(tone)} />
                    </View>
                    <Text role="heading" aria-level={3} className="mt-4 text-base font-semibold text-navy">{title}</Text>
                    <Text className="mt-1.5 text-sm leading-relaxed text-fg/80">{text}</Text>
                  </View>
                );
              })}
            </View>
          </View>
        </Section>

        {/* ---------------- QR devriye (çizimli) ---------------- */}
        <PatrolShowcase />

        {/* ---------------- Nasıl çalışır ---------------- */}
        <Section id="nasil-calisir" labelledBy="nasil-baslik" className="scroll-mt-6 bg-bg">
          <View className="mx-auto w-full max-w-6xl px-6 py-16 lg:py-20">
            <Eyebrow className="site-reveal">Nasıl çalışır?</Eyebrow>
            <Text nativeID="nasil-baslik" role="heading" aria-level={2} className="mt-2 text-3xl font-bold tracking-tight text-navy sm:text-4xl">
              Dört adımda başlayın
            </Text>
            <View role="list" className={cn("relative mt-12 gap-5", web ? "grid sm:grid-cols-2 lg:grid-cols-4" : "flex flex-col")}>
              {/* adımları birleştiren kesikli çizgi (geniş ekran) */}
              <View aria-hidden className="pointer-events-none absolute left-[12%] right-[12%] top-11 hidden border-t-2 border-dashed border-brand/25 lg:flex" />
              {steps.map((s, i) => (
                <View role="listitem" key={s.title} className="site-reveal site-lift relative rounded-2xl border border-border bg-surface p-6 shadow-card">
                  <View aria-hidden className="relative flex size-11 items-center justify-center rounded-full bg-navy ring-4 ring-surface">
                    <Text className="text-base font-bold text-white">{i + 1}</Text>
                  </View>
                  <Text role="heading" aria-level={3} className="mt-4 font-semibold text-navy">
                    {web ? <Text className="sr-only">{i + 1}. adım: </Text> : null}
                    {s.title}
                  </Text>
                  <Text className="mt-1.5 text-sm leading-relaxed text-fg/80">{s.text}</Text>
                </View>
              ))}
            </View>
          </View>
        </Section>

        {/* ---------------- Kıdem ve ihbar tazminatı hesaplama (hesap @/lib/severance-calc) ---------------- */}
        <Section id="tazminat-hesaplama" labelledBy="tazminat-baslik" className="scroll-mt-6 border-y border-border bg-surface-2/60">
          <View className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
            <View className="site-reveal max-w-2xl">
              <Eyebrow>Hesaplama aracı</Eyebrow>
              <Text nativeID="tazminat-baslik" role="heading" aria-level={2} className="mt-2 text-3xl font-bold tracking-tight text-navy sm:text-4xl">
                Kıdem ve ihbar tazminatı hesaplama
              </Text>
              <Text className="mt-3 text-fg/80">
                İşe giriş ve çıkış tarihini, aylık brüt ücreti girin; kıdem ve ihbar tazminatının brüt, kesinti ve net tutarları
                anında hesaplansın.
              </Text>
            </View>
            <View className="mt-10">
              <SeveranceCalculator />
            </View>
          </View>
        </Section>

        {/* ---------------- SSS ---------------- */}
        <Section id="sss" labelledBy="sss-baslik" className="scroll-mt-6 bg-bg">
          <View className={cn("mx-auto w-full max-w-6xl gap-10 px-6 py-16 lg:py-20", web ? "grid lg:grid-cols-[1fr_2fr]" : "flex flex-col")}>
            <View>
              <Eyebrow>SSS</Eyebrow>
              <Text nativeID="sss-baslik" role="heading" aria-level={2} className="mt-2 text-3xl font-bold tracking-tight text-navy sm:text-4xl">
                Sık sorulan sorular
              </Text>
              <Text className="mt-3 text-fg/80">
                Aradığınız cevabı bulamadıysanız{" "}
                <Text
                  role="link"
                  className="font-medium text-brand-hover underline underline-offset-2 hover:text-navy"
                  {...(web ? ({ href: "/iletisim" } as object) : null)}
                >
                  iletişim formundan
                </Text>{" "}
                bize yazın.
              </Text>
            </View>
            <View className="gap-3">
              {faq.map((f) => (
                <FaqItem key={f.q} q={f.q} a={f.a} />
              ))}
            </View>
          </View>
        </Section>

        {/* ---------------- İletişim çağrısı ---------------- */}
        <Section labelledBy="cta-baslik" className="bg-bg">
          <View className="mx-auto w-full max-w-6xl px-6 pb-16 lg:pb-20">
            <View className="site-reveal site-navy relative overflow-hidden rounded-3xl bg-navy px-6 py-12 shadow-card sm:px-12 sm:py-14">
              {web && <View aria-hidden className="site-grid-dark pointer-events-none absolute inset-0" />}
              <View className="relative flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
                <View className="shrink">
                  <Text nativeID="cta-baslik" role="heading" aria-level={2} className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
                    Teklif veya demo için bize yazın
                  </Text>
                  <Text className="mt-2 max-w-xl text-white/80">
                    Projelerinizi ve ihtiyaçlarınızı kısaca anlatın; {BRAND} ekibi size en kısa sürede dönüş yapsın.
                  </Text>
                  <View role="list" className="mt-4 flex flex-row flex-wrap gap-x-5 gap-y-2">
                    {["Kurulum desteği", "Excel ile toplu aktarım", "Tarayıcıdan, kurulumsuz"].map((t) => (
                      <View role="listitem" key={t} className="flex flex-row items-center gap-1.5">
                        <Ikon icon={BadgeCheck} className="size-4 text-accent" />
                        <Text className="text-sm text-white/85">{t}</Text>
                      </View>
                    ))}
                  </View>
                </View>
                <DisLink
                  href="/iletisim"
                  className="inline-flex h-12 shrink-0 flex-row items-center justify-center gap-2 rounded-lg bg-accent px-6 hover:brightness-105"
                >
                  <Text className="text-base font-semibold text-accent-fg">İletişim formuna gidin</Text>
                  <Ikon icon={ArrowRight} className="size-5 text-accent-fg" />
                </DisLink>
              </View>
            </View>
          </View>
        </Section>
      </View>
    </View>
  );
}
