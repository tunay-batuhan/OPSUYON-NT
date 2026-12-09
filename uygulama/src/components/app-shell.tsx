/**
 * Panel kabuğu (eski panel src/components/app-shell.tsx).
 * Masaüstü (lg ve üstü): lacivert yan menü + üst çubuk (karşılama, arama, zil, profil çipi).
 * Mobil/tablet: lacivert üst çubuk (hamburger + çekmece) ve alttaki "Hızlı erişim" sekme çubuğu (Mesajlar/Ana Sayfa, Bildirimler, Profil).
 *
 * Web'de Tailwind sınıfları eski panelle aynı CSS'i üretir (grid, sticky, backdrop-blur, env(safe-area-…)).
 * Telefonda karşılıkları: yan yana flex, içerik ScrollView'da kayar, alt çubuk güvenli alanın üstünde.
 * Klavye: açıkken dokunulan düğme / liste seçeneği ilk dokunuşta çalışır (keyboardShouldPersistTaps); yazılan kutu
 * klavyenin altında kalmaz (iOS: ScrollView içeriği klavye kadar kayar; Android: KeyboardAvoidingView alt boşluğu).
 */
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { BackHandler, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { LinkPressable } from "./link-pressable";
import { Link, router, usePathname, type Href } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Bell, Home, LogOut, Menu, MessageSquare, Search, UserRound, X } from "lucide-react-native";
import { cikisYap } from "~/lib/cikis";
import { useKlavyeAcik } from "~/lib/klavye";
import { Assistant } from "./assistant";
import { cn } from "./cn";
import { DocViewerHost, DocViewerProvider } from "./doc-viewer";
import { Ikon } from "./icon";
import { Logo } from "./logo";
import { Nav, type NavItem } from "./nav";
import { NotifAnnouncer, NotifBadge, RingingBell, useLiveNotifications } from "./notification-bell";

const web = Platform.OS === "web";

type ShellUser = { fullName: string; username: string; roleLabel: string; initials: string; greetingName: string };

export type AppShellProps = {
  items: NavItem[];
  user: ShellUser;
  home: string;
  kind: "staff" | "customer";
  notifications: number;
  unreadMessages: number;
  assistant?: boolean;
  /** Kabuk verisi henüz gelmedi: kabuk gizli çizilir, ekran (Slot) yine de bağlanıp kendi verisini AYNI ANDA ister. */
  gizli?: boolean;
  children: ReactNode;
};

const KabukGorunur = createContext(true);
/** Kabuk görünür mü (gizliyken bağlanan ekranlar odak gibi işleri görünür olunca yapar). */
export const useKabukGorunur = () => useContext(KabukGorunur);

/** Yan menü / çekmecedeki "Çıkış yap" düğmesi. */
function LogoutButton() {
  const [busy, setBusy] = useState(false);
  return (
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
      className="flex w-full flex-row items-center gap-2 rounded-lg px-3 py-2 text-sm text-[color:var(--side-fg)] hover:bg-[var(--side-hover)] hover:text-white"
    >
      <Ikon icon={LogOut} className={cn("size-4", !web && "text-[color:var(--side-fg)]")} />
      <Text className={cn("text-sm", !web && "text-[color:var(--side-fg)]")}>Çıkış yap</Text>
    </Pressable>
  );
}

function SidebarBody({ items, home, onNavigate, onClose }: { items: NavItem[]; home: string; onNavigate?: () => void; onClose?: () => void }) {
  const nav = <Nav items={items} onNavigate={onNavigate} />;
  return (
    <View className="flex h-full flex-col gap-5 p-5">
      <View className="flex flex-row items-center justify-between">
        <Logo href={home} dark size="sm" gradientId={onClose ? "lm-ring-drawer" : undefined} />
        {onClose && (
          <Pressable
            role="button"
            onPress={onClose}
            className="flex size-9 items-center justify-center rounded-lg text-[color:var(--side-fg)] hover:bg-[var(--side-hover)] hover:text-white"
            aria-label="Menüyü kapat"
          >
            <Ikon icon={X} className={cn("size-5", !web && "text-[color:var(--side-fg)]")} />
          </Pressable>
        )}
      </View>

      {web ? (
        <View className="side-scroll -mx-1 flex-1 overflow-y-auto px-1">{nav}</View>
      ) : (
        <ScrollView className="-mx-1 flex-1" contentContainerClassName="px-1">{nav}</ScrollView>
      )}

      <View className="border-t border-[color:var(--side-border)] pt-4">
        <LogoutButton />
      </View>
    </View>
  );
}

