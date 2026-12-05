/** Merkez › Personel listesi (eski panel src/app/(app)/merkez/personel/(sekme)/page.tsx). Veri: merkez/personel. */
import type { PersonelListesi } from "@/lib/loaders/merkez";
import { formatDate } from "@/lib/format";
import { FilterBar } from "~/components/filter-bar";
import { Pagination } from "~/components/pagination";
import { Cell, Row } from "~/components/table";
import { Badge, Card, CardHeader, EmptyState, Table, btn, btnText, td } from "~/components/ui";
import { Ekran, Lnk, useArama, useBaslik, useMerkezVeri } from "~/components/merkez/ortak";

const PATH = "/merkez/personel";
const tone = { active: "success", passive: "warning", terminated: "neutral" } as const;
const label = { active: "Aktif", passive: "Pasif", terminated: "Ayrıldı" } as const;

export default function PersonnelPage() {
  useBaslik("Personel");
  const sp = useArama();
  const v = useMerkezVeri<PersonelListesi>("merkez/personel", sp);
  return (
    <Ekran v={v}>
      {({ list, total, manage, fields, durum }) => (
        <>
          <FilterBar action={PATH} fields={fields} />
          <Card>
            <CardHeader title={`${total} personel`} description={durum.db ? `Durum: ${durum.label}` : undefined} />
            {list.length === 0 ? (
              <EmptyState
                title="Personel bulunamadı"
                description={durum.value === "aktif" ? "Pasif veya ayrılan personeli görmek için Durum filtresini değiştirin." : "Filtreleri değiştirip tekrar deneyin."}
                action={manage ? <Lnk href="/merkez/personel/ekle" className={btn("primary", "sm")} textClassName={btnText("primary", "sm")}>Personel ekle</Lnk> : undefined}
              />
            ) : (
              <Table head={["Ad soyad", "Çalıştığı firma", "Ünvan", "Hizmet alanı", "İşe giriş", "Durum"]}>
                {list.map((p) => (
                  <Row key={p.id} className="hover:bg-surface-2">
                    <Cell className={td}>
                      <Lnk href={`/merkez/personel/${p.id}`} className="font-medium hover:text-brand" textClassName="font-medium text-fg hover:text-brand">{p.full_name}</Lnk>
                    </Cell>
                    <Cell className={td} textClassName="text-sm text-fg">{p.organizationName ?? "—"}</Cell>
                    <Cell className={td} textClassName="text-sm text-fg">{p.title ?? "—"}</Cell>
                    <Cell className={td} textClassName="text-sm text-fg">{p.lineName ?? "—"}</Cell>
                    <Cell className={td} textClassName="text-sm text-fg">{formatDate(p.hire_date)}</Cell>
                    <Cell className={td}><Badge tone={tone[p.status]}>{label[p.status]}</Badge></Cell>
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
