/**
 * İş Planlama (eski panel src/app/(app)/is-planlama/page.tsx). Veri: "is-planlama" loader'ı
 * (src/lib/loaders/operasyon-is-planlama.ts → loadIsPlanlama).
 */
import { useEffect } from "react";
import { Platform, Text, View } from "react-native";
import { AlertTriangle, CalendarDays, CheckCircle2, ClipboardCheck, Eye, FileDown, Hourglass } from "lucide-react-native";
import type { IsPlanlamaData } from "@/lib/loaders/operasyon-is-planlama";
import { formatDate } from "@/lib/format";
import { stageInfo, taskStage } from "@/lib/task-status";
import { isStaffTask, taskPersonName } from "@/lib/task-detail";
import { FilterBar } from "~/components/filter-bar";
import { useFilterForm } from "~/components/filter-form";
import { Pagination } from "~/components/pagination";
import { Cell, Row } from "~/components/table";
import { Ikon } from "~/components/icon";
import { DisLink } from "~/components/dis-link";
import { Badge, Card, EmptyState, Notice, PageHeader, Table, TONE_HEX, btn, btnText, cn, td, type AccentTone } from "~/components/ui";
import { Bag, Ekran, useArama, useBaslik } from "~/components/operasyon/ortak";
import { NavyHeader, TaskForm } from "~/components/operasyon/is-planlama/gorev-formu";
import { useVeri } from "~/lib/use-veri";

const web = Platform.OS === "web";

const STAGE_OPTIONS = [
  { value: "acik", label: "Açık görevler" },
  { value: "bekleyen", label: "Onay bekleyen" },
  { value: "tarih", label: "Tarih bekleyen" },
  { value: "planlanan", label: "Planlanan" },
  { value: "sorun", label: "Sorun bildirilen" },
  { value: "bitirdi", label: "Personel bitirdi" },
  { value: "tamam", label: "Tamamlanan" },
  { value: "iptal", label: "İptal" },
];

/** Renk (web: tema değişkeni, telefon: aynı değer). */
const tone = (t: AccentTone, soft = false) => (web ? `var(--tone-${t}${soft ? "-soft" : ""})` : TONE_HEX[t][soft ? 1 : 0]);

/** Süzgeç gönderilince sekme korunur (eski: <input type="hidden" name="tur">). */
function GizliAlan({ name, value }: { name: string; value: string }) {
  const form = useFilterForm();
  useEffect(() => form?.set(name, value), [form, name, value]);
  return null;
}