/** Masaüstü üst çubuktaki arama kutusu: Enter → /ara?q=<metin> (eski panel: GET formu, name="q"). */
function SearchBox() {
  const [q, setQ] = useState("");
  return (
    <View className="relative">
      <Ikon icon={Search} className="pointer-events-none absolute left-3 top-1/2 z-10 size-4 -translate-y-1/2 text-muted" />
      <TextInput
        aria-label="Ara"
        placeholder="Proje, personel, belge ara…"
        value={q}
        onChangeText={setQ}
        enterKeyHint="search"
        onSubmitEditing={() => router.push(`/ara?${new URLSearchParams({ q }).toString()}` as Href)}
        className="h-10 w-72 rounded-full border border-border bg-surface pl-9 pr-4 py-0 text-sm text-fg placeholder:text-muted/70 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
      />
    </View>
  );
}

export function AppShell({ items, user, home, kind, notifications, unreadMessages, assistant = false, gizli = false, children }: AppShellProps) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const klavye = useKlavyeAcik();
  // Zil sayısı canlı: kabuk gezinmede yeniden yüklenmez, sayılar yoklanarak tazelenir (notification-bell.tsx)
  const live = useLiveNotifications(notifications, unreadMessages, pathname, !gizli);

  useEffect(() => {
    if (!open) return;
    if (web) {
      const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
      document.addEventListener("keydown", onKey);
      document.body.style.overflow = "hidden";
      return () => {
        document.removeEventListener("keydown", onKey);
        document.body.style.overflow = "";
      };
    }
    // Android geri tuşu çekmeceyi kapatır (web'deki Escape karşılığı)
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      setOpen(false);
      return true;
    });
    return () => sub.remove();
  }, [open]);

  // Müşteride Mesajlar menüsü kapalı (ana sayfada görünür): alt çubuk Ana Sayfa · Bildirimler · Profil
  const tabs = [
    kind === "staff"
      ? { href: "/mesajlar", label: "Mesajlar", Icon: MessageSquare, badge: live.unread, pop: live.ringUnread, ring: 0 }
      : { href: home, label: "Ana Sayfa", Icon: Home, badge: live.unread, pop: live.ringUnread, ring: 0 },
    { href: "/bildirimler", label: "Bildirimler", Icon: Bell, badge: live.total, pop: live.ringTotal, ring: live.ringTotal },
    { href: "/profil", label: "Profil", Icon: UserRound, badge: 0, pop: 0, ring: 0 },
  ];

  const content = (
    <View role="main" className="px-4 pb-24 pt-6 sm:px-8 lg:pb-10 lg:pt-8">
      <View className="mx-auto w-full max-w-6xl">
        <DocViewerProvider>
          <KabukGorunur.Provider value={!gizli}>{children}</KabukGorunur.Provider>
          <DocViewerHost />
        </DocViewerProvider>
      </View>
    </View>
  );

  return (
    <View className={web ? "min-h-screen lg:grid lg:grid-cols-[16.5rem_1fr]" : "flex-1 bg-bg lg:flex-row"} style={gizli ? { display: "none" } : undefined}>
      {/* desktop sidebar */}
      <View
        role="complementary"
        className={cn("hidden bg-[var(--side-bg)] lg:sticky lg:top-0 lg:flex lg:h-screen", !web && "lg:w-[16.5rem]")}
        style={web ? undefined : { paddingTop: insets.top }}
      >
        <SidebarBody items={items} home={home} />
      </View>

      {/* mobile top bar */}
      <View
        role="banner"
        className={cn("top-0 z-30 flex h-14 flex-row items-center justify-between bg-[var(--side-bg)] px-3 shadow-md lg:hidden", web && "sticky")}
        style={web ? undefined : { height: 56 + insets.top, paddingTop: insets.top }}
      >
        <Pressable
          role="button"
          onPress={() => setOpen(true)}
          className="flex size-10 items-center justify-center rounded-lg text-white hover:bg-[var(--side-hover)]"
          aria-label="Menüyü aç"
          aria-expanded={open}
          aria-controls="mobile-drawer"
        >
          <Ikon icon={Menu} className="size-6 text-white" />
        </Pressable>
        <Logo href={home} dark size="sm" gradientId="lm-ring-top" />
        <Link href="/ara" asChild>
          <LinkPressable className="flex size-10 items-center justify-center rounded-lg text-white hover:bg-[var(--side-hover)]" aria-label="Ara">
            <Ikon icon={Search} className="size-5 text-white" />
          </LinkPressable>
        </Link>
      </View>

      {/* mobile drawer */}
      {(web || open) && (
        <View className={cn(web ? "fixed" : "absolute", "inset-0 z-40 lg:hidden", open ? "visible" : "invisible")}>
          <Pressable
            onPress={() => setOpen(false)}
            className={cn("absolute inset-0 bg-slate-950/60 backdrop-blur-[2px] transition-opacity duration-200", open ? "opacity-100" : "opacity-0")}
            aria-hidden
            focusable={false}
            tabIndex={-1}
          />
          <View
            nativeID="mobile-drawer"
            role="dialog"
            aria-modal
            aria-label="Menü"
            className={cn(
              "absolute inset-y-0 left-0 w-[17.5rem] max-w-[85vw] bg-[var(--side-bg)] shadow-2xl transition-transform duration-200 ease-out",
              open ? "translate-x-0" : "-translate-x-full",
            )}
            style={web ? undefined : { paddingTop: insets.top, paddingBottom: insets.bottom }}
          >
            <SidebarBody items={items} home={home} onNavigate={() => setOpen(false)} onClose={() => setOpen(false)} />
          </View>
        </View>
      )}

      <View className={cn("min-w-0", !web && "flex-1")}>
        {/* desktop top bar */}
        <View
          className={cn(
            "top-0 z-20 hidden flex-row items-center justify-between gap-6 border-b border-border bg-bg/85 px-8 py-3 backdrop-blur lg:flex",
            web && "sticky",
          )}
          style={web ? undefined : { paddingTop: 12 + insets.top }}
        >
          <View>
            <Text className="text-xs text-muted">Hoş Geldiniz,</Text>
            <Text className="text-base font-semibold text-fg">{user.greetingName}</Text>
          </View>
          <View className="flex flex-row items-center gap-3">
            <SearchBox />
            <Link href="/bildirimler" asChild>
              <LinkPressable
                className="relative flex size-10 items-center justify-center rounded-full border border-border bg-surface text-muted hover:text-fg"
                aria-label={`Bildirimler${live.total ? ` (${live.total})` : ""}`}
              >
                <RingingBell ring={live.ringTotal} className={cn("size-5", !web && "text-muted")} />
                <NotifBadge n={live.total} pop={live.ringTotal} />
              </LinkPressable>
            </Link>
            <Link href="/profil" asChild>
              <LinkPressable
                className="flex flex-row items-center gap-2.5 rounded-full border border-border bg-surface py-1 pl-1 pr-4 hover:border-brand"
                aria-label="Profil"
              >
                <View className="flex size-8 items-center justify-center rounded-full bg-[var(--navy)]" aria-hidden>
                  <Text className="text-xs font-bold text-white">{user.initials}</Text>
                </View>
                <View className="text-left leading-tight">
                  <Text className="block text-sm font-medium text-fg">{user.fullName}</Text>
                  <Text className="block text-[11px] leading-tight text-muted">{user.roleLabel}</Text>
                </View>
              </LinkPressable>
            </Link>
          </View>
        </View>

        {web ? (
          content
        ) : (
          // Android: üst çubuk (56 + çentik) bu görünümün üstünde; klavye örtüşmesi pencereye göre hesaplansın diye kaydırma
          <KeyboardAvoidingView behavior={Platform.OS === "android" ? "padding" : undefined} keyboardVerticalOffset={56 + insets.top} className="flex-1">
            <ScrollView className="flex-1" keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
              {content}
            </ScrollView>
          </KeyboardAvoidingView>
        )}
      </View>

      {/* mobile bottom tab bar */}
      <View
        role="navigation"
        aria-label="Hızlı erişim"
        className={cn(
          "inset-x-0 bottom-0 z-30 border-t border-border bg-surface/95 lg:hidden",
          web ? "fixed grid grid-cols-3 pb-[env(safe-area-inset-bottom)] backdrop-blur" : "flex-row",
        )}
        // Android: klavye açıkken gizli (yoksa klavyenin üstüne çıkıp yazılan alanı örter)
        style={web ? undefined : { paddingBottom: insets.bottom, display: klavye ? "none" : "flex" }}
      >
        {tabs.map(({ href, label, Icon, badge, pop, ring }) => {
          const active = pathname === href || pathname.startsWith(href + "/");
          const color = active ? "text-brand" : "text-muted";
          return (
            <Link key={href} href={href as Href} asChild>
              <LinkPressable
                aria-label={badge ? `${label} (${badge})` : undefined}
                aria-current={active ? "page" : undefined}
                className={cn("relative flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium", color, !web && "flex-1")}
              >
                <View className="relative">
                  {Icon === Bell ? <RingingBell ring={ring} className={cn("size-5", color)} /> : <Ikon icon={Icon} className={cn("size-5", color)} />}
                  <NotifBadge n={badge} pop={pop} />
                </View>
                <Text className={cn("text-[11px] font-medium", color)}>{label}</Text>
              </LinkPressable>
            </Link>
          );
        })}
      </View>

      <NotifAnnouncer text={live.announce} />
      {assistant && <Assistant kind={kind} />}
    </View>
  );
}
