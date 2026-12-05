/**
 * Teklif sonucu (eski panel src/components/offers/offer-result.tsx): tabletteki canlı hesap ve teklif sayfası.
 *  - Her iki türde teklif tablosu: hizmet, kişi, kişi başı bedel, aylık bedel, toplam, KDV ve genel toplam (KDV dahil).
 *  - `compare` kapalı (yalnızca teklif): yalnızca bu tablo.
 *  - `compare` açık: büyük Aylık / Yıllık net kâr kartları, iki kazanç kalemi, teklif tablosu ve karşılaştırma.
 * Tutarlar aynı hesap (`@/lib/offer-calc`) ve aynı biçimle (`@/lib/format`) gösterilir.
 */
import type { ReactNode } from "react";
import { Platform, Text, View } from "react-native";
import { formatMoney, formatNumber } from "@/lib/format";
import { formatRate, type CostResult, type OfferCalc } from "@/lib/offer-calc";
import { Cell, HeaderCell, Row, Table, TableBody, TableHead } from "~/components/table";
import { cn } from "~/components/ui";
import { UstMetin } from "~/components/ust-metin";

const web = Platform.OS === "web";

/** Eski paneldeki `var(--navy)` / `var(--tone-amber)` renkleri (telefonda CSS değişkeni yok: aynı değerler). */
const NAVY = web ? "bg-[var(--navy)]" : "bg-[#0a2a63]";
const AMBER = web ? "bg-[var(--tone-amber)]" : "bg-[#f58a1f]";
const AMBER_SOFT = web ? "bg-[var(--tone-amber-soft)]" : "bg-[#fde8d0]";

/** Tablo hücresi metni (eski: tablo `text-sm tabular-nums`; RN'de metin stili Text'e verilir). */
const tx = (...c: (string | false | undefined)[]) => {
  const extra = cn(...c);
  return cn("text-sm tabular-nums", !/\btext-(muted|white|danger)\b/.test(extra) && "text-fg", extra);
};

/**
 * Birleşik hücre (eski: colSpan). Web'de CSS tablo düzeni colspan bilmez: hücrenin ardına erişilebilirlik ağacında
 * olmayan boş hücreler eklenir (sütunlar hizalı kalır, rol sayısı eski panelle aynı). Telefonda hücre genişler.
 */
function SpanCell({ span, className, textClassName, children }: { span: number; className?: string; textClassName?: string; children?: ReactNode }) {
  return (
    <>
      <Cell className={className} textClassName={textClassName} colSpan={span}>{children}</Cell>
      {web && Array.from({ length: span - 1 }, (_, i) => <View key={i} aria-hidden className={cn("table-cell", className)} />)}
    </>
  );
}

function HeadCell({ className, children }: { className: string; children: ReactNode }) {
  return (
    <HeaderCell className={cn("px-3 py-2.5 font-semibold", className)} textClassName={cn("text-sm font-semibold tabular-nums text-white", className.includes("text-right") && "text-right", className.includes("text-center") && "text-center")}>
      {children}
    </HeaderCell>
  );
}

