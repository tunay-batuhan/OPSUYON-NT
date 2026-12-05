/**
 * Cari Hesap (eski panel cari-hesap/page.tsx), firma bazlı: bakiye = tüm faturalar − tüm tahsilatlar.
 *  - Merkez: firma başına özet; firma seçilince o firmanın hareketleri (tür, tarih aralığı, sayfalı; finans yöneticisi silebilir).
 *  - Müşteri: kendi firmasının toplamları ve hareketleri (salt okunur).
 *  - Hareketin dosyası varsa Görüntüle / İndir; finans yöneticisi dosya ekler, değiştirir, kaldırır.
 *  - Tarih başlığı sıralamayı çevirir (?sira=eski); "Rapor al" seçili firma / dönem / türle ekstre PDF'i üretir.
 * Veri: "cari-hesap" loader'ı.
 */
import { useEffect } from "react";
import { Platform, Text, View } from "react-native";
import { ArrowDown, ArrowLeft, ArrowUp, FileDown, ReceiptText, Scale, Wallet } from "lucide-react-native";
import { formatDate, formatMoney } from "@/lib/format";
import type { CariHesapData, FirmLedgerData } from "@/lib/loaders/finans-cari";
import { LEDGER_KIND_LABELS } from "@/lib/schemas-ledger";
import { DisLink } from "~/components/dis-link";
import { FilterBar } from "~/components/filter-bar";
import { useFilterForm } from "~/components/filter-form";
import { DeleteDocButton, DownloadLink } from "~/components/finans/belge";
import { LedgerFileActions } from "~/components/finans/cari-dosya";
import { TeklifBag, TeklifEkran, useTeklifArama, type SP } from "~/components/finans/teklif-ortak";
import { Ikon } from "~/components/icon";
import { Pagination } from "~/components/pagination";
import { Cell, Row } from "~/components/table";
import { Badge, Card, CardHeader, EmptyState, Stat, Table, btn, btnText, cn, td, tdNum } from "~/components/ui";
import { useVeri } from "~/lib/use-veri";
import { useBaslik } from "~/components/merkez/ortak";
import { UstMetin } from "~/components/ust-metin";

const web = Platform.OS === "web";
const PATH = "/cari-hesap";

/** Bakiye: pozitif → firma borçlu, negatif → fazla tahsilat (firma alacaklı). */
const balanceHint = (b: number) => (b > 0 ? "Firma borçlu" : b < 0 ? "Firma alacaklı" : "Hesap kapalı");
const balanceTone = (b: number) => (b > 0 ? "text-danger" : b < 0 ? "text-success" : "");

const statGrid = cn("mb-6 gap-4", web && "grid sm:grid-cols-3");

export default function CariHesap() {
  useBaslik("Cari Hesap");
  const sp = useTeklifArama();
  const v = useVeri<CariHesapData>("cari-hesap", sp);
  return (
    <TeklifEkran v={v}>
      {(data) =>
        data.view === "bagsiz" ? (
          <Card>
            <EmptyState title="Hesabınız bir firmaya bağlı değil" />
          </Card>
        ) : data.view === "firma" ? (
          <FirmLedger data={data} sp={sp} onChanged={v.reload} />
        ) : (
          <Ozet data={data} />
        )
      }
    </TeklifEkran>
  );
}

