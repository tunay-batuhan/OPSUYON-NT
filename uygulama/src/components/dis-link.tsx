/**
 * Panel dışı adres bağlantısı: /api/... dosyaları (PDF, Excel, belge), tanıtım sitesi "/", /giris, /d/...
 * Web: eski paneldeki <a href> ile aynı (aynı sekme; `target="_blank"` verilirse yeni sekme, `download` indirme).
 * Telefon: /api/... dosyaları oturum çereziyle indirilip sistemin önizleme/paylaşma sayfasında açılır (dosyaAc; Safari'de
 * oturum çerezi olmadığından Linking 401 verirdi). Diğer adresler tarayıcıda açılır (Linking), adres API_BASE ile tamamlanır.
 */
import type { ReactNode } from "react";
import { Linking, Platform, Pressable, Text, type GestureResponderEvent } from "react-native";
import { apiUrl } from "~/lib/api";
import { dosyaGoster } from "~/lib/dosya";
import { cn } from "./cn";

export function DisLink({
  href, children, className, textClassName, target, download, rel, onPress, "aria-label": label, title, "aria-current": current,
}: {
  href: string;
  children: ReactNode;
  className?: string;
  /** Çocuk düz metinse onun sınıfı (telefonda metin stili Text'e verilir) */
  textClassName?: string;
  target?: "_blank" | "_self";
  download?: boolean | string;
  rel?: string;
  onPress?: (e: GestureResponderEvent) => void;
  "aria-label"?: string;
  title?: string;
  "aria-current"?: "page";
}) {
  const body = typeof children === "string" || typeof children === "number" ? <Text className={textClassName}>{children}</Text> : children;
  if (Platform.OS === "web") {
    // react-native-web: href verilen View <a> olarak çizilir; tıklama tarayıcıya bırakılır (tam sayfa geçiş / indirme)
    const webProps = { href, title, hrefAttrs: { target, rel: rel ?? (target === "_blank" ? "noopener" : undefined), download } } as object;
    return (
      <Pressable role="link" aria-label={label} aria-current={current} className={cn(className)} onPress={onPress} {...webProps}>
        {body}
      </Pressable>
    );
  }
  return (
    <Pressable
      role="link"
      aria-label={label}
      aria-current={current}
      className={className}
      onPress={(e) => {
        onPress?.(e);
        if (href.startsWith("/api/")) {
          dosyaGoster(href);
          return;
        }
        void Linking.openURL(href.startsWith("/") ? apiUrl(href) : href);
      }}
    >
      {body}
    </Pressable>
  );
}
