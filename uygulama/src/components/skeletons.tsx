/**
 * Yükleme iskeletleri (eski panel src/components/skeletons.tsx). Ekran verisi gelene kadar (`useVeri().loading`) gösterilir.
 * Not: eski paneldeki üst ilerleme çubuğu (RouteProgress) taşınmadı.
 */
import { Platform, Text, View } from "react-native";
import { cn } from "./cn";

const web = Platform.OS === "web";

export function Bone({ className }: { className?: string }) {
  return <View aria-hidden className={cn("animate-pulse rounded-lg bg-border/70", className)} />;
}

/**
 * Genel sayfa iskeleti: başlık + istatistik kutuları + tablo kartı.
 * header={false}: başlık ve sekmeler layout'ta sabitse yalnızca içerik iskeleti (sekme değişince başlık titremez).
 */
export function PageSkeleton({ stats = true, header = true }: { stats?: boolean; header?: boolean }) {
  return (
    <View role="status" aria-busy aria-label="Yükleniyor" className="gap-6">
      {header && (
        <View className="gap-2">
          <Bone className="h-4 w-40" />
          <Bone className="h-8 w-72 max-w-full" />
        </View>
      )}
      {stats && (
        <View className={cn("gap-4", web ? "grid sm:grid-cols-2 xl:grid-cols-4" : "flex-row flex-wrap")}>
          {Array.from({ length: 4 }).map((_, i) => (
            <View key={i} className={cn("rounded-2xl border border-border bg-surface p-5 shadow-card", !web && "min-w-[45%] flex-1")}>
              <Bone className="h-4 w-24" />
              <Bone className="mt-3 h-8 w-16" />
            </View>
          ))}
        </View>
      )}
      <TableSkeleton />
      <Text className="sr-only">Yükleniyor…</Text>
    </View>
  );
}

export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <View className="rounded-2xl border border-border bg-surface shadow-card">
      <View className="border-b border-border px-5 py-4">
        <Bone className="h-5 w-44" />
      </View>
      <View className="divide-y divide-border">
        {Array.from({ length: rows }).map((_, i) => (
          <View key={i} className={cn("flex flex-row items-center gap-4 px-5 py-4", !web && i > 0 && "border-t border-border")}>
            <Bone className="h-4 w-1/4" />
            <Bone className="h-4 w-1/6" />
            <Bone className="hidden h-4 w-1/6 sm:flex" />
            <Bone className="ml-auto h-4 w-20" />
          </View>
        ))}
      </View>
    </View>
  );
}
