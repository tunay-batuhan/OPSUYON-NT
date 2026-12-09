/**
 * Personelin telefon ekranı (eski panel src/components/portal-shell.tsx): lacivert üst çubuk (logo, ad, çıkış) +
 * alttaki sekmeler (Görevlerim, güvenlik / danışmada Ziyaretçi, Hesabım; personel bordro görmez). Masaüstünde ortada dar sütun.
 * `locked`: parola değiştirilene kadar sekmeler gizlenir (yalnızca Hesabım açılır).
 */
import { useState, type ReactNode } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { LinkPressable } from "./link-pressable";
import { Link, usePathname, type Href } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ClipboardList, DoorOpen, LogOut, UserRound } from "lucide-react-native";
import { cikisYap } from "~/lib/cikis";
import { useKlavyeAcik } from "~/lib/klavye";
import { cn } from "./cn";
import { Ikon } from "./icon";
import { Logo } from "./logo";

const web = Platform.OS === "web";

const TASKS = { href: "/gorevlerim", label: "Görevlerim", Icon: ClipboardList };
const VISITORS = { href: "/ziyaretci-defteri", label: "Ziyaretçi", Icon: DoorOpen };
const ACCOUNT = { href: "/hesabim", label: "Hesabım", Icon: UserRound };

export function PortalShell({ fullName, locked, visitorTab = false, children }: { fullName: string; locked: boolean; visitorTab?: boolean; children: ReactNode }) {
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const klavye = useKlavyeAcik();
  const [busy, setBusy] = useState(false);
  // güvenlik / danışma personeline "Ziyaretçi" sekmesi (ziyaretçi ve kargo defteri)
  const tabs = visitorTab ? [TASKS, VISITORS, ACCOUNT] : [TASKS, ACCOUNT];

  const main = (
    <View role="main" nativeID="icerik" className="mx-auto w-full max-w-xl flex-1 px-4 pb-28 pt-5">
      {children}
    </View>
  );

  return (
    <View className={cn("flex min-h-screen flex-col bg-bg", !web && "flex-1")}>
      <View role="banner" className={cn("top-0 z-30 bg-[var(--side-bg)] text-white shadow-md", web && "sticky")} style={web ? undefined : { paddingTop: insets.top }}>
        <View className="mx-auto flex h-14 w-full max-w-xl flex-row items-center justify-between gap-3 px-4">
          <Logo href="/gorevlerim" dark size="sm" gradientId="lm-ring-portal" />
          <View className="flex min-w-0 shrink flex-row items-center gap-2">
            <Text numberOfLines={1} className="shrink truncate text-sm font-medium text-white/90">{fullName}</Text>
            <Pressable
              role="button"
              disabled={busy}
              onPress={async () => {
                setBusy(true);
                try {
                  await cikisYap();
                } finally {
                  setBusy(false);
                }
              }}
              className="flex size-9 items-center justify-center rounded-lg text-white/80 hover:bg-[var(--side-hover)] hover:text-white"
              aria-label="Çıkış yap"
              {...(web ? ({ title: "Çıkış yap" } as object) : null)}
            >
              <Ikon icon={LogOut} className={cn("size-[18px]", !web && "text-white/80")} />
            </Pressable>
          </View>
        </View>
      </View>

      {web ? (
        main
      ) : (
        // klavye yazılan alanı örtmesin (AppShell ile aynı: iOS içerik kayar, Android alt boşluk)
        <KeyboardAvoidingView behavior={Platform.OS === "android" ? "padding" : undefined} keyboardVerticalOffset={56 + insets.top} className="flex-1">
          <ScrollView className="flex-1" contentContainerClassName="grow" keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
            {main}
          </ScrollView>
        </KeyboardAvoidingView>
      )}

      {!locked && (
        <View
          role="navigation"
          aria-label="Personel menüsü"
          className={cn(
            "inset-x-0 bottom-0 z-30 border-t border-border bg-surface/95",
            web && "fixed pb-[env(safe-area-inset-bottom)] backdrop-blur",
          )}
          style={web ? undefined : { paddingBottom: insets.bottom, display: klavye ? "none" : "flex" }}
        >
          <View
            className={cn("mx-auto w-full max-w-xl", web ? "grid" : "flex-row")}
            style={web ? ({ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` } as object) : undefined}
          >
            {tabs.map(({ href, label, Icon }) => {
              const active = pathname === href || pathname.startsWith(href + "/");
              const color = active ? "text-brand" : "text-muted hover:text-fg";
              return (
                <Link key={href} href={href as Href} asChild>
                  <LinkPressable
                    aria-current={active ? "page" : undefined}
                    className={cn("flex flex-col items-center gap-1 py-2.5 text-xs font-semibold", color, !web && "flex-1")}
                  >
                    <Ikon icon={Icon} className={cn("size-[22px]", !web && (active ? "text-brand" : "text-muted"))} />
                    <Text className={cn("text-xs font-semibold", !web && (active ? "text-brand" : "text-muted"))}>{label}</Text>
                  </LinkPressable>
                </Link>
              );
            })}
          </View>
        </View>
      )}
    </View>
  );
}
