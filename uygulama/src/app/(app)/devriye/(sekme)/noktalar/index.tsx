/**
 * Merkez › Devriye › Noktalar ve PIN (eski panel src/app/(app)/devriye/(sekme)/noktalar/page.tsx): devriye yapılabilen
 * projeler; nokta sayısı, PIN durumu, son okutma. Veri: "devriye/noktalar" loader'ı.
 */
import { Text, View } from "react-native";
import { ChevronRight } from "lucide-react-native";
import type { DevriyeNoktalarData } from "@/lib/loaders/operasyon-devriye";
import { fmtDateTime } from "@/lib/patrol";
import { Badge, Card, CardHeader, EmptyState, Table, cn, td } from "~/components/ui";
import { Cell, Row } from "~/components/table";
import { FilterBar } from "~/components/filter-bar";
import { Ikon } from "~/components/icon";
import { Bag, Ekran, useArama, useBaslik } from "~/components/operasyon/ortak";
import { useVeri } from "~/lib/use-veri";

const PATH = "/devriye/noktalar";

export default function DevriyeNoktalar() {
  useBaslik("Devriye Noktaları");
  const v = useVeri<DevriyeNoktalarData>("devriye/noktalar", useArama());
  return (
    <Ekran v={v}>
      {({ showFilter, araValue, ara, rows }) => (
        <>
          {showFilter && (
            <FilterBar action={PATH} fields={[{ name: "ara", label: "Proje", kind: "text", value: araValue || undefined, placeholder: "Proje veya firma adı…" }]} />
          )}
          <Card>
            <CardHeader
              title={`${rows.length} proje`}
              description="Bir projeyi açın: noktalarını ekleyip adlandırın, başlat / bitir etiketiyle birlikte etiketlerini yazdırın ve projeye PIN verin (PIN yalnızca devriye başlatılırken sorulur)."
            />
            {rows.length === 0 ? (
              <EmptyState
                title={ara ? "Aramaya uyan proje yok" : "Devriye için uygun proje yok"}
                description={ara ? undefined : "Devriye; aktif Güvenlik, Danışma ve Tesis Yönetimi projelerinde kullanılır. Pasif projeler burada görünmez."}
              />
            ) : (
              <Table head={["Proje", "Firma", "Noktalar", "PIN", "Son okutma", ""]}>
                {rows.map((p) => {
                  const { active: a, passive: ps, pin, last, href } = p;
                  return (
                    <Row key={p.id} className="group">
                      <Cell className={cn(td, "font-medium")}>
                        <View className="flex flex-row flex-wrap items-center">
                          <Bag href={href} className="hover:text-brand hover:underline" textClassName="font-medium text-fg hover:text-brand hover:underline">{p.name}</Bag>
                          {p.status === "paused" && <View className="ml-2"><Badge tone="warning">Duraklatıldı</Badge></View>}
                        </View>
                      </Cell>
                      <Cell className={cn(td, "text-muted")} textClassName="text-sm text-muted">{p.orgName ?? "—"}</Cell>
                      <Cell className={td}>
                        {a + ps === 0 ? (
                          <Text className="text-sm text-muted">Nokta yok</Text>
                        ) : (
                          <Text className="text-sm tabular-nums text-fg">
                            {a} aktif{ps > 0 && <Text className="text-muted"> · {ps} pasif</Text>}
                          </Text>
                        )}
                      </Cell>
                      <Cell className={td}>
                        {pin ? <Text className="font-mono text-sm font-semibold tracking-[0.25em] tabular-nums text-fg">{pin}</Text> : <Badge tone="warning">PIN yok</Badge>}
                      </Cell>
                      <Cell className={cn(td, "whitespace-nowrap tabular-nums", !last && "text-muted")} textClassName={cn("text-sm tabular-nums", last ? "text-fg" : "text-muted")}>
                        {last ? fmtDateTime(last) : "—"}
                      </Cell>
                      <Cell className={cn(td, "text-right")}>
                        <View className="flex-row justify-end">
                          <Bag
                            href={href}
                            className="inline-flex flex-row items-center gap-1 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-sm font-medium text-brand hover:bg-brand-soft"
                          >
                            <Text className="text-sm font-medium text-brand">Noktaları yönet</Text>
                            <Ikon icon={ChevronRight} className="size-4 text-brand" />
                          </Bag>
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
