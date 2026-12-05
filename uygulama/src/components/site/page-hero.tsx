/**
 * İç sayfaların üst bandı ve yasal metin kabuğu (eski src/components/site/parts.tsx PageHero, LegalPage, longDate,
 * JsonLd). Görünür "Konum" izi (+ BreadcrumbList JSON-LD), tek h1, kısa giriş.
 */
import type { ReactNode } from "react";
import { Platform, Text, View } from "react-native";
import { ChevronRight, Info } from "lucide-react-native";
import { COMPANY_COMPLETE } from "@/lib/site";
import { breadcrumbLd, ldJson } from "@/lib/seo";
import { DisLink } from "../dis-link";
import { Ikon } from "../icon";
import { Prose } from "./prose";

const web = Platform.OS === "web";

/** "2026-11-12" → "12 Kasım 2026" (saat dilimi kaydırmasın diye UTC). */
export const longDate = (iso: string) =>
  new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));

/**
 * Yapılandırılmış veri (schema.org) — yalnız web. İçerik derlemede (statik HTML) yazılır; site adresi derleme anındaki
 * SITE_URL'dir. Tarayıcı ilk çizimde aynı öğeyi kurar, sunucudaki içeriği korur (suppressHydrationWarning).
 */
export function JsonLd({ json }: { json: string }) {
  if (!web) return null;
  return <script type="application/ld+json" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: json }} />;
}

export function PageHero({ title, path, lead, children }: { title: string; path: string; lead?: ReactNode; children?: ReactNode }) {
  return (
    <View className="hero-glow relative overflow-hidden border-b border-border">
      <JsonLd json={ldJson(breadcrumbLd([{ name: title, path }]))} />
      {web && <View aria-hidden className="site-grid pointer-events-none absolute inset-0" />}
      <View aria-hidden className="pointer-events-none absolute -right-24 -top-24 size-72 rounded-full bg-brand/10 blur-2xl" />
      <View className="site-rise relative mx-auto w-full max-w-6xl px-4 pb-12 pt-8 sm:px-6 sm:pb-16 sm:pt-10">
        <View role="navigation" aria-label="Konum">
          <View role="list" className="flex flex-row flex-wrap items-center gap-1">
            <View role="listitem">
              <DisLink href="/">
                <Text className="text-sm text-muted hover:text-fg hover:underline">Ana sayfa</Text>
              </DisLink>
            </View>
            <View role="listitem" aria-hidden>
              <Ikon icon={ChevronRight} className="size-4 text-muted" />
            </View>
            <View role="listitem" aria-current="page">
              <Text className="text-sm font-medium text-fg">{title}</Text>
            </View>
          </View>
        </View>
        <Text role="heading" aria-level={1} className="mt-4 text-3xl font-bold tracking-tight text-navy sm:text-[2.6rem] sm:leading-tight">
          {title}
        </Text>
        <View aria-hidden className="mt-3 h-1 w-16 rounded-full bg-accent" />
        {lead ? <Text className="mt-4 max-w-3xl text-base leading-relaxed text-fg/75 sm:text-lg">{lead}</Text> : null}
        {children}
      </View>
    </View>
  );
}

/** Yasal metin kabuğu: başlık, son güncelleme tarihi, (şirket bilgileri eksikken) taslak notu ve metin. */
export function LegalPage({ title, path, updated, lead, children }: { title: string; path: string; updated: string; lead?: ReactNode; children: ReactNode }) {
  return (
    <>
      <PageHero title={title} path={path} lead={lead}>
        <Text className="mt-4 text-sm text-muted">
          Son güncelleme:{" "}
          <Text className="font-medium text-fg" {...(web ? ({ dateTime: updated } as object) : null)}>
            {longDate(updated)}
          </Text>
        </Text>
      </PageHero>
      <View className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
        {!COMPANY_COMPLETE && (
          <View className="mb-8 flex flex-row items-start gap-2 rounded-xl bg-warning-soft px-4 py-3">
            <Ikon icon={Info} className="mt-0.5 size-4 shrink-0 text-warning" />
            <Text className="shrink text-sm text-warning">Şirket bilgileri henüz tamamlanmadı; işaretli alanlar doldurulduğunda bu metin güncellenecektir.</Text>
          </View>
        )}
        <Prose>{children}</Prose>
      </View>
    </>
  );
}
