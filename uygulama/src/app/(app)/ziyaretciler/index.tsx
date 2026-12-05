/**
 * Ziyaretçi Takip (eski panel src/app/(app)/ziyaretciler/page.tsx). Veri: "ziyaretciler" loader'ı. Üstte seçili
 * projenin ziyaretçi / kargo defteri (kayıt yetkisi olana), altta sayaçlar, süzgeç, kayıtlar ve günlük rapor PDF.
 */
import { Platform, Text, View } from "react-native";
import { Ban, Clock, DoorOpen, FileDown, Info, Package, PackageOpen, Users, type LucideIcon } from "lucide-react-native";
import type { ZiyaretcilerData } from "@/lib/loaders/operasyon-ziyaretciler";
import { dayTime, hhmm, logStatus } from "@/lib/visitor-shared";
import { DisLink } from "~/components/dis-link";
import { FilterBar, type FilterField } from "~/components/filter-bar";
import { Ikon } from "~/components/icon";
import { Pagination } from "~/components/pagination";
import { Cell, Row } from "~/components/table";
import { Badge, Card, EmptyState, PageHeader, Table, btn, btnText, cn, td, toneColor, type AccentTone } from "~/components/ui";
import { Bag, Ekran, useArama, useBaslik } from "~/components/operasyon/ortak";
import { VisitorDesk } from "~/components/operasyon/ziyaretciler/visitor-desk";
import { useVeri } from "~/lib/use-veri";

const web = Platform.OS === "web";

/** Lacivert kart başlığı (eski: tasks/task-form.tsx → NavyHeader). */
function NavyHeader({ title }: { title: string }) {
  return (
    <View className="flex flex-row items-center gap-3 rounded-t-2xl bg-navy px-5 py-3.5">
      <Ikon icon={Info} className="size-5 text-white" />
      <Text role="heading" aria-level={2} className="text-base font-semibold text-white">{title}</Text>
    </View>
  );
}

