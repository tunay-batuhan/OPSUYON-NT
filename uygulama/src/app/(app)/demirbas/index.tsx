/**
 * Demirbaş listesi (eski panel src/app/(app)/demirbas/page.tsx): sayaçlar (dokununca süzer), süzgeç, liste. Bakımı
 * geçen kırmızı, yaklaşan turuncu; ömrü dolan kırmızı. Veri: "demirbas".
 */
import { Platform, Text, View } from "react-native";
import { AlertTriangle, Boxes, UserCheck, Wrench, type LucideIcon } from "lucide-react-native";
import type { DemirbaslarData } from "@/lib/loaders/operasyon-demirbas";
import { formatDate } from "@/lib/format";
import { assetCategory, assetStatus, lifeEnd } from "@/lib/schemas-demirbas";
import { FilterBar, type FilterField } from "~/components/filter-bar";
import { Ikon } from "~/components/icon";
import { Pagination } from "~/components/pagination";
import { Cell, Row } from "~/components/table";
import { Badge, Card, EmptyState, Table, cn, td, toneColor, type AccentTone } from "~/components/ui";
import { Bag, Ekran, useArama, useBaslik } from "~/components/operasyon/ortak";
import { useVeri } from "~/lib/use-veri";

const web = Platform.OS === "web";

/** "Bakımı yaklaşan" süresi (src/lib/assets.ts MAINTENANCE_SOON_DAYS ile aynı; o dosya yalnız sunucuda). */
const MAINTENANCE_SOON_DAYS = 30;

const addDays = (iso: string, n: number) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

