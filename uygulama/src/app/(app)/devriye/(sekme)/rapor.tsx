/**
 * Devriye Kayıtları (eski panel src/app/(app)/devriye/(sekme)/rapor/page.tsx): seçili aralıkta başlayan turlar (10'ar),
 * aralığın özeti, proje bazında / nokta durumu, PDF raporu, tur dışı (eski sistem) okutmalar.
 * Veri: "devriye/rapor" loader'ı (açılışta zaman aşımı turlarını kapatır, eski kayıtları siler: sunucuda).
 */
import { useState } from "react";
import { Platform, Pressable, Text, View } from "react-native";
import { ChevronDown, CircleCheck, FileDown, MapPinOff, Route, TriangleAlert } from "lucide-react-native";
import type { DevriyeRaporData, PatrolScan } from "@/lib/loaders/operasyon-devriye";
import { TOUR_STATUS } from "@/lib/patrol";
import { Badge, Card, CardHeader, EmptyState, Stat, Table, btn, btnText, cn, td, tdNum } from "~/components/ui";
import { Cell, Row } from "~/components/table";
import { FilterBar } from "~/components/filter-bar";
import { Pagination } from "~/components/pagination";
import { DisLink } from "~/components/dis-link";
import { Ikon } from "~/components/icon";
import { Ekran, useArama, useBaslik } from "~/components/operasyon/ortak";
import { GRID, ScanTable, TourItem } from "~/components/operasyon/devriye/tur";
import { useVeri } from "~/lib/use-veri";
import { UstMetin } from "~/components/ust-metin";

const web = Platform.OS === "web";
const PATH = "/devriye/rapor";
const EMPTY_HELP = "Devriye, “Devriye başlat / bitir” QR'ı okutulunca başlar; turlar burada listelenir.";
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);

export default function DevriyeKayitlari() {
  useBaslik("Devriye Kayıtları");
  const sp = useArama();
  const v = useVeri<DevriyeRaporData>("devriye/rapor", sp);
  return <Ekran v={v}>{(data) => <Rapor data={data} sp={sp} />}</Ekran>;
}

