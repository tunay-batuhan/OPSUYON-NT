/**
 * Hesap talebi (telefon): hesabı olmayan kurum ya da kişi OPSUYON'dan hesap ister. Sitedeki iletişim formunun aynısı
 * (ContactForm → contact.submitContactMessage, oturum gerekmez; "Demo talebi" konusu seçili gelir). Talep merkezde
 * İletişim talepleri ekranına düşer. Giriş ekranındaki "Hesap talep edin" bağlantısıyla açılır.
 */
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ArrowLeft } from "lucide-react-native";
import { Ikon } from "~/components/icon";
import { Logo } from "~/components/logo";
import { ContactForm } from "~/components/site/contact-form";

export default function HesapTalebi() {
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1 bg-bg">
      <ScrollView
        contentContainerStyle={{ paddingTop: insets.top + 16, paddingBottom: insets.bottom + 24 }}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        className="px-5"
      >
        <View className="flex-row items-center justify-between">
          <Pressable
            role="button"
            aria-label="Giriş ekranına dön"
            onPress={() => (router.canGoBack() ? router.back() : router.replace("/giris"))}
            className="flex-row items-center gap-1.5 py-2"
          >
            <Ikon icon={ArrowLeft} className="size-4 text-brand-hover" />
            <Text className="text-sm font-medium text-brand-hover">Giriş</Text>
          </Pressable>
          <Logo size="sm" href="/giris" />
        </View>
        <View className="mt-6">
          <Text role="heading" aria-level={1} className="text-2xl font-bold tracking-tight text-navy">Hesap talebi</Text>
          <Text className="mt-2 text-sm leading-relaxed text-muted">
            Güvenlik, temizlik, danışma, tesis ya da teknik personel hizmetlerinizi OPSUYON ile yönetmek için bilgilerinizi
            bırakın. Ekibimiz size dönüp kurumunuz için hesap açar.
          </Text>
        </View>
        <View className="mt-6 rounded-2xl border border-border bg-surface p-5 shadow-card">
          <ContactForm defaultTopic="demo" />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
