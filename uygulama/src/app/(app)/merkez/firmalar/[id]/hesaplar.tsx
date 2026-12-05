/** Firma detayı › Hesaplar (eski panel …/firmalar/[id]/hesaplar/page.tsx). Veri: merkez/firmalar/:id/hesaplar. */
import { Text } from "react-native";
import type { FirmaHesaplar } from "@/lib/loaders/merkez";
import { formatDateTime } from "@/lib/format";
import { Cell, Row } from "~/components/table";
import { Badge, Card, CardHeader, EmptyState, Table, td } from "~/components/ui";
import { Ekran, Lnk, useBaslik, useMerkezVeri, useParca } from "~/components/merkez/ortak";

export default function OrganizationUsersPage() {
  useBaslik("Firma hesapları");
  const id = useParca("id");
  const v = useMerkezVeri<FirmaHesaplar>(`merkez/firmalar/${id}/hesaplar`);
  return (
    <Ekran v={v}>
      {({ users: usr }) => (
        <Card>
          <CardHeader title="Hesaplar" description={`${usr.length} kullanıcı`} />
          {usr.length === 0 ? (
            <EmptyState title="Bu firmaya ait hesap yok" />
          ) : (
            <Table head={["Kullanıcı", "Son giriş", "Durum"]}>
              {usr.map((u) => (
                <Row key={u.id}>
                  <Cell className={td}>
                    <Lnk href={`/merkez/kullanicilar/${u.id}`} className="self-start" textClassName="font-medium text-fg hover:text-brand">{u.full_name}</Lnk>
                    <Text className="block text-xs text-muted">@{u.username}</Text>
                  </Cell>
                  <Cell className={td} textClassName="text-sm text-fg">{formatDateTime(u.last_login_at)}</Cell>
                  <Cell className={td}><Badge tone={u.is_active ? "success" : "danger"}>{u.is_active ? "Aktif" : "Kısıtlı"}</Badge></Cell>
                </Row>
              ))}
            </Table>
          )}
        </Card>
      )}
    </Ekran>
  );
}
