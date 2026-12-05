/**
 * Merkezin Bordrolar / Puantaj listesi (eski panel bordrolar/page.tsx ve puantaj/page.tsx, merkez dalı):
 * süzgeçler (proje, firma, ay, yıl, başlık, görünürlük), dönem sırasıyla liste, indir / görüntüle / sil.
 */
import { Text, View } from "react-native";
import type { BordrolarData } from "@/lib/loaders/finans-bordrolar";
import type { PuantajData } from "@/lib/loaders/finans-puantaj";
import { MONTHS, formatDate, formatPeriod } from "@/lib/format";
import { FilterBar } from "~/components/filter-bar";
import { Pagination } from "~/components/pagination";
import { Cell, Row } from "~/components/table";
import { Badge, Card, CardHeader, EmptyState, Table, cn, td } from "~/components/ui";
import { DeleteDocButton, DownloadLink } from "./belge";

type SP = Record<string, string | string[] | undefined>;
type Merkez = Extract<BordrolarData, { view: "merkez" }> | Extract<PuantajData, { view: "merkez" }>;

const isSheet = (fileName: string) => /\.(xlsx?|csv)$/i.test(fileName);

const METIN = {
  bordro: {
    path: "/bordrolar",
    count: (n: number) => `${n} bordro`,
    empty: (filtered: boolean) => (filtered ? "Filtrelere uyan bordro yok" : "Henüz bordro yüklenmemiş"),
    hint: "“Bordro ekle” sekmesinden proje ve dönem seçip dosya yükleyebilirsiniz.",
  },
  puantaj: {
    path: "/puantaj",
    count: (n: number) => `${n} puantaj`,
    empty: (filtered: boolean) => (filtered ? "Filtrelere uyan puantaj yok" : "Henüz puantaj yüklenmemiş"),
    hint: "“Puantaj ekle” sekmesinden proje ve dönem seçip dosya yükleyebilirsiniz.",
  },
} as const;

export function DonemBelgeleri({
  kind, data, searchParams, onChanged,
}: { kind: keyof typeof METIN; data: Merkez; searchParams: SP; onChanged: () => void | Promise<void> }) {
  const m = METIN[kind];
  const { filters: { projectId, orgId, month, year, title, visibility }, projects, orgs, years, manage, rows, total, filtered } = data;
  return (
    <>
      <FilterBar
        action={m.path}
        fields={[
          { name: "proje", label: "Proje", value: projectId, all: "Tüm projeler", options: projects },
          { name: "firma", label: "Firma", value: orgId, all: "Tüm firmalar", options: orgs },
          { name: "ay", label: "Ay", value: month, all: "Tümü", options: MONTHS.map((mo, i) => ({ value: String(i + 1), label: mo })) },
          { name: "yil", label: "Yıl", value: year, all: "Tümü", options: years },
          { name: "baslik", label: "Başlık", kind: "text", value: title, placeholder: "Belge adı…" },
          { name: "durum", label: "Görünürlük", value: visibility, all: "Tümü", options: [{ value: "yayinda", label: "Yayında" }, { value: "gizli", label: "Gizli" }] },
        ]}
      />
      <Card>
        <CardHeader title={m.count(total)} description="Dönem sırasıyla, en yeni üstte" />
        {rows.length === 0 ? (
          <EmptyState title={m.empty(filtered)} description={manage ? m.hint : undefined} />
        ) : (
          <>
            <Table head={["Belge", "Proje", "Firma", "Dönem", "Yükleme tarihi", "Durum", ""]}>
              {rows.map((d) => {
                const person = "personnel" in d ? d.personnel : null;
                return (
                  <Row key={d.id}>
                    <Cell className={td}>
                      <Text className="block font-medium text-fg">{d.title}</Text>
                      <Text className="block text-xs text-muted">{person ? `${person.full_name} · ${d.file_name}` : d.file_name}</Text>
                    </Cell>
                    <Cell className={td} textClassName="text-sm text-fg">{d.projects?.name ?? ""}</Cell>
                    <Cell className={cn(td, "text-muted")} textClassName="text-sm text-muted">{d.projects?.organizations?.name ?? "—"}</Cell>
                    <Cell className={td} textClassName="text-sm text-fg">{formatPeriod(d.period_year, d.period_month)}</Cell>
                    <Cell className={td} textClassName="text-sm text-fg">{formatDate(d.created_at)}</Cell>
                    <Cell className={td}>
                      <Badge tone={d.customer_visible ? "success" : "neutral"}>{d.customer_visible ? "Yayında" : "Gizli"}</Badge>
                    </Cell>
                    <Cell className={cn(td, "whitespace-nowrap text-right")}>
                      <View className="flex flex-row items-center justify-end">
                        <DownloadLink id={d.id} title={d.title} label={isSheet(d.file_name) ? "Excel indir" : "PDF indir"} />
                        {manage && <DeleteDocButton id={d.id} title={d.title} back={m.path} className="ml-2" onDone={onChanged} />}
                      </View>
                    </Cell>
                  </Row>
                );
              })}
            </Table>
            <Pagination path={m.path} searchParams={searchParams} total={total} />
          </>
        )}
      </Card>
    </>
  );
}
