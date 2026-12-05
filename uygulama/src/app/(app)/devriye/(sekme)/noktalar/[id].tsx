/**
 * Merkez › Devriye › bir projenin devriye yönetimi (eski panel src/app/(app)/devriye/(sekme)/noktalar/[id]/page.tsx):
 * "Devriye başlat / bitir" etiketi, proje PIN'i, nokta ekleme, "Nasıl çalışır" ve kontrol noktaları (ad, sıra, konum,
 * etiket, pasife alma, silme). Veri: "devriye/noktalar/:id" loader'ı.
 */
import { Platform, Text, View } from "react-native";
import { ArrowDown, ArrowUp, ChevronLeft, ClipboardList, Flag, KeyRound, Printer, Trash2 } from "lucide-react-native";
import type { DevriyeNoktaData } from "@/lib/loaders/operasyon-devriye";
import { fmtDateTime } from "@/lib/patrol";
import { Badge, Card, CardHeader, EmptyState, Table, btn, btnText, cn, td } from "~/components/ui";
import { Cell, Row } from "~/components/table";
import { Ikon } from "~/components/icon";
import { Bag, EylemDugmesi, Ekran, useBaslik, useParca } from "~/components/operasyon/ortak";
import { OnayliEylem, PatrolPointName, PatrolPointsAddForm, PointLocation } from "~/components/operasyon/devriye/nokta";
import { useVeri } from "~/lib/use-veri";

const web = Platform.OS === "web";
const linkBtn = "text-sm font-medium text-brand hover:underline";
const mutedBtn = "text-sm text-muted hover:text-fg hover:underline";

/** Devriye turunun 3 adımı (proje ekranındaki "Nasıl çalışır"). */
const STEPS: [string, string][] = [
  ["Başlat:", "Görevli “Devriye başlat / bitir” QR'ını okutur, proje PIN'ini girer ve listeden adını seçer."],
  ["Noktalar:", "Noktaların QR'larını okutur; PIN ve ad sorulmaz, sıra serbesttir."],
  ["Bitir:", "Başlat / bitir QR'ını tekrar okutup “Devriyeyi bitir”e basar. Bitirilmezse son okutmadan 1 saat sonra kendiliğinden kapanır; raporda “Zaman aşımı” görünür."],
];

