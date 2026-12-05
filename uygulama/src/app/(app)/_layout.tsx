import { useEffect } from "react";
import { Slot } from "expo-router";
import { Platform, Text, View } from "react-native";
import { AppShell, type AppShellProps } from "~/components/app-shell";
import { Notice } from "~/components/ui";
import { useVeri } from "~/lib/use-veri";
import { cikisYap } from "~/lib/cikis";

/** Kabuk verisi: GET /api/v1/veri/kabuk (src/lib/loaders/kabuk.ts, eski panel src/app/(app)/layout.tsx ile aynı loader). */
type ShellData = Omit<AppShellProps, "children">;

/**
 * Panel kabuğu (merkez / müşteri). Personel hesabı loader'da /gorevlerim'e, oturumsuz istek "/"ya yönlendirilir.
 * Kabuk gezinmede yeniden yüklenmez (eski paneldeki layout gibi); sayaçlar kabuk içinde canlı yoklanır.
 */
export default function AppLayout() {
  const { data, error } = useVeri<ShellData>("kabuk");
  // Telefon uygulaması merkez ve müşteri hesapları içindir: açık kalmış bir personel oturumu kapatılır (giriş ekranına)
  const yasak = Platform.OS !== "web" && data !== undefined && data !== null && (data.kind as string) === "personnel";
  useEffect(() => {
    if (yasak) void cikisYap();
  }, [yasak]);
  if (yasak) return <View role="status" aria-busy aria-label="Yükleniyor" className="min-h-screen flex-1 bg-bg" />;
  if (error) {
    return (
      <View className="flex-1 bg-bg p-6">
        <Notice tone="danger">
          <Text className="text-sm text-danger">{error}</Text>
        </Notice>
      </View>
    );
  }
  // Kabuk verisi gelene kadar kabuk gizli çizilir ama ekran bağlanır: ekranın verisi kabukla aynı anda istenir
  // (eski panelde layout ve sayfa sunucuda paralel yüklenir). Ağaç aynı kalır, veri gelince yeniden bağlanma olmaz.
  return (
    <>
      <AppShell {...(data ?? BOS)} gizli={!data}>
        <Slot />
      </AppShell>
      {!data && <View role="status" aria-busy aria-label="Yükleniyor" className="min-h-screen flex-1 bg-bg" />}
    </>
  );
}

/** Kabuk verisi gelmeden önceki yer tutucu (gizli kabukta kullanılır, görünmez). */
const BOS: ShellData = {
  items: [],
  user: { fullName: "", username: "", roleLabel: "", initials: "", greetingName: "" },
  home: "/",
  kind: "customer",
  notifications: 0,
  unreadMessages: 0,
};
