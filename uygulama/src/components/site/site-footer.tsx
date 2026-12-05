/**
 * Lacivert alt bilgi (eski panel src/components/site/site-footer.tsx). Site sayfaları ve /giris ortak kullanır. Bağlantılar
 * tanıtım sitesine (Next.js) gider. Şirket bilgileri tek kaynaktan: @/lib/site. Hizmet listesi eski paneldeki gibi
 * statik (FALLBACK_SERVICE_LINES; @/lib/lines sunucuya bağlı olduğu için adlar burada).
 */
import type { ReactNode } from "react";
import { Platform, Text, View } from "react-native";
import { Clock, Mail, MapPin, Phone } from "lucide-react-native";
import { BRAND, BRAND_FOOTER, BRAND_TAGLINE } from "@/lib/brand";
import { COMPANY, activeSocial, has, mailHref, telHref } from "@/lib/site";
import { cn } from "../cn";
import { DisLink } from "../dis-link";
import { Ikon } from "../icon";
import { Logo } from "../logo";
import { CompanyAddress, Fact } from "./parts";
import { LEGAL_NAV } from "./site-nav";

const web = Platform.OS === "web";

/** Eski panel src/lib/lines.ts FALLBACK_SERVICE_LINES (kod, ad) ve lineTitle. */
const SERVICE_LINES = [
  { code: "guvenlik", name: "Güvenlik" },
  { code: "temizlik", name: "Temizlik" },
  { code: "danisma_tesis", name: "Danışma" },
  { code: "tesis_yonetimi", name: "Tesis Yönetimi" },
  { code: "teknik_personel", name: "Teknik Personel" },
];
const lineTitle = (name: string) => {
  const n = name.trim();
  return n.toLocaleLowerCase("tr").endsWith("yönetimi") ? n : `${n} Yönetimi`;
};

const linkText = "text-sm text-white/80 underline-offset-2 hover:text-white hover:underline";

function SrOnly({ children }: { children: string }) {
  return web ? <Text className="sr-only">{children}</Text> : null;
}

function Column({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View>
      <Text role="heading" aria-level={2} className="text-sm font-semibold uppercase tracking-wider text-white">{title}</Text>
      <View role="list" className="mt-4 gap-2.5">{children}</View>
    </View>
  );
}

function Item({ href, children }: { href: string; children: string }) {
  return (
    <View role="listitem" className="flex flex-row">
      <DisLink href={href}>
        <Text className={linkText}>{children}</Text>
      </DisLink>
    </View>
  );
}

function InfoRow({ icon, children }: { icon: typeof MapPin; children: ReactNode }) {
  return (
    <View className="flex flex-row gap-2.5">
      <Ikon icon={icon} className="mt-0.5 size-4 shrink-0 text-accent" />
      <Text className="min-w-0 shrink text-sm text-white/80 [overflow-wrap:anywhere]">{children}</Text>
    </View>
  );
}

export function SiteFooter() {
  const year = new Date().getFullYear();
  const social = activeSocial();
  const factLink = "text-white/90 underline-offset-2 hover:text-white hover:underline";
  return (
    <View role="contentinfo" className="bg-navy">
      <View className="border-b border-white/15 px-4 py-5">
        <Text className="text-center text-lg italic text-white sm:text-xl">{BRAND_FOOTER}</Text>
      </View>
      <View
        className={cn(
          "mx-auto w-full max-w-6xl gap-10 px-4 py-12 sm:px-6 lg:py-14",
          web ? "grid sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]" : "flex flex-col",
        )}
      >
        <View className="sm:col-span-2 lg:col-span-1">
          <View className="flex flex-row">
            <Logo dark size="md" gradientId="lm-ring-footer" />
          </View>
          <Text className="mt-3 font-medium text-white">{BRAND_TAGLINE}</Text>
          <Text className="mt-2 max-w-sm text-sm leading-relaxed text-white/75">
            Güvenlik, temizlik, danışma ve tesis yönetimi hizmetlerinde personel, özlük evrakı, puantaj, izin, bordro, fatura ve
            devriye süreçlerini tek panelde yöneten {BRAND} platformu.
          </Text>
          {social.length > 0 && (
            <View role="list" aria-label="Sosyal medya hesaplarımız" className="mt-5 flex flex-row flex-wrap gap-x-4 gap-y-2">
              {social.map((s) => (
                <View role="listitem" key={s.label}>
                  <DisLink href={s.url} target="_blank" rel="noopener noreferrer">
                    <Text className={linkText}>{s.label}</Text>
                  </DisLink>
                </View>
              ))}
            </View>
          )}
        </View>

        <Column title="Hizmetler">
          {SERVICE_LINES.map((l) => (
            <Item key={l.code} href={`/#hizmet-${l.code}`}>{lineTitle(l.name)}</Item>
          ))}
        </Column>

        <View className={cn("gap-10", web ? "grid sm:grid-cols-2 lg:grid-cols-1" : "flex flex-col")}>
          <Column title="Kurumsal">
            <Item href="/hakkimizda">Hakkımızda</Item>
            <Item href="/iletisim">İletişim</Item>
            <Item href="/#sss">Sık sorulan sorular</Item>
            <Item href="/giris">Müşteri ve merkez girişi</Item>
          </Column>
          <Column title="Yasal">
            {LEGAL_NAV.map((l) => (
              <Item key={l.href} href={l.href}>{l.label}</Item>
            ))}
          </Column>
        </View>

        <View>
          <Text role="heading" aria-level={2} className="text-sm font-semibold uppercase tracking-wider text-white">İletişim</Text>
          <View className="mt-4 gap-3">
            <InfoRow icon={MapPin}>
              <SrOnly>Adres: </SrOnly>
              <CompanyAddress />
            </InfoRow>
            {has(COMPANY.phone) && (
              <InfoRow icon={Phone}>
                <SrOnly>Telefon: </SrOnly>
                <Fact value={COMPANY.phone} href={telHref()} className={factLink} />
              </InfoRow>
            )}
            <InfoRow icon={Mail}>
              <SrOnly>E-posta: </SrOnly>
              <Fact value={COMPANY.email} href={mailHref()} className={factLink} />
            </InfoRow>
            {has(COMPANY.workingHours) && (
              <InfoRow icon={Clock}>
                <SrOnly>Çalışma saatleri: </SrOnly>
                <Fact value={COMPANY.workingHours} />
              </InfoRow>
            )}
          </View>
          <View className="mt-5 flex flex-row">
            <DisLink href="/iletisim" className="inline-flex h-10 flex-row items-center rounded-lg bg-accent px-4 hover:brightness-105">
              <Text className="text-sm font-semibold text-accent-fg">İletişim formu</Text>
            </DisLink>
          </View>
        </View>
      </View>

      <View className="border-t border-white/15">
        <View className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-4 py-5 sm:px-6 md:flex-row md:items-center md:justify-between">
          <Text className="text-sm text-white/75">
            © {year} <Fact value={COMPANY.legalName} />{COMPANY.legalName.trim().endsWith(".") ? "" : "."} Tüm hakları saklıdır.
          </Text>
          <Text className="text-sm text-white/60">{BRAND} · {BRAND_TAGLINE}</Text>
        </View>
      </View>
    </View>
  );
}
