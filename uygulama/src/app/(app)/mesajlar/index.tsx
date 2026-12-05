/** Yazışmalar / Merkez ile yazışma (eski panel src/app/(app)/mesajlar/page.tsx). Veri: "mesajlar" loader'ı. */
import { Platform, Text, View } from "react-native";
import { MessageSquarePlus } from "lucide-react-native";
import type { MesajlarData } from "@/lib/loaders/operasyon-mesajlar";
import { formatDateTime } from "@/lib/format";
import { Ikon } from "~/components/icon";
import { Badge, Card, CardHeader, EmptyState, PageHeader, cn } from "~/components/ui";
import { Bag, Ekran, useArama, useBaslik } from "~/components/operasyon/ortak";
import { ThreadForm } from "~/components/operasyon/mesajlar/formlar";
import { useVeri } from "~/lib/use-veri";

const web = Platform.OS === "web";

export default function MesajlarEkrani() {
  useBaslik("Yazışmalar");
  const sp = useArama();
  const v = useVeri<MesajlarData>("mesajlar", sp);
  return (
    <Ekran v={v} header>
      {({ kind, projectFilter, list, projectOptions }) => (
        <>
          <PageHeader
            title={kind === "staff" ? "Yazışmalar" : "Merkez ile yazışma"}
            description={kind === "staff" ? "Müşterilerin gönderdiği konular ve yanıtlarınız." : "Sorularınızı ve taleplerinizi merkeze iletin."}
          />

          <View className={cn("gap-6", web && "grid xl:grid-cols-[1fr_24rem]")}>
            <Card>
              <CardHeader
                title="Konular"
                description={projectFilter ? "Seçili projeye göre filtrelendi." : undefined}
                action={projectFilter ? <Bag href="/mesajlar" textClassName="text-sm text-brand">Filtreyi kaldır</Bag> : undefined}
              />
              {list.length === 0 ? (
                <EmptyState title="Henüz yazışma yok" description="Yan taraftaki formdan yeni bir konu başlatabilirsiniz." />
              ) : (
                <View role="list" className="divide-y divide-border">
                  {list.map((t, i) => (
                    <View role="listitem" key={t.id} className={cn(!web && i > 0 && "border-t border-border")}>
                      <Bag href={`/mesajlar/${t.id}`} className="flex flex-row items-start justify-between gap-4 px-5 py-4 hover:bg-surface-2">
                        <View className="min-w-0 shrink">
                          <View className="flex-row items-center">
                            {t.unread && <View aria-label="Okunmamış" className="mr-2 size-2 rounded-full bg-brand" />}
                            <Text className={cn("shrink text-fg", t.unread ? "font-semibold" : "font-medium")}>{t.subject}</Text>
                          </View>
                          <Text numberOfLines={1} className="mt-0.5 truncate text-sm text-muted">
                            {t.projects?.organizations?.name} · {t.projects?.name}
                          </Text>
                        </View>
                        <View className="shrink-0 items-end text-right">
                          <Text className="text-xs text-muted">{formatDateTime(t.last_message_at)}</Text>
                          {t.status === "closed" && <Badge>Kapalı</Badge>}
                        </View>
                      </Bag>
                    </View>
                  ))}
                </View>
              )}
            </Card>

            <Card className={cn("h-fit", web && "self-start")}>
              <CardHeader title="Yeni konu" action={<Ikon icon={MessageSquarePlus} className="size-4 text-muted" />} />
              {projectOptions.length === 0 ? (
                <EmptyState title="Yazışma başlatabileceğiniz proje yok" />
              ) : (
                <ThreadForm defaultProject={projectFilter ?? undefined} projects={projectOptions} />
              )}
            </Card>
          </View>
        </>
      )}
    </Ekran>
  );
}
