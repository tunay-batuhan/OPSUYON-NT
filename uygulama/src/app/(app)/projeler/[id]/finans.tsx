/** Proje › Cari hesap (eski panel src/app/(app)/projeler/[id]/finans/page.tsx). Veri: "projeler/:id/finans". */
import { Platform, Text, View } from "react-native";
import { Link } from "expo-router";
import { FileSpreadsheet, Upload } from "lucide-react-native";
import type { ProjectLedgerData } from "@/lib/loaders/projeler";
import { formatDate, formatDateTime, formatMoney } from "@/lib/format";
import { Ikon } from "~/components/icon";
import { Cell, Row } from "~/components/table";
import { Badge, Card, CardHeader, EmptyState, Table, btn, btnText, cn, td, tdNum } from "~/components/ui";
import { DeleteDocButton } from "~/components/projeler/formlar";
import { Bag, Ekran, useParca, useEkranVerisi } from "~/components/projeler/ortak";

const web = Platform.OS === "web";
const num = "text-right text-sm tabular-nums text-fg";

export default function ProjeFinans() {
  const id = useParca("id");
  const v = useEkranVerisi<ProjectLedgerData>(`projeler/${id}/finans`);
  const reload = v.reload;
  return (
    <Ekran v={v}>
      {({ manage, current, statementCount, previous, statement, balance, totalDebit, totalCredit }) => (
        <View className="gap-6">
          <Card>
            <CardHeader
              title="Güncel cari bakiye"
              description={current ? `Ekstrenin son satırı · ${formatDate(current.as_of_date)} · yükleme: ${formatDateTime(current.created_at)}` : "Henüz cari hesap ekstresi yüklenmemiş."}
              action={
                manage ? (
                  <Bag href={`/projeler/${id}/aktar?tur=ledger`} className={btn("primary", "sm")}>
                    <Ikon icon={Upload} className="size-4 text-brand-fg" />
                    <Text className={btnText("primary", "sm")}>Ekstre yükle (Excel)</Text>
                  </Bag>
                ) : undefined
              }
            />
            <View className={cn("gap-4 p-5", web ? "grid sm:grid-cols-3" : "")}>
              <View>
                <Text className="text-sm text-muted">Güncel bakiye</Text>
                <Text className={cn("mt-1 text-3xl font-semibold tabular-nums", balance > 0 ? "text-danger" : "text-success")}>{formatMoney(balance)}</Text>
                <Text className="text-xs text-muted">{balance > 0 ? "Ödenecek tutar" : balance < 0 ? "Alacak" : "Bakiye yok"}</Text>
              </View>
              <View>
                <Text className="text-sm text-muted">Toplam borç (fatura)</Text>
                <Text className="mt-1 text-xl font-semibold tabular-nums text-fg">{formatMoney(totalDebit)}</Text>
              </View>
              <View>
                <Text className="text-sm text-muted">Toplam alacak (ödeme)</Text>
                <Text className="mt-1 text-xl font-semibold tabular-nums text-fg">{formatMoney(totalCredit)}</Text>
              </View>
            </View>
            <Text className="border-t border-border px-5 py-3 text-xs text-muted">
              Bu bakiye proje için yüklenen Excel ekstresine aittir. Firmanın güncel cari bakiyesi (faturalar − tahsilatlar){" "}
              <Link href="/cari-hesap" className="font-medium text-brand hover:underline">Cari Hesap</Link> ekranındadır.
            </Text>
          </Card>

          <Card>
            <CardHeader
              title="Cari hesap ekstresi"
              description={current ? `${current.file_name} · ${current.row_count} satır` : undefined}
              action={
                manage && current ? (
                  <DeleteDocButton
                    id={current.id}
                    title={current.file_name}
                    back={`/projeler/${id}/finans`}
                    action="ledger.deleteLedgerStatement"
                    onDone={reload}
                    confirm={{
                      title: "Güncel ekstre silinsin mi?",
                      description: "Ekstre ve satırları kalıcı olarak silinir. Önceki ekstre varsa o güncel olur ve bakiye ona döner. Bu işlem geri alınamaz.",
                      items: [`${current.file_name} · bakiye ${formatMoney(current.closing_balance)}`],
                    }}
                  />
                ) : undefined
              }
            />
            {statement.length === 0 ? (
              <EmptyState
                title="Ekstre bulunmuyor"
                description={manage ? "Muhasebenin hazırladığı Excel cari ekstresini yükleyin; son satırdaki bakiye güncel bakiye olur." : "Merkez cari ekstresini yüklediğinde burada görünür."}
              />
            ) : (
              <Table numeric={[4, 5, 6]} head={["Tarih", "Tür", "Belge no", "Açıklama", "Borç", "Alacak", "Bakiye"]}>
                {statement.map((r, i) => {
                  const last = i === statement.length - 1;
                  return (
                    <Row key={i} className={last ? "bg-brand-soft/40 font-medium" : undefined}>
                      <Cell className={td} textClassName="text-sm text-fg">{formatDate(r.entry_date)}</Cell>
                      <Cell className={td}><Badge tone={r.kind === "fatura" ? "brand" : "success"}>{r.kind === "fatura" ? "Borç" : "Alacak"}</Badge></Cell>
                      <Cell className={td} textClassName="text-sm text-fg">{r.ref_no ?? "—"}</Cell>
                      <Cell className={cn(td, "text-muted")} textClassName="text-sm text-muted">{r.description ?? ""}</Cell>
                      <Cell className={tdNum} textClassName={num}>{Number(r.debit) ? formatMoney(r.debit) : ""}</Cell>
                      <Cell className={tdNum} textClassName={num}>{Number(r.credit) ? formatMoney(r.credit) : ""}</Cell>
                      <Cell className={cn(tdNum, "font-semibold")} textClassName={cn(num, "font-semibold")}>{formatMoney(r.balance)}</Cell>
                    </Row>
                  );
                })}
              </Table>
            )}
          </Card>

          {manage && statementCount > 1 && (
            <Card>
              <CardHeader title="Önceki ekstreler" description="Yeni ekstre yüklendiğinde öncekiler arşivlenir." />
              <View role="list" className="divide-y divide-border">
                {previous.map((s) => (
                  <View role="listitem" key={s.id} className="flex flex-row items-center justify-between gap-3 px-5 py-3">
                    <View className="flex flex-row items-center gap-2">
                      <Ikon icon={FileSpreadsheet} className="size-4 text-muted" />
                      <Text className="text-sm text-fg">{s.file_name}</Text>
                    </View>
                    <View className="flex flex-row items-center gap-3">
                      <Text className="text-sm text-muted">{formatDateTime(s.created_at)} · bakiye {formatMoney(s.closing_balance)}</Text>
                      <DeleteDocButton
                        id={s.id}
                        title={s.file_name}
                        back={`/projeler/${id}/finans`}
                        action="ledger.deleteLedgerStatement"
                        onDone={reload}
                        confirm={{ title: "Önceki ekstre silinsin mi?", description: "Arşivdeki bu ekstre kalıcı olarak silinir. Güncel bakiye değişmez.", items: [`${s.file_name} · bakiye ${formatMoney(s.closing_balance)}`] }}
                      />
                    </View>
                  </View>
                ))}
              </View>
            </Card>
          )}
        </View>
      )}
    </Ekran>
  );
}
