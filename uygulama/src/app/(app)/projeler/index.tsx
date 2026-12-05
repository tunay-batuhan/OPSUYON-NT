/** Müşteri › Projeler (eski panel src/app/(app)/projeler/page.tsx). Veri: "projeler" loader'ı. */
import { Platform, Text, View } from "react-native";
import { ArrowRight, MapPin } from "lucide-react-native";
import type { ProjectListData } from "@/lib/loaders/projeler";
import { Ikon } from "~/components/icon";
import { Badge, Card, EmptyState, LineIcon, PageHeader, cn, lineColor } from "~/components/ui";
import { Bag, Ekran, useAramaParametreleri, useEkranVerisi } from "~/components/projeler/ortak";
import { useBaslik } from "~/components/merkez/ortak";

const web = Platform.OS === "web";
const chip = (on: boolean) => cn("rounded-full border px-3 py-1 text-sm", on ? "border-brand bg-brand-soft text-brand" : "border-border text-muted hover:text-fg");
const chipText = (on: boolean) => cn("text-sm", on ? "text-brand" : "text-muted");

export default function ProjelerListesi() {
  useBaslik("Projeler");
  const sp = useAramaParametreleri();
  const v = useEkranVerisi<ProjectListData>("projeler", sp);
  return (
    <Ekran v={v} header stats={false}>
      {({ orgName, lines: available, lineFilter, projects: visible }) => (
        <>
          <PageHeader eyebrow={orgName ?? undefined} title="Projeler" description="Yetkilendirildiğiniz projeler aşağıda listelenir." />

          {available.length > 1 && (
            <View className="mb-5 flex flex-row flex-wrap gap-2" role="group" aria-label="Hizmet alanı filtresi">
              <Bag href="/projeler" className={chip(!lineFilter)} textClassName={chipText(!lineFilter)}>Tümü</Bag>
              {available.map((l) => (
                <Bag key={l.code} href={`/projeler?hat=${l.code}`} className={chip(lineFilter === l.code)} textClassName={chipText(lineFilter === l.code)}>
                  {l.name}
                </Bag>
              ))}
            </View>
          )}

          {visible.length === 0 ? (
            <Card>
              <EmptyState title="Henüz size atanmış bir proje yok" description="Merkez projenizi tanımladığında burada görünecek." />
            </Card>
          ) : (
            <View className={cn("gap-4", web ? "grid sm:grid-cols-2 xl:grid-cols-3" : "")}>
              {visible.map((p) => (
                <Bag
                  key={p.id}
                  href={`/projeler/${p.id}`}
                  className="group rounded-2xl border border-border bg-surface p-5 shadow-card transition hover:-translate-y-0.5 hover:border-brand"
                >
                  <View className="flex flex-row items-center justify-between">
                    <View aria-hidden className="size-10 items-center justify-center rounded-lg" style={{ backgroundColor: lineColor(p.service_line) }}>
                      <LineIcon name={p.lineIcon} className="size-5 text-white" />
                    </View>
                    <Badge tone={p.status === "active" ? "success" : p.status === "paused" ? "warning" : "neutral"}>
                      {p.status === "active" ? "Aktif" : p.status === "paused" ? "Duraklatıldı" : "Pasif"}
                    </Badge>
                  </View>
                  <Text role="heading" aria-level={2} className="mt-4 font-semibold text-fg">{p.name}</Text>
                  <Text className="text-sm text-muted">{p.lineName}</Text>
                  {p.address && (
                    <View className="mt-2 flex flex-row items-start gap-1.5">
                      <Ikon icon={MapPin} className="mt-0.5 size-4 shrink-0 text-muted" />
                      <Text className="shrink text-sm text-muted">{p.address}</Text>
                    </View>
                  )}
                  <View className="mt-4 flex flex-row items-center gap-1">
                    <Text className="text-sm font-medium text-brand">Projeyi aç</Text>
                    <Ikon icon={ArrowRight} className="size-4 text-brand transition-transform group-hover:translate-x-1" />
                  </View>
                </Bag>
              ))}
            </View>
          )}
        </>
      )}
    </Ekran>
  );
}
