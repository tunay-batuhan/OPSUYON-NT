/**
 * İzin kayıtları ve yıllık izin bakiyeleri (eski panel src/app/(app)/izinler/page.tsx). Veri: "izinler" loader'ı
 * (açılışta bakiyeler senkronlanır; müşteride modül kapalıysa /personel/izinler'e yönlenir).
 */
import { useState } from "react";
import { router, type Href } from "expo-router";
import { Pressable, Text, TextInput, View } from "react-native";
import { Search } from "lucide-react-native";
import type { IzinlerData } from "@/lib/loaders/operasyon-izinler";
import { pageHref } from "@/lib/paging";
import { LEAVE_TYPE_LABELS, formatDate, formatNumber } from "@/lib/format";
import { LEAVE_TYPE_INFO, leaveDeducts } from "@/lib/leave-law";
import { FilterBar, yearOptions } from "~/components/filter-bar";
import { Pagination } from "~/components/pagination";
import { Cell, Row } from "~/components/table";
import { Ikon } from "~/components/icon";
import { Badge, Card, CardHeader, EmptyState, Table, btn, btnText, cn, inputCls, td, tdNum } from "~/components/ui";
import { Bag, DeleteDocButton, Ekran, useArama, useBaslik, type SP } from "~/components/operasyon/ortak";
import { LeaveDocCell } from "~/components/operasyon/izinler/evrak-hucresi";
import { LeaveBalanceEdit, LeaveDaysEdit } from "~/components/operasyon/izinler/duzelt";
import { useVeri } from "~/lib/use-veri";
import { capaya } from "~/lib/gezinme";

/** src/lib/lookups.ts isUuid ile aynı (o modül yalnız sunucuda) */
const isUuid = (v: string | undefined): v is string => Boolean(v && /^[0-9a-f-]{36}$/i.test(v));

/** Bakiye listesinde sayfa başına personel (loader'daki B_SIZE ile aynı) */
const B_SIZE = 20;

export default function Izinler() {
  useBaslik("İzin Yönetimi");
  const sp = useArama();
  const v = useVeri<IzinlerData>("izinler", sp);
  return <Ekran v={v}>{(data) => <IzinlerEkrani data={data} sp={sp} reload={() => void v.reload()} />}</Ekran>;
}

