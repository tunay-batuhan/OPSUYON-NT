/**
 * Personel listesi + personele ait PDF belgeler (eski panel src/components/personnel-docs.tsx → PersonnelDocs;
 * Savunmalar ve İhtarlar). Veri: src/lib/loaders/personel-belgeler.ts (loadPersonnelDocs).
 *  mode "flat":   satırda PDF indir ikonu
 *  mode "expand": personel adına tıklayınca altında PDF'ler açılır (eski: <details>)
 */
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { ChevronDown } from "lucide-react-native";
import type { PersonnelDocsData } from "@/lib/loaders/personel-belgeler";
import { formatDate, formatNumber } from "@/lib/format";
import { FilterBar } from "~/components/filter-bar";
import { Pagination } from "~/components/pagination";
import { Cell, Row } from "~/components/table";
import { Ikon } from "~/components/icon";
import { Card, CardHeader, EmptyState, PageHeader, Table, cn, td } from "~/components/ui";
import { DeleteDocButton, DownloadLink, PdfIcon, type SP } from "~/components/operasyon/ortak";
import { UstMetin } from "~/components/ust-metin";

type Person = PersonnelDocsData["people"][number];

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
          <Table head={["Personel", "Görev", "Hizmet", "Belge", ""]}>
            {shown.map((p) => {
              const own = p.docs;
              return (
                <Row key={p.id}>
                  <Cell className={cn(td, "font-medium")} textClassName="text-sm font-medium text-fg">{p.full_name}</Cell>
                  <Cell className={td} textClassName="text-sm text-fg">{p.title ?? "—"}</Cell>
                  <Cell className={td} textClassName="text-sm text-fg">{p.line}</Cell>
                  <Cell className={cn(td, "text-muted")} textClassName="text-sm text-muted">{own.length ? own.map((d) => d.title).join(", ") : "Belge yüklenmemiş"}</Cell>
                  <Cell className={cn(td, "whitespace-nowrap text-right")}>
                    <View className="flex flex-row flex-wrap justify-end">{own.map((d) => (
                      <View key={d.id} className="flex flex-row items-center">
                        <PdfIcon id={d.id} title={d.title} />
                        {canDelete && <DeleteDocButton id={d.id} title={d.title} back={path} onDone={onChanged} compact />}
                      </View>
                    ))}</View>
                  </Cell>
                </Row>
              );
            })}
          </Table>
        ) : (
          <View className="divide-y divide-border">
            {shown.map((p) => <Kisi key={p.id} p={p} leave={leave} sil={canDelete ? { path, onChanged } : undefined} />)}
          </View>
        )}
        <Pagination path={path} searchParams={searchParams} total={total} />
      </Card>
    </>
  );
}

/** Açılır kişi satırı (eski: <details><summary>). */
function Kisi({ p, leave, sil }: { p: Person; leave: boolean; sil?: { path: string; onChanged?: () => void } }) {
  const [open, setOpen] = useState(false);
  const own = p.docs;
  const n = p.leave;
  return (
    <View className="border-b border-border last:border-b-0">
      <Pressable
        role="button"
        aria-expanded={open}
        onPress={() => setOpen((o) => !o)}
        className="flex cursor-pointer flex-row items-center gap-3 px-5 py-3.5 hover:bg-surface-2"
      >
        <View className="min-w-0 flex-[1.4]">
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
        {!leave && <Text className="hidden flex-[4] text-sm text-muted sm:flex">{own.length} belge</Text>}
        <Ikon icon={ChevronDown} className={cn("size-4 text-muted transition-transform", open && "rotate-180")} />
      </Pressable>
      {open && (
        <View className="border-t border-border bg-surface-2/40 px-5 py-3">
          {leave && (
            <View className="mb-2 flex flex-row flex-wrap gap-2 sm:hidden">
              <Mini label="İşe giriş" value={formatDate(p.hire_date)} />
              <Mini label="Hak edilen" value={n ? `${formatNumber(n.total)} gün` : "—"} />
              <Mini label="Kullanılan" value={n ? `${formatNumber(n.used)} gün` : "—"} />
              <Mini label="Kalan" value={n ? `${formatNumber(n.left)} gün` : "—"} strong />
            </View>
          )}
          {own.length === 0 ? (
            <Text className="py-2 text-sm text-muted">Bu personel için yüklenmiş belge yok.</Text>
          ) : (
            <View className="divide-y divide-border">
              {own.map((d) => (
                <View key={d.id} className="flex flex-row flex-wrap items-center justify-between gap-3 py-2.5">
                  <Text className="shrink text-sm text-fg">
                    <Text className="text-sm font-medium text-fg">{d.title}</Text>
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
    <View className="hidden flex-1 sm:flex">
      <UstMetin className="block text-[11px] uppercase tracking-wide text-muted">{label}</UstMetin>
      <Text className={cn("block text-sm tabular-nums text-fg", strong && "font-semibold", danger && "text-danger")}>{value}</Text>
    </View>
  );
}

function Mini({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <View className="w-[48%]">
      <Text className="text-xs text-muted">{label}</Text>
      <Text className={cn("text-sm text-fg", strong && "font-semibold")}>{value}</Text>
    </View>
  );
}
