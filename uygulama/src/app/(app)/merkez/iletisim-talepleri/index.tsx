/**
 * İletişim talepleri (eski panel …/merkez/iletisim-talepleri/page.tsx): web sitesindeki iletişim formundan gelen
 * mesajlar. Yalnız Süper Yönetici. Veri: merkez/iletisim-talepleri.
 */
import { Text } from "react-native";
import type { IletisimTalepleri } from "@/lib/loaders/merkez";
import { formatDateTime } from "@/lib/format";
import { CONTACT_STATUS, CONTACT_TOPICS } from "@/lib/schemas-contact";
import { FilterBar } from "~/components/filter-bar";
import { Pagination } from "~/components/pagination";
import { Cell, Row } from "~/components/table";
import { Badge, Card, CardHeader, EmptyState, PageHeader, Table, cn, td } from "~/components/ui";
import { Ekran, Lnk, useArama, useBaslik, useMerkezVeri } from "~/components/merkez/ortak";

const PATH = "/merkez/iletisim-talepleri";
const STATUS_TONE = { yeni: "brand", okundu: "neutral", yanitlandi: "success" } as const;

export default function ContactInboxPage() {
  useBaslik("İletişim talepleri");
  const sp = useArama();
  const v = useMerkezVeri<IletisimTalepleri>("merkez/iletisim-talepleri", sp);
  return (
    <>
      <PageHeader
        title="İletişim talepleri"
        description="Web sitesindeki iletişim formundan gelen mesajlar — en yeniden eskiye. Mesajlar 12 ay sonra otomatik silinir. Bu ekranı yalnızca Süper Yönetici görür."
      />
      <Ekran v={v}>
        {({ rows, total, newCount, fields, filtered }) => (
          <>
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
                    <Row key={m.id} className={m.status === "yeni" ? "bg-brand-soft/30" : undefined}>
                      <Cell className={td + " whitespace-nowrap text-sm"} textClassName="text-sm text-fg">{formatDateTime(m.created_at)}</Cell>
                      <Cell className={td}>
                        <Lnk
                          href={`${PATH}/${m.id}`}
                          className="self-start"
                          textClassName={cn("text-sm text-fg hover:text-brand hover:underline", m.status === "yeni" ? "font-semibold" : "font-medium")}
                        >
                          {m.full_name}
                        </Lnk>
                        <Text className="block text-xs text-muted [overflow-wrap:anywhere]">{m.company ? `${m.company} · ` : ""}{m.email}</Text>
                      </Cell>
                      <Cell className={td + " whitespace-nowrap"} textClassName="text-sm text-fg">{CONTACT_TOPICS[m.topic] ?? m.topic}</Cell>
                      <Cell className={td + " max-w-sm"}>
                        <Lnk href={`${PATH}/${m.id}`} textClassName="line-clamp-2 text-sm text-fg/80 hover:text-fg">{m.message}</Lnk>
                      </Cell>
                      <Cell className={td}><Badge tone={STATUS_TONE[m.status]}>{CONTACT_STATUS[m.status]}</Badge></Cell>
                    </Row>
                  ))}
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
