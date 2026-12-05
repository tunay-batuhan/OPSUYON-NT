import Link from "next/link";
import type { Metadata } from "next";
import { Badge, Card, CardHeader, EmptyState, PageHeader, Table, td } from "@/components/ui";
import { FilterBar } from "@/components/filter-bar";
import { Pagination } from "@/components/pagination";
import { formatDateTime } from "@/lib/format";
import { CONTACT_STATUS, CONTACT_TOPICS } from "@/lib/schemas-contact";
import { loadIletisimTalepleri } from "@/lib/loaders/merkez";
import { toSearchParams } from "@/lib/loaders/types";
import { STATUS_TONE } from "./shared";

export const metadata: Metadata = { title: "İletişim talepleri" };

const PATH = "/merkez/iletisim-talepleri";

/**
 * Web sitesindeki iletişim formundan gelen mesajlar (contact_messages). Tabloya anonim/oturumlu erişim yoktur;
 * okuma servis anahtarıyla, YALNIZCA Süper Yönetici olduğu doğrulandıktan sonra yapılır.
 */
export default async function ContactInboxPage({ searchParams }: PageProps<"/merkez/iletisim-talepleri">) {
  const sp = await searchParams;
  const { rows, total, newCount, fields, filtered } = await loadIletisimTalepleri({ params: [], searchParams: toSearchParams(sp) });

  return (
    <>
      <PageHeader
        title="İletişim talepleri"
        description="Web sitesindeki iletişim formundan gelen mesajlar — en yeniden eskiye. Mesajlar 12 ay sonra otomatik silinir. Bu ekranı yalnızca Süper Yönetici görür."
      />
      <FilterBar action={PATH} fields={fields} />
      <Card>
        <CardHeader title={`${total} mesaj`} description={newCount ? `${newCount} yeni mesaj var` : "Yeni mesaj yok"} />
        {rows.length === 0 ? (
          <EmptyState
            title={filtered ? "Filtrelere uyan mesaj yok" : "Henüz mesaj yok"}
            description={filtered ? undefined : "İletişim sayfasındaki formdan gönderilen mesajlar burada listelenir."}
          />
        ) : (
          <Table head={["Tarih", "Gönderen", "Konu", "Mesaj", "Durum"]}>
            {rows.map((m) => (
              <tr key={m.id} className={m.status === "yeni" ? "bg-brand-soft/30" : undefined}>
                <td className={td + " whitespace-nowrap text-sm"}>{formatDateTime(m.created_at)}</td>
                <td className={td}>
                  <Link href={`${PATH}/${m.id}`} className={`hover:text-brand hover:underline ${m.status === "yeni" ? "font-semibold" : "font-medium"}`}>
                    {m.full_name}
                  </Link>
                  <p className="text-xs text-muted [overflow-wrap:anywhere]">{m.company ? `${m.company} · ` : ""}{m.email}</p>
                </td>
                <td className={td + " whitespace-nowrap"}>{CONTACT_TOPICS[m.topic] ?? m.topic}</td>
                <td className={td + " max-w-sm"}>
                  <Link href={`${PATH}/${m.id}`} className="line-clamp-2 text-sm text-fg/80 hover:text-fg">{m.message}</Link>
                </td>
                <td className={td}><Badge tone={STATUS_TONE[m.status]}>{CONTACT_STATUS[m.status]}</Badge></td>
              </tr>
            ))}
          </Table>
        )}
        <Pagination path={PATH} searchParams={sp} total={total} />
      </Card>
    </>
  );
}
