/**
 * Eski panelin src/components/ui.tsx karşılığı: aynı adlar, aynı Tailwind sınıfları, aynı metinler.
 * HTML yerine React Native öğeleri (docs/expo-gecis/TASIMA-REHBERI.md → öğe eşlemesi).
 */
import type { ReactNode } from "react";
import { Platform, Text, View, type ViewStyle } from "react-native";
import { Briefcase, Building2, ConciergeBell, ShieldCheck, Sparkles, Wrench, type LucideIcon } from "lucide-react-native";
import { cn } from "./cn";
import { Ikon } from "./icon";
import { HeaderCell, Row, Table as TableRoot, TableBody, TableHead } from "./table";

export { cn };

const web = Platform.OS === "web";

/* ------------------------------------------------------------------ */
/* Renkler (telefonda CSS değişkeni yok: global.css'teki değerlerin aynısı) */
/* ------------------------------------------------------------------ */
export const TONE_HEX = {
  teal: ["#0d9488", "#d9f4ef"],
  blue: ["#1f6fe5", "#dce9fc"],
  violet: ["#7c3aed", "#ece3fd"],
  amber: ["#f58a1f", "#fde8d0"],
  rose: ["#e11d48", "#fddde4"],
  emerald: ["#1fa255", "#d6f3e1"],
} as const;
const LINE_HEX: Record<string, string> = {
  guvenlik: "#1f6fe5",
  temizlik: "#1fa255",
  kurumsal_tedarik: "#f58a1f",
  danisma_tesis: "#7c3aed",
  teknik_personel: "#0d9488",
  tesis_yonetimi: "#b45309",
};
const BRAND_HEX = "#1f6fe5";

/** `var(--tone-x)` (web) / aynı renk (telefon). */
export const toneColor = (tone: AccentTone, soft = false) => (web ? `var(--tone-${tone}${soft ? "-soft" : ""})` : TONE_HEX[tone][soft ? 1 : 0]);

/* ------------------------------------------------------------------ */
/* Service line visuals                                                */
/* ------------------------------------------------------------------ */
const lineIcons: Record<string, LucideIcon> = {
  "shield-check": ShieldCheck,
  sparkles: Sparkles,
  briefcase: Briefcase,
  "building-2": Building2,
  wrench: Wrench,
  "concierge-bell": ConciergeBell,
};
export function LineIcon({ name, className }: { name?: string | null; className?: string }) {
  const Icon = (name && lineIcons[name]) || Building2;
  return <Ikon icon={Icon} className={className} />;
}
export const lineColor = (code?: string | null) =>
  web ? `var(--line-${code ?? "kurumsal_tedarik"}, var(--brand))` : (LINE_HEX[code ?? "kurumsal_tedarik"] ?? BRAND_HEX);

/* ------------------------------------------------------------------ */
/* Buttons / inputs (class helpers, usable on Link, Pressable)         */
/* ------------------------------------------------------------------ */
type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";

/**
 * Düğme/bağlantı kutusu sınıfları (eski panelle aynı). React Native'de kutu `Pressable`, metin `Text`tir:
 * metin rengi/boyutu telefonda Text'e de verilmeli → `btnText(variant, size)`.
 * Not: eski paneldeki `inline-flex` öğe blok bir kutunun içindeyse içeriği kadar genişti; RN'de üst öğe sütun
 * düzenli olduğundan gerekirse çağıran yere `self-start` eklenir.
 */
export function btn(variant: Variant = "primary", size: Size = "md", extra?: string) {
  return cn(
    "inline-flex flex-row items-center justify-center gap-2 rounded-lg font-medium transition-colors",
    "disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50",
    size === "sm" && "h-8 px-3 text-sm",
    size === "md" && "h-10 px-4 text-sm",
    size === "lg" && "h-12 px-6 text-base",
    variant === "primary" && "bg-brand text-brand-fg hover:bg-brand-hover",
    variant === "secondary" && "border border-border bg-surface text-fg hover:bg-surface-2",
    variant === "ghost" && "text-muted hover:bg-surface-2 hover:text-fg",
    variant === "danger" && "bg-danger-soft text-danger hover:brightness-95",
    extra,
  );
}

