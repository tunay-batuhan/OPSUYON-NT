import Link from "next/link";
import type { Metadata } from "next";
import { MessageSquarePlus } from "lucide-react";
import { Badge, Card, CardHeader, EmptyState, PageHeader } from "@/components/ui";
import { ThreadForm } from "@/components/forms/ops-forms";
import { formatDateTime } from "@/lib/format";
import { loadMesajlar } from "@/lib/loaders/operasyon-mesajlar";
import { toSearchParams } from "@/lib/loaders/types";

export const metadata: Metadata = { title: "Yazışmalar" };

export default async function MessagesPage({ searchParams }: PageProps<"/mesajlar">) {
  const sp = await searchParams;
  const { kind, projectFilter, list, projectOptions } = await loadMesajlar({ params: [], searchParams: toSearchParams(sp) });

  return (
    <>
      <PageHeader
        title={kind === "staff" ? "Yazışmalar" : "Merkez ile yazışma"}
        description={kind === "staff" ? "Müşterilerin gönderdiği konular ve yanıtlarınız." : "Sorularınızı ve taleplerinizi merkeze iletin."}
      />

      <div className="grid gap-6 xl:grid-cols-[1fr_24rem]">
        <Card>
          <CardHeader title="Konular" description={projectFilter ? "Seçili projeye göre filtrelendi." : undefined} action={projectFilter ? <Link href="/mesajlar" className="text-sm text-brand">Filtreyi kaldır</Link> : undefined} />
          {list.length === 0 ? (
            <EmptyState title="Henüz yazışma yok" description="Yan taraftaki formdan yeni bir konu başlatabilirsiniz." />
          ) : (
            <ul className="divide-y divide-border">
              {list.map((t) => {
                const { unread } = t;
                return (
                  <li key={t.id}>
                    <Link href={`/mesajlar/${t.id}`} className="flex items-start justify-between gap-4 px-5 py-4 hover:bg-surface-2">
                      <div className="min-w-0">
                        <p className={unread ? "font-semibold" : "font-medium"}>
                          {unread && <span className="mr-2 inline-block size-2 rounded-full bg-brand align-middle" aria-label="Okunmamış" />}
                          {t.subject}
                        </p>
                        <p className="mt-0.5 truncate text-sm text-muted">
                          {t.projects?.organizations?.name} · {t.projects?.name}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-xs text-muted">{formatDateTime(t.last_message_at)}</p>
                        {t.status === "closed" && <Badge>Kapalı</Badge>}
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card className="h-fit">
          <CardHeader title="Yeni konu" action={<MessageSquarePlus className="size-4 text-muted" aria-hidden />} />
          {projectOptions.length === 0 ? (
            <EmptyState title="Yazışma başlatabileceğiniz proje yok" />
          ) : (
            <ThreadForm
              defaultProject={projectFilter ?? undefined}
              projects={projectOptions}
            />
          )}
        </Card>
      </div>
    </>
  );
}
