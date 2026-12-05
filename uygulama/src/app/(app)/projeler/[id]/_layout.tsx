/**
 * Proje bağlamı (eski panel src/app/(app)/projeler/[id]/layout.tsx): başlık, hizmet alanı, durum, sekmeler.
 * Veri: "projeler/:id" loader'ı (modül ve proje erişimi; görünmeyen proje 404).
 */
import { Slot } from "expo-router";
import { Text, View } from "react-native";
import { ChevronRight } from "lucide-react-native";
import type { ProjectShellData } from "@/lib/loaders/projeler";
import { Ikon } from "~/components/icon";
import { Tabs } from "~/components/tabs";
import { Badge, Notice, PageHeader, lineColor } from "~/components/ui";
import { NotFound } from "~/components/not-found";
import { Bone } from "~/components/skeletons";
import { Bag, ProjeYenileSaglayici, useParca, useEkranVerisi } from "~/components/projeler/ortak";

const statusLabel = { active: "Aktif", paused: "Duraklatıldı", closed: "Pasif" } as const;
const statusTone = { active: "success", paused: "warning", closed: "neutral" } as const;

export default function ProjeDuzeni() {
  const id = useParca("id");
  const v = useEkranVerisi<ProjectShellData>(`projeler/${id}`);
  const icerik = (
    <ProjeYenileSaglayici value={() => void v.reload()}>
      <Slot />
    </ProjeYenileSaglayici>
  );
  // Eski panelde layout ile sayfa aynı anda çizilir: başlık verisi beklenirken alt ekran da kendi verisini yükler
  // (sıralı istek yok). Alt ekran ağaçta hep aynı yerde durur (başlık gelince yeniden kurulup veri tekrar çekilmez).
  // Görünmeyen proje: alt ekranın loader'ı da 404 verir; burada yalnız 404 gösterilir.
  if (v.notFound) return <NotFound />;
  return (
    <>
      {v.data ? (
        <Baslik data={v.data} />
      ) : v.error ? (
        <Notice tone="danger">
          <Text className="text-sm text-danger">{v.error}</Text>
        </Notice>
      ) : (
        <View role="status" aria-busy aria-label="Yükleniyor" className="mb-6 gap-2">
          <Bone className="h-4 w-40" />
          <Bone className="h-8 w-72 max-w-full" />
        </View>
      )}
      {icerik}
    </>
  );
}

function Baslik({ data: { project, line, tabs, backHref, backLabel } }: { data: ProjectShellData }) {
  return (
    <>
      <PageHeader
        eyebrow={
          <View className="flex flex-row items-center gap-1.5">
            <Bag href={backHref} className="hover:text-fg" textClassName="text-sm text-muted">{backLabel}</Bag>
            <Ikon icon={ChevronRight} className="size-3.5 text-muted" />
            <Text className="text-sm text-muted">{project.organizationName}</Text>
          </View>
        }
        title={project.name}
        description={project.address ?? undefined}
        actions={
          <>
            {line && (
              <Text className="rounded-full px-2.5 py-0.5 text-xs font-medium text-white" style={{ backgroundColor: lineColor(line.code) }}>
                {line.name}
              </Text>
            )}
            <Badge tone={statusTone[project.status]}>{statusLabel[project.status]}</Badge>
          </>
        }
      />
      <Tabs items={tabs} />
    </>
  );
}