/** Düğme içindeki metnin sınıfları (telefonda renk ve boyut Text'e verilir; web'de aynı değerler zaten miras gelir). */
export function btnText(variant: Variant = "primary", size: Size = "md", extra?: string) {
  return cn(
    "font-medium",
    size === "lg" ? "text-base" : "text-sm",
    variant === "primary" && "text-brand-fg",
    variant === "secondary" && "text-fg",
    variant === "ghost" && "text-muted",
    variant === "danger" && "text-danger",
    extra,
  );
}

/**
 * Odak halkası (focus:ring) yalnız web'de. Android'de halka gelince TextInput yatay iç boşluğunu kaybediyordu
 * (yazı sol kenara yapışıyor, aranabilir seçimde büyütecin üstüne biniyordu); telefonda odak kenar rengiyle belli.
 */
export const focusRing = web ? "transition-colors focus:ring-2 focus:ring-brand/20 " : "";

/** py-0: Android TextInput'un kendi iç boşluğu kaldırılır ("İ" noktası kırpılıyordu; bkz. forms/form.tsx control). */
export const inputCls =
  "h-10 w-full rounded-lg border border-border bg-surface px-3 py-0 text-sm text-fg placeholder:text-muted/70 " +
  "focus:border-brand focus:outline-none disabled:opacity-60";
export const textareaCls = inputCls.replace("h-10", "min-h-24").replace("py-0", "py-2");
/**
 * İçeriği kadar genişleyen kutu (w-auto). `cn` sınıfları birleştirmez: inputCls'deki w-full ile w-auto birlikte
 * kalınca telefonda w-full kazanıyor, satırdaki açılır liste kartın dışına taşıyordu.
 */
export const inputClsOto = inputCls.replace("w-full ", "");

/**
 * Etiketli alan kutusu. Eski panelde <label> içindeki kutunun erişilebilir adı etiketti; RN'de bunu kutunun
 * kendisi taşır (`aria-label={label}`). `useFieldLabel()` ile çocuk bileşen etiketi buradan alabilir.
 */
