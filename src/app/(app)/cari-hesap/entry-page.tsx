import { Card, CardHeader, EmptyState } from "@/components/ui";
import type { LedgerKind } from "@/lib/schemas-ledger";
import { loadCariGiris } from "@/lib/loaders/finans";
import { LedgerEntryForm } from "./entry-form";

/** Fatura girişi ve Tahsilat girişi sekmelerinin ortak gövdesi (yalnızca merkez, finance.manage). */
export async function LedgerEntryPage({ kind }: { kind: LedgerKind }) {
  const { firms, today, now } = await loadCariGiris();
  const fatura = kind === "fatura";

  return (
    <Card>
      <CardHeader
        title={fatura ? "Fatura girişi" : "Tahsilat girişi"}
        description={
          fatura
            ? "Firmayı seçin; fatura tarihi, saati, açıklaması ve genel toplamı girin, isterseniz fatura PDF’ini ya da görselini ekleyin. Fatura firmanın cari bakiyesini artırır."
            : "Firmayı seçin; tahsilat tarihi, saati, açıklaması ve tutarı girin, isterseniz dekontu ekleyin. Tahsilat firmanın cari bakiyesini düşürür."
        }
      />
      {firms.length === 0 ? (
        <EmptyState title="Aktif firma yok" description="Önce Firmalar ekranından bir firma ekleyin." />
      ) : (
        <LedgerEntryForm kind={kind} firms={firms} today={today} now={now} />
      )}
    </Card>
  );
}