export function OfferResult({
  calc, vatRate, fee, profitPct, compare = true, className,
}: { calc: OfferCalc; vatRate: number; fee: number; profitPct: number; compare?: boolean; className?: string }) {
  const loss = compare && calc.monthly_profit < 0;
  const named = calc.lines.filter((l) => l.service);
  const rows = named.some((l) => l.people > 0) ? named.filter((l) => l.people > 0) : named;
  const grid2 = cn("gap-3", web && "grid grid-cols-1 sm:grid-cols-2");
  const tableMin = web ? "w-full min-w-[30rem] text-sm tabular-nums" : "w-full text-sm tabular-nums";
  return (
    <View className={cn("gap-4", className)}>
      {/* büyük kâr kartları */}
      {compare && (
        <>
          <View className={grid2}>
            <View className={cn("rounded-2xl px-5 py-4 shadow-card", loss ? "bg-danger" : NAVY)}>
              <UstMetin className="text-xs font-bold uppercase tracking-wide text-white/75">Aylık net kâr&apos;ınız</UstMetin>
              <Text className="mt-1 text-2xl font-extrabold tabular-nums text-white sm:text-3xl">{formatMoney(calc.monthly_profit)}</Text>
            </View>
            <View className={cn("rounded-2xl px-5 py-4 shadow-card", loss ? "bg-danger" : AMBER)}>
              <UstMetin className="text-xs font-bold uppercase tracking-wide text-white/85">Yıllık net kâr&apos;ınız</UstMetin>
              <Text className="mt-1 text-2xl font-extrabold tabular-nums text-white sm:text-3xl">{formatMoney(calc.yearly_profit)}</Text>
            </View>
          </View>
          <View className={grid2}>
            <View className="rounded-xl border border-border bg-surface px-4 py-3">
              <UstMetin className="text-xs font-semibold uppercase tracking-wide text-muted">KDV farkı</UstMetin>
              <Text className={cn("mt-0.5 text-xl font-bold tabular-nums", calc.vat_saving < 0 ? "text-danger" : "text-fg")}>{formatMoney(calc.vat_saving)}</Text>
              <Text className="mt-0.5 text-xs text-muted">
                KDV {formatMoney(calc.monthly_vat)} − OPSUYON {formatMoney(calc.offer_total)}
                {calc.offer_vat > 0 && " (KDV dahil)"}
              </Text>
            </View>
            <View className="rounded-xl border border-border bg-surface px-4 py-3">
              <UstMetin className="text-xs font-semibold uppercase tracking-wide text-muted">Şirket kâr payı</UstMetin>
              <Text className="mt-0.5 text-xl font-bold tabular-nums text-fg">{formatMoney(calc.profit_share_total)}</Text>
              <Text className="mt-0.5 text-xs text-muted">%{formatRate(profitPct)} kâr payı × {formatNumber(calc.total_people)} personel</Text>
            </View>
          </View>
        </>
      )}

      {/* teklif tablosu */}
      <View className="overflow-hidden rounded-2xl border border-border bg-surface shadow-card">
        <Text className={cn("px-4 py-2.5 text-center text-base font-extrabold tracking-wide text-white sm:text-lg", AMBER)}>
          {compare ? "OPSUYON İLE KÂR'A GEÇİN" : "HİZMET TEKLİFİ"}
        </Text>
        <View className="relative overflow-x-auto">
          <Table className={tableMin}>
            <TableHead>
              <Row className={NAVY}>
                <HeadCell className="text-left">Satın alınan hizmet</HeadCell>
                <HeadCell className="text-center">Kişi sayısı</HeadCell>
                <HeadCell className="text-right">Kişi başı bedel</HeadCell>
                <HeaderCell className="px-3 py-2.5 text-right font-semibold">
                  <Text className="text-right text-sm font-semibold text-white">
                    Aylık bedel <Text className="block text-xs font-normal text-white/75">KDV hariç</Text>
                  </Text>
                </HeaderCell>
              </Row>
            </TableHead>
            <TableBody className="divide-y divide-dashed divide-border">
              {rows.length === 0 && (
                <Row>
                  <SpanCell span={4} className="px-3 py-4 text-center" textClassName={tx("text-center text-muted")}>Hizmet satırı yok</SpanCell>
                </Row>
              )}
              {rows.map((l, i) => (
                <Row key={`${l.service}-${i}`}>
                  <Cell className="px-3 py-2 font-medium" textClassName={tx("font-medium")}>{l.service}</Cell>
                  <Cell className="px-3 py-2 text-center" textClassName={tx("text-center")}>{formatNumber(l.people)}</Cell>
                  <Cell className="px-3 py-2 text-right" textClassName={tx("text-right")}>{formatMoney(l.unit_price)}</Cell>
                  <Cell className="px-3 py-2 text-right" textClassName={tx("text-right")}>{formatMoney(l.monthly_total)}</Cell>
                </Row>
              ))}
              <Row className="bg-surface-2/60 font-semibold">
                <Cell className="px-3 py-2" />
                <Cell className="px-3 py-2 text-center" textClassName={tx("text-center font-semibold")}>{formatNumber(calc.total_people)}</Cell>
                <Cell className="px-3 py-2 text-right" textClassName={tx("text-right font-semibold")}>TOPLAM</Cell>
                <Cell className="px-3 py-2 text-right" textClassName={tx("text-right font-semibold")}>{formatMoney(calc.monthly_base)}</Cell>
              </Row>
              <Row className="bg-surface-2/60 font-semibold">
                <SpanCell span={2} className="px-3 py-2" />
                <Cell className="px-3 py-2 text-right" textClassName={tx("text-right font-semibold")}>{`KDV %${formatRate(vatRate)}`}</Cell>
                <Cell className="px-3 py-2 text-right" textClassName={tx("text-right font-semibold")}>{formatMoney(calc.monthly_vat)}</Cell>
              </Row>
              <Row className={cn("font-bold", AMBER_SOFT)}>
                <SpanCell span={2} className="px-3 py-2.5" />
                <Cell className="px-3 py-2.5 text-right" textClassName={tx("text-right font-bold")}>GENEL TOPLAM</Cell>
                <Cell className="px-3 py-2.5 text-right" textClassName={tx("text-right font-bold")}>{formatMoney(calc.current_total)}</Cell>
              </Row>
            </TableBody>
          </Table>
        </View>
      </View>

      {/* karşılaştırma */}
      {compare && (
        <View className="overflow-hidden rounded-2xl border border-border bg-surface shadow-card">
          <View className="relative overflow-x-auto">
            <Table className={tableMin}>
              <TableHead>
                <Row className={NAVY}>
                  <HeadCell className="text-left">Aylık maliyet karşılaştırması</HeadCell>
                  <HeadCell className="text-right">Hizmet satın alma</HeadCell>
                  <HeadCell className="text-right">OPSUYON ile</HeadCell>
                </Row>
              </TableHead>
              <TableBody className="divide-y divide-border">
                <Row>
                  <Cell className="px-3 py-2" textClassName={tx()}>Personel maliyeti</Cell>
                  <Cell className="px-3 py-2 text-right" textClassName={tx("text-right")}>{formatMoney(calc.monthly_base - calc.profit_share_total)}</Cell>
                  <Cell className="px-3 py-2 text-right" textClassName={tx("text-right")}>{formatMoney(calc.monthly_base - calc.profit_share_total)}</Cell>
                </Row>
                <Row>
                  <Cell className="px-3 py-2" textClassName={tx()}>{`Şirket kâr payı (%${formatRate(profitPct)})`}</Cell>
                  <Cell className="px-3 py-2 text-right" textClassName={tx("text-right")}>{formatMoney(calc.profit_share_total)}</Cell>
                  <Cell className="px-3 py-2 text-right text-muted" textClassName={tx("text-right text-muted")}>—</Cell>
                </Row>
                <Row>
                  <Cell className="px-3 py-2" textClassName={tx()}>{`KDV (%${formatRate(vatRate)})`}</Cell>
                  <Cell className="px-3 py-2 text-right" textClassName={tx("text-right")}>{formatMoney(calc.monthly_vat)}</Cell>
                  <Cell className="px-3 py-2 text-right text-muted" textClassName={tx("text-right text-muted")}>—</Cell>
                </Row>
                <Row>
                  <Cell className="px-3 py-2">
                    <Text className={tx()}>
                      OPSUYON hizmet bedeli{" "}
                      <Text className="text-xs text-muted">({formatNumber(calc.total_people)} kişi × {formatMoney(fee)})</Text>
                    </Text>
                  </Cell>
                  <Cell className="px-3 py-2 text-right text-muted" textClassName={tx("text-right text-muted")}>—</Cell>
                  <Cell className="px-3 py-2 text-right" textClassName={tx("text-right")}>{formatMoney(calc.offer_net)}</Cell>
                </Row>
                {calc.offer_vat > 0 && (
                  <Row>
                    <Cell className="px-3 py-2" textClassName={tx()}>{`OPSUYON hizmet bedeli KDV (%${formatRate(calc.fee_vat)})`}</Cell>
                    <Cell className="px-3 py-2 text-right text-muted" textClassName={tx("text-right text-muted")}>—</Cell>
                    <Cell className="px-3 py-2 text-right" textClassName={tx("text-right")}>{formatMoney(calc.offer_vat)}</Cell>
                  </Row>
                )}
                <Row className="bg-surface-2/60 font-bold">
                  <Cell className="px-3 py-2.5" textClassName={tx("font-bold")}>Aylık toplam</Cell>
                  <Cell className="px-3 py-2.5 text-right" textClassName={tx("text-right font-bold")}>{formatMoney(calc.current_total)}</Cell>
                  <Cell className="px-3 py-2.5 text-right" textClassName={tx("text-right font-bold")}>{formatMoney(calc.opsuyon_total)}</Cell>
                </Row>
                <Row className={cn("font-bold text-white", loss ? "bg-danger" : AMBER)}>
                  <SpanCell span={2} className="px-3 py-2.5">
                    <Text className="text-sm font-bold tabular-nums text-white">
                      Aylık net kâr <Text className="text-xs font-normal text-white/85">(hizmet satın alma − OPSUYON ile)</Text>
                    </Text>
                  </SpanCell>
                  <Cell className="px-3 py-2.5 text-right text-base" textClassName="text-right text-base font-bold tabular-nums text-white">{formatMoney(calc.monthly_profit)}</Cell>
                </Row>
              </TableBody>
            </Table>
          </View>
        </View>
      )}
      {loss && (
        <View role="status" className="rounded-xl bg-danger-soft px-4 py-2.5">
          <Text className="text-sm text-danger">
            OPSUYON teklif tutarı, müşterinin kazancını (KDV + şirket kâr payı) aşıyor: bu teklifle müşteri kâr etmez. Kişi başı tutarı ya da kişi sayısını kontrol edin.
          </Text>
        </View>
      )}
    </View>
  );
}

