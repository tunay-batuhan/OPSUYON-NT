/**
 * Kayıp ve Buluntu listesi (eski panel src/app/(app)/kayip-buluntu/page.tsx): sayaçlar (dokununca süzer), süzgeç,
 * kayıtlar. Satırdaki eşyaya dokununca kayıt (fotoğraf, teslim, tutanak). Veri: "kayip-buluntu".
 */
import { Platform, Text, View } from "react-native";
import { Camera, PackageCheck, PackageOpen, PackageX, type LucideIcon } from "lucide-react-native";
import type { KayipBuluntuData } from "@/lib/loaders/operasyon-kayip";
import { formatDateTime } from "@/lib/format";
import { lostStatus } from "@/lib/schemas-kayip";
import { FilterBar, type FilterField } from "~/components/filter-bar";
import { Ikon } from "~/components/icon";
import { Pagination } from "~/components/pagination";
import { Cell, Row } from "~/components/table";
import { Badge, Card, EmptyState, Table, cn, td, toneColor, type AccentTone } from "~/components/ui";
import { Bag, Ekran, useArama, useBaslik } from "~/components/operasyon/ortak";
import { useVeri } from "~/lib/use-veri";

const web = Platform.OS === "web";

export default function KayipBuluntuSayfasi() {
  useBaslik("Kayıp ve Buluntu");
  const sp = useArama();
  const v = useVeri<KayipBuluntuData>("kayip-buluntu", sp);
  return (
    <Ekran v={v} stats>
      {({ filters: f, multiProject, projectOptions, statusOptions, counts, rows, total }) => {
        const href = (status?: string) => {
          const p = new URLSearchParams();
          if (f.projectId) p.set("proje", f.projectId);
          if (status) p.set("durum", status);
          if (f.q) p.set("ara", f.q);
          const s = p.toString();
          return `/kayip-buluntu${s ? `?${s}` : ""}`;
        };
        const counters: { n: number; label: string; Icon: LucideIcon; tone: AccentTone; status: string }[] = [
          { n: counts.waiting, label: "Teslim bekliyor", Icon: PackageOpen, tone: "amber", status: "bekliyor" },
          { n: counts.delivered, label: "Sahibine teslim edildi", Icon: PackageCheck, tone: "emerald", status: "teslim_edildi" },
          { n: counts.disposed, label: "Elden çıkarıldı", Icon: PackageX, tone: "violet", status: "elden_cikarildi" },
        ];
        const fields: FilterField[] = [
          ...(multiProject ? [{ name: "proje", label: "Proje", value: f.projectId, all: "Tüm projeler", options: projectOptions }] : []),
          { name: "durum", label: "Durum", value: f.status, all: "Tümü", options: statusOptions },
          { name: "ara", label: "Ara", kind: "text" as const, value: f.q, placeholder: "Eşya, yer, sahibi, teslim alan…" },
        ];
        return (
          <Card className="overflow-hidden">
            <View className={cn("gap-3 border-b border-border p-4", web ? "grid sm:grid-cols-3" : "flex-row flex-wrap")}>
              {counters.map((c) => {
                const active = f.status === c.status;
                return (
                  <Bag
                    key={c.status}
                    href={href(active ? undefined : c.status)}
                    aria-current={active ? "true" : undefined}
                    className={cn("flex flex-row items-center gap-3 rounded-xl border p-3 hover:bg-surface-2", !web && "min-w-[47%] flex-1", active ? "border-brand bg-brand-soft" : "border-border bg-surface")}
                  >
                    <View className="size-10 shrink-0 items-center justify-center rounded-full" style={{ backgroundColor: toneColor(c.tone, true) }}>
                      <Ikon icon={c.Icon} className="size-5" color={toneColor(c.tone)} />
                    </View>
                    <View className="min-w-0 shrink">
                      <Text className="block text-2xl font-bold tabular-nums text-fg">{c.n}</Text>
                      <Text className="block font-semibold leading-tight text-fg">{c.label}</Text>
                    </View>
                  </Bag>
                );
              })}
            </View>

            <View className="z-20 p-4 pb-0">
              <FilterBar action="/kayip-buluntu" fields={fields} />
            </View>

            {rows.length === 0 ? (
              <EmptyState title="Kayıt yok" description="Bu süzgece uyan bulunan eşya kaydı yok." />
            ) : (
              <>
                <Table head={["Bulunma", "Eşya", "Bulunduğu yer", ...(multiProject ? ["Proje"] : []), "Durum", "Teslim alan"]}>
                  {rows.map((r, i) => {
                    const s = lostStatus(r.status);
                    return (
                      <Row key={r.id} className={cn(!web && i > 0 && "border-t border-border")}>
                        <Cell className={cn(td, "whitespace-nowrap")} textClassName="text-sm tabular-nums text-fg">{formatDateTime(r.found_at)}</Cell>
                        <Cell className={td}>
                          <Bag href={`/kayip-buluntu/${r.id}`} className="flex flex-row items-center gap-1.5 hover:underline">
                            {r.photo_path && <Ikon icon={Camera} className="size-4 shrink-0 text-muted" />}
                            <Text className="text-sm font-medium text-brand-hover">{r.item}</Text>
                          </Bag>
                          {r.owner_name && <Text className="text-xs text-muted">Sahibi: {r.owner_name}</Text>}
                        </Cell>
                        <Cell className={td} textClassName="text-sm text-fg">{r.location}</Cell>
                        {multiProject && <Cell className={td} textClassName="text-sm text-muted">{r.projects?.name ?? ""}</Cell>}
                        <Cell className={td}><Badge tone={s.tone}>{s.label}</Badge></Cell>
                        <Cell className={td}>
                          {r.receiver_name ? (
                            <>
                              <Text className="text-sm text-fg">{r.receiver_name}</Text>
                              {r.delivered_at && <Text className="block text-xs text-muted">{formatDateTime(r.delivered_at)}</Text>}
                            </>
                          ) : (
                            <Text className="text-sm text-muted">—</Text>
                          )}
                        </Cell>
                      </Row>
                    );
                  })}
                </Table>
                <Pagination path="/kayip-buluntu" searchParams={sp} total={total} size={20} />
              </>
            )}
          </Card>
        );
      }}
    </Ekran>
  );
}
