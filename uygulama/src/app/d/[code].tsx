/**
 * Devriye QR etiketinin açtığı herkese açık sayfa (eski src/app/d/[code]/page.tsx; görevli giriş yapmaz). Nokta
 * "d/:code" loader'ından okunur (eskisiyle aynı kural: kod normalize edilir, biçim dışıysa sorgu yapılmaz, yalnızca
 * aktif nokta). Sistemde olmayan ya da pasif bir kod hiçbir şey kaydetmez. Arama motorlarına kapalı (noindex).
 */
import { TelefonaGiris, telefon } from "~/components/telefon-yonlendir";
import { Text, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { QrCode } from "lucide-react-native";
import { Ikon } from "~/components/icon";
import { Logo } from "~/components/logo";
import { PatrolScan } from "~/components/site/patrol-scan";
import { useVeri } from "~/lib/use-veri";
import { kapaliMeta } from "~/lib/site-meta";

export function generateMetadata() {
  return kapaliMeta({ title: "Devriye", googleBot: false });
}

type Nokta = { code: string; point: { name: string; kind: "nokta" | "tur"; project: string | null } | null };

/** Adres parçası: expo-router çözer; yine de çözülmemiş gelirse bir kez çözülür (kodlar [A-Z0-9-]). */
function rawSegment(v: string | string[] | undefined): string {
  const s = Array.isArray(v) ? v[0] ?? "" : v ?? "";
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

export default function PatrolScanPage() {
  if (telefon) return <TelefonaGiris />;
  return <PatrolScanWeb />;
}

function PatrolScanWeb() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const raw = rawSegment(code);
  const { data, loading, notFound } = useVeri<Nokta>(raw ? `d/${encodeURIComponent(raw)}` : null);
  const point = data?.point ?? null;

  return (
    <View className="hero-glow flex min-h-dvh flex-1 flex-col bg-bg">
      <View role="banner" className="mx-auto flex w-full max-w-md flex-row items-center px-5 py-4">
        <Logo />
      </View>
      <View role="main" className="mx-auto w-full max-w-md flex-1 px-5 pb-10">
        <View className="rounded-2xl border border-border bg-surface p-6 shadow-card">
          {loading && !notFound ? (
            <View className="h-40" />
          ) : data && point ? (
            <PatrolScan code={data.code} kind={point.kind} point={point.name} project={point.project} />
          ) : (
            <View className="items-center py-6">
              <View aria-hidden className="flex size-12 items-center justify-center rounded-xl bg-surface-2">
                <Ikon icon={QrCode} className="size-6 text-muted" />
              </View>
              <Text role="heading" aria-level={1} className="mt-4 text-center text-xl font-semibold text-fg">QR kodu tanınmadı</Text>
              <Text className="mt-1 text-center text-sm text-muted">
                Bu kod sistemde kayıtlı değil ya da devre dışı bırakılmış. Devriye noktasındaki etiketi okuttuğunuzdan emin olun.
              </Text>
            </View>
          )}
        </View>
      </View>
    </View>
  );
}
