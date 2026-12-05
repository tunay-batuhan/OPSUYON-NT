import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AlertTriangle, ChevronDown, CircleCheck, FileDown, MapPinOff, Route, TriangleAlert } from "lucide-react";
import { Badge, Card, CardHeader, EmptyState, Stat, Table, btn, cn, td, tdNum } from "@/components/ui";
import { FilterBar } from "@/components/filter-bar";
import { Pagination } from "@/components/pagination";
import {
  TOUR_STATUS, fmtClock, fmtDay, istanbulDay, locationLabel, mapsUrl, scannedPointNames, tourDuration, type TourReportTour,
} from "@/lib/patrol";
import { loadDevriyeRapor, type PatrolScan } from "@/lib/loaders/operasyon-devriye";
import { toSearchParams } from "@/lib/loaders/types";

export const metadata: Metadata = { title: "Devriye Kayıtları" };

const PATH = "/devriye/rapor";

type Scan = PatrolScan;

const EMPTY_HELP = "Devriye, “Devriye başlat / bitir” QR'ı okutulunca başlar; turlar burada listelenir.";

/** Konum hücresi: haritaya bağlantı, uzaksa kırmızı uyarı, yanında telefonun isabet payı. */
function LocationCell({ s }: { s: Pick<Scan, "lat" | "lng" | "distance_m" | "accuracy_m"> }) {
  const loc = locationLabel(s);
  if (s.lat == null || s.lng == null) return <span className="text-muted">{loc.text}</span>;
  return (
    <a href={mapsUrl(s.lat, s.lng)} target="_blank" rel="noopener noreferrer" title={loc.hint} className={cn("inline-flex items-center gap-1 hover:underline", loc.far ? "font-medium text-danger" : "text-brand")}>
      {loc.far && <AlertTriangle className="size-3.5" aria-hidden />}
      {loc.text}
      {s.accuracy_m != null && <span className="text-xs font-normal text-muted">±{s.accuracy_m}</span>}
    </a>
  );
}

/** Eski sistem (tura bağlı olmayan) okutmaların basit listesi. */
function ScanTable({ scans, oneDay, showProject, pointName, projectName, nameOf }: {
  scans: Scan[]; oneDay: boolean; showProject: boolean;
  pointName: Map<string, string>; projectName: Map<string, string>; nameOf: (s: Scan) => string;
}) {
  return (
    <Table head={[oneDay ? "Saat" : "Tarih ve saat", "Nokta", "Personel", ...(showProject ? ["Proje"] : []), "Konum"]}>
      {scans.map((s) => (
        <tr key={s.id}>
          <td className={cn(td, "whitespace-nowrap font-medium tabular-nums")}>
            {!oneDay && <span className="mr-2 text-muted">{fmtDay(istanbulDay(s.scanned_at))}</span>}
            {fmtClock(s.scanned_at)}
          </td>
          <td className={td}>{pointName.get(s.point_id) ?? "—"}</td>
          <td className={td}>{nameOf(s)}</td>
          {showProject && <td className={cn(td, "text-muted")}>{projectName.get(s.project_id) ?? "—"}</td>}
          <td className={cn(td, "whitespace-nowrap")}><LocationCell s={s} /></td>
        </tr>
      ))}
    </Table>
  );
}

/** Tarih + saat (gün aynıysa yalnızca saat istenebilir). */
const dayClock = (ts: string) => `${fmtDay(istanbulDay(ts))} ${fmtClock(ts, false)}`;

/** Mobilde hücrenin üstünde görünen küçük etiket (geniş ekranda sütun başlığı var). */
function Cell({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn("min-w-0 text-sm", className)}>
      <span className="block text-xs text-muted md:hidden">{label}</span>
      {children}
    </div>
  );
}

const GRID = "md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,0.9fr)_minmax(0,0.6fr)_minmax(0,0.5fr)_minmax(0,1.7fr)_minmax(0,0.9fr)]";

