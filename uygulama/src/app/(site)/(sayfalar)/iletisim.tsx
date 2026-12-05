/**
 * İletişim (eski src/app/(site)/(sayfalar)/iletisim/page.tsx). Form damgası sayfa açılınca "iletisim" loader'ından
 * alınır (en az 3 sn sonra gönderilebilir); `?konu=demo` gibi bir adres konuyu önceden seçer.
 */
import { Fragment, type ReactNode } from "react";
import { Platform, Text, View, type Role } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { Building2, Clock, Mail, MapPin, Phone, type LucideIcon } from "lucide-react-native";
import { BRAND } from "@/lib/brand";
import { COMPANY, has, mailHref, telHref } from "@/lib/site";
import { cn } from "~/components/cn";
import { DisLink } from "~/components/dis-link";
import { Ikon } from "~/components/icon";
import { ContactForm } from "~/components/site/contact-form";
import { PageHero } from "~/components/site/page-hero";
import { CompanyAddress, Fact } from "~/components/site/parts";
import { sayfaMeta } from "~/lib/site-meta";

const web = Platform.OS === "web";

export function generateMetadata() {
  return sayfaMeta({
    title: "İletişim",
    description: `${BRAND} için teklif, demo, destek ve diğer talepleriniz için iletişim formu, telefon, e-posta ve adres bilgileri.`,
    path: "/iletisim",
  });
}

const linkCls = "font-semibold text-brand-hover underline-offset-2 hover:underline";

export default function ContactPage() {
  const { konu } = useLocalSearchParams<{ konu?: string }>();
  const topic = typeof konu === "string" ? konu : undefined;

  const rows = (
    [
      { icon: MapPin, label: "Adres", value: <CompanyAddress /> },
      has(COMPANY.phone) && { icon: Phone, label: "Telefon", value: <Fact value={COMPANY.phone} href={telHref()} className={linkCls} /> },
      { icon: Mail, label: "E-posta", value: <Fact value={COMPANY.email} href={mailHref()} className={linkCls} /> },
      has(COMPANY.workingHours) && { icon: Clock, label: "Çalışma saatleri", value: <Fact value={COMPANY.workingHours} /> },
    ] as ({ icon: LucideIcon; label: string; value: ReactNode } | false)[]
  ).filter((r) => !!r);
  const facts: [string, string][] = (
    [["Vergi dairesi", COMPANY.taxOffice], ["Vergi no", COMPANY.taxNumber], ["MERSİS", COMPANY.mersis], ["Ticaret sicil no", COMPANY.tradeRegistry], ["KEP", COMPANY.kep]] as [string, string][]
  ).filter(([, v]) => has(v));

  return (
    <>
      <PageHero
        title="İletişim"
        path="/iletisim"
        lead="Teklif, demo, destek ya da aklınıza takılan her konuda bize yazın. Mesajınızı inceleyip en kısa sürede dönüş yapıyoruz."
      />
      <View className={cn("mx-auto w-full max-w-6xl gap-10 px-4 py-12 sm:px-6 lg:py-16", web ? "grid lg:grid-cols-[1fr_1.6fr]" : "flex flex-col")}>
        <View role={"region" as Role} aria-labelledby="bilgiler-baslik" className="min-w-0">
          <Text nativeID="bilgiler-baslik" role="heading" aria-level={2} className="text-xl font-bold text-navy">İletişim bilgileri</Text>
          <View className="mt-5 gap-3">
            {rows.map(({ icon, label, value }) => (
              <View key={label} className="site-lift flex flex-row gap-4 rounded-2xl border border-border bg-surface p-4 shadow-sm">
                <View
                  aria-hidden
                  className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand shadow-[0_6px_14px_-4px_color-mix(in_oklab,var(--brand)_60%,transparent)]"
                >
                  <Ikon icon={icon} className="size-5 text-white" />
                </View>
                <View className="min-w-0 shrink [overflow-wrap:anywhere]">
                  <Text className="text-xs font-semibold uppercase tracking-wider text-muted">{label}</Text>
                  <Text className="mt-0.5 text-base text-fg">{value}</Text>
                </View>
              </View>
            ))}
          </View>

          <View className="mt-6 rounded-2xl border border-border bg-surface p-5">
            <View className="flex flex-row items-center gap-2">
              <Ikon icon={Building2} className="size-5 text-brand-hover" />
              <Text role="heading" aria-level={3} className="text-base font-semibold text-navy">Şirket bilgileri</Text>
            </View>
            <View className={cn("mt-3 gap-x-4 gap-y-2", web ? "grid grid-cols-[auto_1fr]" : "flex flex-col")}>
              {[["Unvan", <Fact key="u" value={COMPANY.legalName} />] as [string, ReactNode], ...facts].map(([k, v]) => (
                <Fragment key={k}>
                  <Text className="text-sm text-muted">{k}</Text>
                  <Text className="text-sm text-fg [overflow-wrap:anywhere]">{v}</Text>
                </Fragment>
              ))}
            </View>
          </View>

          <View className="mt-6 rounded-2xl border border-brand/15 bg-brand-soft/60 p-4">
            <Text className="text-sm leading-relaxed text-fg/80">
              <Text className="font-semibold text-navy">Müşterimiz misiniz?</Text>{" "}
              <DisLink href="/giris" textClassName="font-semibold text-brand-hover underline underline-offset-2 hover:text-navy">Giriş sayfasından</DisLink>{" "}
              panelinize ulaşabilirsiniz. Parolanızı unuttuysanız bu formdan “Destek” konusuyla yazın; parolanız yönetim merkezi tarafından sıfırlanır.
            </Text>
          </View>
        </View>

        <View
          role={"region" as Role}
          aria-labelledby="form-baslik"
          className="relative min-w-0 overflow-hidden rounded-3xl border border-border bg-surface p-5 shadow-[0_2px_4px_rgb(12_31_69/0.05),0_24px_48px_-16px_rgb(12_31_69/0.2)] sm:p-8"
        >
          <View aria-hidden className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-brand via-navy to-accent" />
          <Text nativeID="form-baslik" role="heading" aria-level={2} className="text-xl font-bold text-navy">Bize yazın</Text>
          <Text className="mb-6 mt-1 text-sm text-muted">Formdaki bilgiler yalnızca talebinizi yanıtlamak için kullanılır.</Text>
          <ContactForm defaultTopic={topic} />
        </View>
      </View>
    </>
  );
}