function IzinlerEkrani({ data, sp, reload }: { data: IzinlerData; sp: SP; reload: () => void }) {
  const { year, fromYear, projects, manage, records, total, balances, bTotal, keep } = data;
  const range = fromYear === year ? String(year) : `${fromYear}–${year}`;
  const projectId = data.projectId ?? undefined;
  const name = data.name ?? undefined;
  const type = data.type ?? undefined;
  const evrak = data.evrak ?? undefined;
  const bSearch = data.bSearch ?? undefined;
  const usedByRecords = data.usedByRecords;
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

      <View className="gap-6">
        <Card>
          <CardHeader
            title={`${range} izin kayıtları${data.personName ? ` — ${data.personName}` : ""}`}
            description={`${total} kayıt · kayıtlar tek satırda gösterilir${fromYear !== year ? ` · kalan izin ${year} sonu itibarıyla` : ""}`}
            action={data.personName ? <Bag href="/izinler" textClassName="text-sm font-medium text-brand">Tüm personel</Bag> : undefined}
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
                    <Row key={r.id}>
                      <Cell className={td}>
                        <Text className="text-sm font-medium text-fg">{r.personnel?.full_name}</Text>
                        <Text className="text-xs text-muted">{r.projects?.name}</Text>
                      </Cell>
                      <Cell className={td}>
                        <Badge tone={deducts ? "brand" : "neutral"}>{LEAVE_TYPE_LABELS[r.leave_type] ?? r.leave_type}</Badge>
                        {!deducts && <Text className="mt-1 text-xs text-muted">bakiyeden düşmez</Text>}
                      </Cell>
                      <Cell className={td} textClassName="text-sm text-fg">{formatDate(r.start_date)}</Cell>
                      <Cell className={td} textClassName="text-sm text-fg">{formatDate(r.end_date)}</Cell>
                      <Cell className={td} textClassName="text-sm text-fg">{formatDate(r.return_date)}</Cell>
                      <Cell className={cn(tdNum, "whitespace-nowrap font-medium")}>
                        <View className="flex flex-row items-center justify-end">
                          <Text className="text-right text-sm font-medium tabular-nums text-fg">{formatNumber(r.days)} gün</Text>
                          {manage && (
                            <View className="ml-1">
                              <LeaveDaysEdit id={r.id} days={Number(r.days)} name={r.personnel?.full_name ?? "Personel"} onSaved={reload} />
                            </View>
                          )}
                        </View>
                      </Cell>
                      <Cell
                        className={cn(tdNum, "font-semibold", left !== null && left < 0 && "text-danger")}
                        textClassName={cn("text-right text-sm font-semibold tabular-nums", left !== null && left < 0 ? "text-danger" : "text-fg")}
                      >
                        {left === null ? "—" : `${formatNumber(left)} gün`}
                      </Cell>
                      <Cell className={td}>
                        <LeaveDocCell recordId={r.id} projectId={r.project_id} documentId={r.document_id} canManage={manage} />
                      </Cell>
                      {manage && (
                        <Cell className={td}>
                          <DeleteDocButton
                            id={r.id}
                            title={`${r.personnel?.full_name ?? "Personel"} — ${LEAVE_TYPE_LABELS[r.leave_type] ?? "İzin"} (${formatDate(r.start_date)})`}
                            back="/izinler"
                            ad="leaves.deleteLeaveRecord"
                            compact
                            onDone={reload}
                            confirm={{
                              title: "İzin kaydı silinsin mi?",
                              description: `${r.personnel?.full_name ?? "Personel"} · ${LEAVE_TYPE_LABELS[r.leave_type] ?? r.leave_type} · ${formatDate(r.start_date)} – ${formatDate(r.end_date)} · ${formatNumber(r.days)} gün. ${deducts ? "Silinen günler yıllık izin bakiyesine geri eklenir. " : ""}Bağlı evrak silinmez. Bu işlem geri alınamaz.`,
                              confirmLabel: "Sil",
                            }}
                          />
                        </Cell>
                      )}
                    </Row>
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
            action={
              manage && isUuid(projectId) ? (
                <Bag href={`/projeler/${projectId}/izinler`} textClassName="text-sm font-medium text-brand">Bakiye gir</Bag>
              ) : undefined
            }
          />
          <BakiyeArama key={bSearch ?? ""} keep={keep} bSearch={bSearch} />
          {balances.length === 0 ? (
            <EmptyState title={bSearch || name || isUuid(projectId) ? "Aramaya uyan personel bakiyesi yok" : "Bu yıl için izin bakiyesi yok"} />
          ) : (
            <>
              <Table numeric={[2, 3, 4]} head={["Personel", "Proje", "Toplam hak", "Kullanılan", "Kalan", manage ? "" : null].filter((h) => h !== null)}>
                {balances.map((b) => {
                  const left = remainingFor(b.personnel_id) ?? Number(b.remaining_days);
                  const num = "text-right text-sm tabular-nums text-fg";
                  const t = data.totals[b.id];
                  return (
                    <Row key={b.id}>
                      <Cell className={cn(td, "font-medium")} textClassName="text-sm font-medium text-fg">{b.personnel?.full_name ?? ""}</Cell>
                      <Cell className={cn(td, "text-muted")} textClassName="text-sm text-muted">
                        {[...new Set((b.personnel?.personnel_assignments ?? []).filter((a) => !a.end_date).map((a) => a.projects?.name).filter(Boolean))].join(", ") || "—"}
                      </Cell>
                      <Cell className={tdNum}>
                        <Text className={cn(num, "font-medium")}>{formatNumber(t.earned)}</Text>
                        <Text className="text-right text-xs text-muted">{`${year}: ${formatNumber(t.earnedThis)} + önceki yıllar: ${formatNumber(t.earnedPrev)}`}</Text>
                      </Cell>
                      <Cell className={tdNum}>
                        <Text className={cn(num, "font-medium")}>{formatNumber(t.used)}</Text>
                        <Text className="text-right text-xs text-muted">{`${year}: ${formatNumber(t.usedThis)} · önceki yıllar: ${formatNumber(t.usedPrev)}`}</Text>
                        {b.personnel && (
                          <Bag
                            href={`/izinler?personel=${b.personnel_id}&yil1=${t.fromYear}&yil2=${year}`}
                            className="self-end"
                            textClassName="text-xs font-medium text-brand"
                          >
                            İzin kayıtları →
                          </Bag>
                        )}
                      </Cell>
                      <Cell
                        className={cn(tdNum, "font-semibold", left < 0 && "text-danger")}
                        textClassName={cn("text-right text-sm font-semibold tabular-nums", left < 0 ? "text-danger" : "text-fg")}
                      >
                        {formatNumber(left)}
                      </Cell>
                      {manage && (
                        <Cell className={cn(td, "text-right")}>
                          <View className="flex flex-row justify-end">
                            <LeaveBalanceEdit
                              id={b.id}
                              name={b.personnel?.full_name ?? "Personel"}
                              year={year}
                              entitled={Number(b.entitled_days)}
                              carried={Number(b.carried_days)}
                              used={Number(b.used_days)}
                              recorded={usedByRecords[b.personnel_id] ?? 0}
                              onSaved={reload}
                            />
                          </View>
                        </Cell>
                      )}
                    </Row>
                  );
                })}
              </Table>
              <Pagination path="/izinler" searchParams={sp} total={bTotal} size={B_SIZE} param="bsayfa" hash="bakiyeler" />
            </>
          )}
        </Card>
      </View>
    </>
  );
}