/** Bir tur: özet satırı (atlananlar dahil) ve açılınca okutmaları. */
function TourItem({ t, projectLabel, pointName }: { t: TourReportTour; projectLabel?: string; pointName: Map<string, string> }) {
  const st = TOUR_STATUS[t.status];
  const open = t.status === "devam";
  const ended = t.ended_at && istanbulDay(t.ended_at) !== istanbulDay(t.started_at) ? dayClock(t.ended_at) : t.ended_at ? fmtClock(t.ended_at, false) : null;
  const scannedNames = scannedPointNames(t, (id) => pointName.get(id));
  return (
    <li>
      <details className="group">
        <summary className={cn("grid cursor-pointer list-none grid-cols-2 gap-x-4 gap-y-2 px-5 py-3 hover:bg-surface-2/50 md:items-center [&::-webkit-details-marker]:hidden", GRID)}>
          <div className="col-span-2 flex min-w-0 items-center gap-2 md:col-span-1">
            <ChevronDown className="size-4 shrink-0 text-muted transition-transform group-open:rotate-180" aria-hidden />
            <div className="min-w-0">
              <p className="truncate font-medium">{t.person_name}</p>
              {projectLabel && <p className="truncate text-xs text-muted">{projectLabel}</p>}
            </div>
          </div>
          <Cell label="Başlangıç" className="tabular-nums">{dayClock(t.started_at)}</Cell>
          <Cell label="Bitiş" className="tabular-nums">
            {t.status === "zaman_asimi" ? (
              <span className="text-danger">son okutma {fmtClock(t.last_scan_at, false)}</span>
            ) : open ? (
              <span className="text-muted">sürüyor</span>
            ) : (
              ended
            )}
          </Cell>
          <Cell label="Süre" className="tabular-nums">{tourDuration(t)}</Cell>
          <Cell label="Nokta" className={cn("tabular-nums", !open && t.missing.length > 0 && "font-medium text-warning")}>{t.done} / {t.total}</Cell>
          <Cell label="Nokta adı" className="col-span-2 leading-snug md:col-span-1">
            {scannedNames.length > 0 ? scannedNames.join(", ") : <span className="text-muted">—</span>}
          </Cell>
          <Cell label="Durum"><Badge tone={st.tone}>{st.label}</Badge></Cell>
          {t.missing.length > 0 && (
            <p className={cn("col-span-2 text-xs md:col-span-7 md:pl-6", open ? "text-muted" : t.status === "eksik" ? "text-warning" : "text-danger")}>
              <span className="font-medium">{open ? "Henüz okutulmayan" : "Atlanan"}:</span> {t.missing.join(", ")}
            </p>
          )}
        </summary>
        <div className="border-t border-border bg-surface-2/30">
          {t.scans.length === 0 ? (
            <p className="px-5 py-3 text-sm text-muted">Bu turda okutma kaydı yok.</p>
          ) : (
            <Table head={["Saat", "Nokta", "Konum"]}>
              {t.scans.map((s) => (
                <tr key={s.id}>
                  <td className={cn(td, "whitespace-nowrap font-medium tabular-nums")}>
                    {istanbulDay(s.scanned_at) !== istanbulDay(t.started_at) && <span className="mr-2 text-muted">{fmtDay(istanbulDay(s.scanned_at))}</span>}
                    {fmtClock(s.scanned_at)}
                  </td>
                  <td className={td}>
                    {s.mark ? <Badge tone={s.mark === "start" ? "brand" : "neutral"}>{s.mark === "start" ? "Başlangıç" : "Bitiş"}</Badge> : (pointName.get(s.point_id) ?? "—")}
                  </td>
                  <td className={cn(td, "whitespace-nowrap")}><LocationCell s={s} /></td>
                </tr>
              ))}
            </Table>
          )}
          {t.status === "zaman_asimi" && <p className="border-t border-border px-5 py-2.5 text-xs text-danger">Görevli turu bitirmedi; son okutmadan 1 saat sonra kendiliğinden kapandı.</p>}
          {t.status === "yeni_tur" && <p className="border-t border-border px-5 py-2.5 text-xs text-muted">Aynı görevli (ya da aynı telefon) yeni tur başlattığı için bu tur kapandı.</p>}
        </div>
      </details>
    </li>
  );
}

