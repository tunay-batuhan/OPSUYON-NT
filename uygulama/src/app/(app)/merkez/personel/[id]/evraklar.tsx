/**
 * Personel detayı › Evraklar sekmesi: türe göre gruplu, filtreli (eski panel src/app/(app)/merkez/personel/[id]/evraklar/page.tsx).
 * Veri: merkez/personel/:id/evraklar.
 */
import { Text, View } from "react-native";
import { ChevronDown, FilePlus2 } from "lucide-react-native";
import type { PersonelEvraklar } from "@/lib/loaders/merkez";
import { FilterBar } from "~/components/filter-bar";
import { Ikon } from "~/components/icon";
import { Card, CardHeader, EmptyState, btn, btnText, cn } from "~/components/ui";
import { DownloadLink } from "~/components/projeler/belge-ui";
import { DeleteDocButton } from "~/components/operasyon/ortak";
import { Acilir, Ekran, Lnk, useArama, useBaslik, useMerkezVeri, useParca } from "~/components/merkez/ortak";

export default function PersonnelDocsPage() {
  useBaslik("Personel evrakları");
  const id = useParca("id");
  const v = useMerkezVeri<PersonelEvraklar>(`merkez/personel/${id}/evraklar`, useArama());
  return (
    <Ekran v={v}>
      {({ path, uploadHref, canDelete, visibleCount, fields, searching, groups }) => (
        <Card id="evraklar">
          <CardHeader
            title="Evraklar"
            description={`${visibleCount} belge`}
            action={
              uploadHref ? (
                <Lnk href={uploadHref} className={btn("secondary", "sm")}>
                  <Ikon icon={FilePlus2} className="size-4 text-fg" />
                  <Text className={btnText("secondary", "sm")}>Evrak ekle</Text>
                </Lnk>
              ) : undefined
            }
          />
          <View className="px-5 pt-5">
            <FilterBar action={path} fields={fields} />
          </View>
          {groups.length === 0 ? (
            <EmptyState title="Belge bulunamadı" description={searching ? "Aramanıza uyan belge yok." : "Bu personel için görüntüleyebileceğiniz evrak türü yok."} />
          ) : (
            <View className="divide-y divide-border border-t border-border">
              {groups.map(({ cat, list }) => {
                const has = list.length > 0;
                return (
                  <Acilir
                    key={cat.code}
                    open={has}
                    className="group"
                    summaryClassName={cn(
                      "flex flex-row list-none items-center justify-between gap-3 border-l-4 px-5 py-3.5 hover:brightness-[0.98]",
                      has ? "border-success bg-success-soft/60" : "border-danger bg-danger-soft/60",
                    )}
                    summary={
                      <>
                        <Text className="font-medium text-fg">{cat.name}</Text>
                        <View className="flex flex-row items-center gap-3">
                          <Text className={cn("text-sm", has ? "text-muted" : "font-medium text-danger")}>{has ? `${list.length} belge` : "Yüklenmemiş"}</Text>
                          <Ikon icon={ChevronDown} className={cn("size-4", has ? "text-muted" : "text-danger")} />
                        </View>
                      </>
                    }
                  >
                    <View className="border-t border-border bg-surface-2/40 px-5 py-2">
                      {!has ? (
                        <Text className="py-2 text-sm text-muted">Bu türde yüklenmiş belge yok.</Text>
                      ) : (
                        <View role="list" className="divide-y divide-border">
                          {list.map((d) => (
                            <View role="listitem" key={d.id} className="flex flex-row flex-wrap items-center justify-between gap-3 py-2.5">
                              <View className="min-w-0 shrink">
                                <Text className="block font-medium text-fg">{d.title}</Text>
                                <Text className="block text-xs text-muted">{d.meta}</Text>
                              </View>
                              <View className="flex flex-row items-center gap-2">
                                <DownloadLink id={d.id} title={d.title} />
                                {canDelete && <DeleteDocButton id={d.id} title={d.title} back={path} onDone={() => void v.reload()} />}
                              </View>
                            </View>
                          ))}
                        </View>
                      )}
                    </View>
                  </Acilir>
                );
              })}
            </View>
          )}
        </Card>
      )}
    </Ekran>
  );
}
