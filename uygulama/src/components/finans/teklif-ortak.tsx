/**
 * Teklifler ekranlarının ortak parçaları: arama parametreleri, yükleme / 404 durumu, uygulama içi bağlantı,
 * açılır bölüm (eski panelde <details>/<summary>).
 */
import { useMemo, useState, type ReactNode } from "react";
import { Link, useLocalSearchParams, type Href } from "expo-router";
import { Platform, Pressable, Text, View } from "react-native";
import { ChevronRight } from "lucide-react-native";
import { Ikon } from "~/components/icon";
import { NotFound } from "~/components/not-found";
import { PageSkeleton } from "~/components/skeletons";
import { Notice, cn } from "~/components/ui";
import type { VeriDurumu } from "~/lib/use-veri";
import { LinkPressable } from "~/components/link-pressable";

export const web = Platform.OS === "web";

export type SP = Record<string, string | string[] | undefined>;

/** Sayfanın arama parametreleri (eski: `searchParams`); adresin dinamik parçaları (`id`) çıkarılır. */
export function useTeklifArama(dinamik: string[] = []): SP {
  const all = useLocalSearchParams() as SP;
  const key = JSON.stringify(all);
  return useMemo(() => {
    const out: SP = {};
    for (const [k, v] of Object.entries(all)) if (!dinamik.includes(k) && v !== undefined) out[k] = v;
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, dinamik.join(",")]);
}

/** Adresin dinamik parçası (ör. [id]). */
export function useTeklifParca(ad: string): string {
  const v = useLocalSearchParams()[ad];
  return Array.isArray(v) ? (v[0] ?? "") : (v ?? "");
}

/** Veri gelene kadar iskelet (başlık layout'ta sabit), notFound → eski panelin 404'ü, hata → uyarı; sonra ekran. */
export function TeklifEkran<T>({
  v, children, stats = true,
}: { v: VeriDurumu<T>; children: (data: T) => ReactNode; stats?: boolean }) {
  if (v.notFound) return <NotFound />;
  if (v.error && !v.data) {
    return (
      <Notice tone="danger">
        <Text className="text-sm text-danger">{v.error}</Text>
      </Notice>
    );
  }
  if (!v.data) return <PageSkeleton header={false} stats={stats} />;
  return <>{children(v.data)}</>;
}

/** Uygulama içi bağlantı (eski: next/link). Düz metin çocuk `textClassName` ile Text'e sarılır. */
export function TeklifBag({
  href, className, textClassName, children, "aria-label": label,
}: { href: string; className?: string; textClassName?: string; children: ReactNode; "aria-label"?: string }) {
  return (
    <Link href={href as Href} asChild>
      <LinkPressable className={className} aria-label={label}>
        {typeof children === "string" || typeof children === "number" ? <Text className={textClassName}>{children}</Text> : children}
      </LinkPressable>
    </Link>
  );
}

/**
 * Açılır bölüm (eski: <details><summary>…</summary>…</details>): başlığa dokununca içerik açılır / kapanır.
 * Kapalıyken içerik çizilmez (eski panelde tarayıcı gizliyordu).
 */
export function TeklifAcilir({
  summary, summaryClassName, className, children,
}: { summary: string; summaryClassName: string; className?: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <View className={className}>
      <Pressable role="button" aria-expanded={open} onPress={() => setOpen((o) => !o)} className="flex cursor-pointer flex-row items-center gap-1">
        <Ikon icon={ChevronRight} className={cn("size-3.5 text-muted", open && "rotate-90")} />
        <Text className={cn("shrink", summaryClassName)}>{summary}</Text>
      </Pressable>
      {open && children}
    </View>
  );
}