export default function DevriyeProje() {
  useBaslik("Devriye Noktaları");
  const id = useParca("id");
  const v = useVeri<DevriyeNoktaData>(`devriye/noktalar/${id}`);
  const reload = () => void v.reload();
  return (
    <Ekran v={v}>
      {({ project, tour, points, pin, lastScan, printCount, tourLast }) => (
        <>
          <View className="mb-4 flex flex-row flex-wrap items-end justify-between gap-3">
            <View>
              <View className="flex-row">
                <Bag href="/devriye/noktalar" className="inline-flex flex-row items-center gap-1 text-sm text-muted hover:text-fg">
                  <Ikon icon={ChevronLeft} className="size-4 text-muted" />
                  <Text className="text-sm text-muted">Tüm projeler</Text>
                </Bag>
              </View>
              <Text role="heading" aria-level={2} className="mt-1 text-lg font-semibold text-fg">{project.name}</Text>
              {project.orgName && <Text className="text-sm text-muted">{project.orgName}</Text>}
            </View>
            <View className="flex flex-row flex-wrap gap-2">
              <Bag href={`/devriye/rapor?proje=${id}`} className={btn("secondary", "sm")}>
                <Ikon icon={ClipboardList} className={cn("size-4", btnText("secondary", "sm"))} />
                <Text className={btnText("secondary", "sm")}>Okutma kayıtları</Text>
              </Bag>
              {printCount > 0 && (
                <Bag
                  href={`/devriye/noktalar/yazdir?proje=${id}`}
                  className={btn("primary", "sm")}
                  title="Önce başlat / bitir etiketi, sonra aktif noktalar sırayla (A7, A4 yatay sayfada 8 etiket)"
                >
                  <Ikon icon={Printer} className={cn("size-4", btnText("primary", "sm"))} />
                  <Text className={btnText("primary", "sm")}>Tüm etiketleri yazdır ({printCount})</Text>
                </Bag>
              )}
            </View>
          </View>

          <View className={cn("mb-6 gap-6", web && "grid lg:grid-cols-3")}>
            <Card className="lg:col-span-2">
              <CardHeader
                title="Devriye başlat / bitir etiketi"
                description="Görevli devriyeye bu QR'ı okutup proje PIN'ini girerek ve adını seçerek başlar; bitirirken aynı QR'ı yeniden okutur. Etiketi devriyenin başladığı yere (ör. güvenlik kulübesi) asın."
                action={
                  tour?.is_active ? (
                    <Bag href={`/devriye/noktalar/yazdir?proje=${id}&nokta=${tour.id}`} className={btn("secondary", "sm")}>
                      <Ikon icon={Printer} className={cn("size-4", btnText("secondary", "sm"))} />
                      <Text className={btnText("secondary", "sm")}>Etiketi yazdır</Text>
                    </Bag>
                  ) : undefined
                }
              />
              {tour ? (
                <View className={cn("gap-4 p-5 text-sm", web ? "grid sm:grid-cols-3" : "")}>
                  <View>
                    <Text className="text-sm text-muted">QR içeriği</Text>
                    <View className="mt-1 flex flex-row items-center gap-2">
                      <Ikon icon={Flag} className="size-4 text-brand" />
                      <Text className="font-mono text-sm font-semibold tracking-wider text-fg">{tour.code}</Text>
                    </View>
                  </View>
                  <View>
                    <Text className="text-sm text-muted">Son okutma</Text>
                    <Text className={cn("mt-1 text-sm tabular-nums", tourLast ? "text-fg" : "text-muted")}>{tourLast ? fmtDateTime(tourLast) : "Henüz okutulmadı"}</Text>
                  </View>
                  <View>
                    <Text className="text-sm text-muted">Konum</Text>
                    <View className="mt-1 whitespace-nowrap"><PointLocation p={tour} onDone={reload} /></View>
                  </View>
                  {!tour.is_active && (
                    <View className="sm:col-span-3">
                      <Text className="sr-only">Durum</Text>
                      <Badge tone="warning">Pasif: bu etiketle devriye başlatılamaz</Badge>
                    </View>
                  )}
                </View>
              ) : (
                <Text className="p-5 text-sm text-muted">Projeye ilk noktayı eklediğinizde bu etiket kendiliğinden oluşur.</Text>
              )}
            </Card>

            <Card>
              <CardHeader title="Proje PIN'i" description="Yalnızca devriyeyi başlatırken (başlat / bitir QR'ında) sorulur; noktalarda PIN sorulmaz. Değiştirince eskisi hemen geçersiz olur." />
              <View className="gap-4 p-5">
                {pin ? (
                  <View className="flex flex-row items-center gap-3">
                    <Ikon icon={KeyRound} className="size-5 text-muted" />
                    <Text className="font-mono text-3xl font-semibold tracking-[0.35em] tabular-nums text-fg">{pin}</Text>
                  </View>
                ) : (
                  <Text className="rounded-lg bg-warning-soft px-3 py-2.5 text-sm text-fg">PIN yok: bu projede devriye başlatılamaz. Bir PIN oluşturup görevlilerle paylaşın.</Text>
                )}
                <View className="flex flex-row flex-wrap items-center gap-3">
                  {pin ? (
                    <OnayliEylem
                      ad="patrol.generateProjectPin"
                      alanlar={{ project_id: id }}
                      onDone={reload}
                      confirm={{ tone: "warning", title: "PIN değiştirilsin mi?", description: "Eski PIN hemen geçersiz olur; yeni PIN'i görevlilere bildirmeniz gerekir.", confirmLabel: "PIN'i değiştir" }}
                      className={btn("secondary", "sm")}
                    >
                      <Text className={btnText("secondary", "sm")}>PIN&apos;i değiştir</Text>
                    </OnayliEylem>
                  ) : (
                    <EylemDugmesi ad="patrol.generateProjectPin" alanlar={{ project_id: id }} onDone={reload} className={btn("primary", "sm")} textClassName={btnText("primary", "sm")}>
                      PIN oluştur
                    </EylemDugmesi>
                  )}
                  {pin && (
                    <OnayliEylem
                      ad="patrol.removeProjectPin"
                      alanlar={{ project_id: id }}
                      onDone={reload}
                      confirm={{ title: "PIN kaldırılsın mı?", description: "PIN yokken bu projede devriye başlatılamaz.", confirmLabel: "Kaldır" }}
                      className="text-sm text-danger hover:underline"
                    >
                      <Text className="text-sm text-danger hover:underline">Kaldır</Text>
                    </OnayliEylem>
                  )}
                </View>
              </View>
            </Card>
          </View>

          <View className={cn("mb-6 gap-6", web && "grid lg:grid-cols-3")}>
            <Card className="lg:col-span-2">
              <CardHeader title="Nokta ekle" description="Noktaya sahada ne deniyorsa o adı verin; etikette ve raporda bu ad görünür." />
              <PatrolPointsAddForm projectId={id} onDone={reload} />
            </Card>

            <Card>
              <CardHeader title="Nasıl çalışır" />
              <View role="list" className="gap-3 p-5 text-sm">
                {STEPS.map(([b, rest], i) => (
                  <View role="listitem" key={i} className="flex flex-row gap-3">
                    <View aria-hidden className="size-6 shrink-0 items-center justify-center rounded-full bg-brand-soft">
                      <Text className="text-xs font-semibold text-brand">{i + 1}</Text>
                    </View>
                    <Text className="shrink text-sm text-fg">
                      <Text className="font-bold">{b}</Text> {rest}
                    </Text>
                  </View>
                ))}
              </View>
            </Card>
          </View>

          <Card>
            <CardHeader
              title={`${points.length} nokta`}
              description="Adın yanındaki kalemle adı değiştirebilir, oklarla sırasını (etiket numarası ve rapor sırası) değiştirebilirsiniz. Ad değişince QR aynı kalır. Sahada okutma sırası serbesttir."
            />
            {points.length === 0 ? (
              <EmptyState title="Bu projede henüz nokta yok" description="Yukarıdaki kutuya nokta adlarını yazıp ekleyin, ardından etiketlerini yazdırın." />
            ) : (
              <Table head={["Sıra", "Nokta", "Son okutma", "Konum", "Durum", ""]}>
                {points.map((p, i) => {
                  const last = lastScan[p.id];
                  const first = i === 0;
                  const lastRow = i === points.length - 1;
                  return (
                    <Row key={p.id} className={cn(!p.is_active && "opacity-60")}>
                      <Cell className={cn(td, "w-20 whitespace-nowrap")}>
                        <View className="inline-flex flex-row items-center gap-0.5">
                          <Text className="w-5 text-right text-sm tabular-nums text-muted">{i + 1}</Text>
                          <EylemDugmesi
                            ad="patrol.movePatrolPoint"
                            alanlar={{ id: p.id, dir: "up" }}
                            onDone={reload}
                            disabled={first}
                            className={cn("rounded p-1 text-muted hover:bg-surface-2 hover:text-fg", first && "invisible")}
                            aria-label={`${p.name} — yukarı taşı`}
                          >
                            <Ikon icon={ArrowUp} className="size-3.5 text-muted" />
                          </EylemDugmesi>
                          <EylemDugmesi
                            ad="patrol.movePatrolPoint"
                            alanlar={{ id: p.id, dir: "down" }}
                            onDone={reload}
                            disabled={lastRow}
                            className={cn("rounded p-1 text-muted hover:bg-surface-2 hover:text-fg", lastRow && "invisible")}
                            aria-label={`${p.name} — aşağı taşı`}
                          >
                            <Ikon icon={ArrowDown} className="size-3.5 text-muted" />
                          </EylemDugmesi>
                        </View>
                      </Cell>
                      <Cell className={td}>
                        <PatrolPointName key={`${p.id}:${p.name}`} id={p.id} name={p.name} onSaved={reload} />
                        <Text className="font-mono text-xs text-muted" {...({ title: "QR içeriği" } as object)}>{p.code}</Text>
                      </Cell>
                      <Cell className={cn(td, "whitespace-nowrap tabular-nums", !last && "text-muted")} textClassName={cn("text-sm tabular-nums", last ? "text-fg" : "text-muted")}>
                        {last ? fmtDateTime(last) : "Henüz okutulmadı"}
                      </Cell>
                      <Cell className={cn(td, "whitespace-nowrap")}>
                        <PointLocation p={p} onDone={reload} />
                      </Cell>
                      <Cell className={td}><Badge tone={p.is_active ? "success" : "neutral"}>{p.is_active ? "Aktif" : "Pasif"}</Badge></Cell>
                      <Cell className={cn(td, "whitespace-nowrap text-right")}>
                        <View className="flex flex-row items-center justify-end">
                          {p.is_active && (
                            <Bag href={`/devriye/noktalar/yazdir?proje=${id}&nokta=${p.id}`} className="mr-3" textClassName={linkBtn}>Etiketi yazdır</Bag>
                          )}
                          <EylemDugmesi
                            ad="patrol.setPatrolPointActive"
                            alanlar={{ id: p.id, active: p.is_active ? "0" : "1" }}
                            onDone={reload}
                            className="mr-3"
                            textClassName={mutedBtn}
                          >
                            {p.is_active ? "Pasife al" : "Aktifleştir"}
                          </EylemDugmesi>
                          <OnayliEylem
                            ad="patrol.removePatrolPoint"
                            alanlar={{ id: p.id }}
                            onDone={reload}
                            confirm={{ title: `“${p.name}” silinsin mi?`, description: "Okutma kaydı olan nokta silinmez, pasife alınır (raporlar bozulmasın diye)." }}
                            label={`${p.name} — sil`}
                            className="inline-flex flex-row items-center gap-1 text-sm text-danger hover:underline"
                          >
                            <Ikon icon={Trash2} className="size-3.5 text-danger" />
                            <Text className="text-sm text-danger hover:underline">Sil</Text>
                          </OnayliEylem>
                        </View>
                      </Cell>
                    </Row>
                  );
                })}
              </Table>
            )}
          </Card>
        </>
      )}
    </Ekran>
  );
}
