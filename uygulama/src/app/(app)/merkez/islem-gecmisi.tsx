/** İşlem geçmişi (eski panel …/merkez/islem-gecmisi/page.tsx): denetim kayıtları. Veri: merkez/islem-gecmisi. */
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import type { AuditChange as Change, IslemGecmisi } from "@/lib/loaders/merkez";
import { formatDateTime } from "@/lib/format";
import { FilterBar } from "~/components/filter-bar";
import { Pagination } from "~/components/pagination";
import { Cell, Row } from "~/components/table";
import { Badge, Card, CardHeader, EmptyState, PageHeader, Table, td } from "~/components/ui";
import { Ekran, useArama, useBaslik, useMerkezVeri } from "~/components/merkez/ortak";

const PATH = "/merkez/islem-gecmisi";
const actionTone = { INSERT: "success", UPDATE: "brand", DELETE: "danger" } as const;
/** eski: auditActionLabel (loader dosyası sunucuya ait; aynı etiketler) */
const actionLabel = { INSERT: "Eklendi", UPDATE: "Güncellendi", DELETE: "Silindi" } as const;
const SHOW = 3;

const line = (c: Change) => (
  <Text key={c.label} className="block text-xs text-fg">
    <Text className="text-xs text-muted">{c.label}:</Text>{" "}
    {c.from !== undefined ? (
      <>
        <Text className="text-xs text-fg line-through decoration-danger/60">{c.from}</Text> → <Text className="text-xs font-medium text-fg">{c.to}</Text>
      </>
    ) : (
      <Text className="text-xs font-medium text-fg">{c.to}</Text>
    )}
  </Text>
);

export default function AuditPage() {
  useBaslik("İşlem geçmişi");
  const sp = useArama();
  const v = useMerkezVeri<IslemGecmisi>("merkez/islem-gecmisi", sp);
  return (
    <>
      <PageHeader title="İşlem geçmişi" description="Kim, neyi, ne zaman değiştirdi — en yeniden eskiye. Kayıtlar elle silinemez ve değiştirilemez; 1 aydan eskiler otomatik temizlenir." />
      <Ekran v={v}>
        {({ logs, total, fields, filtered }) => (
          <>
            <FilterBar action={PATH} fields={fields} />
            <Card>
              <CardHeader title={`${total} kayıt`} />
              {logs.length === 0 ? (
                <EmptyState title={filtered ? "Filtrelere uyan kayıt yok" : "Kayıt yok"} />
              ) : (
                <Table head={["Zaman", "Kullanıcı", "İşlem", "Kayıt türü", "Kayıt", "Ne değişti"]}>
                  {logs.map((l) => {
                    const { who, name, changes } = l;
                    return (
                      <Row key={l.id}>
                        <Cell className={td + " whitespace-nowrap"} textClassName="text-sm text-fg">{formatDateTime(l.at)}</Cell>
                        <Cell className={td}>
                          {l.actor_id ? (
                            <>
                              <Text className="block text-sm font-medium text-fg">@{who?.username ?? "silinmiş hesap"}</Text>
                              <Text className="block text-xs text-muted">
                                {who?.full_name}
                                {who && <> · {who.kind === "customer" ? (who.organizations?.name ?? "Müşteri") : who.kind === "personnel" ? "Personel" : "Merkez"}</>}
                              </Text>
                            </>
                          ) : l.actor_note ? (
                            <>
                              <Text className="block text-sm font-medium text-fg">{l.actor_note}</Text>
                              <Text className="block text-xs text-muted">Hesapsız işlem</Text>
                            </>
                          ) : (
                            <>
                              <Text className="block text-sm font-medium text-fg">Sistem</Text>
                              <Text className="block text-xs text-muted">Otomatik / veritabanı</Text>
                            </>
                          )}
                        </Cell>
                        <Cell className={td}><Badge tone={actionTone[l.action]}>{actionLabel[l.action]}</Badge></Cell>
                        <Cell className={td} textClassName="text-sm text-fg">{l.tableLabel}</Cell>
                        <Cell className={td}>
                          {name && <Text numberOfLines={1} className="block max-w-xs truncate text-sm text-fg">{name}</Text>}
                          {l.record_id && <Text className="block font-mono text-xs text-muted">{l.record_id.slice(0, 8)}</Text>}
                          {!name && !l.record_id && <Text className="block text-sm text-fg">—</Text>}
                        </Cell>
                        <Cell className={td + " max-w-md text-xs"}>
                          {changes.length === 0 ? (
                            <Text className="block text-xs text-muted">{l.action === "UPDATE" ? "Görünür bir alan değişmedi" : "—"}</Text>
                          ) : changes.length <= SHOW ? (
                            <View className="flex flex-col gap-0.5">{changes.map(line)}</View>
                          ) : (
                            <Daha changes={changes} />
                          )}
                        </Cell>
                      </Row>
                    );
                  })}
                </Table>
              )}
              <Pagination path={PATH} searchParams={sp} total={total} />
            </Card>
          </>
        )}
      </Ekran>
    </>
  );
}

/** <details>: ilk 3 alan + "+N alan daha" / "Daha az göster". */
function Daha({ changes }: { changes: Change[] }) {
  const [open, setOpen] = useState(false);
  return (
    <View>
      <Pressable aria-expanded={open} onPress={() => setOpen((o) => !o)} className="cursor-pointer">
        <View className="flex flex-col gap-0.5">{changes.slice(0, SHOW).map(line)}</View>
        <Text className="mt-0.5 block text-xs text-brand">{open ? "Daha az göster" : `+${changes.length - SHOW} alan daha`}</Text>
      </Pressable>
      {open && <View className="mt-0.5 flex flex-col gap-0.5">{changes.slice(SHOW).map(line)}</View>}
    </View>
  );
}
