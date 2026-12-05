/** İç sayfalar (Hakkımızda, İletişim, yasal metinler): kompakt üst çubuk + içerik (eski (sayfalar)/layout.tsx). */
import { View } from "react-native";
import { Slot } from "expo-router";
import { SiteHeader } from "~/components/site/site-header";

export default function InnerPagesLayout() {
  return (
    <>
      <SiteHeader />
      <View role="main" nativeID="icerik" tabIndex={-1} className="flex-1 focus:outline-none">
        <Slot />
      </View>
    </>
  );
}
