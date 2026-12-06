/**
 * lucide-react-native simgesini eski paneldeki gibi sınıfla boyutlandırır ve renklendirir:
 *   <Ikon icon={Search} className="size-4 text-muted" />   (eski: <Search className="size-4 text-muted" />)
 *
 * Web: simge, sınıfları taşıyan bir kutunun içinde %100 boyutta ve `currentColor` ile çizilir; böylece boyut,
 *      konum (absolute, my-auto …), renk (text-*), döndürme (rotate-180, animate-spin) aynı Tailwind CSS'iyle çalışır.
 * Telefon: sınıfların renk ve boyutu simgenin `color` / `width` / `height` özelliklerine aktarılır (react-native-css).
 */
import { useEffect } from "react";
import { Platform, View } from "react-native";
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import { styled } from "react-native-css";
import type { LucideIcon, LucideProps } from "lucide-react-native";
import { cn } from "./cn";

const SIZE = /(^|\s)(size|w|h)-/;
/** Konum sınıfları (telefonda ortalayan kaba taşınır). */
const KONUM = /^(absolute|inset(-[xy])?-|left-|right-|top-|bottom-|z-|pointer-events-)/;

const SPIN = /(^|\s)animate-spin(?=\s|$)/;

/** Çocuğunu sürekli döndürür (web'deki `animate-spin`: 1 sn'de bir tur, doğrusal). */
function Donen({ children }: { children: React.ReactNode }) {
  const aci = useSharedValue(0);
  useEffect(() => {
    aci.value = withRepeat(withTiming(360, { duration: 1000, easing: Easing.linear }), -1, false);
    return () => cancelAnimation(aci);
  }, [aci]);
  const stil = useAnimatedStyle(() => ({ transform: [{ rotate: `${aci.value}deg` }] }));
  return (
    <Animated.View aria-hidden pointerEvents="none" style={stil}>
      {children}
    </Animated.View>
  );
}

const nativeCache =new Map<LucideIcon, React.ComponentType<LucideProps & { className?: string }>>();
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
  // "animate-spin": Reanimated'ın CSS animasyonu SVG'de transform'u canlandıramaz; mağaza derlemesinde
  // "No interpolator factory found for property: transform" ile uygulama çöker (Expo Go'da görünmez).
  // Telefonda simge, kendisini döndüren bir kabın içinde çizilir.
  if (className && SPIN.test(className)) {
    return (
      <Donen>
        <Ikon icon={I} className={className.replace(SPIN, "").trim()} strokeWidth={strokeWidth} color={color} />
      </Donen>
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
