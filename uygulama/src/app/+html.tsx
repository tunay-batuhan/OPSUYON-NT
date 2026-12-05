/**
 * Web: her statik HTML sayfasının iskeleti (yalnız `expo export` / geliştirme sunucusunda, Node'da çalışır).
 * Eski Next.js kök düzeninin (src/app/layout.tsx) <head>'i: dil, viewport, simgeler, manifest. Sayfa başlığı,
 * açıklama, kanonik, OG/Twitter ve robots her rotanın `generateMetadata`'sından gelir (`headNodes`, ~/lib/site-meta);
 * vermeyen sayfalara (panel, +not-found kabuğu) eski panel düzenlerinin kapalı (noindex) etiketleri yazılır.
 * Simgeler ve manifest Next.js'te kalır (src/app/favicon.ico, icon.svg, apple-icon.png, manifest.ts): adresleri aynı.
 * Geist yazı tipi tanımı HTML'e gömülür ki sunucuda çizilen tanıtım sayfası ilk boyamada doğru yazıyla görünsün
 * (tarayıcıda ~/lib/web-temel.web.ts aynı tanımı bulunca tekrar eklemez).
 */
import { isValidElement, type PropsWithChildren, type ReactNode } from "react";
import { ScrollViewStyleReset, useServerDocumentContext } from "expo-router/html";
import { VARSAYILAN_KAPALI as V } from "~/lib/site-meta";
import { geistFontCss } from "~/lib/yazi-tipi";

/** Rota kendi meta verisini verdi mi (generateMetadata → headNodes içinde <title>)? */
const hasTitle = (nodes: ReactNode) => Array.isArray(nodes) && nodes.some((n) => isValidElement(n) && n.type === "title");

export default function Root({ children }: PropsWithChildren) {
  const { htmlAttributes, bodyAttributes, headNodes, bodyNodes } = useServerDocumentContext();
  return (
    <html {...htmlAttributes} lang="tr" data-scroll-behavior="smooth">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <ScrollViewStyleReset />
        <style id="geist-font" dangerouslySetInnerHTML={{ __html: geistFontCss() }} />
        {/* generateMetadata'sız sayfa (panel ekranları, ortak kabuk +not-found.html): eski panel düzenlerinin etiketleri */}
        {!hasTitle(headNodes) && (
          <>
            <title>{V.title}</title>
            <meta name="description" content={V.description} />
            <meta name="application-name" content={V.applicationName} />
            <link rel="manifest" href={V.manifest} />
            <meta name="robots" content={V.robots} />
            <meta name="googlebot" content={V.robots} />
            {V.googleVerification ? <meta name="google-site-verification" content={V.googleVerification} /> : null}
          </>
        )}
        {headNodes}
        <link rel="icon" href="/favicon.ico" sizes="48x48" type="image/x-icon" />
        <link rel="icon" href="/icon.svg" sizes="any" type="image/svg+xml" />
        <link rel="apple-touch-icon" href="/apple-icon.png" sizes="180x180" type="image/png" />
      </head>
      <body {...bodyAttributes}>
        {children}
        {bodyNodes}
      </body>
    </html>
  );
}
