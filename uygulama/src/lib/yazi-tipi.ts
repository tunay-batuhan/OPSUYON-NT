/**
 * Geist yazı tipi (eski panel next/font ile Geist kullanır): 400–800 ağırlıkları tek "Geist" ailesi altında @font-face.
 * Hem tarayıcıda (~/lib/web-temel.web.ts) hem statik HTML'de (src/app/+html.tsx) aynı tanım kullanılır.
 */
import { Asset } from "expo-asset";

export function geistFontCss(): string {
  const weights: [number, number][] = [
    [400, require("@expo-google-fonts/geist/400Regular/Geist_400Regular.ttf")],
    [500, require("@expo-google-fonts/geist/500Medium/Geist_500Medium.ttf")],
    [600, require("@expo-google-fonts/geist/600SemiBold/Geist_600SemiBold.ttf")],
    [700, require("@expo-google-fonts/geist/700Bold/Geist_700Bold.ttf")],
    [800, require("@expo-google-fonts/geist/800ExtraBold/Geist_800ExtraBold.ttf")],
  ];
  return weights
    .map(([w, mod]) => `@font-face{font-family:Geist;font-style:normal;font-weight:${w};font-display:swap;src:url("${Asset.fromModule(mod).uri}") format("truetype")}`)
    .join("\n");
}
