/**
 * Personel dosyası ekranları (eski panel src/components/personnel-file.tsx → PersonnelFileList / PersonnelFileDetail;
 * Eğitimler). Veri: src/lib/loaders/personel-dosya.ts. Liste: Hizmet + Ad soyad filtresi, 10'ar kişi;
 * detay: personelin belgeleri (PDF indir + Görüntüle).
 */
import { Fragment, type ReactNode } from "react";
import { Text, View } from "react-native";
import { ChevronLeft, ChevronRight } from "lucide-react-native";
import type { FileLeaf, PersonnelFileDetailData, PersonnelFileListData } from "@/lib/loaders/personel-dosya";
import { formatDate } from "@/lib/format";
import { FilterBar } from "~/components/filter-bar";
import { Pagination } from "~/components/pagination";
import { Cell, Row } from "~/components/table";
import { Ikon } from "~/components/icon";
import { Card, CardHeader, EmptyState, PageHeader, Table, cn, td, tdNum } from "~/components/ui";
import { Bag, DeleteDocButton, DownloadLink, type SP } from "~/components/operasyon/ortak";

/* Liste: Hizmet + Ad soyad filtresi, aktif personel, 10'ar kayıt */
export function PersonnelFileListView({
  data, searchParams, headless = false, actions,
}: { data: PersonnelFileListData; searchParams: SP; actions?: ReactNode; headless?: boolean }) {
  const { screen, fields, total, hat, ad, expected, countHead, rows } = data;
  const { path } = screen;
  return (
    <>
      {!headless && <PageHeader title={screen.title} description={screen.description} actions={actions} />}
      <FilterBar action={path} fields={fields} />
      <Card>
        <CardHeader title={`${total} personel`} description={screen.mode === "checklist" ? "Evrakları görmek için personele tıklayın." : "Eğitimleri görmek için personele tıklayın."} />
        {rows.length === 0 ? (
          <EmptyState title="Personel bulunamadı" description={ad ? "Aramanıza uyan personel yok." : hat ? "Seçtiğiniz hizmette aktif personel yok." : "Aktif personel yok."} />
        ) : (
          <>
            <Table head={["Ad soyad", "Görev", "Hizmet", "Proje", countHead, ""]} numeric={[4]}>
              {rows.map((p) => {
                const { href, n } = p;
                return (
                  <Row key={p.id} className="hover:bg-surface-2/60">
                    <Cell className={cn(td, "font-medium")}>
                      <Bag href={href} className="self-start hover:text-brand" textClassName="text-sm font-medium text-fg">{p.full_name}</Bag>
                    </Cell>
                    <Cell className={td} textClassName="text-sm text-fg">{p.title ?? "—"}</Cell>
                    <Cell className={td} textClassName="text-sm text-fg">{p.line ?? "—"}</Cell>
                    <Cell className={td} textClassName="text-sm text-fg">{p.projectName ?? "—"}</Cell>
                    {screen.mode === "checklist" ? (
                      <Cell
                        className={cn(tdNum, "whitespace-nowrap")}
                        textClassName={cn("text-right text-sm tabular-nums", expected > 0 && n >= expected ? "font-semibold text-success" : n === 0 ? "text-muted" : "text-fg")}
                      >
                        {expected > 0 ? `${n} / ${expected}` : "—"}
                      </Cell>
                    ) : (
                      <Cell className={tdNum} textClassName={cn("text-right text-sm tabular-nums", n === 0 ? "text-muted" : "text-fg")}>{String(n)}</Cell>
                    )}
                    <Cell className={cn(td, "text-right")}>
                      <Bag href={href} className="inline-flex flex-row items-center justify-end gap-1 whitespace-nowrap hover:underline">
                        <Text className="text-sm font-medium text-brand">Detay</Text>
                        <Ikon icon={ChevronRight} className="size-4 text-brand" />
                      </Bag>
                    </Cell>
                  </Row>
                );
              })}
            </Table>
            <Pagination path={path} searchParams={searchParams} total={total} />
          </>
        )}
      </Card>
    </>
  );
}