function Rapor({ data, sp }: { data: DevriyeRaporData; sp: Record<string, string | string[] | undefined> }) {
  const {
    fields, oneDay, status, person, hasProject, projectId, shownProjects, projectName, pointName, tours, total, pageSize, keepDays,
    all, byProject, pointStats, skippedPoints, closedTours, legacy, legacyTotal, legacyNames, pdfHrefs, rangeLabel,
  } = data;
  const [legacyOpen, setLegacyOpen] = useState(false);
  const pdfHref = (pid: string, inline = false) => (inline ? `${pdfHrefs[pid]}&goster=1` : pdfHrefs[pid]);
  const nameOf = (s: PatrolScan) => legacyNames[s.id] ?? "—";

  if (shownProjects.length === 0) {
    return (
      <>
        <FilterBar action={PATH} fields={fields} />
        <Card><EmptyState title="Devriye noktası tanımlı proje yok" description="Noktalar ve PIN sekmesinden projeye nokta ekleyin." /></Card>
      </>
    );
  }

  return (
    <>
      <FilterBar action={PATH} fields={fields} />

      <View className={cn("mb-6 gap-4", web ? "grid sm:grid-cols-2 xl:grid-cols-4" : "")}>
        <Stat label="Tur sayısı" value={all.tours} hint={all.open ? `${rangeLabel} · ${all.open} tur devam ediyor` : rangeLabel} icon={Route} tone="blue" />
        <Stat label="Tamamlanan" value={all.done} hint={all.tours ? `Turların %${pct(all.done, all.tours)}'i eksiksiz bitirildi` : undefined} icon={CircleCheck} tone="emerald" />
        <Stat label="Eksik + zaman aşımı" value={all.partial + all.late} hint={`${all.partial} eksik · ${all.late} zaman aşımı`} icon={TriangleAlert} tone="amber" />
        <Stat label="Toplam atlanan nokta" value={all.missed} hint="Kapanan turlarda okutulmayan noktalar" icon={MapPinOff} tone="rose" />
      </View>

      {hasProject && pointStats.length > 0 && (
        <Card className="mb-6">
          <CardHeader
            title="Nokta durumu"
            description={
              closedTours === 0
                ? "Bu aralıkta kapanmış tur yok; noktaların atlanıp atlanmadığı tur bitince görünür."
                : skippedPoints
                  ? `${pointStats.length} noktadan ${skippedPoints} tanesi en az bir turda atlandı · en çok atlanan üstte.`
                  : `${pointStats.length} noktanın hiçbiri atlanmadı.`
            }
          />
          <Table numeric={[1, 2]} head={["Nokta", "Okutulan tur", "Atlanan tur", "Atlanma oranı"]}>
            {pointStats.map((p) => {
              const rate = pct(p.missed, p.scanned + p.missed);
              return (
                <Row key={p.id} className={cn(p.missed > 0 && rate >= 50 && "bg-danger-soft/40")}>
                  <Cell className={cn(td, "font-medium")} textClassName="text-sm font-medium text-fg">{p.name}</Cell>
                  <Cell className={tdNum} textClassName="text-right text-sm tabular-nums text-fg">{p.scanned}</Cell>
                  <Cell className={cn(tdNum, p.missed > 0 && "font-semibold text-danger")} textClassName={cn("text-right text-sm tabular-nums", p.missed > 0 ? "font-semibold text-danger" : "text-fg")}>
                    {p.missed}
                  </Cell>
                  <Cell className={td}>
                    {p.scanned + p.missed === 0 ? (
                      <Text className="text-sm text-muted">—</Text>
                    ) : (
                      <View className="flex flex-row items-center gap-2">
                        <View
                          className="h-2 w-24 overflow-hidden rounded-full bg-surface-2"
                          role="progressbar"
                          aria-valuenow={rate}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-label={`${p.name}: turların %${rate}'inde atlandı`}
                        >
                          <View
                            className={cn("block h-full rounded-full", rate === 0 ? "bg-success" : rate < 50 ? "bg-warning" : "bg-danger")}
                            style={{ width: `${Math.max(rate, rate ? 4 : 0)}%` }}
                          />
                        </View>
                        <Text className={cn("text-xs tabular-nums", rate ? "text-danger" : "text-muted")}>%{rate}</Text>
                      </View>
                    )}
                  </Cell>
                </Row>
              );
            })}
          </Table>
        </Card>
      )}

      {!hasProject && (
        <Card className="mb-6">
          <CardHeader title="Proje bazında" description="Seçili aralıkta her projenin turları; PDF raporu projeye göre alınır." />
          <Table numeric={[1, 2, 3, 4, 5]} head={["Proje", "Tur", "Tamamlanan", "Eksik", "Zaman aşımı", "Atlanan nokta", ""]}>
            {shownProjects.map((p) => {
              const r = byProject[p.id];
              const num = (on: boolean, tone: string) => cn("text-right text-sm tabular-nums", on ? tone : "text-fg");
              return (
                <Row key={p.id}>
                  <Cell className={cn(td, "font-medium")}>
                    <View className="flex flex-row flex-wrap items-center">
                      <Text className="text-sm font-medium text-fg">{p.name}</Text>
                      {r.tours === 0 && <View className="ml-2"><Badge tone="danger">Devriye yok</Badge></View>}
                    </View>
                  </Cell>
                  <Cell className={tdNum}>
                    <Text className="text-right text-sm tabular-nums text-fg">
                      {r.tours}
                      {r.open > 0 && <Text className="ml-1 text-xs text-brand"> ({r.open} açık)</Text>}
                    </Text>
                  </Cell>
                  <Cell className={cn(tdNum, r.done > 0 && "text-success")} textClassName={num(r.done > 0, "text-success")}>{r.done}</Cell>
                  <Cell className={cn(tdNum, r.partial > 0 && "font-medium text-warning")} textClassName={num(r.partial > 0, "font-medium text-warning")}>{r.partial}</Cell>
                  <Cell className={cn(tdNum, r.late > 0 && "font-medium text-danger")} textClassName={num(r.late > 0, "font-medium text-danger")}>{r.late}</Cell>
                  <Cell className={cn(tdNum, r.missed > 0 && "font-medium text-danger")} textClassName={num(r.missed > 0, "font-medium text-danger")}>{r.missed}</Cell>
                  <Cell className={cn(td, "whitespace-nowrap text-right")}>
                    {r.tours > 0 && (
                      <View className="flex flex-row items-center justify-end">
                        <DisLink href={pdfHref(p.id, true)} target="_blank" rel="noopener noreferrer" className="mr-2" textClassName="text-sm font-medium text-brand hover:underline">
                          Görüntüle
                        </DisLink>
                        <DisLink
                          href={pdfHref(p.id)}
                          className="inline-flex flex-row items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-sm font-medium text-brand hover:bg-brand-soft"
                        >
                          <Ikon icon={FileDown} className="size-4 text-brand" />
                          <Text className="text-sm font-medium text-brand">PDF</Text>
                        </DisLink>
                      </View>
                    )}
                  </Cell>
                </Row>
              );
            })}
          </Table>
        </Card>
      )}

      <Card>
        <CardHeader
          title={`Turlar · ${rangeLabel}`}
          description={`${total} tur${status ? ` (${TOUR_STATUS[status].label})` : ""} · en yeni üstte · ayrıntı için tura tıklayın · kayıtlar ${keepDays} gün saklanır`}
          action={
            hasProject && projectId ? (
              <View className="inline-flex flex-row items-center gap-2">
                <DisLink href={pdfHref(projectId, true)} target="_blank" rel="noopener noreferrer" className={btn("secondary", "sm")} textClassName={btnText("secondary", "sm")}>
                  Görüntüle
                </DisLink>
                <DisLink href={pdfHref(projectId)} className={btn("primary", "sm")}>
                  <Ikon icon={FileDown} className={cn("size-4", btnText("primary", "sm"))} />
                  <Text className={btnText("primary", "sm")}>{oneDay ? "Gün raporu PDF" : "Aralık raporu PDF"}</Text>
                </DisLink>
              </View>
            ) : (
              <Text className="text-sm text-muted">PDF için bir proje seçin.</Text>
            )
          }
        />
        {tours.length === 0 ? (
          <EmptyState title={status || person ? "Filtreye uyan tur yok" : "Bu aralıkta devriye turu yok"} description={EMPTY_HELP} />
        ) : (
          <>
            {web && (
              <View className={cn("hidden gap-x-4 border-b border-border bg-surface-2/60 px-5 py-3 md:grid", GRID)}>
                {["Personel", "Başlangıç", "Bitiş", "Süre", "Nokta", "Nokta adı", "Durum"].map((h, i) => (
                  <UstMetin key={h} className={cn("text-xs font-medium uppercase tracking-wide text-muted", i === 0 && "pl-6")}>{h}</UstMetin>
                ))}
              </View>
            )}
            <View role="list" className={cn("divide-y divide-border", !web && "gap-px bg-border")}>
              {tours.map((t) => (
                <View key={t.id} className={cn(!web && "bg-surface")}>
                  <TourItem t={t} projectLabel={hasProject ? undefined : projectName[t.project_id]} pointName={pointName} />
                </View>
              ))}
            </View>
          </>
        )}
        <Pagination path={PATH} searchParams={sp} total={total} size={pageSize} />
      </Card>

      {legacyTotal > 0 && (
        <Card className="mt-6">
          <Pressable
            aria-expanded={legacyOpen}
            onPress={() => setLegacyOpen((o) => !o)}
            className="flex cursor-pointer flex-row items-start justify-between gap-3 px-5 py-4 hover:bg-surface-2/50"
          >
            <View className="shrink">
              <Text role="heading" aria-level={2} className="text-base font-semibold text-fg">Tur dışı okutmalar (eski sistem)</Text>
              <Text className="mt-0.5 text-sm text-muted">
                {legacyTotal} okutma · tur sistemi öncesinde tek tek yapılan okutmalar · durum ve personel filtresi uygulanmaz
                {legacyTotal > legacy.length && ` · en yeni ${legacy.length} tanesi gösteriliyor`}
              </Text>
            </View>
            <Ikon icon={ChevronDown} className={cn("mt-1 size-4 shrink-0 text-muted transition-transform", legacyOpen && "rotate-180")} />
          </Pressable>
          {legacyOpen && (
            <View className="border-t border-border">
              <ScanTable scans={legacy} oneDay={oneDay} showProject={!hasProject} pointName={pointName} projectName={projectName} nameOf={nameOf} />
            </View>
          )}
        </Card>
      )}
    </>
  );
}
