/**
 * Teklif listesi ve raporu (eski panel teklifler/page.tsx): tarih aralığı, durum, hazırlayan ve müşteri adına göre
 * süzülür; üstte sayaçlar, altta sayfalı liste. "Rapor PDF" aynı süzgeçlerle tüm listeyi indirir.
 * Veri: "teklifler" loader'ı (adresin arama parametreleriyle).
 */
import { Platform, Text, View } from "react-native";
import { CheckCircle2, FileDown, FileText, Plus, TrendingUp, Wallet } from "lucide-react-native";
import { formatDate, formatMoney, formatNumber } from "@/lib/format";
import type { TekliflerData } from "@/lib/loaders/finans-teklifler";
import { OFFER_STATUS } from "@/lib/offer-calc";
import { DisLink } from "~/components/dis-link";
import { FilterBar } from "~/components/filter-bar";
import { TeklifBag, TeklifEkran, useTeklifArama } from "~/components/finans/teklif-ortak";
import { Ikon } from "~/components/icon";
import { Pagination } from "~/components/pagination";
import { Cell, Row } from "~/components/table";
import { Badge, Card, CardHeader, EmptyState, Stat, Table, btn, btnText, cn, td, tdNum } from "~/components/ui";
import { useVeri } from "~/lib/use-veri";
import { useBaslik } from "~/components/merkez/ortak";

const web = Platform.OS === "web";
const num = (...c: (string | false | undefined)[]) => cn("text-right text-sm tabular-nums", ...c);

