/**
 * Devriye Kayıtları parçaları (eski panel src/app/(app)/devriye/(sekme)/rapor/page.tsx): konum hücresi, eski sistem
 * okutma tablosu, tur satırı (özet + açılınca okutmalar). Eski paneldeki <details>/<summary> burada açılır-kapanır
 * düğme; kapalıyken ayrıntı çizilmez (gizli).
 */
import { useState, type ReactNode } from "react";
import { Platform, Pressable, Text, View } from "react-native";
import { AlertTriangle, ChevronDown } from "lucide-react-native";
import {
  TOUR_STATUS, fmtClock, fmtDay, istanbulDay, locationLabel, mapsUrl, scannedPointNames, tourDuration, type TourReportTour,
} from "@/lib/patrol";
import type { PatrolScan } from "@/lib/loaders/operasyon-devriye";
import { Badge, Table, cn, td } from "~/components/ui";
import { Cell as TCell, Row } from "~/components/table";
import { DisLink } from "~/components/dis-link";
import { Ikon } from "~/components/icon";

const web = Platform.OS === "web";

/** Konum hücresi: haritaya bağlantı, uzaksa kırmızı uyarı, yanında telefonun isabet payı. */
export function LocationCell({ s }: { s: Pick<PatrolScan, "lat" | "lng" | "distance_m" | "accuracy_m"> }) {
  const loc = locationLabel(s);
  if (s.lat == null || s.lng == null) return <Text className="text-sm text-muted">{loc.text}</Text>;
  const color = loc.far ? "font-medium text-danger" : "text-brand";
  return (
    <DisLink
      href={mapsUrl(s.lat, s.lng)}
      target="_blank"
      rel="noopener noreferrer"
      title={loc.hint}
      className={cn("inline-flex flex-row items-center gap-1 hover:underline", color)}
    >
      {loc.far && <Ikon icon={AlertTriangle} className="size-3.5 text-danger" />}
      <Text className={cn("text-sm", color)}>{loc.text}</Text>
      {s.accuracy_m != null && <Text className="text-xs font-normal text-muted">±{s.accuracy_m}</Text>}
    </DisLink>
  );
}

/** Eski sistem (tura bağlı olmayan) okutmaların basit listesi. */
export function ScanTable({ scans, oneDay, showProject, pointName, projectName, nameOf }: {
  scans: PatrolScan[]; oneDay: boolean; showProject: boolean;
  pointName: Record<string, string>; projectName: Record<string, string>; nameOf: (s: PatrolScan) => string;
}) {
  return (
    <Table head={[oneDay ? "Saat" : "Tarih ve saat", "Nokta", "Personel", ...(showProject ? ["Proje"] : []), "Konum"]}>
      {scans.map((s) => (
        <Row key={s.id}>
          <TCell className={cn(td, "whitespace-nowrap font-medium tabular-nums")}>
            <Text className="text-sm font-medium tabular-nums text-fg">
              {!oneDay && <Text className="mr-2 text-muted">{fmtDay(istanbulDay(s.scanned_at))} </Text>}
              {fmtClock(s.scanned_at)}
            </Text>
          </TCell>
          <TCell className={td} textClassName="text-sm text-fg">{pointName[s.point_id] ?? "—"}</TCell>
          <TCell className={td} textClassName="text-sm text-fg">{nameOf(s)}</TCell>
          {showProject && <TCell className={cn(td, "text-muted")} textClassName="text-sm text-muted">{projectName[s.project_id] ?? "—"}</TCell>}
          <TCell className={cn(td, "whitespace-nowrap")}><LocationCell s={s} /></TCell>
        </Row>
      ))}
    </Table>
  );
}

/** Tarih + saat (gün aynıysa yalnızca saat istenebilir). */
const dayClock = (ts: string) => `${fmtDay(istanbulDay(ts))} ${fmtClock(ts, false)}`;

/** Mobilde hücrenin üstünde görünen küçük etiket (geniş ekranda sütun başlığı var). */
function Cell({ label, children, className, textClassName }: { label: string; children: ReactNode; className?: string; textClassName?: string }) {
  return (
    <View className={cn("min-w-0 text-sm", !web && "w-1/2 pr-2", className)}>
      <Text className="block text-xs text-muted md:hidden">{label}</Text>
      {typeof children === "string" ? <Text className={cn("text-sm text-fg", textClassName)}>{children}</Text> : children}
    </View>
  );
}

export const GRID = "md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,0.9fr)_minmax(0,0.6fr)_minmax(0,0.5fr)_minmax(0,1.7fr)_minmax(0,0.9fr)]";

