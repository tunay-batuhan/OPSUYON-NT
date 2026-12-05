/**
 * İç sayfaların kompakt üst çubuğu (eski panel src/components/site/site-header.tsx): logo, menü, Giriş Yap.
 * `auth={false}`: giriş sayfasında "Giriş Yap" düğmesi gösterilmez (yerine aynı genişlikte boşluk).
 * Site sayfaları ve /giris ortak kullanır.
 */
import { Platform, View } from "react-native";
import { cn } from "../cn";
import { Logo } from "../logo";
import { AuthButton } from "./auth-button";
import { DesktopNav, MobileNav } from "./site-nav";

const web = Platform.OS === "web";

export function SiteHeader({ auth = true }: { auth?: boolean }) {
  return (
    <View
      role="banner"
      className={cn(
        "top-0 z-40 border-b border-border/80 bg-surface/95 supports-[backdrop-filter]:bg-surface/85",
        web && "sticky backdrop-blur",
      )}
    >
      <View className="relative mx-auto flex h-[4.5rem] w-full max-w-6xl flex-row items-center justify-between gap-3 px-4 sm:px-6">
        <Logo className="shrink-0" gradientId="lm-ring-site" />
        <DesktopNav />
        <View className="flex flex-row items-center gap-1.5">
          {auth ? <AuthButton className="h-10 px-4" /> : <View aria-hidden className="hidden w-[7.5rem] md:flex" />}
          <MobileNav />
        </View>
      </View>
    </View>
  );
}
