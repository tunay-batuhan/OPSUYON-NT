/**
 * Personel › Görevlerim (eski panel src/app/(portal)/gorevlerim/page.tsx + loading.tsx). Veri: "gorevlerim" loader'ı
 * (loadGorevlerim): yalnız kendi görevleri, 4 grupta. Kart eylemlerinden sonra veri yenilenir (eski: router.refresh()).
 */
import { useBaslik } from "~/lib/baslik";
import { Platform, Text, View } from "react-native";
import { ClipboardList } from "lucide-react-native";
import type { GorevlerimData, PortalTaskRow } from "@/lib/loaders/portal";
import { Ikon } from "~/components/icon";
import { PersonnelTaskCard, TaskFiles, type PortalTask } from "~/components/portal/gorev-karti";
import { Bone } from "~/components/skeletons";
import { cn } from "~/components/ui";
import { useVeri } from "~/lib/use-veri";

const web = Platform.OS === "web";

/** Yükleme iskeleti (eski: gorevlerim/loading.tsx). */
function Loading() {
  return (
    <View className="gap-4">
      <Bone className="h-8 w-40" />
      <Bone className="h-4 w-64" />
      <Bone className="mt-4 h-56 w-full rounded-2xl" />
      <Bone className="h-56 w-full rounded-2xl" />
    </View>
  );
}

export default function GorevlerimEkrani() {
  useBaslik("Görevlerim");
  const { data, reload } = useVeri<GorevlerimData>("gorevlerim");
  if (!data) return <Loading />;
  const { firstName, total, groups, filesOf } = data;
  const toCard = (r: PortalTaskRow): PortalTask => ({ ...r, project: r.projects?.name ?? null });

  return (
    <>
      <Text role="heading" aria-level={1} className="text-2xl font-bold tracking-tight text-fg">Görevlerim</Text>
      <Text className="mt-1 text-sm text-muted">Merhaba {firstName}. Size atanan görevler aşağıda.</Text>

      {total === 0 ? (
        <View className="mt-8 items-center rounded-2xl border border-dashed border-border bg-surface p-8">
          <Ikon icon={ClipboardList} className="mx-auto size-10 text-muted" />
          <Text className="mt-3 text-center font-semibold text-fg">Şu an size atanmış görev yok</Text>
          <Text className="mt-1 text-center text-sm text-muted">Yeni görev atandığında burada görünür.</Text>
        </View>
      ) : (
        <View className="mt-6 gap-8">
          {groups
            .filter((g) => g.items.length)
            .map((g) => (
              <View key={g.title} role="region" aria-label={g.title}>
                <View role="heading" aria-level={2} className={cn("flex flex-row justify-between gap-2", web ? "items-baseline" : "items-end")}>
                  <Text className="text-base font-bold text-fg">{g.title}</Text>
                  <Text className="text-sm font-medium text-muted">{g.items.length}</Text>
                </View>
                <Text className="mb-3 text-xs text-muted">{g.hint}</Text>
                <View className="gap-4">
                  {g.items.map((r) => (
                    <PersonnelTaskCard
                      key={r.id}
                      task={toCard(r)}
                      files={filesOf[r.id]?.length ? <TaskFiles files={filesOf[r.id]} /> : undefined}
                      onChanged={reload}
                    />
                  ))}
                </View>
              </View>
            ))}
        </View>
      )}
    </>
  );
}
