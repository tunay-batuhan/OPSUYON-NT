/**
 * Tablo öğeleri (eski panelde <table>/<tr>/<th>/<td>). Roller: table / row / columnheader / cell
 * (tests-e2e/README.md erişilebilirlik sözleşmesi; lib/harness.ts → tableRows).
 *
 * Web: öğeler CSS tablo düzeniyle (display: table / table-row / table-cell) çizilir; sütun genişlikleri eski
 *      paneldeki gibi içeriğe göre ayarlanır, Tailwind sınıfları (px-5 py-3, text-right, whitespace-nowrap …) aynen çalışır.
 * Telefon: tablo yatay kayar; her sütun en az 150 px genişliğindedir (birleşik hücre colSpan katı), ekran daha genişse
 *      sütunlar eşit büyür. Başlık ve satır hücreleri aynı tabanla büyüdüğü için sütunlar hizalı kalır.
 *      (Eskiden hücreler ekran genişliğini eşit paylaşıyordu; 5-6 sütunlu tablolarda sözcükler harf harf kırılıyordu.)
 *
 *   <Table aria-label="Personel">
 *     <TableHead><Row><HeaderCell>Ad</HeaderCell></Row></TableHead>
 *     <TableBody><Row><Cell className={td}>Ahmet</Cell></Row></TableBody>
 *   </Table>
 */
