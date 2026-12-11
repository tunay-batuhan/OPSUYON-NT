import { ChevronDown } from "lucide-react";
import { Card, CardHeader, EmptyState, PageHeader, Table, cn, td } from "@/components/ui";
import { FilterBar } from "@/components/filter-bar";
import { DownloadLink, PdfIcon } from "@/components/doc-ui";
import { DeleteDocButton } from "@/components/delete-doc-button";
import { Pagination } from "@/components/pagination";
import { formatDate, formatNumber } from "@/lib/format";
import type { PersonnelDocsData } from "@/lib/loaders/personel-belgeler";

/*
 * Personel listesi + personele ait PDF belgeler görünümü: @/components/personnel-docs (PersonnelDocs) ile aynı çıktı;
 * veri src/lib/loaders/personel-belgeler.ts'ten gelir.
 *  mode "flat":   örn. Savunmalar — satırda PDF indir ikonu
 *  mode "expand": Yıllık İzinler / Kıyafet / Savunma — personel adına tıklayınca altında PDF'ler açılır
 */
export function PersonnelDocsView({
  data, title, description, path, searchParams, mode, headless = false,
}: {
  data: PersonnelDocsData;
  title: string;
  description: string;
  path: string;
  searchParams: Record<string, string | string[] | undefined>;
  mode: "flat" | "expand";
  /** Başlığı sayfanın layout.tsx dosyası çiziyor (sekmeli bölüm): bileşen başlık çizmez. */
  headless?: boolean;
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
                <tr key={p.id}>
                  <td className={cn(td, "font-medium")}>{p.full_name}</td>
                  <td className={td}>{p.title ?? "—"}</td>
                  <td className={td}>{p.line}</td>
                  <td className={cn(td, "text-muted")}>{own.length ? own.map((d) => d.title).join(", ") : "Belge yüklenmemiş"}</td>
                  <td className={cn(td, "whitespace-nowrap text-right")}>{own.map((d) => (
                    <span key={d.id} className="inline-flex items-center">
                      <PdfIcon id={d.id} title={d.title} />
                      {canDelete && <DeleteDocButton id={d.id} title={d.title} back={path} compact />}
                    </span>
                  ))}</td>
                </tr>
              );
            })}
          </Table>
        ) : (
          <div className="divide-y divide-border">
            {shown.map((p) => {
              const own = p.docs;
              const n = p.leave;
              return (
                <details key={p.id} className="group">
                  <summary className="grid cursor-pointer list-none grid-cols-[1fr_auto] items-center gap-3 px-5 py-3.5 hover:bg-surface-2 sm:grid-cols-[minmax(0,1.4fr)_repeat(4,minmax(0,1fr))_auto]">
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{p.full_name}</span>
                      <span className="block truncate text-xs text-muted">{[p.title, p.line].filter(Boolean).join(" · ")}</span>
                    </span>
                    {leave && (
                      <>
                        <Stat label="İşe giriş" value={formatDate(p.hire_date)} />
                        <Stat label="Hak edilen" value={n ? `${formatNumber(n.total)} gün` : "—"} />
                        <Stat label="Kullanılan" value={n ? `${formatNumber(n.used)} gün` : "—"} />
                        <Stat label="Kalan" value={n ? `${formatNumber(n.left)} gün` : "—"} strong danger={Boolean(n && n.left < 0)} />
                      </>
                    )}
                    {!leave && <span className="hidden text-sm text-muted sm:col-span-4 sm:block">{own.length} belge</span>}
                    <ChevronDown className="size-4 text-muted transition-transform group-open:rotate-180" aria-hidden />
                  </summary>
                  <div className="border-t border-border bg-surface-2/40 px-5 py-3">
                    {leave && (
                      <dl className="mb-2 grid grid-cols-2 gap-2 text-sm sm:hidden">
                        <div><dt className="text-xs text-muted">İşe giriş</dt><dd>{formatDate(p.hire_date)}</dd></div>
                        <div><dt className="text-xs text-muted">Hak edilen</dt><dd>{n ? `${formatNumber(n.total)} gün` : "—"}</dd></div>
                        <div><dt className="text-xs text-muted">Kullanılan</dt><dd>{n ? `${formatNumber(n.used)} gün` : "—"}</dd></div>
                        <div><dt className="text-xs text-muted">Kalan</dt><dd className="font-semibold">{n ? `${formatNumber(n.left)} gün` : "—"}</dd></div>
                      </dl>
                    )}
                    {own.length === 0 ? (
                      <p className="py-2 text-sm text-muted">Bu personel için yüklenmiş belge yok.</p>
                    ) : (
                      <ul className="divide-y divide-border">
                        {own.map((d) => (
                          <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                            <span>
                              <span className="font-medium">{d.title}</span>
                              <span className="ml-2 text-xs text-muted">{d.file_name} · {formatDate(d.created_at)}</span>
                            </span>
                            <span className="flex items-center gap-2">
                              <DownloadLink id={d.id} title={d.title} />
                              {canDelete && <DeleteDocButton id={d.id} title={d.title} back={path} />}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </details>
              );
            })}
          </div>
        )}
        <Pagination path={path} searchParams={searchParams} total={total} />
      </Card>
    </>
  );
}

function Stat({ label, value, strong, danger }: { label: string; value: string; strong?: boolean; danger?: boolean }) {
  return (
    <span className="hidden sm:block">
      <span className="block text-[11px] uppercase tracking-wide text-muted">{label}</span>
      <span className={cn("block text-sm tabular-nums", strong && "font-semibold", danger && "text-danger")}>{value}</span>
    </span>
  );
}
