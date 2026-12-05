/**
 * lucide-react-native simgesini eski paneldeki gibi sınıfla boyutlandırır ve renklendirir:
 *   <Ikon icon={Search} className="size-4 text-muted" />   (eski: <Search className="size-4 text-muted" />)
 *
 * Web: simge, sınıfları taşıyan bir kutunun içinde %100 boyutta ve `currentColor` ile çizilir; böylece boyut,
 *      konum (absolute, my-auto …), renk (text-*), döndürme (rotate-180, animate-spin) aynı Tailwind CSS'iyle çalışır.
 * Telefon: sınıfların renk ve boyutu simgenin `color` / `width` / `height` özelliklerine aktarılır (react-native-css).
 */
import { Platform, View } from "react-native";
import { styled } from "react-native-css";
import type { LucideIcon, LucideProps } from "lucide-react-native";
import { cn } from "./cn";

const SIZE = /(^|\s)(size|w|h)-/;
/** Konum sınıfları (telefonda ortalayan kaba taşınır). */
const KONUM = /^(absolute|inset(-[xy])?-|left-|right-|top-|bottom-|z-|pointer-events-)/;

const nativeCache = new Map<LucideIcon, React.ComponentType<LucideProps & { className?: string }>>();
function nativeIcon(I: LucideIcon) {
  let C = nativeCache.get(I);
  if (!C) {
    C = styled(I, {
      className: { target: "style", nativeStyleMapping: { color: "color", width: "width", height: "height" } },
    }) as unknown as React.ComponentType<LucideProps & { className?: string }>;
    nativeCache.set(I, C);
  }
  return C;
}

/** `color`: sınıf yerine doğrudan renk (ör. eski paneldeki `style={{ color: "var(--tone-x)" }}`). */
export function Ikon({ icon: I, className, strokeWidth, color }: { icon: LucideIcon; className?: string; strokeWidth?: number; color?: string }) {
  const sized = Boolean(className && SIZE.test(className));
  if (Platform.OS === "web") {
    return (
      <View
        aria-hidden
        className={cn("shrink-0", className)}
        style={[sized ? null : { width: 24, height: 24 }, color ? ({ color } as object) : null]}
      >
        <I size="100%" color="currentColor" strokeWidth={strokeWidth} />
      </View>
    );
  }
  const C = nativeIcon(I);
  // "absolute inset-y-0 my-auto" (kutunun içinde dikey ortalı simge): telefonda SVG'de auto kenar boşluğu çalışmaz;
  // konum sınıfları ortalayan bir kaba taşınır, simge yalnız boyut/renk sınıflarını alır.
  if (className && /(^|\s)my-auto(\s|$)/.test(className) && /(^|\s)absolute(\s|$)/.test(className)) {
    const parts = className.split(/\s+/).filter(Boolean);
    const konum = parts.filter((c) => KONUM.test(c));
    const kalan = parts.filter((c) => !KONUM.test(c) && c !== "my-auto");
    return (
      <View aria-hidden pointerEvents="none" className={cn(konum.join(" "), "justify-center")}>
        <C className={kalan.join(" ")} size={sized ? undefined : 24} strokeWidth={strokeWidth} color={color} />
      </View>
    );
  }
  return <C aria-hidden className={className} size={sized ? undefined : 24} strokeWidth={strokeWidth} color={color} />;
}