export function Field({
  label,
  hint,
  children,
  className,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <View className={cn("block", className)}>
      <Text className="mb-1.5 block text-sm font-medium text-fg">{label}</Text>
      {children}
      {hint && <Text className="mt-1 block text-xs text-muted">{hint}</Text>}
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Layout bits                                                         */
/* ------------------------------------------------------------------ */
export function Card({ children, className, id }: { children: ReactNode; className?: string; id?: string }) {
  return (
    <View nativeID={id} className={cn("scroll-mt-6 rounded-2xl border border-border bg-surface shadow-card", className)}>
      {children}
    </View>
  );
}

export function CardHeader({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <View className="flex flex-row flex-wrap items-start justify-between gap-3 border-b border-border bg-surface-2/60 px-5 py-4 first:rounded-t-2xl">
      <View>
        <Text role="heading" aria-level={2} className="text-base font-semibold text-fg">{title}</Text>
        {description && <Text className="mt-0.5 text-sm text-muted">{description}</Text>}
      </View>
      {action}
    </View>
  );
}

export function PageHeader({
  title,
  description,
  actions,
  eyebrow,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  eyebrow?: ReactNode;
}) {
  return (
    <View className="mb-6 flex flex-row flex-wrap items-end justify-between gap-4">
      <View className="min-w-0 shrink">
        {eyebrow && (typeof eyebrow === "string" ? <Text className="mb-1 text-sm text-muted">{eyebrow}</Text> : <View className="mb-1">{eyebrow}</View>)}
        <Text role="heading" aria-level={1} className="text-2xl font-semibold tracking-tight text-fg">{title}</Text>
        {description && <Text className="mt-1 max-w-2xl text-sm text-muted">{description}</Text>}
      </View>
      {actions && <View className="flex flex-row flex-wrap items-center gap-2">{actions}</View>}
    </View>
  );
}

type Tone = "neutral" | "brand" | "success" | "warning" | "danger";
/** Rozet: satır içinde içeriği kadar yer kaplar (dış kutu yatay; sütun içinde gerilmez). */
export function Badge({ children, tone = "neutral" }: { children: ReactNode; tone?: Tone }) {
  return (
    <View className="flex-row">
      <Text
        className={cn(
          "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium",
          tone === "neutral" && "bg-surface-2 text-muted",
          tone === "brand" && "bg-brand-soft text-brand",
          tone === "success" && "bg-success-soft text-success",
          tone === "warning" && "bg-warning-soft text-warning",
          tone === "danger" && "bg-danger-soft text-danger",
        )}
      >
        {children}
      </Text>
    </View>
  );
}

export type AccentTone = "teal" | "blue" | "violet" | "amber" | "rose" | "emerald";
/** Eski panelle aynı: alt öğeler `var(--a)` / `var(--a-soft)` ile kullanır (yalnız web; telefonda `toneColor`). */
export const accent = (tone: AccentTone) =>
  ({ ["--a" as string]: `var(--tone-${tone})`, ["--a-soft" as string]: `var(--tone-${tone}-soft)` }) as unknown as ViewStyle;

export function Stat({
  label,
  value,
  hint,
  icon: Icon,
  tone = "teal",
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  icon?: LucideIcon;
  tone?: AccentTone;
}) {
  return (
    <Card className="relative overflow-hidden p-5">
      <View aria-hidden className="absolute inset-x-0 top-0 h-1" style={{ backgroundColor: toneColor(tone) }} />
      <View className="flex flex-row items-start justify-between gap-3">
        <View className="shrink">
          <Text className="text-sm text-muted">{label}</Text>
          {typeof value === "string" || typeof value === "number" ? (
            <Text className="mt-2 text-3xl font-semibold tracking-tight tabular-nums text-fg">{value}</Text>
          ) : (
            <View className="mt-2">{value}</View>
          )}
          {hint && <Text className="mt-1 text-xs text-muted">{hint}</Text>}
        </View>
        {Icon && (
          <View
            className="flex size-11 shrink-0 items-center justify-center rounded-xl"
            style={{ backgroundColor: toneColor(tone, true) }}
            aria-hidden
          >
            <Ikon icon={Icon} className="size-5" color={toneColor(tone)} />
          </View>
        )}
      </View>
    </Card>
  );
}

export function EmptyState({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <View className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <Text className="text-center text-base font-medium text-fg">{title}</Text>
      {description && <Text className="mt-1 max-w-sm text-center text-sm text-muted">{description}</Text>}
      {action && <View className="mt-4">{action}</View>}
    </View>
  );
}

export function Notice({ tone = "warning", children }: { tone?: "warning" | "danger" | "success" | "brand"; children: ReactNode }) {
  const color = cn(
    tone === "warning" && "text-warning",
    tone === "danger" && "text-danger",
    tone === "success" && "text-success",
    tone === "brand" && "text-brand",
  );
  return (
    <View
      role="status"
      className={cn(
        "rounded-xl px-4 py-3 text-sm",
        tone === "warning" && "bg-warning-soft text-warning",
        tone === "danger" && "bg-danger-soft text-danger",
        tone === "success" && "bg-success-soft text-success",
        tone === "brand" && "bg-brand-soft text-brand",
      )}
    >
      {typeof children === "string" ? <Text className={cn("text-sm", color)}>{children}</Text> : children}
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Tables                                                              */
/* ------------------------------------------------------------------ */
/**
 * Eski panelle aynı başlıklı tablo. Satırlar `~/components/table`'daki `Row` / `Cell` ile yazılır:
 *   <Table head={["Ad", "Tutar"]} numeric={[1]}><Row><Cell className={td}>…</Cell><Cell className={tdNum}>…</Cell></Row></Table>
 */
export function Table({
  head, children, className, numeric = [], "aria-label": label,
}: { head: ReactNode[]; children: ReactNode; className?: string; numeric?: number[]; "aria-label"?: string }) {
  return (
    <View className={cn("relative overflow-x-auto", className)}>
      <TableRoot aria-label={label} className="w-full text-left text-sm">
        <TableHead>
          <Row className="border-b border-border bg-surface-2/60">
            {head.map((h, i) => (
              <HeaderCell
                key={i}
                className={cn("whitespace-nowrap px-5 py-3 font-medium text-xs uppercase tracking-wide text-muted", numeric.includes(i) && "text-right")}
                textClassName={cn("text-xs font-medium uppercase tracking-wide text-muted", numeric.includes(i) && "text-right")}
              >
                {h}
              </HeaderCell>
            ))}
          </Row>
        </TableHead>
        <TableBody className="divide-y divide-border">{children}</TableBody>
      </TableRoot>
    </View>
  );
}

export const td = "px-5 py-3 align-middle";
export const tdNum = "px-5 py-3 text-right tabular-nums";
