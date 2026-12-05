/**
 * Sayfa meta verisi: eski Next.js sitesinin ürettiği etiketlerin aynısı (src/lib/seo.ts pageMetadata + src/app/layout.tsx).
 * Rotalar `export const generateMetadata = () => sayfaMeta({...})` ile kullanır; expo-router bunu YALNIZ derlemede
 * (Node, `expo export`) çalıştırıp statik HTML'in <head>'ine yazar. Bu yüzden ortam değişkenleri (SITE_URL,
 * SITE_INDEXABLE, GOOGLE_SITE_VERIFICATION) eski sitedeki gibi derleme anında okunur (@/lib/site); tarayıcı bunlara dokunmaz.
 * Next'teki `metadataBase` burada yok: kanonik, og:url ve görsel adresleri tam adres olarak yazılır (eski çıktıyla aynı).
 */
import type { Metadata } from "expo-server";
import { BRAND, BRAND_TAGLINE } from "@/lib/brand";
import { GOOGLE_SITE_VERIFICATION, SITE_INDEXABLE, SITE_URL, absoluteUrl } from "@/lib/site";

/** Kök düzenin varsayılan açıklaması (eski src/app/layout.tsx). */
const DEFAULT_DESCRIPTION = "Güvenlik, temizlik ve kurumsal tedarik hizmetlerinde personel, puantaj, bordro, fatura ve cari hesap takibi.";
const OG_IMAGE = { url: absoluteUrl("/og-image.png"), width: 1200, height: 630, alt: `${BRAND} — ${BRAND_TAGLINE}`, type: "image/png" };
/** Kapalı arama motoru anahtarında her sayfa (eski kök düzen). */
const NOINDEX_ALL = { index: false, follow: false, googleBot: { index: false, follow: false } };

/** Eski kök düzenin her sayfaya eklediği ortak alanlar. */
function base(robots?: Metadata["robots"]): Metadata {
  return {
    applicationName: BRAND,
    manifest: "/manifest.webmanifest",
    robots: robots ?? (SITE_INDEXABLE ? undefined : NOINDEX_ALL),
    verification: GOOGLE_SITE_VERIFICATION ? { google: GOOGLE_SITE_VERIFICATION } : undefined,
  };
}

/** Kanonik adres: kök "/" eski çıktıdaki gibi sondaki eğik çizgisiz ("https://…app"). */
const canonical = (path: string) => (path === "/" ? SITE_URL : absoluteUrl(path));

/** Herkese açık sayfa (eski pageMetadata): başlık şablonu "… · OPSUYON", kanonik, OG ve Twitter kartı. */
export function sayfaMeta({ title, description, path, absoluteTitle = false }: { title: string; description: string; path: string; absoluteTitle?: boolean }): Metadata {
  const fullTitle = absoluteTitle ? title : `${title} · ${BRAND}`;
  const url = canonical(path);
  return {
    title: fullTitle,
    description,
    ...base(),
    alternates: { canonical: url },
    openGraph: { type: "website", locale: "tr_TR", siteName: BRAND, url, title: fullTitle, description, images: [OG_IMAGE] },
    twitter: { card: "summary_large_image", title: fullTitle, description, images: [OG_IMAGE.url] },
  };
}

/** Giriş sayfası (eski src/app/giris/page.tsx metadata): başlık, açıklama, kanonik; OG/Twitter kartı yok. */
export function girisMeta(): Metadata {
  return {
    title: `Giriş · ${BRAND}`,
    description: `${BRAND} müşteri ve merkez paneline giriş: projeler, personel, puantaj, bordro, cari hesap ve QR devriye raporları.`,
    ...base(),
    alternates: { canonical: absoluteUrl("/giris") },
  };
}

/** Giriş arkası ve devriye sayfaları (eski: kendi düzenlerinde `robots: noindex`). `googleBot`: eski sayfadaki gibi. */
export function kapaliMeta({ title, googleBot = true }: { title?: string; googleBot?: boolean } = {}): Metadata {
  return {
    title: title ? `${title} · ${BRAND}` : `${BRAND} — ${BRAND_TAGLINE}`,
    description: DEFAULT_DESCRIPTION,
    ...base(googleBot ? NOINDEX_ALL : { index: false, follow: false }),
  };
}

/**
 * `generateMetadata` vermeyen sayfaların (panel ekranları, +not-found kabuğu) varsayılan <head> etiketleri: eski kök
 * düzen + panel düzenleri (başlık, açıklama, uygulama adı, manifest, noindex). expo-router +not-found için
 * generateMetadata çalıştırmadığından bunlar +html.tsx'te, sayfa kendi başlığını vermediyse yazılır.
 */
export const VARSAYILAN_KAPALI = {
  title: `${BRAND} — ${BRAND_TAGLINE}`,
  description: DEFAULT_DESCRIPTION,
  applicationName: BRAND,
  manifest: "/manifest.webmanifest",
  robots: "noindex, nofollow",
  googleVerification: GOOGLE_SITE_VERIFICATION || undefined,
};
