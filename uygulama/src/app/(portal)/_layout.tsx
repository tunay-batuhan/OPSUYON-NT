import { Slot } from "expo-router";
import { Text, View } from "react-native";
import { PortalShell } from "~/components/portal-shell";
import { KabukYenileSaglayici } from "~/components/portal/kabuk-yenile";
import { Notice } from "~/components/ui";
import { useVeri } from "~/lib/use-veri";
import { TelefonaGiris, telefon } from "~/components/telefon-yonlendir";

/** GET /api/v1/veri/portal-kabuk (src/lib/loaders/portal.ts → loadPortalShell, eski panel (portal)/layout.tsx ile aynı). */
type PortalShellData = { fullName: string; locked: boolean; visitorTab: boolean };

/**
 * Personel portalı (Görevlerim · Ziyaretçi · Hesabım). Merkez ve müşteri hesapları loader'da kendi ana sayfalarına,
 * oturumsuz istek "/"ya yönlendirilir.
 */
export default function PortalLayout() {
  if (telefon) return <TelefonaGiris />;
  return <PortalWeb />;
}

function PortalWeb() {
  const { data, error, reload } = useVeri<PortalShellData>("portal-kabuk");
  if (error) {
    return (
      <View className="flex-1 bg-bg p-6">
        <Notice tone="danger">
          <Text className="text-sm text-danger">{error}</Text>
        </Notice>
      </View>
    );
  }
  if (!data) return <View className="min-h-screen flex-1 bg-bg" />;
  return (
    <KabukYenileSaglayici value={reload}>
      <PortalShell {...data}>
        <Slot />
      </PortalShell>
    </KabukYenileSaglayici>
  );
}
