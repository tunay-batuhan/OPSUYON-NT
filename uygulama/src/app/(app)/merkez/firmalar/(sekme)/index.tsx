/** Firmalar › Firma listesi (eski panel …/firmalar/(sekme)/page.tsx). Veri: merkez/firmalar. */
import { Text, View } from "react-native";
import type { Firmalar } from "@/lib/loaders/merkez";
import { FilterBar } from "~/components/filter-bar";
import { Pagination } from "~/components/pagination";
import { Cell, Row } from "~/components/table";
import { Badge, Card, CardHeader, EmptyState, Table, td } from "~/components/ui";
import { Ekran, EylemDugmesi, Lnk, useArama, useBaslik, useMerkezVeri } from "~/components/merkez/ortak";

const PATH = "/merkez/firmalar";
const tone = { active: "success", suspended: "warning", archived: "neutral" } as const;
const label = { active: "Aktif", suspended: "Askıda", archived: "Arşiv" } as const;

export default function OrganizationsPage() {
  useBaslik("Firmalar");
  const sp = useArama();
  const v = useMerkezVeri<Firmalar>("merkez/firmalar", sp);
  return (
    <Ekran v={v}>
      {({ orgs, total, userCount, projectCount, manage, fields, filtered, durum }) => (
        <>
          <FilterBar action={PATH} fields={fields} />
          <Card>
            <CardHeader title={`${total} firma`} description={durum === "aktif" ? "Askıdaki ve arşivlenen firmalar için Durum filtresini değiştirin." : undefined} />
            {orgs.length === 0 ? (
              <EmptyState title={filtered ? "Filtrelere uyan firma yok" : "Henüz firma yok"} />
            ) : (
              <Table head={["Firma", "Projeler", "Hesaplar", "İletişim", "Durum", manage ? "İşlemler" : null].filter((h) => h !== null)}>
                {orgs.map((o) => (
                  <Row key={o.id}>
                    <Cell className={td}>
                      <Lnk href={`/merkez/firmalar/${o.id}`} className="self-start" textClassName="font-medium text-fg hover:text-brand">{o.name}</Lnk>
                      {o.legal_name && <Text className="block text-xs text-muted">{o.legal_name}</Text>}
                    </Cell>
                    <Cell className={td} textClassName="text-sm text-fg">{projectCount[o.id] ?? 0}</Cell>
                    <Cell className={td} textClassName="text-sm text-fg">{userCount[o.id] ?? 0}</Cell>
                    <Cell className={td}>
                      {o.contact_name && <Text className="block text-sm font-medium text-fg">{o.contact_name}</Text>}
                      {(o.email ?? (o.contact_name ? null : "—")) !== null && <Text className="block text-sm text-fg">{o.email ?? "—"}</Text>}
                      {o.phone && <Text className="block text-xs text-muted">{o.phone}</Text>}
                    </Cell>
                    <Cell className={td}><Badge tone={tone[o.status]}>{label[o.status]}</Badge></Cell>
                    {manage && (
                      <Cell className={td}>
                        <View className="mb-1 flex flex-row gap-3 text-sm">
                          <Lnk href={`/merkez/firmalar/${o.id}`} textClassName="text-sm font-medium text-brand hover:underline">Düzenle</Lnk>
                          <Lnk href={`/merkez/projeler/ekle?firma=${o.id}`} textClassName="text-sm font-medium text-brand hover:underline">+ Proje</Lnk>
                          <Lnk href={`/merkez/kullanicilar/musteri-ekle?firma=${o.id}`} textClassName="text-sm font-medium text-brand hover:underline">+ Hesap aç</Lnk>
                        </View>
                        <View className="flex flex-row gap-2">
                          {o.status !== "active" && (
                            <EylemDugmesi ad="projects.setOrganizationStatus" alanlar={{ id: o.id, status: "active" }} textClassName="text-sm text-brand hover:underline">Aktifleştir</EylemDugmesi>
                          )}
                          {o.status === "active" && (
                            <EylemDugmesi ad="projects.setOrganizationStatus" alanlar={{ id: o.id, status: "suspended" }} textClassName="text-sm text-warning hover:underline">Askıya al</EylemDugmesi>
                          )}
                          {o.status !== "archived" && (
                            <EylemDugmesi ad="projects.setOrganizationStatus" alanlar={{ id: o.id, status: "archived" }} textClassName="text-sm text-muted hover:underline">Arşivle</EylemDugmesi>
                          )}
                        </View>
                      </Cell>
                    )}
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
