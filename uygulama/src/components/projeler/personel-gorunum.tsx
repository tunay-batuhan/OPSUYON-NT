/**
 * Personel bölümü görünümleri (eski panel src/app/(app)/personel/_gorunum/{dosya,belgeler}.tsx; aynı çıktı):
 *  - PersonnelFileListView / PersonnelFileDetailView: Özlük Evrakları listesi ve kişi detayı (veri: personel-dosya loader'ı)
 *  - PersonnelDocsView: Yıllık İzinler / Kıyafet ve Ekipman (veri: personel-belgeler loader'ı)
 */
import { Fragment, useState, type ReactNode } from "react";
import { Platform, Pressable, Text, View } from "react-native";
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react-native";
import type { FileLeaf, PersonnelFileDetailData, PersonnelFileListData } from "@/lib/loaders/personel-dosya";
import type { PersonnelDocsData } from "@/lib/loaders/personel-belgeler";
import { formatDate, formatNumber } from "@/lib/format";
import { FilterBar } from "~/components/filter-bar";
import { Ikon } from "~/components/icon";
import { Pagination } from "~/components/pagination";
import { Cell, HeaderCell, Row, Table as TableRoot, TableBody, TableHead } from "~/components/table";
import { Card, CardHeader, EmptyState, PageHeader, Table, cn, td, tdNum } from "~/components/ui";
import { DownloadLink, PdfIcon } from "./belge-ui";
import { DeleteDocButton } from "~/components/operasyon/ortak";
import { Bag, type SP } from "./ortak";
import { UstMetin } from "~/components/ust-metin";

const web = Platform.OS === "web";

/* ------------------------------------------------------------------ */
/* Özlük Evrakları: liste                                              */
/* ------------------------------------------------------------------ */
export function PersonnelFileListView({
  data, searchParams, headless = false, actions,
}: { data: PersonnelFileListData; searchParams: SP; headless?: boolean; actions?: ReactNode }) {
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
                const full = expected > 0 && n >= expected;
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
                        className={cn(tdNum, "whitespace-nowrap", full && "font-semibold text-success", n === 0 && "text-muted")}
                        textClassName={cn("text-right text-sm tabular-nums", full ? "font-semibold text-success" : n === 0 ? "text-muted" : "text-fg")}
                      >
                        {expected > 0 ? `${n} / ${expected}` : "—"}
                      </Cell>
                    ) : (
                      <Cell className={cn(tdNum, n === 0 && "text-muted")} textClassName={cn("text-right text-sm tabular-nums", n === 0 ? "text-muted" : "text-fg")}>{n}</Cell>
                    )}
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
            <Pagination path={path} searchParams={searchParams} total={total} />
          </>
        )}
      </Card>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Özlük Evrakları: kişi detayı                                        */