import { Children, cloneElement, createContext, isValidElement, useCallback, useContext, useMemo, useState, type ReactElement, type ReactNode } from "react";
import { Platform, ScrollView, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { cn } from "./cn";

const web = Platform.OS === "web";

/** Telefonda bir sütunun en dar hali (px); birleşik hücre (colSpan) katı kadar. */
const KOLON = 150;
/** İçerikle büyüyen sütunun üst sınırı (px): uzun metin bundan sonra alt satıra geçer. */
const EN_GENIS = 320;
const hucreStil = (span = 1, kol?: number, genislik?: number[]): ViewStyle => {
  let w = 0;
  for (let i = 0; i < span; i++) w += Math.max(KOLON, (kol != null ? genislik?.[kol + i] : undefined) ?? 0);
  return { minWidth: w, maxWidth: Math.max(w, EN_GENIS * span), flexGrow: span, flexShrink: 0 };
};
/** Hücre iç boşluğu (td: px-5 = 2 × 20); ölçülen içeriğe eklenir. */
const IC_BOSLUK = 40;
/** Ölçüm kutusu hücre hizasını korur (sağa dayalı sayılar, sağdaki düğmeler, ortalı içerik). */
const hiza = (cls?: string): ViewStyle["alignSelf"] =>
  cls && /(^|\s)(text-right|justify-end|items-end)(\s|$)/.test(cls) ? "flex-end" : cls && /(^|\s)(text-center|items-center)(\s|$)/.test(cls) ? "center" : "flex-start";
const ozelOlcu = (style: StyleProp<ViewStyle>) => {
  const s = StyleSheet.flatten(style);
  return Boolean(s && (s.width != null || s.flex != null || s.flexBasis != null || s.flexGrow != null));
};

type Common = { children?: ReactNode; className?: string; style?: StyleProp<ViewStyle> };

/**
 * Telefonda sütun genişlikleri: her hücre içeriğinin gerçek genişliğini bildirir, sütun en geniş hücre kadar (en az
 * KOLON) olur. Böylece düğme grupları gibi daralamayan içerik yan sütuna taşmaz ve başlıkla satırlar hizalı kalır.
 */
type Olcu = { genislik: number[]; bildir: (kol: number, w: number) => void };
const OlcuCtx = createContext<Olcu | null>(null);

function useOlcu(): Olcu {
  const [genislik, setGenislik] = useState<number[]>([]);
  const bildir = useCallback((kol: number, w: number) => {
    const yeni = Math.ceil(w);
    setGenislik((g) => {
      if ((g[kol] ?? 0) >= yeni) return g;
      const n = g.slice();
      n[kol] = yeni;
      return n;
    });
  }, []);
  return useMemo(() => ({ genislik, bildir }), [genislik, bildir]);
}

/** Hücreye satırdaki sütun sırası (birleşik hücreler colSpan kadar yer kaplar). */
type KolProps = { __kol?: number };

/** Metin olan çocukları <Text> içine alır (telefonda metin her zaman Text içinde olmalı). */
function wrapText(children: ReactNode, textClass?: string) {
  if (typeof children === "string" && !web && textClass && /(^|\s)uppercase(\s|$)/.test(textClass)) {
    // iOS'un büyük harf dönüşümü Türkçe kuralını bilmez ("Firma" → "FIRMA"); metin Türkçe kurala göre büyütülür
    return <Text className={textClass.replace(/(^|\s)uppercase(?=\s|$)/, "$1")}>{children.toLocaleUpperCase("tr-TR")}</Text>;
  }
  if (typeof children === "string" || typeof children === "number") return <Text className={textClass}>{children}</Text>;
  return children;
}

export function Table({ children, className, style, "aria-label": label }: Common & { "aria-label"?: string }) {
  if (web) {
    return (
      <View role="table" aria-label={label} className={cn("table border-collapse", className)} style={style}>
        {children}
      </View>
    );
  }
  return (
    // tablo kökünün sınıfları (w-full text-sm …) telefonda anlamsız; genişlik sınıfsız kutuyla verilir
    <TabloTelefon label={label} style={style}>
      {children}
    </TabloTelefon>
  );
}

function TabloTelefon({ label, style, children }: { label?: string; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const olcu = useOlcu();
  return (
    <OlcuCtx.Provider value={olcu}>
      <ScrollView horizontal showsHorizontalScrollIndicator style={{ flexGrow: 0 }} contentContainerStyle={{ flexGrow: 1 }}>
        <View role="table" aria-label={label} style={[{ flexGrow: 1 }, style]}>
          {children}
        </View>
      </ScrollView>
    </OlcuCtx.Provider>
  );
}

/** <thead> */
export function TableHead({ children, className }: Common) {
  return <View role="rowgroup" className={cn(web && "table-header-group", className)}>{children}</View>;
}

/** <tbody> (eski: divide-y divide-border gibi sınıflar buraya) */
export function TableBody({ children, className }: Common) {
  return <View role="rowgroup" className={cn(web && "table-row-group", className)}>{children}</View>;
}

/** <tr> */
export function Row({ children, className, style }: Common) {
  let kol = 0;
  const cocuklar = web
    ? children
    : Children.map(children, (c) => {
        // tür karşılaştırması yerine işaret: sıcak yenilemede fonksiyonun yeni kopyası gelir, `c.type === Cell` tutmaz
        if (!isValidElement(c) || !(c.type as { tabloHucresi?: boolean }).tabloHucresi) return c;
        const el = c as ReactElement<{ colSpan?: number } & KolProps>;
        const out = cloneElement(el, { __kol: kol });
        kol += el.props.colSpan ?? 1;
        return out;
      });
  return (
    <View role="row" className={cn(web ? "table-row" : "flex-row", className)} style={style}>
      {cocuklar}
    </View>
  );
}

/** <th scope="col"> */
export function HeaderCell({ children, className, style, textClassName, __kol }: Common & { textClassName?: string } & KolProps) {
  return (
    <Hucre role="columnheader" className={cn(web && "table-cell align-middle", className)} style={style} kol={__kol}>
      {wrapText(children, textClassName)}
    </Hucre>
  );
}

/** <td> */
export function Cell({ children, className, style, textClassName, colSpan, __kol }: Common & { textClassName?: string; colSpan?: number } & KolProps) {
  return (
    // web: birleşik hücre (colspan) yok; tek hücre satırı tablo genişliğinde kalır
    <Hucre role="cell" className={cn(web && "table-cell", className)} style={style} span={colSpan} kol={__kol}>
      {wrapText(children, textClassName)}
    </Hucre>
  );
}

(HeaderCell as { tabloHucresi?: boolean }).tabloHucresi = true;
(Cell as { tabloHucresi?: boolean }).tabloHucresi = true;

/**
 * Hücre kutusu. Telefonda sütun genişliği sınıfsız dış kutuya verilir (hücre sınıflarındaki genişlik/esneklik
 * sütunları satır satır farklı boyuyordu); hücrenin sınıfları (px-5 py-3 …) içteki kutuya gider.
 */
function Hucre({ role, className, style, span, kol, children }: Common & { role: "cell" | "columnheader"; span?: number; kol?: number }) {
  const olcu = useContext(OlcuCtx);
  const olcuAl = !web && kol != null && (span ?? 1) === 1 && olcu != null && !ozelOlcu(style);
  if (web) {
    return (
      <View role={role} className={className} style={style}>
        {children}
      </View>
    );
  }
  return (
    // kendi genişliğini veren hücre (vardiya ızgarası: { width: 32, flex: 0 }) varsayılan sütun ölçüsünü almaz;
    // flexGrow açıkça verilirse `flex: 0`ı ezerdi, başlık ve satır sütunları kayardı
    <View role={role} style={ozelOlcu(style) ? [{ flexShrink: 0 }, style] : [hucreStil(span, kol, olcu?.genislik), style]}>
      <View className={className}>
        {olcuAl ? (
          // içerik kendi genişliğinde ölçülür (hücreye dağıtılan boşluk dahil edilmez; yoksa sütunlar durmadan büyürdü)
          <View style={{ alignSelf: hiza(className) }} onLayout={(e) => olcu.bildir(kol, e.nativeEvent.layout.width + IC_BOSLUK)}>
            {children}
          </View>
        ) : (
          children
        )}
      </View>
    </View>
  );
}
