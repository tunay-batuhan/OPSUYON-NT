import type { Metadata } from "next";
import { Badge, Card, CardHeader, EmptyState, PageHeader, Table, td } from "@/components/ui";
import { FilterBar } from "@/components/filter-bar";
import { Pagination } from "@/components/pagination";
import { formatDateTime } from "@/lib/format";
import { auditActionLabel as actionLabel, loadIslemGecmisi, type AuditChange as Change } from "@/lib/loaders/merkez";
import { toSearchParams } from "@/lib/loaders/types";

export const metadata: Metadata = { title: "İşlem geçmişi" };

const PATH = "/merkez/islem-gecmisi";

const actionTone = { INSERT: "success", UPDATE: "brand", DELETE: "danger" } as const;
const SHOW = 3;

export default async function AuditPage({ searchParams }: PageProps<"/merkez/islem-gecmisi">) {
  const sp = await searchParams;
  const { logs, total, fields, filtered } = await loadIslemGecmisi({ params: [], searchParams: toSearchParams(sp) });

  return (
    <>
      <PageHeader title="İşlem geçmişi" description="Kim, neyi, ne zaman değiştirdi — en yeniden eskiye. Kayıtlar elle silinemez ve değiştirilemez; 1 aydan eskiler otomatik temizlenir." />
      <FilterBar action={PATH} fields={fields} />
      <Card>
        <CardHeader title={`${total} kayıt`} />
        {logs.length === 0 ? (
          <EmptyState title={filtered ? "Filtrelere uyan kayıt yok" : "Kayıt yok"} />
        ) : (
          <Table head={["Zaman", "Kullanıcı", "İşlem", "Kayıt türü", "Kayıt", "Ne değişti"]}>
            {logs.map((l) => {
              const { who, name, changes } = l;
              const line = (c: Change) => (
                <span key={c.label}>
                  <span className="text-muted">{c.label}:</span>{" "}
                  {c.from !== undefined ? (
                    <><span className="line-through decoration-danger/60">{c.from}</span> → <span className="font-medium">{c.to}</span></>
                  ) : (
                    <span className="font-medium">{c.to}</span>
                  )}
                </span>
              );
              return (
                <tr key={l.id}>
                  <td className={td + " whitespace-nowrap"}>{formatDateTime(l.at)}</td>
                  <td className={td}>
                    {l.actor_id ? (
                      <>
                        <p className="font-medium">@{who?.username ?? "silinmiş hesap"}</p>
                        <p className="text-xs text-muted">
                          {who?.full_name}
                          {who && <> · {who.kind === "customer" ? (who.organizations?.name ?? "Müşteri") : who.kind === "personnel" ? "Personel" : "Merkez"}</>}
                        </p>
                      </>
                    ) : l.actor_note ? (
                      <>
                        <p className="font-medium">{l.actor_note}</p>
                        <p className="text-xs text-muted">Hesapsız işlem</p>
                      </>
                    ) : (
                      <>
                        <p className="font-medium">Sistem</p>
                        <p className="text-xs text-muted">Otomatik / veritabanı</p>
                      </>
                    )}
                  </td>
                  <td className={td}><Badge tone={actionTone[l.action]}>{actionLabel[l.action]}</Badge></td>
                  <td className={td}>{l.tableLabel}</td>
                  <td className={td}>
                    {name && <p className="max-w-xs truncate">{name}</p>}
                    {l.record_id && <p className="font-mono text-xs text-muted">{l.record_id.slice(0, 8)}</p>}
                    {!name && !l.record_id && "—"}
                  </td>
                  <td className={td + " max-w-md text-xs"}>
                    {changes.length === 0 ? (
                      <span className="text-muted">{l.action === "UPDATE" ? "Görünür bir alan değişmedi" : "—"}</span>
                    ) : changes.length <= SHOW ? (
                      <div className="flex flex-col gap-0.5">{changes.map(line)}</div>
                    ) : (
                      <details className="group">
                        <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden">
                          <div className="flex flex-col gap-0.5">{changes.slice(0, SHOW).map(line)}</div>
                          <span className="mt-0.5 inline-block text-brand group-open:hidden">+{changes.length - SHOW} alan daha</span>
                          <span className="mt-0.5 hidden text-brand group-open:inline-block">Daha az göster</span>
                        </summary>
                        <div className="mt-0.5 flex flex-col gap-0.5">{changes.slice(SHOW).map(line)}</div>
                      </details>
                    )}
                  </td>
                </tr>
              );
            })}
          </Table>
        )}
        <Pagination path={PATH} searchParams={sp} total={total} />
      </Card>
    </>
  );
}