/* ------------------------------------------------------------------ */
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
    body = (
      <Card>
        <CardHeader title={screen.title} description={`${list.length} ${screen.itemLabel.toLocaleLowerCase("tr")} belgesi · PDF indirebilir veya Görüntüle ile altta açabilirsiniz.`} />
        {list.length === 0 ? (
          <EmptyState title="Kayıt yok" description={`Bu personel için yüklenmiş ${screen.itemLabel.toLocaleLowerCase("tr")} belgesi yok.`} />
        ) : (
          <Table head={["Personel adı", screen.itemLabel, "Yükleme tarihi", ""]}>
            {list.map((d) => (
              <Row key={d.id}>
                <Cell className={cn(td, "font-medium")} textClassName="text-sm font-medium text-fg">{person.full_name}</Cell>
                <Cell className={td}>
                  <Text className="block text-sm font-medium text-fg">{d.title}</Text>
                  <Text className="block text-xs text-muted">{d.file_name}</Text>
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
            <Cell className={td}><Text> </Text></Cell>
          </Row>
        );
      }
      return list.map((d, i) => (
        <Row key={d.id} className="bg-success-soft/60">
          <Cell className={cn(td, "w-14 border-l-4 border-success text-muted")} textClassName="text-sm text-muted">{i === 0 ? s.no : ""}</Cell>
          <Cell className={cn(td, "font-medium")} textClassName="text-sm font-medium text-fg">{i === 0 ? s.label : ""}</Cell>
          <Cell className={td} textClassName="text-sm text-fg">{person.full_name}</Cell>
          <Cell className={td}>
            <Text className="block text-sm font-medium text-fg">{d.title}</Text>
            <Text className="block text-xs text-muted">{d.file_name} · {formatDate(d.created_at)}</Text>
          </Cell>
          <Cell className={cn(td, "whitespace-nowrap text-right")}>{islem(d)}</Cell>
        </Row>
      ));
    };
    const rows = blocks.map((b) => {
      if (b.kind === "group") {
        return (
          <Fragment key={b.no}>
            <Row className="bg-surface-2/60">
              <Cell className={cn(td, "w-14 font-semibold text-muted")} textClassName="text-sm font-semibold text-muted">{b.no}</Cell>
              <Cell colSpan={4} className={cn(td, "font-semibold")} textClassName="text-sm font-semibold text-fg">{b.label}</Cell>
            </Row>
            {b.leaves.map(leafRows)}
          </Fragment>
        );
      }
      return <Fragment key={b.leaf.no}>{leafRows(b.leaf)}</Fragment>;
    });
    body = (
      <Card>
        <CardHeader title={screen.title} description={`${done} / ${required} evrak türü yüklü · yeşil satır yüklenmiş, kırmızı satır eksik evraktır · PDF indirebilir veya Görüntüle ile altta açabilirsiniz.`} />
        {allowedCount === 0 ? (
          <EmptyState title="Görüntülenecek evrak türü yok" description="Hesabınızın özlük evraklarını görme yetkisi yok." />
        ) : (
          <Table head={["Sıra", "Evrak türü", "Personel adı", "Evrakın adı", ""]}>{rows}</Table>
        )}
      </Card>
    );
  }

  return (
    <>
      <PageHeader
        eyebrow={
          <Bag href={listHref} className="flex-row items-center gap-1 self-start hover:text-fg">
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

/* ------------------------------------------------------------------ */
/* Yıllık İzinler / Kıyafet ve Ekipman                                 */
/* ------------------------------------------------------------------ */
export function PersonnelDocsView({
  data, title, description, path, searchParams, mode, headless = false, onChanged,
}: {
  data: PersonnelDocsData;
  title: string;
  description: string;
  path: string;
  searchParams: SP;
  mode: "flat" | "expand";
  headless?: boolean;
  /** belge silindikten sonra ekranın verisini yeniler */
  onChanged?: () => void;
}) {
  const { fields, total, ad, leave, canDelete, people: shown } = data;

  return (
    <>
      {!headless && <PageHeader title={title} description={description} />}
      <FilterBar action={path} fields={fields} />

      <Card>
        <CardHeader title={`${total} personel`} description={mode === "expand" ? "Belgeleri görmek için personel adına tıklayın." : undefined} />
        {total === 0 ? (
          <EmptyState title="Personel bulunamadı" description={ad ? "Aramanıza uyan personel yok." : "Seçtiğiniz hizmet için aktif personel yok."} />
        ) : mode === "flat" ? (
          <TableRoot className="w-full text-left text-sm">
            <TableHead>
              <Row className="border-b border-border bg-surface-2/60">
                {["Personel", "Görev", "Hizmet", "Belge", ""].map((h, i) => (
                  <HeaderCell key={i} className="whitespace-nowrap px-5 py-3" textClassName="text-xs font-medium uppercase tracking-wide text-muted">{h}</HeaderCell>
                ))}
              </Row>
            </TableHead>
            <TableBody className="divide-y divide-border">
              {shown.map((p) => (
                <Row key={p.id}>
                  <Cell className={cn(td, "font-medium")} textClassName="text-sm font-medium text-fg">{p.full_name}</Cell>
                  <Cell className={td} textClassName="text-sm text-fg">{p.title ?? "—"}</Cell>
                  <Cell className={td} textClassName="text-sm text-fg">{p.line}</Cell>
                  <Cell className={cn(td, "text-muted")} textClassName="text-sm text-muted">{p.docs.length ? p.docs.map((d) => d.title).join(", ") : "Belge yüklenmemiş"}</Cell>
                  <Cell className={cn(td, "whitespace-nowrap text-right")}>
                    <View className="flex-row justify-end">{p.docs.map((d) => (
                      <View key={d.id} className="flex-row items-center">
                        <PdfIcon id={d.id} title={d.title} />
                        {canDelete && <DeleteDocButton id={d.id} title={d.title} back={path} onDone={onChanged} compact />}
                      </View>
                    ))}</View>
                  </Cell>
                </Row>
              ))}
            </TableBody>
          </TableRoot>
        ) : (
          <View className="divide-y divide-border">
            {shown.map((p) => (
              <KisiSatiri key={p.id} p={p} leave={leave} sil={canDelete ? { path, onChanged } : undefined} />
            ))}
          </View>
        )}
        <Pagination path={path} searchParams={searchParams} total={total} />
      </Card>
    </>
  );
}

type Kisi = PersonnelDocsData["people"][number];

/** Açılır/kapanır kişi satırı (eski: <details>/<summary>, role=group). */
function KisiSatiri({ p, leave, sil }: { p: Kisi; leave: boolean; sil?: { path: string; onChanged?: () => void } }) {
  const [open, setOpen] = useState(false);
  const own = p.docs;
  const n = p.leave;
  return (
    <View role="group" className="group">
      <Pressable
        aria-expanded={open}
        onPress={() => setOpen((o) => !o)}
        className={cn(
          "cursor-pointer items-center gap-3 px-5 py-3.5 hover:bg-surface-2",
          web ? "grid grid-cols-[1fr_auto] sm:grid-cols-[minmax(0,1.4fr)_repeat(4,minmax(0,1fr))_auto]" : "flex-row",
        )}
      >
        <View className="min-w-0 shrink">
          <Text numberOfLines={1} className="block truncate text-sm font-medium text-fg">{p.full_name}</Text>
          <Text numberOfLines={1} className="block truncate text-xs text-muted">{[p.title, p.line].filter(Boolean).join(" · ")}</Text>
        </View>
        {leave && (
          <>
            <Stat label="İşe giriş" value={formatDate(p.hire_date)} />
            <Stat label="Hak edilen" value={n ? `${formatNumber(n.total)} gün` : "—"} />
            <Stat label="Kullanılan" value={n ? `${formatNumber(n.used)} gün` : "—"} />
            <Stat label="Kalan" value={n ? `${formatNumber(n.left)} gün` : "—"} strong danger={Boolean(n && n.left < 0)} />
          </>
        )}
        {!leave && <Text className="hidden text-sm text-muted sm:col-span-4 sm:flex">{own.length} belge</Text>}
        <Ikon icon={ChevronDown} className={cn("size-4 text-muted transition-transform", open && "rotate-180")} />
      </Pressable>
      {open && (
        <View className="border-t border-border bg-surface-2/40 px-5 py-3">
          {leave && (
            <View className={cn("mb-2 gap-2 sm:hidden", web ? "grid grid-cols-2" : "flex-row flex-wrap")}>
              <View><Text className="text-xs text-muted">İşe giriş</Text><Text className="text-sm text-fg">{formatDate(p.hire_date)}</Text></View>
              <View><Text className="text-xs text-muted">Hak edilen</Text><Text className="text-sm text-fg">{n ? `${formatNumber(n.total)} gün` : "—"}</Text></View>
              <View><Text className="text-xs text-muted">Kullanılan</Text><Text className="text-sm text-fg">{n ? `${formatNumber(n.used)} gün` : "—"}</Text></View>
              <View><Text className="text-xs text-muted">Kalan</Text><Text className="text-sm font-semibold text-fg">{n ? `${formatNumber(n.left)} gün` : "—"}</Text></View>
            </View>
          )}
          {own.length === 0 ? (
            <Text className="py-2 text-sm text-muted">Bu personel için yüklenmiş belge yok.</Text>
          ) : (
            <View role="list" className="divide-y divide-border">
              {own.map((d) => (
                <View role="listitem" key={d.id} className="flex flex-row flex-wrap items-center justify-between gap-3 py-2.5">
                  <Text className="text-sm text-fg">
                    <Text className="font-medium">{d.title}</Text>
                    <Text className="ml-2 text-xs text-muted">{`  ${d.file_name} · ${formatDate(d.created_at)}`}</Text>
                  </Text>
                  <View className="flex flex-row items-center gap-2">
                    <DownloadLink id={d.id} title={d.title} />
                    {sil && <DeleteDocButton id={d.id} title={d.title} back={sil.path} onDone={sil.onChanged} />}
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>
      )}
    </View>
  );
}

function Stat({ label, value, strong, danger }: { label: string; value: string; strong?: boolean; danger?: boolean }) {
  return (
    <View className="hidden sm:flex">
      <UstMetin className="block text-[11px] uppercase tracking-wide text-muted">{label}</UstMetin>
      <Text className={cn("block text-sm tabular-nums", strong && "font-semibold", danger ? "text-danger" : "text-fg")}>{value}</Text>
    </View>
  );
}