function Ozet({ data }: { data: Extract<CariHesapData, { view: "ozet" }> }) {
  const { manage, firmField, balances, totals } = data;
  return (
    <>
      <FilterBar action={PATH} fields={[firmField]} />
      {balances.length > 0 && (
        <View className={statGrid}>
          <Stat label="Toplam fatura" value={formatMoney(totals.inv)} hint={`${balances.length} firma`} icon={ReceiptText} tone="blue" />
          <Stat label="Toplam tahsilat" value={formatMoney(totals.col)} icon={Wallet} tone="emerald" />
          <Stat label="Genel bakiye" value={formatMoney(totals.bal)} hint={balanceHint(totals.bal)} icon={Scale} tone={totals.bal > 0 ? "rose" : "teal"} />
        </View>
      )}
      <Card>
        <CardHeader title="Firma bazında cari" description="Bakiye = tüm faturalar − tüm tahsilatlar. Hareketleri görmek için firmaya tıklayın." />
        {balances.length === 0 ? (
          <EmptyState
            title="Henüz cari hareket yok"
            description={manage ? "“Fatura girişi” ve “Tahsilat girişi” sekmelerinden kayıt ekleyin." : "Fatura veya tahsilat girildiğinde burada görünür."}
          />
        ) : (
          <Table numeric={[1, 2, 3, 4]} head={["Firma", "Hareket", "Toplam fatura", "Toplam tahsilat", "Bakiye"]}>
            {balances.map((b) => (
              <Row key={b.organization_id}>
                <Cell className={td}>
                  <TeklifBag href={`${PATH}?firma=${b.organization_id}`} className="self-start font-medium hover:text-brand" textClassName="font-medium text-fg hover:text-brand">
                    {b.name}
                  </TeklifBag>
                  <Text className="block text-xs text-muted">Son hareket: {formatDate(b.last_entry_date)}</Text>
                </Cell>
                <Cell className={tdNum} textClassName="text-right text-sm tabular-nums text-fg">{b.entry_count}</Cell>
                <Cell className={tdNum} textClassName="text-right text-sm tabular-nums text-fg">{formatMoney(b.total_invoiced)}</Cell>
                <Cell className={tdNum} textClassName="text-right text-sm tabular-nums text-fg">{formatMoney(b.total_collected)}</Cell>
                <Cell className={cn(tdNum, "font-semibold", balanceTone(Number(b.balance)))}>
                  <Text className={cn("text-right text-sm font-semibold tabular-nums text-fg", balanceTone(Number(b.balance)))}>{formatMoney(b.balance)}</Text>
                  <Text className="block text-right text-xs font-normal text-muted">{balanceHint(Number(b.balance))}</Text>
                </Cell>
              </Row>
            ))}
            <Row className="bg-surface-2/60 font-semibold">
              <Cell className={td} textClassName="text-sm font-semibold text-fg">Toplam</Cell>
              <Cell className={tdNum} textClassName="text-right text-sm font-semibold tabular-nums text-fg">{totals.entries}</Cell>
              <Cell className={tdNum} textClassName="text-right text-sm font-semibold tabular-nums text-fg">{formatMoney(totals.inv)}</Cell>
              <Cell className={tdNum} textClassName="text-right text-sm font-semibold tabular-nums text-fg">{formatMoney(totals.col)}</Cell>
              <Cell className={cn(tdNum, balanceTone(totals.bal))} textClassName={cn("text-right text-sm font-semibold tabular-nums text-fg", balanceTone(totals.bal))}>
                {formatMoney(totals.bal)}
              </Cell>
            </Row>
          </Table>
        )}
      </Card>
    </>
  );
}

/** Süzgeç formuna gizli alan (eski: <input type="hidden" name value>). */
function GizliAlan({ name, value }: { name: string; value: string }) {
  const form = useFilterForm();
  useEffect(() => form?.set(name, value), [form, name, value]);
  return null;
}