export default function DemirbaslarSayfasi() {
  useBaslik("Demirbaş ve Varlık");
  const sp = useArama();
  const v = useVeri<DemirbaslarData>("demirbas", sp);
  return (
    <Ekran v={v} stats>
      {({ filters: f, multiProject, projectOptions, categoryOptions, statusOptions, counts, rows, total, today }) => {
        const soon = addDays(today, MAINTENANCE_SOON_DAYS);
        const href = (extra: Record<string, string>) => {
          const p = new URLSearchParams();
          if (f.projectId) p.set("proje", f.projectId);
          for (const [k, val] of Object.entries(extra)) p.set(k, val);
          const s = p.toString();
          return `/demirbas${s ? `?${s}` : ""}`;
        };
        const counters: { n: number; label: string; hint: string; Icon: LucideIcon; tone: AccentTone; to: string; active: boolean }[] = [
          { n: counts.all, label: "Demirbaş", hint: "Hurdalar hariç", Icon: Boxes, tone: "blue", to: href({}), active: !f.zimmet && !f.bakim && f.status !== "arizali" },
          { n: counts.assigned, label: "Zimmetli", hint: "Personelde", Icon: UserCheck, tone: "teal", to: href(f.zimmet === "var" ? {} : { zimmet: "var" }), active: f.zimmet === "var" },
          { n: counts.maintenance, label: "Bakımı yaklaşan", hint: `${MAINTENANCE_SOON_DAYS} gün içinde ya da geçmiş`, Icon: Wrench, tone: "amber", to: href(f.bakim ? {} : { bakim: "yaklasan" }), active: Boolean(f.bakim) },
          { n: counts.broken, label: "Arızalı", hint: "Onarım bekliyor", Icon: AlertTriangle, tone: "rose", to: href(f.status === "arizali" ? {} : { durum: "arizali" }), active: f.status === "arizali" },
        ];
        const fields: FilterField[] = [
          ...(multiProject ? [{ name: "proje", label: "Proje", value: f.projectId, all: "Tüm projeler", options: projectOptions }] : []),
          { name: "tur", label: "Türü", value: f.category, all: "Tümü", options: categoryOptions },
          { name: "durum", label: "Durum", value: f.status, all: "Tümü", options: statusOptions },
          { name: "zimmet", label: "Zimmet", value: f.zimmet, all: "Tümü", options: [{ value: "var", label: "Zimmetli" }, { value: "yok", label: "Zimmetsiz" }] },
          { name: "ara", label: "Ara", kind: "text" as const, value: f.q, placeholder: "Ad, demirbaş no, konum…" },
        ];
        return (
          <Card className="overflow-hidden">
            <View className={cn("gap-3 border-b border-border p-4", web ? "grid sm:grid-cols-2 xl:grid-cols-4" : "flex-row flex-wrap")}>
              {counters.map((c) => (
                <Bag
                  key={c.label}
                  href={c.to}
                  aria-current={c.active ? "true" : undefined}
                  className={cn("flex flex-row items-center gap-3 rounded-xl border p-3 hover:bg-surface-2", !web && "min-w-[47%] flex-1", c.active ? "border-brand bg-brand-soft" : "border-border bg-surface")}
                >
                  <View className="size-10 shrink-0 items-center justify-center rounded-full" style={{ backgroundColor: toneColor(c.tone, true) }}>
                    <Ikon icon={c.Icon} className="size-5" color={toneColor(c.tone)} />
                  </View>
                  <View className="min-w-0 shrink">
                    <Text className="block text-2xl font-bold tabular-nums text-fg">{c.n}</Text>
                    <Text className="block font-semibold leading-tight text-fg">{c.label}</Text>
                    <Text numberOfLines={1} className="block truncate text-xs text-muted">{c.hint}</Text>
                  </View>
                </Bag>
              ))}
            </View>

            <View className="z-20 p-4 pb-0">
              <FilterBar action="/demirbas" fields={fields} />
            </View>

            {rows.length === 0 ? (
              <EmptyState title="Demirbaş yok" description="Bu süzgece uyan demirbaş kaydı yok." />
            ) : (
              <>
                <Table head={["Demirbaş", "Türü", "Konum", ...(multiProject ? ["Proje"] : []), "Zimmet", "Sonraki bakım", "Ömür sonu", "Durum"]}>
                  {rows.map((a, i) => {
                    const s = assetStatus(a.status);
                    const end = lifeEnd(a.purchase_date, a.useful_life_years);
                    const due = a.next_maintenance_date && a.status !== "hurda" ? (a.next_maintenance_date < today ? "late" : a.next_maintenance_date <= soon ? "soon" : null) : null;
                    return (
                      <Row key={a.id} className={cn(!web && i > 0 && "border-t border-border")}>
                        <Cell className={td}>
                          <Bag href={`/demirbas/${a.id}`} className="self-start hover:underline" textClassName="text-sm font-medium text-brand-hover">{a.name}</Bag>
                          {a.asset_code && <Text className="font-mono text-xs text-muted">{a.asset_code}</Text>}
                        </Cell>
                        <Cell className={td} textClassName="text-sm text-fg">{assetCategory(a.category)}</Cell>
                        <Cell className={td} textClassName={cn("text-sm", a.location ? "text-fg" : "text-muted")}>{a.location ?? "—"}</Cell>
                        {multiProject && <Cell className={td} textClassName="text-sm text-muted">{a.projects?.name ?? ""}</Cell>}
                        <Cell className={td}>
                          {a.personnel ? (
                            <>
                              <Text className="text-sm text-fg">{a.personnel.full_name}</Text>
                              {a.assigned_at && <Text className="block text-xs text-muted">{formatDate(a.assigned_at)}</Text>}
                            </>
                          ) : (
                            <Text className="text-sm text-muted">—</Text>
                          )}
                        </Cell>
                        <Cell
                          className={cn(td, "whitespace-nowrap")}
                          textClassName={cn("text-sm tabular-nums", !a.next_maintenance_date ? "text-muted" : due === "late" ? "font-semibold text-danger" : due === "soon" ? "font-semibold text-warning" : "text-fg")}
                        >
                          {a.next_maintenance_date ? formatDate(a.next_maintenance_date) : "—"}
                        </Cell>
                        <Cell className={cn(td, "whitespace-nowrap")} textClassName={cn("text-sm tabular-nums", !end ? "text-muted" : end <= today ? "font-semibold text-danger" : "text-fg")}>
                          {end ? formatDate(end) : "—"}
                        </Cell>
                        <Cell className={td}><Badge tone={s.tone}>{s.label}</Badge></Cell>
                      </Row>
                    );
                  })}
                </Table>
                <Pagination path="/demirbas" searchParams={sp} total={total} size={20} />
              </>
            )}
          </Card>
        );
      }}
    </Ekran>
  );
}
