/**
 * Hakkımızda (eski src/app/(site)/(sayfalar)/hakkimizda/page.tsx). Yalnızca ürünün bugün yaptıkları anlatılır;
 * kuruluş yılı, müşteri sayısı, sertifika gibi bilgiler şirket tarafından verilmeden eklenmemeli.
 */
import { Fragment, type ReactNode } from "react";
import { Platform, Text, View, type Role } from "react-native";
import { ArrowRight, Building2, Eye, ListChecks, ShieldCheck, Zap, type LucideIcon } from "lucide-react-native";
import { BRAND, BRAND_FOOTER, BRAND_TAGLINE } from "@/lib/brand";
import { COMPANY, has, mailHref } from "@/lib/site";
import { cn } from "~/components/cn";
import { DisLink } from "~/components/dis-link";
import { Ikon } from "~/components/icon";
import { PageHero } from "~/components/site/page-hero";
import { CompanyAddress, Fact } from "~/components/site/parts";
import { toneColor, type AccentTone } from "~/components/ui";
import { sayfaMeta } from "~/lib/site-meta";

const web = Platform.OS === "web";

export function generateMetadata() {
  return sayfaMeta({
    title: "Hakkımızda",
    description: `${BRAND}: güvenlik, temizlik, danışma ve tesis yönetimi personel operasyonlarını şeffaf ve düzenli biçimde yöneten operasyonel personel süreç yönetimi platformu.`,
    path: "/hakkimizda",
  });
}

const values: { icon: LucideIcon; title: string; tone: AccentTone; text: string }[] = [
  {
    icon: ShieldCheck,
    title: "Daha güvenli",
    tone: "blue",
    text: "Her hesap yalnızca yetkili olduğu firma ve projeleri görür. Personelin kişisel bilgileri müşteri hesaplarına kapalıdır; yapılan değişiklikler kayıt altına alınır.",
  },
  {
    icon: ListChecks,
    title: "Daha düzenli",
    tone: "emerald",
    text: "Özlük evrakı, puantaj, izin, bordro, fatura ve devriye kayıtları dağınık dosyalar yerine tek yerde, proje ve hizmet alanına göre düzenli durur.",
  },
  {
    icon: Zap,
    title: "Daha verimli",
    tone: "amber",
    text: "Yasal izin hakkı hesabı, toplu personel aktarımı, QR ile devriye ve hazır form şablonları tekrar eden işleri kısaltır.",
  },
];

const body = "text-base leading-relaxed text-fg/85";

function H2({ id, className, children }: { id?: string; className?: string; children: ReactNode }) {
  return (
    <Text nativeID={id} role="heading" aria-level={2} className={cn("text-2xl font-bold text-navy", className)}>
      {children}
    </Text>
  );
}

