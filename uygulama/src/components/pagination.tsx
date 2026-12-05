/**
 * Tablo altı sayfalama (eski panel src/components/pagination.tsx; 10'ar kayıt). Filtreler adreste kaldığı için
 * bağlantılar onları korur. Kullanım: <Pagination path="/merkez/personel" searchParams={useLocalSearchParams()} total={count} />
 */
import { Fragment } from "react";
import { Link, type Href } from "expo-router";
import { Platform, Text, View } from "react-native";
import { LinkPressable } from "./link-pressable";
import { ChevronLeft, ChevronRight } from "lucide-react-native";
import { PAGE_SIZE, pageCount, pageHref } from "@/lib/paging";
import { capaya } from "~/lib/gezinme";
import { cn } from "./cn";
import { Ikon } from "./icon";

const web = Platform.OS === "web";

export function Pagination({
  path, searchParams, total, size = PAGE_SIZE, className, hash, param = "sayfa",
}: {
  path: string; searchParams: Record<string, string | string[] | undefined>; total: number; size?: number; className?: string;
  /** Sayfa bağlantısı bu çapaya insin (form üstte olan sayfalarda "liste") */ hash?: string;
  /** Sayfa numarasının adresteki adı; aynı ekrandaki ikinci liste için farklı olmalı (ör. "bsayfa") */ param?: string;
}) {
  const pages = pageCount(total, size);
  const current = Math.min(Math.max(1, Number(typeof searchParams[param] === "string" ? searchParams[param] : 1) || 1), pages);
  if (total <= size) return null;
  const first = (current - 1) * size + 1;
  const last = Math.min(current * size, total);

  // 1 … c-1 c c+1 … N
  const nums = new Set([1, pages, current - 1, current, current + 1].filter((n) => n >= 1 && n <= pages));
  const seq = [...nums].sort((a, b) => a - b);

  const btn = "inline-flex flex-row h-9 min-w-9 items-center justify-center rounded-lg border px-2 text-sm";
  // Çapa adrese konmaz (expo-router onu parametre sayar); gezinmeden sonra capaya() ile kaydırılır.
  const href = (n: number) => pageHref(path, searchParams, n, undefined, param) as Href;
  const onPress = hash ? () => capaya(hash) : undefined;
  return (
    <View
      role="navigation"
      aria-label="Sayfalama"
      className={cn("flex flex-row flex-wrap items-center justify-between gap-3 border-t border-border px-5 py-3 text-sm", className)}
    >
      <Text className="text-sm text-muted">
        {first}–{last} / {total} kayıt
      </Text>
      <View className="flex flex-row items-center gap-1">
        {current > 1 ? (
          <Link href={href(current - 1)} onPress={onPress} asChild>
            <LinkPressable aria-label="Önceki sayfa" className={cn(btn, "border-border hover:bg-surface-2")}>
              <Ikon icon={ChevronLeft} className={cn("size-4", !web && "text-fg")} />
            </LinkPressable>
          </Link>
        ) : (
          <View className={cn(btn, "border-border text-muted/50")}>
            <Ikon icon={ChevronLeft} className="size-4 text-muted/50" />
          </View>
        )}
        {seq.map((n, i) => (
          <Fragment key={n}>
            {i > 0 && n - seq[i - 1] > 1 && <Text className="px-1 text-sm text-muted">…</Text>}
            {n === current ? (
              <View aria-current="page" className={cn(btn, "border-brand bg-brand text-brand-fg")}>
                <Text className="text-sm text-brand-fg">{n}</Text>
              </View>
            ) : (
              <Link href={href(n)} onPress={onPress} asChild>
                <LinkPressable className={cn(btn, "border-border hover:bg-surface-2")}>
                  <Text className="text-sm text-fg">{n}</Text>
                </LinkPressable>
              </Link>
            )}
          </Fragment>
        ))}
        {current < pages ? (
          <Link href={href(current + 1)} onPress={onPress} asChild>
            <LinkPressable aria-label="Sonraki sayfa" className={cn(btn, "border-border hover:bg-surface-2")}>
              <Ikon icon={ChevronRight} className={cn("size-4", !web && "text-fg")} />
            </LinkPressable>
          </Link>
        ) : (
          <View className={cn(btn, "border-border text-muted/50")}>
            <Ikon icon={ChevronRight} className="size-4 text-muted/50" />
          </View>
        )}
      </View>
    </View>
  );
}