/** Bir tur: özet satırı (atlananlar dahil) ve açılınca okutmaları. */
export function TourItem({ t, projectLabel, pointName }: { t: TourReportTour; projectLabel?: string; pointName: Record<string, string> }) {
  const [expanded, setExpanded] = useState(false);
  const st = TOUR_STATUS[t.status];
  const open = t.status === "devam";
  const ended = t.ended_at && istanbulDay(t.ended_at) !== istanbulDay(t.started_at) ? dayClock(t.ended_at) : t.ended_at ? fmtClock(t.ended_at, false) : null;
  const scannedNames = scannedPointNames(t, (id) => pointName[id]);
  return (
    <View role="listitem">
      <Pressable
        aria-expanded={expanded}
        onPress={() => setExpanded((e) => !e)}
        className={cn(
          "cursor-pointer gap-x-4 gap-y-2 px-5 py-3 hover:bg-surface-2/50",
          web ? cn("grid grid-cols-2 md:items-center", GRID) : "flex-row flex-wrap",
        )}
      >
        <View className={cn("col-span-2 flex min-w-0 flex-row items-center gap-2 md:col-span-1", !web && "w-full")}>
          <Ikon icon={ChevronDown} className={cn("size-4 shrink-0 text-muted transition-transform", expanded && "rotate-180")} />
          <View className="min-w-0 shrink">
            <Text numberOfLines={1} className="truncate font-medium text-fg">{t.person_name}</Text>
            {projectLabel && <Text numberOfLines={1} className="truncate text-xs text-muted">{projectLabel}</Text>}
          </View>
        </View>
        <Cell label="Başlangıç" className="tabular-nums" textClassName="tabular-nums">{dayClock(t.started_at)}</Cell>
        <Cell label="Bitiş" className="tabular-nums">
          {t.status === "zaman_asimi" ? (
            <Text className="text-sm text-danger">son okutma {fmtClock(t.last_scan_at, false)}</Text>
          ) : open ? (
            <Text className="text-sm text-muted">sürüyor</Text>
          ) : (
            <Text className="text-sm tabular-nums text-fg">{ended}</Text>
          )}
        </Cell>
        <Cell label="Süre" className="tabular-nums" textClassName="tabular-nums">{tourDuration(t)}</Cell>
        <Cell label="Nokta" className="tabular-nums">
          <Text className={cn("text-sm tabular-nums", !open && t.missing.length > 0 ? "font-medium text-warning" : "text-fg")}>{t.done} / {t.total}</Text>
        </Cell>
        <Cell label="Nokta adı" className="col-span-2 leading-snug md:col-span-1">
          {scannedNames.length > 0 ? <Text className="text-sm leading-snug text-fg">{scannedNames.join(", ")}</Text> : <Text className="text-sm text-muted">—</Text>}
        </Cell>
        <Cell label="Durum"><Badge tone={st.tone}>{st.label}</Badge></Cell>
        {t.missing.length > 0 && (
          <Text className={cn("col-span-2 text-xs md:col-span-7 md:pl-6", !web && "w-full", open ? "text-muted" : t.status === "eksik" ? "text-warning" : "text-danger")}>
            <Text className="font-medium">{open ? "Henüz okutulmayan" : "Atlanan"}:</Text> {t.missing.join(", ")}
          </Text>
        )}
      </Pressable>
      {expanded && (
        <View className="border-t border-border bg-surface-2/30">
          {t.scans.length === 0 ? (
            <Text className="px-5 py-3 text-sm text-muted">Bu turda okutma kaydı yok.</Text>
          ) : (
            <Table head={["Saat", "Nokta", "Konum"]}>
              {t.scans.map((s) => (
                <Row key={s.id}>
                  <TCell className={cn(td, "whitespace-nowrap font-medium tabular-nums")}>
                    <Text className="text-sm font-medium tabular-nums text-fg">
                      {istanbulDay(s.scanned_at) !== istanbulDay(t.started_at) && <Text className="mr-2 text-muted">{fmtDay(istanbulDay(s.scanned_at))} </Text>}
                      {fmtClock(s.scanned_at)}
                    </Text>
                  </TCell>
                  <TCell className={td} textClassName="text-sm text-fg">
                    {s.mark ? <Badge tone={s.mark === "start" ? "brand" : "neutral"}>{s.mark === "start" ? "Başlangıç" : "Bitiş"}</Badge> : (pointName[s.point_id] ?? "—")}
                  </TCell>
                  <TCell className={cn(td, "whitespace-nowrap")}><LocationCell s={s} /></TCell>
                </Row>
              ))}
            </Table>
          )}
          {t.status === "zaman_asimi" && <Text className="border-t border-border px-5 py-2.5 text-xs text-danger">Görevli turu bitirmedi; son okutmadan 1 saat sonra kendiliğinden kapandı.</Text>}
          {t.status === "yeni_tur" && <Text className="border-t border-border px-5 py-2.5 text-xs text-muted">Aynı görevli (ya da aynı telefon) yeni tur başlattığı için bu tur kapandı.</Text>}
        </View>
      )}
    </View>
  );
}