export default function ZiyaretcilerEkrani() {
  useBaslik("Ziyaretçi Takip");
  const sp = useArama();
  const v = useVeri<ZiyaretcilerData>("ziyaretciler", sp);
  const reload = v.reload;
  return (
    <Ekran v={v} header>
      {({ filters: f, multiProject, projectOptions, projectNames, deskProject, desk, recordableCount, counts, rows, total, query: q, statusOptions, statusHrefs }) => {
        const counters: { n: number; label: string; hint: string; Icon: LucideIcon; tone: AccentTone; status?: string }[] = [
          { n: counts.visitors, label: "Ziyaretçi", hint: "Seçili tarihlerde", Icon: Users, tone: "blue" },
          { n: counts.inside, label: "İçeride", hint: "Çıkışı işaretlenmemiş", Icon: DoorOpen, tone: "teal", status: "iceride" },
          { n: counts.pending, label: "Onay bekleyen", hint: "Sakine ulaşılamadı", Icon: Clock, tone: "amber", status: "bekliyor" },
          { n: counts.rejected, label: "Reddedilen", hint: "İçeri alınmadı", Icon: Ban, tone: "rose", status: "reddedildi" },
          { n: counts.cargo, label: "Kargo / teslimat", hint: "Seçili tarihlerde", Icon: Package, tone: "violet" },
          { n: counts.cargoWaiting, label: "Kulübede bekleyen", hint: "Teslim edilmedi", Icon: PackageOpen, tone: "amber", status: "kargo_bekliyor" },
        ];
        const fields: FilterField[] = [
          ...(multiProject ? [{ name: "proje", label: "Proje", value: f.projectId, all: "Tüm projeler", options: projectOptions }] : []),
          { name: "bas", nameTo: "bit", label: "Tarih aralığı", kind: "daterange" as const, value: f.from, valueTo: f.to },
          { name: "tur", label: "Tür", value: f.kind, all: "Tümü", options: [{ value: "ziyaretci", label: "Ziyaretçi" }, { value: "kargo", label: "Kargo / teslimat" }] },
          { name: "durum", label: "Durum", value: f.status, all: "Tümü", options: statusOptions },
          { name: "ara", label: "Ara", kind: "text" as const, value: f.q, placeholder: "Ad, plaka, daire, telefon…" },
        ];
        const multiDay = f.from !== f.to;
        return (
          <>
            <PageHeader
              title="Ziyaretçi Takip"
              description="Güvenliğin deftere yazdığı ziyaretçi ve kargo kayıtları: giriş-çıkış saatleri, plaka, gidilen daire / firma, sakin onayı ve teslimatlar. Günlük raporu PDF olarak alın."
            />

            {desk && deskProject && (
              <View role="region" aria-label="Ziyaretçi defteri" className="z-10 mb-8">
                <Text role="heading" aria-level={2} className="mb-3 text-lg font-bold text-fg">Ziyaretçi defteri · {deskProject.name}</Text>
                <View className="w-full max-w-3xl">
                  <VisitorDesk projectId={deskProject.id} desk={desk} myPersonnelId={null} canDeleteAny ownDeleteSince="" onRefresh={reload} />
                </View>
              </View>
            )}
            {!desk && recordableCount > 0 && (
              <View className="mb-6 rounded-xl bg-brand-soft px-4 py-3">
                <Text className="text-sm text-brand">
                  Deftere kayıt girmek için aşağıdaki süzgeçte bir <Text className="font-bold text-brand">Proje</Text> seçin.
                </Text>
              </View>
            )}

            <Card className="overflow-hidden">
              <NavyHeader title="Kayıtlar" />
              <View className={cn("gap-3 border-b border-border p-4", web ? "grid sm:grid-cols-3 xl:grid-cols-6" : "flex-row flex-wrap")}>
                {counters.map((c) => {
                  const active = Boolean(c.status) && f.status === c.status;
                  const body = (
                    <>
                      <View className="size-10 shrink-0 items-center justify-center rounded-full" style={{ backgroundColor: toneColor(c.tone, true) }}>
                        <Ikon icon={c.Icon} className="size-5" color={toneColor(c.tone)} />
                      </View>
                      <View className="min-w-0 shrink">
                        <Text className="block text-2xl font-bold tabular-nums text-fg">{c.n}</Text>
                        <Text className="block font-semibold leading-tight text-fg">{c.label}</Text>
                        <Text numberOfLines={1} className="block truncate text-xs text-muted">{c.hint}</Text>
                      </View>
                    </>
                  );
                  const cls = cn("flex flex-row items-center gap-3 rounded-xl border p-3", !web && "min-w-[47%] flex-1", active ? "border-brand bg-brand-soft" : "border-border bg-surface");
                  return c.status ? (
                    <Bag key={c.label} href={statusHrefs[c.status]} aria-current={active ? "true" : undefined} className={cn(cls, "hover:bg-surface-2")}>
                      {body}
                    </Bag>
                  ) : (
                    <View key={c.label} className={cls}>{body}</View>
                  );
                })}
              </View>

              <View className="z-20 p-4 pb-0">
                <FilterBar action="/ziyaretciler" fields={fields}>
                  <DisLink href={`/api/ziyaretciler/rapor${q}`} className={btn("danger", "sm", "h-9")}>
                    <Ikon icon={FileDown} className="size-4 text-danger" />
                    <Text className={btnText("danger", "sm")}>Rapor (PDF)</Text>
                  </DisLink>
                </FilterBar>
              </View>

              {rows.length === 0 ? (
                <EmptyState title="Bu süzgece uyan kayıt yok" description="Tarih aralığını genişletin ya da süzgeci temizleyin." />
              ) : (
                <>
                  <Table head={["Giriş", "Tür", "Ad soyad / firma", "Telefon", "Plaka", "Nereye", ...(multiProject ? ["Proje"] : []), "Durum", "Çıkış / teslim", "Kaydeden"]}>
                    {rows.map((l, i) => {
                      const s = logStatus(l);
                      return (
                        <Row key={l.id} className={cn(l.approval === "reddedildi" && "bg-danger-soft/30", !web && i > 0 && "border-t border-border")}>
                          <Cell className={cn(td, "whitespace-nowrap")} textClassName="text-sm tabular-nums text-fg">
                            {multiDay ? dayTime(l.entered_at) : hhmm(l.entered_at)}
                          </Cell>
                          <Cell className={td}>
                            <View className="flex flex-row items-center gap-1.5">
                              <Ikon icon={l.kind === "kargo" ? Package : Users} className="size-4 text-muted" />
                              <Text className="text-sm text-fg">{l.kind === "kargo" ? "Kargo" : "Ziyaretçi"}</Text>
                            </View>
                          </Cell>
                          <Cell className={td}>
                            <Text className="text-sm font-medium text-fg">{l.kind === "kargo" ? `${l.courier} · ${l.package_count} paket` : l.full_name}</Text>
                            {l.kind === "kargo" && l.full_name && <Text className="text-xs text-muted">Kurye: {l.full_name}</Text>}
                            {l.note && <Text className="text-xs text-muted">{l.note}</Text>}
                          </Cell>
                          <Cell className={cn(td, "whitespace-nowrap")}>
                            {l.phone ? (
                              <DisLink href={`tel:${l.phone.replace(/[^\d+]/g, "")}`} className="hover:underline" textClassName="text-sm text-brand-hover">{l.phone}</DisLink>
                            ) : (
                              <Text className="text-sm text-muted">—</Text>
                            )}
                          </Cell>
                          <Cell className={cn(td, "whitespace-nowrap")}>
                            {l.plate ? <Text className="font-mono text-sm text-fg">{l.plate}</Text> : <Text className="text-sm text-muted">—</Text>}
                          </Cell>
                          <Cell className={td} textClassName="text-sm text-fg">{l.destination}</Cell>
                          {multiProject && <Cell className={td} textClassName="text-sm text-muted">{projectNames[l.project_id] ?? ""}</Cell>}
                          <Cell className={td}><Badge tone={s.tone}>{s.label}</Badge></Cell>
                          <Cell className={cn(td, "whitespace-nowrap")}>
                            {l.kind === "kargo" ? (
                              l.delivered_at ? (
                                <>
                                  <Text className="text-sm tabular-nums text-fg">{hhmm(l.delivered_at)}</Text>
                                  {l.delivered_to && <Text className="block text-xs text-muted">{l.delivered_to}</Text>}
                                </>
                              ) : (
                                <Text className="text-sm text-muted">—</Text>
                              )
                            ) : l.exited_at ? (
                              <Text className="text-sm tabular-nums text-fg">{hhmm(l.exited_at)}</Text>
                            ) : (
                              <Text className="text-sm text-muted">—</Text>
                            )}
                          </Cell>
                          <Cell className={td} textClassName="text-sm text-muted">{l.recorder ?? "—"}</Cell>
                        </Row>
                      );
                    })}
                  </Table>
                  <Pagination path="/ziyaretciler" searchParams={sp} total={total} />
                </>
              )}
            </Card>
          </>
        );
      }}
    </Ekran>
  );
}