export default function Teklifler() {
  useBaslik("Teklifler");
  const sp = useTeklifArama();
  const v = useVeri<TekliflerData>("teklifler", sp);
  return (
    <TeklifEkran v={v}>
      {({ manage, filters: f, rows, total, summary, creators, creatorNames: names, query, filtered }) => (
        <>
          <FilterBar
            action="/teklifler"
            fields={[
              { name: "bas", nameTo: "bit", label: "Tarih aralığı", kind: "daterange", value: f.start, valueTo: f.end },
              { name: "durum", label: "Durum", value: f.status, all: "Tümü", options: Object.entries(OFFER_STATUS).map(([value, s]) => ({ value, label: s.label })) },
              { name: "hazirlayan", label: "Hazırlayan", value: f.by, all: "Herkes", options: creators },
              { name: "musteri", label: "Müşteri", kind: "text", value: f.q, placeholder: "Müşteri / site adı…" },
            ]}
          >
            {filtered && (
              <TeklifBag href="/teklifler" className="self-center text-sm text-muted hover:text-fg" textClassName="text-sm text-muted">
                Temizle
              </TeklifBag>
            )}
          </FilterBar>

          <View className={cn("mb-6 gap-4", web && "grid sm:grid-cols-2 lg:grid-cols-4")}>
            <Stat label="Toplam teklif" value={formatNumber(summary.total)} icon={FileText} tone="blue" hint={`${summary.open} bekleyen (taslak + gönderildi)`} />
            <Stat
              label="Kabul / red"
              value={`${summary.accepted} / ${summary.rejected}`}
              icon={CheckCircle2}
              tone="emerald"
              hint={summary.acceptRate === null ? "Henüz karar verilmiş teklif yok" : `Kabul oranı %${formatNumber(Math.round(summary.acceptRate * 1000) / 10)}`}
            />
            <Stat label="Kabul edilen aylık tutar" value={formatMoney(summary.acceptedMonthly)} icon={Wallet} tone="violet" hint="Kabul edilen tekliflerin aylık OPSUYON tutarı (KDV dahil)" />
            <Stat label="Yıllık kâr potansiyeli" value={formatMoney(summary.yearlyPotential)} icon={TrendingUp} tone="amber" hint="Tüm tekliflerde müşterilere gösterilen yıllık net kâr" />
          </View>

          <Card>
            <CardHeader
              title={`${total} teklif`}
              description={filtered ? "Süzgeçlere uyan teklifler, en yeni üstte" : "En yeni üstte"}
              action={
                <View className="flex flex-row flex-wrap gap-2">
                  <DisLink href={`/api/teklifler/rapor${query ? `?${query}` : ""}`} className={btn("secondary", "sm")}>
                    <Ikon icon={FileDown} className="size-4 text-fg" />
                    <Text className={btnText("secondary", "sm")}>Rapor PDF</Text>
                  </DisLink>
                  {manage && (
                    <TeklifBag href="/teklifler/yeni" className={btn("primary", "sm")}>
                      <Ikon icon={Plus} className="size-4 text-brand-fg" />
                      <Text className={btnText("primary", "sm")}>Yeni teklif</Text>
                    </TeklifBag>
                  )}
                </View>
              }
            />
            {rows.length === 0 ? (
              <EmptyState
                title={filtered ? "Süzgeçlere uyan teklif yok" : "Henüz teklif yok"}
                description={manage && !filtered ? "“Yeni teklif” ile müşterinin yanında tabletten teklif hazırlayabilirsiniz." : undefined}
              />
            ) : (
              <>
                <Table
                  numeric={[2, 3, 4, 5, 6]}
                  head={["Teklif no", "Müşteri", "Kişi", "Aylık matrah", "OPSUYON aylık (KDV dahil)", "Aylık kâr", "Yıllık kâr", "Durum", "Tarih", "Hazırlayan"]}
                >
                  {rows.map((r) => {
                    const s = OFFER_STATUS[r.status];
                    return (
                      <Row key={r.id} className="hover:bg-surface-2/50">
                        <Cell className={cn(td, "whitespace-nowrap font-medium")}>
                          <TeklifBag href={`/teklifler/${r.id}`} className="self-start text-brand-hover hover:underline" textClassName="text-sm font-medium text-brand-hover">
                            {r.offer_no}
                          </TeklifBag>
                        </Cell>
                        <Cell className={td}>
                          <TeklifBag href={`/teklifler/${r.id}`} className="self-start font-medium hover:underline" textClassName="text-sm font-medium text-fg">
                            {r.customer_name}
                          </TeklifBag>
                          {r.contact_name && <Text className="block text-xs text-muted">{r.contact_name}</Text>}
                        </Cell>
                        <Cell className={tdNum} textClassName={num("text-fg")}>{formatNumber(r.total_people)}</Cell>
                        <Cell className={cn(tdNum, "whitespace-nowrap")} textClassName={num("text-fg")}>{formatMoney(r.monthly_base)}</Cell>
                        <Cell className={cn(tdNum, "whitespace-nowrap")} textClassName={num(r.with_comparison ? "text-fg" : "text-muted")}>
                          {r.with_comparison ? formatMoney(r.offer_total) : "—"}
                        </Cell>
                        <Cell
                          className={cn(tdNum, "whitespace-nowrap", r.monthly_profit < 0 && "text-danger")}
                          textClassName={num(!r.with_comparison ? "text-muted" : r.monthly_profit < 0 ? "text-danger" : "text-fg")}
                        >
                          {r.with_comparison ? formatMoney(r.monthly_profit) : "—"}
                        </Cell>
                        <Cell
                          className={cn(tdNum, "whitespace-nowrap font-semibold", r.yearly_profit < 0 ? "text-danger" : "text-[#b45309]")}
                          textClassName={num(
                            !r.with_comparison ? "font-normal text-muted" : cn("font-semibold", r.yearly_profit < 0 ? "text-danger" : "text-[#b45309]"),
                          )}
                        >
                          {r.with_comparison ? formatMoney(r.yearly_profit) : "—"}
                        </Cell>
                        <Cell className={td}>
                          <Badge tone={s.tone}>{s.label}</Badge>
                        </Cell>
                        <Cell className={cn(td, "whitespace-nowrap")} textClassName="text-sm text-fg">{formatDate(r.created_at)}</Cell>
                        <Cell className={cn(td, "text-muted")} textClassName="text-sm text-muted">{(r.created_by && names[r.created_by]) || "—"}</Cell>
                      </Row>
                    );
                  })}
                </Table>
                <Pagination path="/teklifler" searchParams={sp} total={total} />
              </>
            )}
          </Card>
        </>
      )}
    </TeklifEkran>
  );
}
