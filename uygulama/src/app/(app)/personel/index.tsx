/**
 * Personel › Tüm Personel (eski panel src/app/(app)/personel/(sekme)/page.tsx). Veri: "personel".
 * Kişiye tıklayınca özlük, eğitim, izin, kıyafet ve savunma bilgileri tek sayfada açılır (/personel/[id]).
 */
import { Text } from "react-native";
import { ChevronRight } from "lucide-react-native";
import type { PersonnelListData } from "@/lib/loaders/personel";
import { formatDate } from "@/lib/format";
import { FilterBar } from "~/components/filter-bar";
import { Ikon } from "~/components/icon";
import { Pagination } from "~/components/pagination";
import { Cell, Row } from "~/components/table";
import { Card, CardHeader, EmptyState, Table, cn, td } from "~/components/ui";
import { Bag, Ekran, useAramaParametreleri, useEkranVerisi } from "~/components/projeler/ortak";
import { useBaslik } from "~/components/merkez/ortak";

export default function PersonnelListPage() {
  useBaslik("Personel");
  const sp = useAramaParametreleri();
  const v = useEkranVerisi<PersonnelListData>("personel", sp);
  return (
    <Ekran v={v}>
      {({ fields, total, ad, filteredByLineOrProject, rows: people }) => (
        <>
          <FilterBar action="/personel" fields={fields} />
          <Card>
            <CardHeader title={`${total} personel`} description="Ayrıntılar için personele tıklayın." />
            {people.length === 0 ? (
              <EmptyState title="Personel bulunamadı" description={ad ? "Aramanıza uyan personel yok." : filteredByLineOrProject ? "Seçiminize uyan aktif personel yok." : "Projelerinizde aktif personel yok."} />
            ) : (
              <>
                <Table head={["Ad soyad", "Görev", "Hizmet", "Proje", "İşe giriş", ""]}>
                  {people.map((p) => {
                    const { href, tenure } = p;
                    return (
                      <Row key={p.id} className="hover:bg-surface-2/60">
                        <Cell className={cn(td, "font-medium")}>
                          <Bag href={href} className="self-start hover:text-brand" textClassName="text-sm font-medium text-fg">{p.full_name}</Bag>
                        </Cell>
                        <Cell className={td} textClassName="text-sm text-fg">{p.position ?? "—"}</Cell>
                        <Cell className={td} textClassName="text-sm text-fg">{p.line ?? "—"}</Cell>
                        <Cell className={td} textClassName="text-sm text-fg">{p.projectName ?? "—"}</Cell>
                        <Cell className={cn(td, "whitespace-nowrap")}>
                          <Text className="block text-sm text-fg">{formatDate(p.hire_date)}</Text>
                          {tenure && <Text className="block text-xs text-muted">{tenure}</Text>}
                        </Cell>
                        <Cell className={cn(td, "text-right")}>
                          <Bag href={href} className="flex-row items-center gap-1 self-end whitespace-nowrap hover:underline">
                            <Text className="text-sm font-medium text-brand">Detay</Text>
                            <Ikon icon={ChevronRight} className="size-4 text-brand" />
                          </Bag>
                        </Cell>
                      </Row>
                    );
                  })}
                </Table>
                <Pagination path="/personel" searchParams={sp} total={total} />
              </>
            )}
          </Card>
        </>
      )}
    </Ekran>
  );
}
