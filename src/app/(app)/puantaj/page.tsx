import type { Metadata } from "next";
import { Badge, Card, CardHeader, EmptyState, Table, cn, td } from "@/components/ui";
import { FilterBar } from "@/components/filter-bar";
import { DownloadLink } from "@/components/doc-ui";
import { DeleteDocButton } from "@/components/delete-doc-button";
import { Pagination } from "@/components/pagination";
import { ServiceDocuments } from "@/components/service-documents";
import { MONTHS, formatDate, formatPeriod } from "@/lib/format";
import { loadPuantaj } from "@/lib/loaders/finans";
import { toSearchParams } from "@/lib/loaders/types";

export const metadata: Metadata = { title: "Puantaj" };

const isSheet = (fileName: string) => /\.(xlsx?|csv)$/i.test(fileName);

export default async function TimesheetsAllPage({ searchParams }: PageProps<"/puantaj">) {
  const sp = await searchParams;
  // müşteri görünümünde belgeleri ServiceDocuments kendisi çeker (loader belge sorgusunu atlar)
  const data = await loadPuantaj({ params: [], searchParams: toSearchParams(sp) }, { belgeler: false });
  if (data.view === "musteri") {
    return (
      <ServiceDocuments
        category="puantaj"
        title="Puantaj"
        description=""
        headless
        path="/puantaj"
        searchParams={sp}
        filters={{ hat: true, period: true }}
        preview
        emptyText="Seçtiğiniz hizmet ve dönem için puantaj yüklenmemiş."
      />
    );
  }

  // Merkez: tüm projelerin puantaj dosyaları
  const { filters: { projectId, orgId, month, year, title, visibility }, projects, orgs, years, manage, rows, total, filtered } = data;

  return (
    <>
      <FilterBar
        action="/puantaj"
        fields={[
          { name: "proje", label: "Proje", value: projectId, all: "Tüm projeler", options: projects },
          { name: "firma", label: "Firma", value: orgId, all: "Tüm firmalar", options: orgs },
          { name: "ay", label: "Ay", value: month, all: "Tümü", options: MONTHS.map((m, i) => ({ value: String(i + 1), label: m })) },
          { name: "yil", label: "Yıl", value: year, all: "Tümü", options: years },
          { name: "baslik", label: "Başlık", kind: "text", value: title, placeholder: "Belge adı…" },
          { name: "durum", label: "Görünürlük", value: visibility, all: "Tümü", options: [{ value: "yayinda", label: "Yayında" }, { value: "gizli", label: "Gizli" }] },
        ]}
      />
      <Card>
        <CardHeader title={`${total} puantaj`} description="Dönem sırasıyla, en yeni üstte" />
        {rows.length === 0 ? (
          <EmptyState
            title={filtered ? "Filtrelere uyan puantaj yok" : "Henüz puantaj yüklenmemiş"}
            description={manage ? "“Puantaj ekle” sekmesinden proje ve dönem seçip dosya yükleyebilirsiniz." : undefined}
          />
        ) : (
          <>
            <Table head={["Belge", "Proje", "Firma", "Dönem", "Yükleme tarihi", "Durum", ""]}>
              {rows.map((d) => (
                <tr key={d.id}>
                  <td className={td}>
                    <p className="font-medium">{d.title}</p>
                    <p className="text-xs text-muted">{d.file_name}</p>
                  </td>
                  <td className={td}>{d.projects?.name}</td>
                  <td className={cn(td, "text-muted")}>{d.projects?.organizations?.name ?? "—"}</td>
                  <td className={td}>{formatPeriod(d.period_year, d.period_month)}</td>
                  <td className={td}>{formatDate(d.created_at)}</td>
                  <td className={td}><Badge tone={d.customer_visible ? "success" : "neutral"}>{d.customer_visible ? "Yayında" : "Gizli"}</Badge></td>
                  <td className={cn(td, "whitespace-nowrap text-right")}>
                    <DownloadLink id={d.id} title={d.title} label={isSheet(d.file_name) ? "Excel indir" : "PDF indir"} />
                    {manage && <DeleteDocButton id={d.id} title={d.title} back="/puantaj" className="ml-2" />}
                  </td>
                </tr>
              ))}
            </Table>
            <Pagination path="/puantaj" searchParams={sp} total={total} />
          </>
        )}
      </Card>
    </>
  );
}
