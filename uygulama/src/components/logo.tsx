/**
 * Logo (eski panel src/components/logo.tsx): çizim YALNIZCA @/lib/logo-art'tan gelir (tek kaynak).
 * Panel adresine giden logo uygulama içinde (expo-router Link), "/" gibi panel dışı adrese giden logo DisLink ile gider.
 */
import { Link, type Href } from "expo-router";
import { Text, View } from "react-native";
import { LinkPressable } from "./link-pressable";
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from "react-native-svg";
import { BRAND, BRAND_WORD } from "@/lib/brand";
import { LOGO_GRADIENT, LOGO_RING, LOGO_SHAPES, LOGO_VIEWBOX } from "@/lib/logo-art";
import { PANEL } from "~/lib/gezinme";
import { cn } from "./cn";
import { DisLink } from "./dis-link";

/**
 * `gradientId`: aynı sayfada gizlenebilen bir logo varsa ona AYRI bir kimlik verin (eski paneldeki gibi).
 * Boyut: `className` (size-8 / size-10 / size-14).
 */
export function LogoMark({ className, gradientId = "lm-ring" }: { className?: string; gradientId?: string }) {
  const g = LOGO_GRADIENT;
  return (
    <View className={className} aria-hidden>
      <Svg viewBox={`0 0 ${LOGO_VIEWBOX} ${LOGO_VIEWBOX}`} width="100%" height="100%">
        <Defs>
          <LinearGradient id={gradientId} x1={g.x1} y1={g.y1} x2={g.x2} y2={g.y2} gradientUnits="userSpaceOnUse">
            {g.stops.map((s) => <Stop key={s.offset} offset={s.offset} stopColor={s.color} />)}
          </LinearGradient>
        </Defs>
        <Circle cx={LOGO_RING.cx} cy={LOGO_RING.cy} r={LOGO_RING.r} fill="none" stroke={`url(#${gradientId})`} strokeWidth={LOGO_RING.strokeWidth} />
        {LOGO_SHAPES.map((sh, i) =>
          sh.kind === "circle" ? (
            <Circle key={i} cx={sh.cx} cy={sh.cy} r={sh.r} fill={sh.fill} stroke={sh.stroke} strokeWidth={sh.strokeWidth} />
          ) : (
            <Path
              key={i}
              d={sh.d}
              fill={sh.fill ?? "none"}
              stroke={sh.stroke}
              strokeWidth={sh.strokeWidth}
              strokeLinecap={sh.cap}
              strokeLinejoin={sh.join}
            />
          ),
        )}
      </Svg>
    </View>
  );
}

export function Logo({
  className, href = "/", dark = false, size = "md", gradientId,
}: { className?: string; href?: string; dark?: boolean; size?: "sm" | "md" | "lg"; gradientId?: string }) {
  const box = size === "lg" ? "size-14" : size === "sm" ? "size-8" : "size-10";
  const body = (
    <>
      <View className={cn("flex items-center justify-center rounded-full", dark && "bg-white", box)}>
        <LogoMark gradientId={gradientId} className={box} />
      </View>
      {/* işaret "O" harfidir; "PSUYON" ile arasında küçük bir nefes payı bırakılır (bitişik durmasın) */}
      <Text
        aria-hidden
        className={cn(
          "font-extrabold tracking-[-0.4px]",
          dark ? "text-white" : "text-navy",
          size === "lg" ? "ml-0.5 text-4xl" : size === "sm" ? "ml-0.5 text-lg" : "ml-1 text-2xl",
        )}
      >
        {BRAND_WORD}
      </Text>
    </>
  );
  const cls = cn("inline-flex flex-row items-center font-extrabold tracking-tight", className);
  if (!PANEL.test(href.split(/[?#]/)[0])) {
    return (
      <DisLink href={href} aria-label={BRAND} className={cls}>
        {body}
      </DisLink>
    );
  }
  return (
    <Link href={href as Href} asChild>
      <LinkPressable aria-label={BRAND} className={cls}>
        {body}
      </LinkPressable>
    </Link>
  );
}
