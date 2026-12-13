import Link from "next/link";
import type { Metadata } from "next";
import { Search } from "lucide-react";
import { Badge, Card, CardHeader, EmptyState, Table, btn, cn, inputCls, td, tdNum } from "@/components/ui";
import { NavForm } from "@/components/nav-progress";
import { FilterBar, yearOptions } from "@/components/filter-bar";
import { Pagination } from "@/components/pagination";
import { LeaveDocCell } from "@/components/forms/leave-forms";
import { LeaveBalanceEdit, LeaveDaysEdit } from "@/components/leave-edit";
import { DeleteDocButton } from "@/components/delete-doc-button";
import { isUuid } from "@/lib/lookups";
import { pageHref } from "@/lib/paging";
import { LEAVE_TYPE_LABELS, formatDate, formatNumber } from "@/lib/format";
import { LEAVE_TYPE_INFO, leaveDeducts } from "@/lib/leave-law";
import { deleteLeaveRecord } from "@/app/actions/leaves";
import { B_SIZE, loadIzinler } from "@/lib/loaders/operasyon-izinler";
import { toSearchParams } from "@/lib/loaders/types";

export const metadata: Metadata = { title: "İzin Yönetimi" };

/** Kayıtlı izinler (tek satır, kalan süre, evrak) ve yıllık izin bakiyeleri. Yeni izin: "İzin evrakı ekle" sekmesi. */
export default async function LeavesAllPage({ searchParams }: PageProps<"/izinler">) {
  const sp = await searchParams;
  const data = await loadIzinler({ params: [], searchParams: toSearchParams(sp) });
  const { year, fromYear, projects, manage, records, total, balances, bTotal, keep } = data;
  const range = fromYear === year ? String(year) : `${fromYear}–${year}`;
  const projectId = data.projectId ?? undefined;
  const name = data.name ?? undefined;
  const type = data.type ?? undefined;
  const evrak = data.evrak ?? undefined;
  const bSearch = data.bSearch ?? undefined;
  const usedByRecords = new Map(Object.entries(data.usedByRecords));
  const remainingFor = (personnelId: string) => data.remaining[personnelId] ?? null;

  return (
    <>
      <FilterBar
        action="/izinler"
        fields={[
          { name: "proje", label: "Proje", value: projectId, all: "Tüm projeler", options: projects },
          { name: "ad", label: "Ad Soyad", kind: "text", value: name, placeholder: "Personel adı…" },
          { name: "yil1", label: "Yıldan", value: String(fromYear), options: yearOptions(12) },
          { name: "yil2", label: "Yıla", value: String(year), options: yearOptions(12) },
          { name: "tur", label: "İzin türü", value: type, all: "Tümü", options: LEAVE_TYPE_INFO.map((t) => ({ value: t.code, label: t.label })) },
          { name: "evrak", label: "Evrak", value: evrak, all: "Tümü", options: [{ value: "var", label: "Evrakı var" }, { value: "yok", label: "Evrakı yok" }] },
        ]}
      />

      <div className="space-y-6">
        <Card>
          <CardHeader
            title={`${range} izin kayıtları${data.personName ? ` — ${data.personName}` : ""}`}
            description={`${total} kayıt · kayıtlar tek satırda gösterilir${fromYear !== year ? ` · kalan izin ${year} sonu itibarıyla` : ""}`}
            action={data.personName ? <Link href="/izinler" className="text-sm font-medium text-brand">Tüm personel</Link> : undefined}
          />
          {records.length === 0 ? (
            <EmptyState
              title={name || type || evrak || isUuid(projectId) ? "Filtrelere uyan izin kaydı yok" : fromYear !== year ? "Bu yıllarda izin kaydı yok" : "Bu yıl için izin kaydı yok"}
              description={manage ? "“İzin evrakı ekle” sekmesinden izin ve imzalı evrakı birlikte kaydedebilirsiniz." : undefined}
            />
          ) : (
            <>
              <Table numeric={[5, 6]} head={["Personel", "Kategori", "Başlangıç", "Son tarih", "İşe dönüş", "Süre", "Kalan izin", "Evrak", manage ? "" : null].filter((h) => h !== null)}>
                {records.map((r) => {
                  const left = remainingFor(r.personnel_id);
                  const deducts = leaveDeducts(r.leave_type);
                  return (
                    <tr key={r.id}>
                      <td className={td}>
                        <p className="font-medium">{r.personnel?.full_name}</p>
                        <p className="text-xs text-muted">{r.projects?.name}</p>
                      </td>
                      <td className={td}>
                        <Badge tone={deducts ? "brand" : "neutral"}>{LEAVE_TYPE_LABELS[r.leave_type] ?? r.leave_type}</Badge>
                        {!deducts && <p className="mt-1 text-xs text-muted">bakiyeden düşmez</p>}
                      </td>
                      <td className={td}>{formatDate(r.start_date)}</td>
                      <td className={td}>{formatDate(r.end_date)}</td>
                      <td className={td}>{formatDate(r.return_date)}</td>
                      <td className={cn(tdNum, "whitespace-nowrap font-medium")}>
                        {formatNumber(r.days)} gün
                        {manage && <span className="ml-1 align-middle"><LeaveDaysEdit id={r.id} days={Number(r.days)} name={r.personnel?.full_name ?? "Personel"} /></span>}
                      </td>
                      <td className={cn(tdNum, "font-semibold", left !== null && left < 0 && "text-danger")}>{left === null ? "—" : `${formatNumber(left)} gün`}</td>
                      <td className={td}><LeaveDocCell recordId={r.id} projectId={r.project_id} documentId={r.document_id} canManage={manage} /></td>
                      {manage && (
                        <td className={td}>
                          <DeleteDocButton
                            id={r.id}
                            title={`${r.personnel?.full_name ?? "Personel"} — ${LEAVE_TYPE_LABELS[r.leave_type] ?? "İzin"} (${formatDate(r.start_date)})`}
                            back="/izinler"
                            action={deleteLeaveRecord}
                            compact
                            confirm={{
                              title: "İzin kaydı silinsin mi?",
                              description: `${r.personnel?.full_name ?? "Personel"} · ${LEAVE_TYPE_LABELS[r.leave_type] ?? r.leave_type} · ${formatDate(r.start_date)} – ${formatDate(r.end_date)} · ${formatNumber(r.days)} gün. ${deducts ? "Silinen günler yıllık izin bakiyesine geri eklenir. " : ""}Bağlı evrak silinmez. Bu işlem geri alınamaz.`,
                              confirmLabel: "Sil",
                            }}
                          />
                        </td>
                      )}
                    </tr>
                  );
                })}
              </Table>
              <Pagination path="/izinler" searchParams={sp} total={total} />
            </>
          )}
        </Card>

        <Card id="bakiyeler" className="scroll-mt-4">
          <CardHeader
            title={`${year} yıllık izin bakiyeleri`}
            description={`${bTotal} personel · toplam hak = işe girişten bu yana hak edilen, kullanılan = tüm yıllarda kullanılan yıllık izin, kalan = toplam hak − kullanılan. Yıllık izin kaydedilince bakiye yoksa yasal hakla açılır${manage ? "; her satırdaki “Düzelt” ile kalan izni elle değiştirebilirsiniz" : ""}.`}
            action={manage && isUuid(projectId) ? <Link href={`/projeler/${projectId}/izinler`} className="text-sm font-medium text-brand">Bakiye gir</Link> : undefined}
          />
          <NavForm action="/izinler#bakiyeler" className="flex flex-wrap items-center gap-2 border-b border-border px-5 py-3">
            {keep.map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
            <label className="relative min-w-0 flex-1 sm:max-w-sm">
              <span className="sr-only">Personel ara</span>
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
              <input
                key={bSearch ?? ""}
                name="bkisi"
                type="search"
                defaultValue={bSearch ?? ""}
                placeholder="Personel adıyla ara…"
                autoComplete="off"
                maxLength={60}
                className={cn(inputCls, "h-9 pl-9")}
              />
            </label>
            <button className={btn("secondary", "sm", "h-9")}>Ara</button>
            {bSearch && (
              <Link href={pageHref("/izinler", Object.fromEntries(keep), 1, "bakiyeler")} className="text-sm text-muted hover:text-fg">
                Aramayı temizle
              </Link>
            )}
          </NavForm>
          {balances.length === 0 ? (
            <EmptyState title={bSearch || name || isUuid(projectId) ? "Aramaya uyan personel bakiyesi yok" : "Bu yıl için izin bakiyesi yok"} />
          ) : (
            <>
              <Table numeric={[2, 3, 4]} head={["Personel", "Proje", "Toplam hak", "Kullanılan", "Kalan", manage ? "" : null].filter((h) => h !== null)}>
                {balances.map((b) => {
                  const left = remainingFor(b.personnel_id) ?? Number(b.remaining_days);
                  const t = data.totals[b.id];
                  return (
                    <tr key={b.id}>
                      <td className={cn(td, "font-medium")}>{b.personnel?.full_name}</td>
                      <td className={cn(td, "text-muted")}>{[...new Set((b.personnel?.personnel_assignments ?? []).filter((a) => !a.end_date).map((a) => a.projects?.name).filter(Boolean))].join(", ") || "—"}</td>
                      <td className={tdNum}>
                        <span className="font-medium">{formatNumber(t.earned)}</span>
                        <p className="whitespace-nowrap text-xs font-normal text-muted">{year}: {formatNumber(t.earnedThis)} + önceki yıllar: {formatNumber(t.earnedPrev)}</p>
                      </td>
                      <td className={tdNum}>
                        <span className="font-medium">{formatNumber(t.used)}</span>
                        <p className="whitespace-nowrap text-xs font-normal text-muted">{year}: {formatNumber(t.usedThis)} · önceki yıllar: {formatNumber(t.usedPrev)}</p>
                        {b.personnel && (
                          <Link
                            href={`/izinler?personel=${b.personnel_id}&yil1=${t.fromYear}&yil2=${year}`}
                            className="text-xs font-medium text-brand hover:underline"
                          >
                            İzin kayıtları →
                          </Link>
                        )}
                      </td>
                      <td className={cn(tdNum, "font-semibold", left < 0 && "text-danger")}>{formatNumber(left)}</td>
                      {manage && (
                        <td className={cn(td, "text-right")}>
                          <LeaveBalanceEdit
                            id={b.id}
                            name={b.personnel?.full_name ?? "Personel"}
                            year={year}
                            entitled={Number(b.entitled_days)}
                            carried={Number(b.carried_days)}
                            used={Number(b.used_days)}
                            recorded={usedByRecords.get(b.personnel_id) ?? 0}
                          />
                        </td>
                      )}
                    </tr>
                  );
                })}
              </Table>
              <Pagination path="/izinler" searchParams={sp} total={bTotal} size={B_SIZE} param="bsayfa" hash="bakiyeler" />
            </>
          )}
        </Card>
      </div>
    </>
  );
}