export default function AboutPage() {
  const companyRows: [string, ReactNode][] = [
    ["Unvan", <Fact key="u" value={COMPANY.legalName} />],
    ["Adres", <CompanyAddress key="a" />],
    ["E-posta", <Fact key="e" value={COMPANY.email} href={mailHref()} />],
    ...(
      [
        ["Vergi dairesi", COMPANY.taxOffice],
        ["Vergi no", COMPANY.taxNumber],
        ["MERSİS no", COMPANY.mersis],
        ["Ticaret sicil no", COMPANY.tradeRegistry],
        ["KEP adresi", COMPANY.kep],
      ] as [string, string][]
    ).filter(([, v]) => has(v)),
  ];

  return (
    <>
      <PageHero
        title="Hakkımızda"
        path="/hakkimizda"
        lead={`${BRAND} — ${BRAND_TAGLINE}. Sitelerin ve firmaların personel operasyonlarını tek platformda, şeffaf biçimde yönetmek için çalışıyoruz.`}
      />

      <View className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6 lg:py-16">
        <View className={cn("gap-10", web ? "grid lg:grid-cols-[1.6fr_1fr]" : "flex flex-col")}>
          <View role={"region" as Role} aria-labelledby="biz-baslik" className="gap-4">
            <H2 id="biz-baslik">Biz kimiz?</H2>
            <Text className={body}>
              {BRAND}, <Fact value={COMPANY.legalName} /> tarafından işletilen bir operasyonel personel süreç yönetimi platformudur.
              Güvenlik, temizlik, danışma, tesis yönetimi ve teknik personel hizmetlerinde personelin günlük yönetimini ve bu
              yönetimin bütün kayıtlarını tek bir yerde toplar.
            </Text>
            <Text className={body}>
              Sahada çalışan personelin yönetimi; özlük evrakının eksiksiz tutulmasından puantaja, yıllık izin hakkının doğru
              hesaplanmasından bordroya, denetimlerden devriyeye kadar pek çok ayrıntı içerir. Bu ayrıntılar çoğu zaman e-posta,
              kâğıt ve dağınık dosyalar arasında kaybolur. {BRAND} bunları tek panelde, proje ve hizmet alanına göre düzenler.
            </Text>
            <H2 className="pt-4">Nasıl çalışıyoruz?</H2>
            <Text className={body}>
              Yönetim merkezimiz operasyonu sistem üzerinden yürütür: personel kartlarını ve evrakları işler, puantaj ve bordroları
              paylaşır, izinleri ve denetimleri kaydeder, cari hesabı günceller. Müşterilerimiz ise kendilerine tanımlanan
              hesaplarla yalnızca kendi projelerine ait bilgileri, istedikleri an panelden izler.
            </Text>
            <Text className={body}>
              Platform tarayıcı üzerinden çalışır; bilgisayar, tablet ve telefondan kurulum gerektirmeden kullanılır. Devriye gibi
              saha işleri için görevlinin kendi telefonunun kamerası yeterlidir.
            </Text>
          </View>

          <View
            role={"complementary" as Role}
            aria-labelledby="sirket-baslik"
            className="h-fit self-start overflow-hidden rounded-2xl border border-border bg-surface p-6 shadow-card lg:sticky lg:top-24"
          >
            <View aria-hidden className="-mx-6 -mt-6 mb-5 h-1.5 bg-gradient-to-r from-brand via-navy to-accent" />
            <View className="flex flex-row items-center gap-2">
              <Ikon icon={Building2} className="size-5 text-brand-hover" />
              <H2 id="sirket-baslik" className="text-lg">Şirket bilgileri</H2>
            </View>
            <View className="mt-4 gap-3">
              {companyRows.map(([k, val]) => (
                <Fragment key={k}>
                  <View>
                    <Text className="text-sm text-muted">{k}</Text>
                    <Text className="mt-0.5 text-sm font-medium text-fg [overflow-wrap:anywhere]">{val}</Text>
                  </View>
                </Fragment>
              ))}
            </View>
          </View>
        </View>

        <View role={"region" as Role} aria-labelledby="ilkeler-baslik" className="mt-16">
          <H2 id="ilkeler-baslik">İlkelerimiz</H2>
          <Text className="mt-2 text-lg italic text-navy/80">{BRAND_FOOTER}</Text>
          <View role="list" className={cn("mt-8 gap-5", web ? "grid md:grid-cols-3" : "flex flex-col")}>
            {values.map(({ icon, title, text, tone }) => (
              <View role="listitem" key={title} className="site-lift rounded-2xl border border-border bg-surface p-6 shadow-card">
                <View aria-hidden className="flex size-12 items-center justify-center rounded-xl" style={{ backgroundColor: toneColor(tone, true) }}>
                  <Ikon icon={icon} className="size-6" color={toneColor(tone)} />
                </View>
                <Text role="heading" aria-level={3} className="mt-4 text-lg font-semibold text-navy">{title}</Text>
                <Text className="mt-1.5 text-sm leading-relaxed text-fg/80">{text}</Text>
              </View>
            ))}
          </View>
        </View>

        <View
          role={"region" as Role}
          aria-labelledby="seffaflik-baslik"
          className={cn(
            "site-navy relative mt-16 items-center gap-6 overflow-hidden rounded-3xl bg-navy p-8 sm:p-10",
            web ? "grid md:grid-cols-[1fr_auto]" : "flex flex-col",
          )}
        >
          {web && <View aria-hidden className="site-grid-dark pointer-events-none absolute inset-0" />}
          <View className="relative w-full">
            <View className="flex flex-row items-center gap-2">
              <Ikon icon={Eye} className="size-6 text-accent" />
              <H2 id="seffaflik-baslik" className="text-white">Şeffaf yönetim</H2>
            </View>
            <Text className="mt-2 max-w-2xl text-white/80">
              Projelerinizde neler olup bittiğini görmek için bizi aramanıza gerek kalmasın. Size uygun yapıyı birlikte kuralım.
            </Text>
          </View>
          <DisLink
            href="/iletisim"
            className="relative inline-flex h-12 shrink-0 flex-row items-center justify-center gap-2 rounded-lg bg-accent px-6 hover:brightness-105"
          >
            <Text className="text-base font-semibold text-accent-fg">Bizimle iletişime geçin</Text>
            <Ikon icon={ArrowRight} className="size-5 text-accent-fg" />
          </DisLink>
        </View>
      </View>
    </>
  );
}
