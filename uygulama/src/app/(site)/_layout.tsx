/**
 * Herkese açık sayfaların ortak çerçevesi (eski src/app/(site)/layout.tsx): "İçeriğe geç" bağlantısı ve alt bilgi.
 * Üst çubuk ve <main id="icerik">: ana sayfada sayfanın kendisinde (büyük logo + büyük Giriş Yap düzeni), iç sayfalarda
 * (sayfalar)/_layout.tsx'te (kompakt üst çubuk).
 * Bu grup statik HTML'e TAM çizilir (src/app/_layout.tsx); sayfa geçişleri eski sitedeki adreslerle tam sayfa yüklemedir.
 */
import { Platform, Text, View } from "react-native";
import { Slot } from "expo-router";
import { DisLink } from "~/components/dis-link";
import { SiteFooter } from "~/components/site/site-footer";
import { TelefonaGiris, telefon } from "~/components/telefon-yonlendir";

export default function SiteLayout() {
  if (telefon) return <TelefonaGiris />;
  return (
    <View className="site-root flex min-h-screen flex-1 flex-col bg-bg">
      {Platform.OS === "web" && (
        <DisLink
          href="#icerik"
          className="sr-only z-50 rounded-lg bg-navy px-4 py-2 focus:not-sr-only focus:fixed focus:left-4 focus:top-3"
        >
          <Text className="text-sm font-semibold text-white">İçeriğe geç</Text>
        </DisLink>
      )}
      <Slot />
      <SiteFooter />
    </View>
  );
}