/** Maliyet analiz tablosu (kişi başı; "TEKLİF DETAYI" satırlarının tamamı). Soluk satırlar çalışandan kesilen / bilgi tutarlarıdır. */
export function CostTable({ title, cost, className }: { title: string; cost: CostResult; className?: string }) {
  return (
    <View className={cn("overflow-hidden rounded-xl border border-border bg-surface", className)}>
      <Text className={cn("px-3 py-2 text-sm font-bold text-white", NAVY)}>{`${title} · maliyet analizi (kişi başı)`}</Text>
      <Table className="w-full text-sm tabular-nums">
        <TableBody>
          {cost.rows.map((r, i) =>
            r.kind === "section" ? (
              <Row key={i} className="bg-surface-2/70">
                <HeaderCell className="px-3 py-1.5 text-left" textClassName="text-[11px] font-bold uppercase tracking-wide text-muted">{r.label}</HeaderCell>
                {web && <View aria-hidden className="table-cell px-3 py-1.5" />}
              </Row>
            ) : (
              <Row key={i} className={cn("border-t border-border", r.kind === "total" && cn(AMBER_SOFT, "font-bold"), r.kind === "subtotal" && "font-semibold")}>
                <Cell
                  className="px-3 py-1.5"
                  textClassName={tx(r.kind === "info" && "text-muted", r.kind === "total" && "font-bold", r.kind === "subtotal" && "font-semibold")}
                >
                  {r.label}
                </Cell>
                <Cell
                  className="whitespace-nowrap px-3 py-1.5 text-right"
                  textClassName={tx("text-right", r.kind === "info" && "text-muted", r.kind === "total" && "font-bold", r.kind === "subtotal" && "font-semibold")}
                >
                  {r.kind === "count" ? formatNumber(r.value) : formatMoney(r.value)}
                </Cell>
              </Row>
            ),
          )}
        </TableBody>
      </Table>
    </View>
  );
}