/**
 * Bakiye araması (eski: GET form, action "/izinler#bakiyeler"): adresteki diğer seçimler (`keep`) korunur, bakiye
 * sayfası (bsayfa) sıfırlanır.
 */
function BakiyeArama({ keep, bSearch }: { keep: [string, string][]; bSearch?: string }) {
  const [q, setQ] = useState(bSearch ?? "");
  const submit = () => {
    const p = new URLSearchParams();
    for (const [k, val] of keep) p.append(k, val);
    p.append("bkisi", q);
    router.push(`/izinler?${p.toString()}` as Href);
    capaya("bakiyeler"); // eski: action="/izinler#bakiyeler"
  };
  return (
    <View className="flex flex-row flex-wrap items-center gap-2 border-b border-border px-5 py-3">
      <View className="relative min-w-0 flex-1 sm:max-w-sm">
        <Ikon icon={Search} className="pointer-events-none absolute inset-y-0 left-3 z-10 my-auto size-4 text-muted" />
        <TextInput
          role="searchbox"
          aria-label="Personel ara"
          value={q}
          onChangeText={setQ}
          onSubmitEditing={submit}
          placeholder="Personel adıyla ara…"
          autoComplete="off"
          maxLength={60}
          className={cn(inputCls, "h-9 pl-9")}
        />
      </View>
      <Pressable role="button" onPress={submit} className={btn("secondary", "sm", "h-9")}>
        <Text className={btnText("secondary", "sm")}>Ara</Text>
      </Pressable>
      {bSearch && (
        <Bag
          href={pageHref("/izinler", Object.fromEntries(keep), 1)}
          onPress={() => capaya("bakiyeler")}
          className="hover:text-fg"
          textClassName="text-sm text-muted"
        >
          Aramayı temizle
        </Bag>
      )}
    </View>
  );
}