/** Tek firmanın cari hesabı: üç toplam + hareketler (tür, tarih aralığı, 10'ar kayıt, yürüyen bakiye). */
function FirmLedger({ data, sp, onChanged }: { data: FirmLedgerData; sp: SP; onChanged: () => void | Promise<void> }) {
  const {
    orgId, manage, withFirm, name, inv, col, bal, entryCount, fields, oldFirst, filtered, sortHref, clearHref, reportHref, reportViewHref, rows, total,
  } = data;
  const SortIcon = oldFirst ? ArrowUp : ArrowDown;

  return (
    <>
      <FilterBar action={PATH} fields={fields}>
        {oldFirst && <GizliAlan name="sira" value="eski" />}
        {filtered && (
          <TeklifBag href={clearHref} className="h-9 content-center justify-center text-sm text-muted hover:text-fg" textClassName="text-sm text-muted hover:text-fg">
            Süzgeçleri temizle
          </TeklifBag>
        )}
      </FilterBar>
      <View className={statGrid}>
        <Stat label="Toplam fatura" value={formatMoney(inv)} hint={`${entryCount} hareket`} icon={ReceiptText} tone="blue" />
        <Stat label="Toplam tahsilat" value={formatMoney(col)} icon={Wallet} tone="emerald" />
        <Stat label="Bakiye" value={formatMoney(bal)} hint={`${balanceHint(bal)} · faturalar − tahsilatlar`} icon={Scale} tone={bal > 0 ? "rose" : "teal"} />
      </View>
      <Card>
        <CardHeader
          title={withFirm ? `${name} — hareketler` : "Cari hareketler"}
          description={`${total} kayıt · ${oldFirst ? "en eski üstte" : "en yeni üstte"} (sıralamak için Tarih başlığına tıklayın) · Bakiye sütunu o hareketten sonraki bakiyedir`}
          action={
            <View className="flex flex-row flex-wrap items-center gap-2">
              {withFirm && (
                <TeklifBag href={PATH} className="mr-2 inline-flex flex-row items-center gap-1 text-sm font-medium text-brand">
                  <Ikon icon={ArrowLeft} className="size-4 text-brand" />
                  <Text className="text-sm font-medium text-brand">Tüm firmalar</Text>
                </TeklifBag>
              )}
              <DisLink href={reportViewHref} target="_blank" rel="noopener noreferrer" className={btn("secondary", "sm")} textClassName={btnText("secondary", "sm")}>
                Görüntüle
              </DisLink>
              <DisLink href={reportHref} className={btn("primary", "sm")} title="Seçili firma, tarih aralığı ve türle cari ekstre (PDF)">
                <Ikon icon={FileDown} className="size-4 text-brand-fg" />
                <Text className={btnText("primary", "sm")}>Rapor al</Text>
              </DisLink>
            </View>
          }
        />
        {rows.length === 0 ? (
          <EmptyState
            title={filtered ? "Süzgeçlere uyan hareket yok" : "Henüz cari hareket yok"}
            description={!filtered && manage ? "“Fatura girişi” ve “Tahsilat girişi” sekmelerinden kayıt ekleyin." : undefined}
          />
        ) : (
          <>
            <Table
              numeric={[4, 5]}
              head={[
                <TeklifBag
                  key="tarih"
                  href={sortHref}
                  className="inline-flex flex-row items-center gap-1 uppercase hover:text-fg"
                  aria-label={`Tarih — ${oldFirst ? "en eskiden yeniye sıralı; en yeni üstte sırala" : "en yeniden eskiye sıralı; en eski üstte sırala"}`}
                >
                  <UstMetin className="text-xs font-medium uppercase tracking-wide text-muted hover:text-fg">Tarih</UstMetin>
                  <Ikon icon={SortIcon} className="size-3.5 text-brand" />
                </TeklifBag>,
                "Saat", "Tür", "Açıklama", "Tutar", "Bakiye", "Dosya", ...(manage ? [""] : []),
              ]}
            >
              {rows.map((r) => {
                const kindLabel = LEDGER_KIND_LABELS[r.kind];
                const rowLabel = `${kindLabel} ${formatDate(r.entry_date)} · ${formatMoney(r.amount)}`;
                const fileKind = r.kind === "fatura" ? "Fatura" : "Dekont";
                return (
                  <Row key={r.id}>
                    <Cell className={cn(td, "whitespace-nowrap")} textClassName="text-sm text-fg">{formatDate(r.entry_date)}</Cell>
                    <Cell className={cn(td, "tabular-nums")} textClassName="text-sm tabular-nums text-fg">{r.entry_time.slice(0, 5)}</Cell>
                    <Cell className={td}>
                      <Badge tone={r.kind === "fatura" ? "brand" : "success"}>{kindLabel}</Badge>
                    </Cell>
                    <Cell className={cn(td, "text-muted [overflow-wrap:anywhere]")} textClassName="text-sm text-muted">{r.description ?? "—"}</Cell>
                    <Cell
                      className={cn(tdNum, "font-medium", r.kind === "tahsilat" && "text-success")}
                      textClassName={cn("text-right text-sm font-medium tabular-nums", r.kind === "tahsilat" ? "text-success" : "text-fg")}
                    >
                      {`${r.kind === "tahsilat" ? "−" : ""}${formatMoney(r.amount)}`}
                    </Cell>
                    <Cell
                      className={cn(tdNum, "font-semibold", balanceTone(Number(r.running_balance)))}
                      textClassName={cn("text-right text-sm font-semibold tabular-nums text-fg", balanceTone(Number(r.running_balance)))}
                    >
                      {formatMoney(r.running_balance)}
                    </Cell>
                    <Cell className={cn(td, "text-right")}>
                      <View className="inline-flex flex-row flex-wrap items-center justify-end gap-2 xl:flex-nowrap">
                        {r.file_name ? (
                          <DownloadLink id={r.id} base="/api/ledger/files" label="İndir" title={`${fileKind} · ${formatDate(r.entry_date)} · ${r.file_name}`} />
                        ) : (
                          !manage && <Text className="text-sm text-muted">—</Text>
                        )}
                        {manage && (
                          <LedgerFileActions id={r.id} organizationId={orgId} hasFile={Boolean(r.file_name)} label={rowLabel} kindLabel={fileKind} onChanged={onChanged} />
                        )}
                      </View>
                    </Cell>
                    {manage && (
                      <Cell className={cn(td, "text-right")}>
                        <DeleteDocButton
                          id={r.id}
                          title={`${kindLabel} ${formatDate(r.entry_date)}`}
                          back={PATH}
                          action="firm-ledger.deleteFirmLedgerEntry"
                          onDone={onChanged}
                          confirm={{
                            title: `${kindLabel} kaydı silinsin mi?`,
                            description: `Kayıt${r.file_name ? " ve ekli dosyası" : ""} kalıcı olarak silinir; ${name} bakiyesi buna göre değişir. Bu işlem geri alınamaz.`,
                            items: [
                              `${formatDate(r.entry_date)} ${r.entry_time.slice(0, 5)} · ${formatMoney(r.amount)}${r.description ? ` · ${r.description}` : ""}`,
                              ...(r.file_name ? [`Dosya: ${r.file_name}`] : []),
                            ],
                          }}
                        />
                      </Cell>
                    )}
                  </Row>
                );
              })}
            </Table>
            <Pagination path={PATH} searchParams={sp} total={total} />
          </>
        )}
      </Card>
    </>
  );
}
