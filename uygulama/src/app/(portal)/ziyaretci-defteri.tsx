/**
 * Personel › Ziyaretçi defteri (eski panel src/app/(portal)/ziyaretci-defteri/page.tsx). Güvenlik / danışma
 * personeli, aktif görevli olduğu projelerde kayıt girer; birden çok proje varsa üstte seçer (`?proje=`).
 * Veri: "ziyaretci-defteri" loader'ı (loadZiyaretciDefteri).
 */
import { useBaslik } from "~/lib/baslik";
import { useCallback } from "react";
import { Text, View } from "react-native";
import { DoorOpen } from "lucide-react-native";
import type { ZiyaretciDefteriData } from "@/lib/loaders/portal";
import { Ikon } from "~/components/icon";
import { VisitorDesk } from "~/components/portal/ziyaretci-defteri";
import { Bag, useAramaParametreleri } from "~/components/projeler/ortak";
import { cn } from "~/components/ui";
import { useVeri } from "~/lib/use-veri";

export default function ZiyaretciDefteriEkrani() {
  useBaslik("Ziyaretçi defteri");
  const sp = useAramaParametreleri();
  const { data, reload } = useVeri<ZiyaretciDefteriData>("ziyaretci-defteri", sp);
  const yenile = useCallback(() => void reload(), [reload]);
  if (!data) return null;
  const { project, projects, desk, myPersonnelId, ownDeleteSince } = data;

  if (!project || !desk) {
    return (
      <View className="items-center rounded-2xl border border-dashed border-border bg-surface p-8">
        <Ikon icon={DoorOpen} className="mx-auto size-10 text-muted" />
        <Text className="mt-3 text-center font-semibold text-fg">Ziyaretçi defteri size açık değil</Text>
        <Text className="mt-1 text-center text-sm text-muted">Defter, Güvenlik ya da Danışma projesinde görevli personele açılır.</Text>
      </View>
    );
  }
  return (
    <>
      <Text role="heading" aria-level={1} className="text-2xl font-bold tracking-tight text-fg">Ziyaretçi defteri</Text>
      <Text className="mt-1 text-sm text-muted">{project.name} · ziyaretçi ve kargo girişlerini buradan kaydedin.</Text>
      {projects.length > 1 && (
        <View role="navigation" aria-label="Proje" className="mt-4 flex flex-row flex-wrap gap-2">
          {projects.map((p) => {
            const on = p.id === project.id;
            return (
              <Bag
                key={p.id}
                href={`/ziyaretci-defteri?proje=${p.id}`}
                aria-current={on ? "page" : undefined}
                className={cn("rounded-full border px-4 py-2 text-sm font-semibold", on ? "border-brand bg-brand text-brand-fg" : "border-border bg-surface")}
                textClassName={cn("text-sm font-semibold", on ? "text-brand-fg" : "text-fg")}
              >
                {p.name}
              </Bag>
            );
          })}
        </View>
      )}
      <View className="mt-5">
        <VisitorDesk
          projectId={project.id}
          desk={desk}
          myPersonnelId={myPersonnelId}
          canDeleteAny={false}
          ownDeleteSince={ownDeleteSince}
          onChanged={yenile}
        />
      </View>
    </>
  );
}
