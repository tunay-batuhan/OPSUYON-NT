import Link from "next/link";
import type { Metadata } from "next";
import { ArrowDown, ArrowLeft, ArrowUp, FileDown, ReceiptText, Scale, Wallet } from "lucide-react";
import { Badge, Card, CardHeader, EmptyState, Stat, Table, btn, cn, td, tdNum } from "@/components/ui";
import { DownloadLink } from "@/components/doc-ui";
import { FilterBar } from "@/components/filter-bar";
import { Pagination } from "@/components/pagination";
import { DeleteDocButton } from "@/components/delete-doc-button";
import { deleteFirmLedgerEntry } from "@/app/actions/firm-ledger";
import { formatDate, formatMoney } from "@/lib/format";
import { LEDGER_KIND_LABELS } from "@/lib/schemas-ledger";
import { loadCariHesap, type FirmLedgerData } from "@/lib/loaders/finans";
import { toSearchParams } from "@/lib/loaders/types";
import { LedgerFileActions } from "./ledger-file";

export const metadata: Metadata = { title: "Cari Hesap" };

const PATH = "/cari-hesap";

type Sp = Record<string, string | string[] | undefined>;

/** Bakiye: pozitif → firma borçlu, negatif → fazla tahsilat (firma alacaklı). */
const balanceHint = (b: number) => (b > 0 ? "Firma borçlu" : b < 0 ? "Firma alacaklı" : "Hesap kapalı");
const balanceTone = (b: number) => (b > 0 ? "text-danger" : b < 0 ? "text-success" : "");

/**
 * Cari Hesap (firma bazlı): bakiye = tüm faturalar − tüm tahsilatlar.
 *  - Merkez: firma başına özet; firma seçilince o firmanın hareketleri (tür, tarih aralığı, sayfalı; finans yöneticisi silebilir).
 *  - Müşteri: kendi firmasının toplamları ve hareketleri (salt okunur).
 *  - Hareketin dosyası (fatura PDF'i / görseli, dekont) varsa Görüntüle / İndir; finans yöneticisi dosya ekler, değiştirir, kaldırır.
 *  - Tarih başlığı sıralamayı çevirir (?sira=eski); "Rapor al" seçili firma / dönem / türle ekstre PDF'i üretir.
 */
export default async function LedgerAllPage({ searchParams }: PageProps<"/cari-hesap">) {
  const sp = await searchParams;
  const data = await loadCariHesap({ params: [], searchParams: toSearchParams(sp) });

  if (data.view === "bagsiz") return <Card><EmptyState title="Hesabınız bir firmaya bağlı değil" /></Card>;
  if (data.view === "firma") return <FirmLedger data={data} sp={sp} />;

  const { manage, firmField, balances, totals } = data;

  return (
    <>
      <FilterBar action={PATH} fields={[firmField]} />
      {balances.length > 0 && (
        <div className="mb-6 grid gap-4 sm:grid-cols-3">
          <Stat label="Toplam fatura" value={formatMoney(totals.inv)} hint={`${balances.length} firma`} icon={ReceiptText} tone="blue" />
          <Stat label="Toplam tahsilat" value={formatMoney(totals.col)} icon={Wallet} tone="emerald" />
          <Stat label="Genel bakiye" value={formatMoney(totals.bal)} hint={balanceHint(totals.bal)} icon={Scale} tone={totals.bal > 0 ? "rose" : "teal"} />
        </div>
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
              <tr key={b.organization_id}>
                <td className={td}>
                  <Link href={`${PATH}?firma=${b.organization_id}`} className="font-medium hover:text-brand">{b.name}</Link>
                  <span className="block text-xs text-muted">Son hareket: {formatDate(b.last_entry_date)}</span>
                </td>
                <td className={tdNum}>{b.entry_count}</td>
                <td className={tdNum}>{formatMoney(b.total_invoiced)}</td>
                <td className={tdNum}>{formatMoney(b.total_collected)}</td>
                <td className={cn(tdNum, "font-semibold", balanceTone(Number(b.balance)))}>
                  {formatMoney(b.balance)}
                  <span className="block text-xs font-normal text-muted">{balanceHint(Number(b.balance))}</span>
                </td>
              </tr>
            ))}
            <tr className="bg-surface-2/60 font-semibold">
              <td className={td}>Toplam</td>
              <td className={tdNum}>{totals.entries}</td>
              <td className={tdNum}>{formatMoney(totals.inv)}</td>
              <td className={tdNum}>{formatMoney(totals.col)}</td>
              <td className={cn(tdNum, balanceTone(totals.bal))}>{formatMoney(totals.bal)}</td>
            </tr>
          </Table>
        )}
      </Card>
    </>
  );
}

