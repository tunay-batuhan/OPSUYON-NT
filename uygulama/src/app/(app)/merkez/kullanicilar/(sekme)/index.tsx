/** Kullanıcılar & hesaplar › Hesaplar (eski panel …/kullanicilar/(sekme)/page.tsx). Veri: merkez/kullanicilar. */
import { Text } from "react-native";
import type { Kullanicilar } from "@/lib/loaders/merkez";
import { formatDateTime } from "@/lib/format";
import { FilterBar } from "~/components/filter-bar";
import { Pagination } from "~/components/pagination";
import { Cell, Row } from "~/components/table";
import { Badge, Card, CardHeader, EmptyState, Table, td } from "~/components/ui";
import { Ekran, Lnk, useArama, useBaslik, useMerkezVeri } from "~/components/merkez/ortak";

const PATH = "/merkez/kullanicilar";

export default function UsersPage() {
  useBaslik("Kullanıcılar & hesaplar");
  const sp = useArama();
  const v = useMerkezVeri<Kullanicilar>("merkez/kullanicilar", sp);
  return (
    <Ekran v={v}>
      {({ rows, total, fields, filtered }) => (
        <>
          <FilterBar action={PATH} fields={fields} />
          <Card>
            <CardHeader title="Mevcut hesaplar" description={`${total} kullanıcı`} />
            {rows.length === 0 ? (
              <EmptyState title={filtered ? "Filtrelere uyan kullanıcı yok" : "Kullanıcı yok"} />
            ) : (
              <Table head={["Kullanıcı", "Tür", "Firma / rol", "Son giriş", "Durum"]}>
                {rows.map((u) => (
                  <Row key={u.id} className="hover:bg-surface-2">
                    <Cell className={td}>
                      <Lnk
                        href={u.kind === "personnel" && u.personnel_id ? `/merkez/personel/${u.personnel_id}` : `/merkez/kullanicilar/${u.id}`}
                        className="self-start hover:text-brand"
                        textClassName="font-medium text-fg hover:text-brand"
                      >
                        {u.full_name}
                      </Lnk>
                      <Text className="block text-xs text-muted">@{u.username}</Text>
                    </Cell>
                    <Cell className={td}>
                      <Badge tone={u.kind === "staff" ? "brand" : u.kind === "personnel" ? "success" : "neutral"}>
                        {u.kind === "staff" ? "Merkez" : u.kind === "personnel" ? "Personel" : "Müşteri"}
                      </Badge>
                    </Cell>
                    <Cell className={td} textClassName="text-sm text-fg">
                      {(u.kind === "staff" ? u.roles?.name : u.kind === "personnel" ? "Personel kartından yönetilir" : u.organizations?.name) ?? ""}
                    </Cell>
                    <Cell className={td} textClassName="text-sm text-fg">{formatDateTime(u.last_login_at)}</Cell>
                    <Cell className={td}><Badge tone={u.is_active ? "success" : "danger"}>{u.is_active ? "Aktif" : "Kısıtlı"}</Badge></Cell>
                  </Row>
                ))}
              </Table>
            )}
            <Pagination path={PATH} searchParams={sp} total={total} />
          </Card>
        </>
      )}
    </Ekran>
  );
}
