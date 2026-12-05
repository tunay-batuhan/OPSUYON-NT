import type { Metadata } from "next";
import { Badge, Card, CardHeader, EmptyState, Table, cn, td } from "@/components/ui";
import { FilterBar } from "@/components/filter-bar";
import { DownloadLink } from "@/components/doc-ui";
import { DeleteDocButton } from "@/components/delete-doc-button";
import { Pagination } from "@/components/pagination";
import { ServiceDocuments } from "@/components/service-documents";
import { MONTHS, formatDate, formatPeriod } from "@/lib/format";
import { loadBordrolar } from "@/lib/loaders/finans";
import { toSearchParams } from "@/lib/loaders/types";

export const metadata: Metadata = { title: "Bordrolar" };

const isSheet = (fileName: string) => /\.(xlsx?|csv)$/i.test(fileName);

export default async function PayrollPage({ searchParams }: PageProps<"/bordrolar">) {
  const sp = await searchParams;
  // müşteri görünümünde belgeleri ServiceDocuments kendisi çeker (loader belge sorgusunu atlar)
  const data = await loadBordrolar({ params: [], searchParams: toSearchParams(sp) }, { belgeler: false });
  if (data.view === "musteri") {
    return (
      <ServiceDocuments
        category="bordro"
        title="Bordrolar"
        description=""
        headless
        path="/bordrolar"
        searchParams={sp}
        filters={{ hat: true, period: true }}
        preview
        emptyText="Seçtiğiniz hizmet ve dönem için bordro yüklenmemiş."
      />
    );
  }

  // Merkez: tüm projelerin bordroları; ekleme "Bordro ekle" sekmesinde, silme satırda
  const { filters: { projectId, orgId, month, year, title, visibility }, projects, orgs, years, manage, rows, total, filtered } = data;

  return (
    <>
      <FilterBar
        action="/bordrolar"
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
        <CardHeader title={`${total} bordro`} description="Dönem sırasıyla, en yeni üstte" />
        {rows.length === 0 ? (
          <EmptyState
            title={filtered ? "Filtrelere uyan bordro yok" : "Henüz bordro yüklenmemiş"}
            description={manage ? "“Bordro ekle” sekmesinden proje ve dönem seçip dosya yükleyebilirsiniz." : undefined}
          />
        ) : (
          <>
            <Table head={["Belge", "Proje", "Firma", "Dönem", "Yükleme tarihi", "Durum", ""]}>
              {rows.map((d) => (
                <tr key={d.id}>
                  <td className={td}>
                    <p className="font-medium">{d.title}</p>
                    <p className="text-xs text-muted">{d.personnel ? `${d.personnel.full_name} · ${d.file_name}` : d.file_name}</p>
                  </td>
                  <td className={td}>{d.projects?.name}</td>
                  <td className={cn(td, "text-muted")}>{d.projects?.organizations?.name ?? "—"}</td>
                  <td className={td}>{formatPeriod(d.period_year, d.period_month)}</td>
                  <td className={td}>{formatDate(d.created_at)}</td>
                  <td className={td}><Badge tone={d.customer_visible ? "success" : "neutral"}>{d.customer_visible ? "Yayında" : "Gizli"}</Badge></td>
                  <td className={cn(td, "whitespace-nowrap text-right")}>
                    <DownloadLink id={d.id} title={d.title} label={isSheet(d.file_name) ? "Excel indir" : "PDF indir"} />
                    {manage && <DeleteDocButton id={d.id} title={d.title} back="/bordrolar" className="ml-2" />}
                  </td>
                </tr>
              ))}
            </Table>
            <Pagination path="/bordrolar" searchParams={sp} total={total} />
          </>
        )}
      </Card>
    </>
  );
}