export default function IsPlanlama() {
  useBaslik("İş Planlama");
  const sp = useArama();
  const v = useVeri<IsPlanlamaData>("is-planlama", sp);
  return (
    <Ekran v={v} header>
      {(d) => {
        const { userId, isStaff, f, from, staffView, projects, assignable, staffOptions, jobs, counts, rows, total, myPending, people, multiProject, filtered, who, links } = d;
        const counters = [
          { stage: "bekleyen", n: counts.pending, label: "Onay Bekleyen", hint: f.scope === "bana" ? "Yanıtınız bekleniyor" : `${who} kabulü bekleniyor`, Icon: Hourglass, tone: "amber" },
          { stage: "planlanan", n: counts.planned, label: "Planlanan", hint: counts.waitingDate ? `Tarih/saat belli · ${counts.waitingDate} görev tarih bekliyor` : "Tarih/saat belirli", Icon: CalendarDays, tone: "blue" },
          { stage: "sorun", n: counts.issue, label: "Sorun Bildirilen", hint: "Açıklama bekliyor / müdahale", Icon: AlertTriangle, tone: "rose" },
          { stage: "tamam", n: counts.done, label: "Tamamlanan", hint: counts.finished ? (f.scope === "bana" ? `Toplam · ${counts.finished} görev onay bekliyor` : `Toplam · ${counts.finished} görev onayınızı bekliyor`) : "Toplam", Icon: CheckCircle2, tone: "emerald" },
        ] as const;
        const head = ["#", staffView ? "Görevli" : "Personel adı soyadı", ...(staffView ? [] : ["Görevi"]), "Görev başlığı", ...(multiProject ? ["Proje"] : []), "Görev tarihi", "Saat", "Durum", ""];
        return (
          <>
            <PageHeader
              title="İş Planlama"
              description={
                isStaff
                  ? "Saha personeline ya da merkez kullanıcısına görev atayın; görevi alan kabul eder ya da sorun bildirir. Kabul edilen göreve tarih/saat verin, iş bitince Tamamlandı ile kapatın."
                  : "Personele görev atayın; personel telefonundan kabul eder ya da sorun bildirir. Kabul edilen göreve tarih/saat verin, iş bitince Tamamlandı ile kapatın."
              }
            />

            {d.deleted && <View className="mb-4"><Notice tone="success">Görev silindi.</Notice></View>}

            {(assignable.length > 0 || staffOptions.length > 0) && (
              <Card className="z-20 mb-8">
                <NavyHeader title="Yeni Görev Atama" />
                <TaskForm
                  key={staffView ? "staff" : "field"}
                  projects={assignable.map((p) => ({ value: p.id, label: p.name }))}
                  people={people}
                  staff={staffOptions}
                  initial={staffView && staffOptions.length > 0 ? { target: "staff" } : undefined}
                  onRefresh={() => void v.reload()}
                />
              </Card>
            )}

            {links.scopes.length > 1 && (
              <View
                role="navigation"
                aria-label="Görev türü"
                className="no-scrollbar mb-4 flex w-fit max-w-full flex-row gap-1 self-start overflow-x-auto rounded-2xl border border-border bg-surface p-1.5 shadow-card"
              >
                {links.scopes.map(({ scope: sc, label, href }) => {
                  const active = f.scope === sc;
                  const badge = sc === "bana" ? myPending : 0;
                  return (
                    <Bag
                      key={sc}
                      href={href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "inline-flex shrink-0 flex-row items-center gap-2 whitespace-nowrap rounded-xl px-4 py-2.5 text-[15px] font-semibold transition-colors",
                        active ? "bg-brand text-brand-fg shadow-sm" : "text-muted hover:bg-surface-2 hover:text-fg",
                      )}
                    >
                      <Text className={cn("text-[15px] font-semibold", active ? "text-brand-fg" : "text-muted")}>{label}</Text>
                      {badge > 0 && (
                        <Text
                          className={cn("rounded-full px-2 py-0.5 text-xs font-bold tabular-nums", active ? "bg-white/20 text-brand-fg" : "bg-danger text-white")}
                          {...(web ? ({ title: "Yanıtınızı bekleyen görev" } as object) : null)}
                        >
                          {badge}
                        </Text>
                      )}
                    </Bag>
                  );
                })}
              </View>
            )}

            <Card className="overflow-hidden">
              <NavyHeader title={links.listTitle} icon="info" />
              <View className={cn("gap-3 border-b border-border p-4", web ? "grid sm:grid-cols-2 lg:grid-cols-4" : "")}>
                {counters.map((c) => {
                  const active = f.stage === c.stage;
                  return (
                    <Bag
                      key={c.stage}
                      href={links.counters[c.stage]}
                      aria-current={active ? "true" : undefined}
                      className={cn("flex flex-row items-center gap-3 rounded-xl border p-4 transition-colors", !active && "border-border bg-surface")}
                    >
                      <View
                        aria-hidden
                        className="pointer-events-none absolute inset-0 rounded-xl border"
                        style={active ? { borderColor: tone(c.tone), backgroundColor: tone(c.tone, true) } : { borderColor: "transparent" }}
                      />
                      <View className="size-11 shrink-0 items-center justify-center rounded-full" style={{ backgroundColor: tone(c.tone, true) }}>
                        <Ikon icon={c.Icon} className="size-5" color={tone(c.tone)} />
                      </View>
                      <View className="min-w-0 shrink">
                        <Text
                          className="block text-2xl font-bold tabular-nums"
                          style={{ color: web ? `color-mix(in oklab, var(--tone-${c.tone}) 78%, black)` : TONE_HEX[c.tone][0] }}
                        >
                          {c.n}
                        </Text>
                        <Text className="block font-semibold leading-tight text-fg">{c.label}</Text>
                        <Text numberOfLines={1} className="block truncate text-xs text-muted">{c.hint}</Text>
                      </View>
                    </Bag>
                  );
                })}
              </View>

              <View className="z-20 p-4 pb-0">
                <FilterBar
                  action="/is-planlama"
                  fields={[
                    ...(multiProject ? [{ name: "proje", label: "Proje", value: f.projectId, all: "Tüm projeler", options: projects.map((p) => ({ value: p.id, label: p.name })) }] : []),
                    ...(f.scope === "bana" ? [] : [{ name: "ad", label: staffView ? "Kullanıcı adı soyadı" : "Personel adı soyadı", kind: "text" as const, value: f.name, placeholder: "Ad soyad…" }]),
                    ...(staffView ? [] : [{ name: "gorev", label: "Görevi", value: f.job, all: "Tümü", options: jobs.map((j) => ({ value: j, label: j })) }]),
                    { name: "bas", nameTo: "bit", label: "Tarih aralığı", kind: "daterange" as const, value: f.from, valueTo: f.to },
                    { name: "durum", label: "Durum", value: f.stage, all: "Tümü", options: STAGE_OPTIONS },
                  ]}
                >
                  {f.scope && f.scope !== "saha" && <GizliAlan name="tur" value={f.scope} />}
                  <DisLink href={links.pdf} className={btn("danger", "sm", "h-9")}>
                    <Ikon icon={FileDown} className={cn("size-4", btnText("danger", "sm"))} />
                    <Text className={btnText("danger", "sm")}>PDF indir</Text>
                  </DisLink>
                  {filtered && (
                    <Bag href={links.clear} className="self-center" textClassName="text-sm text-muted hover:text-fg">Süzgeci temizle</Bag>
                  )}
                </FilterBar>
              </View>

              {rows.length === 0 ? (
                <EmptyState
                  title={filtered ? "Süzgece uyan görev yok" : f.scope === "bana" ? "Size atanmış görev yok" : f.scope === "merkez" ? "Henüz merkez görevi yok" : "Henüz görev yok"}
                  description={
                    f.scope === "bana"
                      ? "Size görev atandığında burada ve zilde görünür."
                      : (staffView ? staffOptions.length : assignable.length)
                        ? "Yukarıdaki “Yeni Görev Atama” ile ilk görevi atayın."
                        : undefined
                  }
                />
              ) : (
                <>
                  <Table head={head}>
                    {rows.map((t, i) => {
                      const stage = taskStage(t);
                      const s = stageInfo(stage, isStaffTask(t));
                      const mine = isStaff && Boolean(t.assignee_id) && t.assignee_id === userId;
                      return (
                        <Row key={t.id} className={cn(stage === "issue" && "bg-danger-soft/30", stage === "finished" && "bg-success-soft/30")}>
                          <Cell className={cn(td, "tabular-nums text-muted")} textClassName="text-sm tabular-nums text-muted">{from + i + 1}</Cell>
                          <Cell className={cn(td, "font-medium")}>
                            <Text className="text-sm font-medium text-fg">
                              {taskPersonName(t)}
                              {mine && f.scope !== "bana" && <Text className="ml-1.5 text-xs font-normal text-muted"> (ben)</Text>}
                            </Text>
                          </Cell>
                          {!staffView && <Cell className={cn(td, "text-muted")} textClassName="text-sm text-muted">{t.job ?? "—"}</Cell>}
                          <Cell className={td}>
                            <Bag href={`/is-planlama/${t.id}`} className="self-start" textClassName="text-sm font-medium text-fg hover:text-brand hover:underline">{t.title}</Bag>
                            {t.location && <Text className="text-xs text-muted">{t.location}</Text>}
                            {stage === "issue" && t.issue_note && <Text numberOfLines={2} className="mt-0.5 line-clamp-2 text-xs text-danger">“{t.issue_note}”</Text>}
                          </Cell>
                          {multiProject && <Cell className={cn(td, "text-muted")} textClassName="text-sm text-muted">{t.projects?.name ?? ""}</Cell>}
                          <Cell className={cn(td, "whitespace-nowrap")}>
                            {t.planned_date ? <Text className="text-sm text-fg">{formatDate(t.planned_date)}</Text> : <Text className="text-sm text-muted">—</Text>}
                          </Cell>
                          <Cell className={cn(td, "tabular-nums")}>
                            {t.planned_time ? <Text className="text-sm tabular-nums text-fg">{t.planned_time.slice(0, 5)}</Text> : <Text className="text-sm text-muted">—</Text>}
                          </Cell>
                          <Cell className={td}><Badge tone={s.tone}>{s.label}</Badge></Cell>
                          <Cell className={cn(td, "whitespace-nowrap text-right")}>
                            <View className="flex-row justify-end">
                              <Bag href={`/is-planlama/${t.id}`} className="inline-flex flex-row items-center gap-1 rounded-lg p-1.5 text-brand hover:bg-brand-soft" aria-label={`${t.title} — görüntüle`} title="Görüntüle">
                                <Ikon icon={Eye} className="size-4 text-brand" />
                              </Bag>
                              <DisLink href={`/api/is-planlama/${t.id}/pdf`} className="inline-flex flex-row items-center gap-1 rounded-lg p-1.5 text-danger hover:bg-danger-soft" aria-label={`${t.title} — PDF`} title="PDF indir">
                                <Ikon icon={FileDown} className="size-4 text-danger" />
                              </DisLink>
                            </View>
                          </Cell>
                        </Row>
                      );
                    })}
                  </Table>
                  <Pagination path="/is-planlama" searchParams={sp} total={total} />
                </>
              )}
              {rows.length > 0 && (
                <View className="flex flex-row items-center gap-1.5 border-t border-border px-5 py-3">
                  <Ikon icon={ClipboardCheck} className="size-3.5 text-muted" />
                  <Text className="text-xs text-muted">Görev tarihi verilmemiş görevlerde tarih süzgeci atama tarihine bakar.</Text>
                </View>
              )}
            </Card>
          </>
        );
      }}
    </Ekran>
  );
}