/* Detay: seçilen personelin evrakları / eğitimleri (PDF indir + Görüntüle) */
export function PersonnelFileDetailView({
  data, actions, onChanged,
}: {
  data: PersonnelFileDetailData;
  actions?: ReactNode;
  /** belge silindikten sonra ekranın verisini yeniler */
  onChanged?: () => void;
}) {
  const { screen, listHref, person, sub } = data;
  const islem = (d: { id: string; title: string }) => (
    <View className="flex flex-row items-center justify-end gap-2">
      <DownloadLink id={d.id} title={d.title} />
      {data.canDelete && <DeleteDocButton id={d.id} title={d.title} back={data.path} onDone={onChanged} />}
    </View>
  );

  let body: ReactNode = null;
  if (data.mode === "list" && screen.mode === "list") {
    const { list } = data;
    const item = screen.itemLabel.toLocaleLowerCase("tr");
    body = (
      <Card>
        <CardHeader title={screen.title} description={`${list.length} ${item} belgesi · PDF indirebilir veya Görüntüle ile altta açabilirsiniz.`} />
        {list.length === 0 ? (
          <EmptyState title="Kayıt yok" description={`Bu personel için yüklenmiş ${item} belgesi yok.`} />
        ) : (
          <Table head={["Personel adı", screen.itemLabel, "Yükleme tarihi", ""]}>
            {list.map((d) => (
              <Row key={d.id}>
                <Cell className={cn(td, "font-medium")} textClassName="text-sm font-medium text-fg">{person.full_name}</Cell>
                <Cell className={td}>
                  <Text className="text-sm font-medium text-fg">{d.title}</Text>
                  <Text className="text-xs text-muted">{d.file_name}</Text>
                </Cell>
                <Cell className={td} textClassName="text-sm text-fg">{formatDate(d.created_at)}</Cell>
                <Cell className={cn(td, "whitespace-nowrap text-right")}>{islem(d)}</Cell>
              </Row>
            ))}
          </Table>
        )}
      </Card>
    );
  } else if (data.mode === "checklist") {
    const { done, required, allowedCount, blocks } = data;
    const leafRows = (s: FileLeaf) => {
      const list = s.docs;
      if (list.length === 0) {
        return (
          <Row key={s.no} className="bg-danger-soft/60">
            <Cell className={cn(td, "w-14 border-l-4 border-danger text-muted")} textClassName="text-sm text-muted">{s.no}</Cell>
            <Cell className={cn(td, "font-medium")} textClassName="text-sm font-medium text-fg">{s.label}</Cell>
            <Cell className={td} textClassName="text-sm text-fg">{person.full_name}</Cell>
            <Cell className={cn(td, "font-medium text-danger")} textClassName="text-sm font-medium text-danger">Yüklenmemiş</Cell>
            <Cell className={td} />
          </Row>
        );
      }
      return list.map((d, i) => (
        <Row key={d.id} className="bg-success-soft/60">
          <Cell className={cn(td, "w-14 border-l-4 border-success text-muted")} textClassName="text-sm text-muted">{i === 0 ? s.no : ""}</Cell>
          <Cell className={cn(td, "font-medium")} textClassName="text-sm font-medium text-fg">{i === 0 ? s.label : ""}</Cell>
          <Cell className={td} textClassName="text-sm text-fg">{person.full_name}</Cell>
          <Cell className={td}>
            <Text className="text-sm font-medium text-fg">{d.title}</Text>
            <Text className="text-xs text-muted">{`${d.file_name} · ${formatDate(d.created_at)}`}</Text>
          </Cell>
          <Cell className={cn(td, "whitespace-nowrap text-right")}>{islem(d)}</Cell>
        </Row>
      ));
    };
    body = (
      <Card>
        <CardHeader title={screen.title} description={`${done} / ${required} evrak türü yüklü · yeşil satır yüklenmiş, kırmızı satır eksik evraktır · PDF indirebilir veya Görüntüle ile altta açabilirsiniz.`} />
        {allowedCount === 0 ? (
          <EmptyState title="Görüntülenecek evrak türü yok" description="Hesabınızın özlük evraklarını görme yetkisi yok." />
        ) : (
          <Table head={["Sıra", "Evrak türü", "Personel adı", "Evrakın adı", ""]}>
            {blocks.map((b) =>
              b.kind === "group" ? (
                <Fragment key={b.no}>
                  <Row className="bg-surface-2/60">
                    <Cell className={cn(td, "w-14 font-semibold text-muted")} textClassName="text-sm font-semibold text-muted">{b.no}</Cell>
                    <Cell colSpan={4} className={cn(td, "font-semibold")} textClassName="text-sm font-semibold text-fg">{b.label}</Cell>
                  </Row>
                  {b.leaves.map(leafRows)}
                </Fragment>
              ) : (
                <Fragment key={b.leaf.no}>{leafRows(b.leaf)}</Fragment>
              ),
            )}
          </Table>
        )}
      </Card>
    );
  }

  return (
    <>
      <PageHeader
        eyebrow={
          <Bag href={listHref} className="inline-flex flex-row items-center gap-1 self-start hover:text-fg">
            <Ikon icon={ChevronLeft} className="size-4 text-muted" />
            <Text className="text-sm text-muted">{screen.title}</Text>
          </Bag>
        }
        title={person.full_name}
        description={sub || undefined}
        actions={actions}
      />
      {body}
    </>
  );
}
