/** Eski panelin 404 sayfası (src/app/not-found.tsx) ile aynı metin ve görünüm. "/" panel dışıdır (tanıtım sitesi). */
import { Text, View } from "react-native";
import { btn, btnText } from "./ui";
import { DisLink } from "./dis-link";

export function NotFound() {
  return (
    <View role="main" className="flex min-h-dvh flex-1 items-center justify-center px-4">
      <View className="max-w-sm items-center text-center">
        <Text className="text-center text-5xl font-semibold tracking-tight text-brand">404</Text>
        <Text role="heading" aria-level={1} className="mt-3 text-center text-xl font-semibold text-fg">Sayfa bulunamadı</Text>
        <Text className="mt-1 text-center text-sm text-muted">Aradığınız sayfa yok ya da bu hesapta kullanıma açık değil.</Text>
        <DisLink href="/" className={btn("primary", "md", "mt-6")} textClassName={btnText("primary", "md")}>Ana sayfaya dön</DisLink>
      </View>
    </View>
  );
}

export default NotFound;
