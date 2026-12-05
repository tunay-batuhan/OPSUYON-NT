/** Proje › Personel (eski panel src/app/(app)/projeler/[id]/personel/page.tsx). Veri: "projeler/:id/personel". */
import { Text, View } from "react-native";
import type { ProjectPersonnelData } from "@/lib/loaders/projeler";
import { formatDate } from "@/lib/format";
import { FilterBar } from "~/components/filter-bar";
import { Pagination } from "~/components/pagination";
import { Cell, Row } from "~/components/table";
import { Badge, Card, CardHeader, EmptyState, Table, cn, td } from "~/components/ui";
import { AssignForm, EndAssignmentButton } from "~/components/projeler/formlar";
import { GizliAlan } from "~/components/projeler/gizli-alan";
import { Bag, Ekran, useAramaParametreleri, useParca, useProjeYenile, useEkranVerisi } from "~/components/projeler/ortak";

export default function ProjePersonel() {
  const id = useParca("id");
  const sp = useAramaParametreleri(["id"]);
  const v = useEkranVerisi<ProjectPersonnelData>(`projeler/${id}/personel`, sp);
  const yenileBaslik = useProjeYenile();
  const reload = async () => {
    yenileBaslik();
    await v.reload();
  };
  return (
    <Ekran v={v}>
      {({ path, filter, ad, filters, total, activeCount, leftCount, rows, manage, firmName, candidates, elsewhere }) => (
        <View className="gap-6">
          {manage && (
            <Card>
              <CardHeader title="Personel ata" description="Bu projenin firmasının kadrosundaki (veya henüz bir firmaya bağlanmamış) personeli görevlendirin." />
              <AssignForm projectId={id} candidates={candidates} onSaved={reload} />
              <Text className="-mt-2 px-5 pb-4 text-xs text-muted">
                Listede yalnızca{" "}
                {firmName ? (
                  <>bu projenin firmasının (<Text className="font-medium">{firmName}</Text>)</>
                ) : (
                  "bu projenin firmasının"
                )}{" "}
                kadrosundaki ve henüz bir firmaya bağlanmamış personel çıkar. Başka bir firmanın personeli doğrudan atanamaz: önce eski görevinden alınır, sonra Süper Yönetici personel kartından
                “Çalıştığı firma”yı bu firma yapar. Firmasız personel ilk atamada bu firmanın kadrosuna geçer.
              </Text>
              <View className="border-t border-border px-5 py-4">
                <Text className="text-sm font-medium text-fg">Bir personel aynı anda yalnızca 1 projede görevli olabilir.</Text>
                <Text className="mt-0.5 text-sm text-muted">
                  {elsewhere.length === 0
                    ? "Bu firmanın kadrosunda başka bir projede görevli personel yok; boştaki kadronun tamamı yukarıdaki listede."
                    : "Aşağıdakiler başka bir projede görevli olduğu için listede yok. Bu projeye almak için önce o projeden çıkarın (o projenin Personel sekmesinde ya da personel kartının Proje görevlendirmeleri sekmesinde \"Görevden al\")."}
                </Text>
                {elsewhere.length > 0 && (
                  <View role="list" className="mt-2 gap-0.5 pl-5">
                    {elsewhere.map((p) => (
                      <View role="listitem" key={p.id} className="flex-row items-center gap-2">
                        {/* madde imi metin değil (eski: list-disc); erişilebilir ad "Ad — Proje" kalır */}
                        <View className="size-1 rounded-full bg-muted" />
                        <Text className="text-sm text-fg">
                          <Text className="font-medium">{p.full_name}</Text> <Text className="text-muted">— {p.project}</Text>
                        </Text>
                      </View>
                    ))}
                  </View>
                )}
              </View>
            </Card>
          )}

          <View>
            <FilterBar action={path} fields={[{ name: "ad", label: "Ad soyad", kind: "text", value: ad, placeholder: "Personel ara…" }]}>
              <GizliAlan name="durum" value={filter} />
            </FilterBar>
            <Card>
              <CardHeader
                title="Proje personeli"
                description={`${activeCount} aktif · ${leftCount} ayrılan`}
                action={
                  <View className="flex flex-row gap-1.5" role="group" aria-label="Durum filtresi">
                    {filters.map((f) => (
                      <Bag
                        key={f.key}
                        href={f.href}
                        aria-current={filter === f.key ? "true" : undefined}
                        className={cn("rounded-full border px-3 py-1 text-sm", filter === f.key ? "border-brand bg-brand-soft text-brand" : "border-border text-muted hover:text-fg")}
                        textClassName={cn("text-sm", filter === f.key ? "text-brand" : "text-muted")}
                      >
                        {f.label}
                      </Bag>
                    ))}
                  </View>
                }
              />
              {rows.length === 0 ? (
                <EmptyState
                  title={
                    ad ? "Aramaya uyan personel yok"
                      : filter === "aktif" ? "Bu projede aktif personel yok" : filter === "ayrildi" ? "Ayrılan personel yok" : "Bu projeye atanmış personel yok"
                  }
                />
              ) : (
                <Table head={["Personel", "Ünvan / görev", "Başlangıç", "Bitiş", "Durum", manage ? "" : null].filter((h) => h !== null)}>
                  {rows.map((r) => (
                    <Row key={r.id}>
                      <Cell className={td}>
                        {manage && r.personnel ? (
                          <Bag href={`/merkez/personel/${r.personnel.id}`} className="self-start hover:text-brand" textClassName="text-sm font-medium text-fg">
                            {r.personnel.full_name}
                          </Bag>
                        ) : (
                          <Text className="text-sm font-medium text-fg">{r.personnel?.full_name}</Text>
                        )}
                      </Cell>
                      <Cell className={td} textClassName="text-sm text-fg">{r.position ?? r.personnel?.title ?? "—"}</Cell>
                      <Cell className={td} textClassName="text-sm text-fg">{formatDate(r.start_date)}</Cell>
                      <Cell className={td} textClassName="text-sm text-fg">{formatDate(r.end_date)}</Cell>
                      <Cell className={td}>
                        <Badge tone={r.end_date ? "neutral" : "success"}>{r.end_date ? "Ayrıldı" : "Aktif"}</Badge>
                      </Cell>
                      {manage && (
                        <Cell className={td}>
                          <EndAssignmentButton
                            id={r.id}
                            name={r.personnel?.full_name ?? "Bu personel"}
                            ended={Boolean(r.end_date)}
                            upcoming={r.upcoming}
                            startLabel={formatDate(r.start_date)}
                            onDone={reload}
                          />
                        </Cell>
                      )}
                    </Row>
                  ))}
                </Table>
              )}
              <Pagination path={path} searchParams={sp} total={total} />
            </Card>
          </View>
        </View>
      )}
    </Ekran>
  );
}

