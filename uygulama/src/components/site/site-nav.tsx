/**
 * Herkese açık sitenin menüsü (eski panel src/components/site/site-nav.tsx + nav-items.ts). Bağlantılar tanıtım
 * sitesinin adresleridir; panel dışı olanlar DisLink ile (web: tam sayfa geçiş) gider.
 *  - DesktopNav: yatay "Ana menü" (md+, `lg` verilirse lg+); geçerli sayfa aria-current="page".
 *  - MobileNav: "Menüyü aç" / "Menüyü kapat" (aria-expanded, aria-controls), açılan "Ana menü"; Esc, bağlantı ya da
 *    sayfa değişimi kapatır, Esc'te odak düğmeye döner.
 */
import { useEffect, useId, useRef, useState, type ComponentRef } from "react";
import { Platform, Pressable, Text, View } from "react-native";
import { usePathname } from "expo-router";
import { Menu, X } from "lucide-react-native";
import { cn } from "../cn";
import { DisLink } from "../dis-link";
import { Ikon } from "../icon";

const web = Platform.OS === "web";

/** Üst menü (masaüstü + mobil aynı liste). */
export const SITE_NAV = [
  { href: "/#hizmetler", label: "Hizmetler" },
  { href: "/#ozellikler", label: "Özellikler" },
  { href: "/hakkimizda", label: "Hakkımızda" },
  { href: "/iletisim", label: "İletişim" },
] as const;

export const LEGAL_NAV = [
  { href: "/gizlilik-politikasi", label: "Gizlilik Politikası" },
  { href: "/kvkk-aydinlatma-metni", label: "KVKK Aydınlatma Metni" },
  { href: "/cerez-politikasi", label: "Çerez Politikası" },
  { href: "/kullanim-kosullari", label: "Kullanım Koşulları" },
] as const;

const isCurrent = (pathname: string, href: string) => !href.includes("#") && pathname === href;

export function DesktopNav({ lg = false }: { lg?: boolean }) {
  const pathname = usePathname();
  return (
    <View role="navigation" aria-label="Ana menü" className={lg ? "hidden lg:flex" : "hidden md:flex"}>
      <View role="list" className="flex flex-row items-center gap-1">
        {SITE_NAV.map((item) => {
          const current = isCurrent(pathname, item.href);
          return (
            <View role="listitem" key={item.href}>
              <DisLink
                href={item.href}
                aria-current={current ? "page" : undefined}
                className="rounded-lg px-3 py-2 transition-colors hover:bg-brand-soft"
              >
                <Text className={cn("text-sm font-medium hover:text-navy", current ? "text-brand" : "text-navy/80")}>{item.label}</Text>
              </DisLink>
            </View>
          );
        })}
      </View>
    </View>
  );
}

export function MobileNav({ lg = false }: { lg?: boolean }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const id = `site-menu-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const button = useRef<ComponentRef<typeof Pressable>>(null);

  // sayfa değişince kapanır
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setOpen(false);
  }

  useEffect(() => {
    if (!open || !web) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        (button.current as unknown as HTMLElement | null)?.focus?.();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <View className={lg ? "lg:hidden" : "md:hidden"}>
      <Pressable
        ref={button}
        role="button"
        aria-expanded={open}
        aria-controls={id}
        aria-label={open ? "Menüyü kapat" : "Menüyü aç"}
        onPress={() => setOpen((o) => !o)}
        className="flex size-10 items-center justify-center rounded-lg hover:bg-brand-soft"
      >
        <Ikon icon={open ? X : Menu} className="size-6 text-navy" />
      </Pressable>
      {/* eski panel: <nav hidden={!open}> — kapalıyken erişilebilirlik ağacında yok */}
      <View
        nativeID={id}
        role="navigation"
        aria-label="Ana menü"
        className={cn("absolute inset-x-0 top-full border-b border-border bg-surface px-4 pb-4 pt-2 shadow-card", !open && "hidden")}
      >
        <View role="list" className="flex flex-col">
          {SITE_NAV.map((item) => {
            const current = isCurrent(pathname, item.href);
            return (
              <View role="listitem" key={item.href}>
                <DisLink
                  href={item.href}
                  onPress={() => setOpen(false)}
                  aria-current={current ? "page" : undefined}
                  className="block rounded-lg px-3 py-3 hover:bg-brand-soft"
                >
                  <Text className={cn("text-base font-medium", current ? "text-brand" : "text-navy")}>{item.label}</Text>
                </DisLink>
              </View>
            );
          })}
        </View>
      </View>
    </View>
  );
}