/** Tek firmanın cari hesabı: üç toplam + hareketler (tür, tarih aralığı, 10'ar kayıt, yürüyen bakiye). */
function FirmLedger({ data, sp }: { data: FirmLedgerData; sp: Sp }) {
  const {
    orgId, manage, withFirm, name, inv, col, bal, entryCount, fields, oldFirst, filtered, sortHref, clearHref, reportHref, reportViewHref, rows, total,
  } = data;
  const SortIcon = oldFirst ? ArrowUp : ArrowDown;

  return (
    <>
      <FilterBar action={PATH} fields={fields}>
        {oldFirst && <input type="hidden" name="sira" value="eski" />}
        {filtered && (
          <Link href={clearHref} className="h-9 content-center text-sm text-muted hover:text-fg">Süzgeçleri temizle</Link>
        )}
      </FilterBar>
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Stat label="Toplam fatura" value={formatMoney(inv)} hint={`${entryCount} hareket`} icon={ReceiptText} tone="blue" />
        <Stat label="Toplam tahsilat" value={formatMoney(col)} icon={Wallet} tone="emerald" />
        <Stat label="Bakiye" value={formatMoney(bal)} hint={`${balanceHint(bal)} · faturalar − tahsilatlar`} icon={Scale} tone={bal > 0 ? "rose" : "teal"} />
      </div>
      <Card>
        <CardHeader
          title={withFirm ? `${name} — hareketler` : "Cari hareketler"}
          description={`${total} kayıt · ${oldFirst ? "en eski üstte" : "en yeni üstte"} (sıralamak için Tarih başlığına tıklayın) · Bakiye sütunu o hareketten sonraki bakiyedir`}
          action={
            <span className="flex flex-wrap items-center gap-2">
              {withFirm && (
                <Link href={PATH} className="mr-2 inline-flex items-center gap-1 text-sm font-medium text-brand">
                  <ArrowLeft className="size-4" aria-hidden /> Tüm firmalar
                </Link>
              )}
              <a href={reportViewHref} target="_blank" rel="noopener noreferrer" className={btn("secondary", "sm")}>Görüntüle</a>
              <a href={reportHref} className={btn("primary", "sm")} title="Seçili firma, tarih aralığı ve türle cari ekstre (PDF)">
                <FileDown className="size-4" aria-hidden /> Rapor al
              </a>
            </span>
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
                <Link
                  key="tarih"
                  href={sortHref}
                  className="inline-flex items-center gap-1 uppercase hover:text-fg"
                  title={oldFirst ? "En yeni üstte sırala" : "En eski üstte sırala"}
                  aria-label={`Tarih — ${oldFirst ? "en eskiden yeniye sıralı; en yeni üstte sırala" : "en yeniden eskiye sıralı; en eski üstte sırala"}`}
                >
                  Tarih <SortIcon className="size-3.5 text-brand" aria-hidden />
                </Link>,
                "Saat", "Tür", "Açıklama", "Tutar", "Bakiye", "Dosya", ...(manage ? [""] : []),
              ]}
            >
              {rows.map((r) => {
                const rowLabel = `${LEDGER_KIND_LABELS[r.kind]} ${formatDate(r.entry_date)} · ${formatMoney(r.amount)}`;
                return (
                  <tr key={r.id}>
                    <td className={cn(td, "whitespace-nowrap")}>{formatDate(r.entry_date)}</td>
                    <td className={cn(td, "tabular-nums")}>{r.entry_time.slice(0, 5)}</td>
                    <td className={td}><Badge tone={r.kind === "fatura" ? "brand" : "success"}>{LEDGER_KIND_LABELS[r.kind]}</Badge></td>
                    <td className={cn(td, "text-muted [overflow-wrap:anywhere]")}>{r.description ?? "—"}</td>
                    <td className={cn(tdNum, "font-medium", r.kind === "tahsilat" && "text-success")}>
                      {r.kind === "tahsilat" ? "−" : ""}{formatMoney(r.amount)}
                    </td>
                    <td className={cn(tdNum, "font-semibold", balanceTone(Number(r.running_balance)))}>{formatMoney(r.running_balance)}</td>
                    <td className={cn(td, "text-right")}>
                      <span className="inline-flex flex-wrap items-center justify-end gap-2 xl:flex-nowrap">
                        {r.file_name ? (
                          <DownloadLink
                            id={r.id}
                            base="/api/ledger/files"
                            label="İndir"
                            title={`${r.kind === "fatura" ? "Fatura" : "Dekont"} · ${formatDate(r.entry_date)} · ${r.file_name}`}
                          />
                        ) : (
                          !manage && <span className="text-muted">—</span>
                        )}
                        {manage && (
                          <LedgerFileActions id={r.id} organizationId={orgId} hasFile={Boolean(r.file_name)} label={rowLabel} kindLabel={r.kind === "fatura" ? "Fatura" : "Dekont"} />
                        )}
                      </span>
                    </td>
                    {manage && (
                      <td className={cn(td, "text-right")}>
                        <DeleteDocButton
                          id={r.id}
                          title={`${LEDGER_KIND_LABELS[r.kind]} ${formatDate(r.entry_date)}`}
                          back={PATH}
                          action={deleteFirmLedgerEntry}
                          confirm={{
                            title: `${LEDGER_KIND_LABELS[r.kind]} kaydı silinsin mi?`,
                            description: `Kayıt${r.file_name ? " ve ekli dosyası" : ""} kalıcı olarak silinir; ${name} bakiyesi buna göre değişir. Bu işlem geri alınamaz.`,
                            items: [
                              `${formatDate(r.entry_date)} ${r.entry_time.slice(0, 5)} · ${formatMoney(r.amount)}${r.description ? ` · ${r.description}` : ""}`,
                              ...(r.file_name ? [`Dosya: ${r.file_name}`] : []),
                            ],
                          }}
                        />
                      </td>
                    )}
                  </tr>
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