/**
 * Devriye kayıtları (tur tabanlı): görevli "Devriye başlat / bitir" QR'ını okutunca tur başlar, noktaları okutur, bitirir.
 * Liste seçili aralıkta başlayan turlardır (en yeni üstte, 10'ar); her tur açılınca okutmaları görünür.
 * Üstte aralığın özeti ve (proje seçiliyse) nokta bazında kaç turda atlandığı; tur sistemi öncesi okutmalar en altta.
 * Kayıtlar PATROL_KEEP_DAYS gün saklanır.
 */
export default async function PatrolRecordsPage({ searchParams }: PageProps<"/devriye/rapor">) {
  const sp = await searchParams;
  const {
    fields, oneDay, status, person, hasProject, projectId: selected, shownProjects, projectName: projectNames, pointName: pointNames, tours, total,
    pageSize: PAGE, keepDays: PATROL_KEEP_DAYS, all, byProject, pointStats, skippedPoints, closedTours, legacy, legacyTotal, legacyNames, pdfHrefs, rangeLabel,
  } = await loadDevriyeRapor({ params: [], searchParams: toSearchParams(sp) });
  const projectId = selected ?? "";
  const projectName = new Map(Object.entries(projectNames));
  const pointName = new Map(Object.entries(pointNames));
  const nameOf = (s: Scan) => legacyNames[s.id] ?? "—";
  const pdfHref = (pid: string, inline = false) => (inline ? `${pdfHrefs[pid]}&goster=1` : pdfHrefs[pid]);
  const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);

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

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Tur sayısı" value={all.tours} hint={all.open ? `${rangeLabel} · ${all.open} tur devam ediyor` : rangeLabel} icon={Route} tone="blue" />
        <Stat label="Tamamlanan" value={all.done} hint={all.tours ? `Turların %${pct(all.done, all.tours)}'i eksiksiz bitirildi` : undefined} icon={CircleCheck} tone="emerald" />
        <Stat label="Eksik + zaman aşımı" value={all.partial + all.late} hint={`${all.partial} eksik · ${all.late} zaman aşımı`} icon={TriangleAlert} tone="amber" />
        <Stat label="Toplam atlanan nokta" value={all.missed} hint="Kapanan turlarda okutulmayan noktalar" icon={MapPinOff} tone="rose" />
      </div>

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
                <tr key={p.id} className={cn(p.missed > 0 && rate >= 50 && "bg-danger-soft/40")}>
                  <td className={cn(td, "font-medium")}>{p.name}</td>
                  <td className={tdNum}>{p.scanned}</td>
                  <td className={cn(tdNum, p.missed > 0 && "font-semibold text-danger")}>{p.missed}</td>
                  <td className={td}>
                    {p.scanned + p.missed === 0 ? (
                      <span className="text-muted">—</span>
                    ) : (
                      <span className="flex items-center gap-2">
                        <span className="h-2 w-24 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuenow={rate} aria-valuemin={0} aria-valuemax={100} aria-label={`${p.name}: turların %${rate}'inde atlandı`}>
                          <span className={cn("block h-full rounded-full", rate === 0 ? "bg-success" : rate < 50 ? "bg-warning" : "bg-danger")} style={{ width: `${Math.max(rate, rate ? 4 : 0)}%` }} />
                        </span>
                        <span className={cn("text-xs tabular-nums", rate ? "text-danger" : "text-muted")}>%{rate}</span>
                      </span>
                    )}
                  </td>
                </tr>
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
              return (
                <tr key={p.id}>
                  <td className={cn(td, "font-medium")}>
                    {p.name}
                    {r.tours === 0 && <span className="ml-2"><Badge tone="danger">Devriye yok</Badge></span>}
                  </td>
                  <td className={tdNum}>{r.tours}{r.open > 0 && <span className="ml-1 text-xs text-brand">({r.open} açık)</span>}</td>
                  <td className={cn(tdNum, r.done > 0 && "text-success")}>{r.done}</td>
                  <td className={cn(tdNum, r.partial > 0 && "font-medium text-warning")}>{r.partial}</td>
                  <td className={cn(tdNum, r.late > 0 && "font-medium text-danger")}>{r.late}</td>
                  <td className={cn(tdNum, r.missed > 0 && "font-medium text-danger")}>{r.missed}</td>
                  <td className={cn(td, "whitespace-nowrap text-right")}>
                    {r.tours > 0 && (
                      <>
                        <a href={pdfHref(p.id, true)} target="_blank" rel="noopener noreferrer" className="mr-2 text-sm font-medium text-brand hover:underline">Görüntüle</a>
                        <a href={pdfHref(p.id)} className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-sm font-medium text-brand hover:bg-brand-soft">
                          <FileDown className="size-4" aria-hidden /> PDF
                        </a>
                      </>
                    )}
                  </td>
                </tr>
              );
            })}
          </Table>
        </Card>
      )}

      <Card>
        <CardHeader
          title={`Turlar · ${rangeLabel}`}
          description={`${total} tur${status ? ` (${TOUR_STATUS[status].label})` : ""} · en yeni üstte · ayrıntı için tura tıklayın · kayıtlar ${PATROL_KEEP_DAYS} gün saklanır`}
          action={hasProject ? (
            <span className="inline-flex items-center gap-2">
              <a href={pdfHref(projectId, true)} target="_blank" rel="noopener noreferrer" className={btn("secondary", "sm")}>Görüntüle</a>
              <a href={pdfHref(projectId)} className={btn("primary", "sm")}><FileDown className="size-4" aria-hidden /> {oneDay ? "Gün raporu PDF" : "Aralık raporu PDF"}</a>
            </span>
          ) : (
            <span className="text-sm text-muted">PDF için bir proje seçin.</span>
          )}
        />
        {tours.length === 0 ? (
          <EmptyState title={status || person ? "Filtreye uyan tur yok" : "Bu aralıkta devriye turu yok"} description={EMPTY_HELP} />
        ) : (
          <>
            <div className={cn("hidden gap-x-4 border-b border-border bg-surface-2/60 px-5 py-3 text-xs font-medium uppercase tracking-wide text-muted md:grid", GRID)}>
              <span className="pl-6">Personel</span>
              <span>Başlangıç</span>
              <span>Bitiş</span>
              <span>Süre</span>
              <span>Nokta</span>
              <span>Nokta adı</span>
              <span>Durum</span>
            </div>
            <ul className="divide-y divide-border">
              {tours.map((t) => (
                <TourItem key={t.id} t={t} projectLabel={hasProject ? undefined : projectName.get(t.project_id)} pointName={pointName} />
              ))}
            </ul>
          </>
        )}
        <Pagination path={PATH} searchParams={sp} total={total} size={PAGE} />
      </Card>

      {legacyTotal > 0 && (
        <Card className="mt-6">
          <details className="group">
            <summary className="flex cursor-pointer list-none items-start justify-between gap-3 px-5 py-4 hover:bg-surface-2/50 [&::-webkit-details-marker]:hidden">
              <div>
                <h2 className="text-base font-semibold">Tur dışı okutmalar (eski sistem)</h2>
                <p className="mt-0.5 text-sm text-muted">
                  {legacyTotal} okutma · tur sistemi öncesinde tek tek yapılan okutmalar · durum ve personel filtresi uygulanmaz
                  {legacyTotal > legacy.length && ` · en yeni ${legacy.length} tanesi gösteriliyor`}
                </p>
              </div>
              <ChevronDown className="mt-1 size-4 shrink-0 text-muted transition-transform group-open:rotate-180" aria-hidden />
            </summary>
            <div className="border-t border-border">
              <ScanTable scans={legacy} oneDay={oneDay} showProject={!hasProject} pointName={pointName} projectName={projectName} nameOf={nameOf} />
            </div>
          </details>
        </Card>
      )}
    </>
  );
}
