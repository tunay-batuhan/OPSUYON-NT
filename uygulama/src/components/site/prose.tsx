/**
 * Yasal metin öğeleri: eski sitenin `.legal-prose` CSS'iyle (src/app/globals.css) aynı görünüm, React Native öğeleriyle.
 *  - H2/H3 (başlık rolü, düzey), P, Ul/Li (madde imli liste), Harfli (a) b) … liste), Strong, Code, A (metin içi bağlantı)
 *  - Tablo: ~/components/table (web'de CSS tablo düzeni, roller table/row/columnheader/cell), `.table-wrap` çerçevesi.
 * Aralıklar: `.legal-prose > * + *` 1rem, h2 2.5rem, h3 1.75rem, li + li 0.4rem.
 */
import type { ReactNode } from "react";
import { Linking, Platform, Text, View, type Role } from "react-native";
import { apiUrl } from "~/lib/api";
import { cn } from "../cn";
import { Cell, HeaderCell, Row, Table, TableBody, TableHead } from "../table";

const web = Platform.OS === "web";

/** Metnin kabı (eski `.legal-prose`). Web'de metin yazı boyu ve satır aralığını buradan miras alır. */
export function Prose({ children }: { children: ReactNode }) {
  // `.legal-prose > * + *`: ilk öğenin üst boşluğu yok (h2/h3 kendi boşluğunu korur)
  return (
    <View className={cn("text-[0.975rem] leading-[1.75] text-fg [overflow-wrap:break-word]", web && "[&>:first-child:not(h2):not(h3)]:mt-0")}>
      {children}
    </View>
  );
}

const prose = "text-[0.975rem] leading-[1.75] text-fg";

export function H2({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <Text nativeID={id} role="heading" aria-level={2} className="mt-10 scroll-mt-20 text-[1.3rem] font-bold leading-[1.35] tracking-[-0.01em] text-navy">
      {children}
    </Text>
  );
}

export function H3({ children }: { children: ReactNode }) {
  return (
    <Text role="heading" aria-level={3} className="mt-7 text-[1.05rem] font-semibold leading-[1.75] text-navy">
      {children}
    </Text>
  );
}

export function P({ children }: { children: ReactNode }) {
  return <Text className={cn("mt-4", prose)}>{children}</Text>;
}

/** Madde imli liste: web'de gerçek liste imi (disc, rengi muted), telefonda "•". */
export function Ul({ children }: { children: ReactNode }) {
  return (
    <View role="list" className={cn("mt-4 gap-[0.4rem] pl-[1.4rem]", web && "list-disc marker:text-muted")}>
      {children}
    </View>
  );
}

export function Li({ children }: { children: ReactNode }) {
  if (web) {
    return (
      <View role="listitem" className="list-item list-disc">
        <Text className={prose}>{children}</Text>
      </View>
    );
  }
  return (
    <View role="listitem" className="flex-row">
      <Text aria-hidden className="-ml-[1.4rem] w-[1.4rem] text-center text-muted">•</Text>
      <Text className={cn("shrink", prose)}>{children}</Text>
    </View>
  );
}

/** Harfli liste (eski `ol.letters`: liste imi yok, harf metnin başında kalın). */
export function Harfli({ items }: { items: [string, ReactNode][] }) {
  return (
    <View role="list" className="mt-4 gap-[0.4rem]">
      {items.map(([harf, metin]) => (
        <View role="listitem" key={harf}>
          <Text className={prose}>
            <Strong>{harf}</Strong> {metin}
          </Text>
        </View>
      ))}
    </View>
  );
}

export function Strong({ children }: { children: ReactNode }) {
  return <Text className="font-semibold text-navy">{children}</Text>;
}

export function Code({ children }: { children: ReactNode }) {
  return <Text className="rounded-[0.3rem] bg-surface-2 px-[0.3rem] py-[0.1rem] font-mono text-[0.85em]">{children}</Text>;
}

/** Metin içi bağlantı (eski `.legal-prose a`): web'de <a href> (tam sayfa geçiş), telefonda tarayıcı. */
export function A({ href, children, className, target }: { href: string; children: ReactNode; className?: string; target?: "_blank" }) {
  const link = web
    ? ({ href, hrefAttrs: target ? { target, rel: "noopener" } : undefined } as object)
    : { onPress: () => void Linking.openURL(href.startsWith("/") ? apiUrl(href) : href) }; // telefonda göreli adres sitede açılır
  return (
    <Text role="link" className={className ?? "text-brand-hover underline underline-offset-2 hover:text-navy"} {...link}>
      {children}
    </Text>
  );
}

const cellCls = "border-b border-border px-[0.8rem] py-[0.6rem] text-left align-top";
/** web: blok (satır içi kalırsa hücre, metnin satır aralığını üstteki 1.75'ten alır) */
const cellText = cn("text-sm leading-[1.5] text-fg", web && "block");

/** Tablo (eski `.table-wrap > table`): başlık satırı ve gövde; son satırın alt çizgisi yok. */
export function ProseTable({ head, rows, rowHeader = false }: { head?: string[]; rows: ReactNode[][]; rowHeader?: boolean }) {
  return (
    <View className="mt-4 overflow-x-auto rounded-xl border border-border">
      <Table className="w-full">
        {head && (
          <TableHead>
            <Row>
              {head.map((h) => (
                <HeaderCell key={h} className={cn(cellCls, "bg-surface-2")} textClassName={cn(cellText, "font-semibold text-navy")}>
                  {h}
                </HeaderCell>
              ))}
            </Row>
          </TableHead>
        )}
        <TableBody>
          {rows.map((cells, i) => {
            const last = i === rows.length - 1;
            return (
              <Row key={i}>
                {cells.map((c, j) =>
                  rowHeader && j === 0 ? (
                    <View
                      key={j}
                      role={"rowheader" as Role}
                      className={cn(web ? "table-cell" : "flex-1", cellCls, "w-48 bg-surface-2")}
                    >
                      <Text className={cn(cellText, "font-semibold text-navy")}>{c}</Text>
                    </View>
                  ) : (
                    <Cell key={j} className={cn(cellCls, last && "border-b-0")}>
                      <Text className={cellText}>{c}</Text>
                    </Cell>
                  ),
                )}
              </Row>
            );
          })}
        </TableBody>
      </Table>
    </View>
  );
}
