/**
 * Projeler + Personel ekranlarının ortak parçaları: arama parametreleri, yükleme/404 durumu, uygulama içi bağlantı.
 */
import { createContext, useContext, useMemo, type ReactNode } from "react";
import { Link, useLocalSearchParams, type Href } from "expo-router";
import { Text, View } from "react-native";
import { NotFound } from "~/components/not-found";
import { PageSkeleton } from "~/components/skeletons";
import { Notice } from "~/components/ui";
import { useVeri, type VeriDurumu } from "~/lib/use-veri";
import type { Params } from "~/lib/api";
import { LinkPressable } from "~/components/link-pressable";

export type SP = Record<string, string | string[] | undefined>;

/**
 * Sayfanın arama parametreleri (eski paneldeki `searchParams`). expo-router yerel parametreleri adresin dinamik
 * parçalarını da içerir (`id`); onlar çıkarılır.
 */
export function useAramaParametreleri(dinamik: string[] = []): SP {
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
export function useParca(ad: string): string {
  const v = useLocalSearchParams()[ad];
  return Array.isArray(v) ? (v[0] ?? "") : (v ?? "");
}

/** Ekran verisi: ortak useVeri (anahtar değişince eski veriyi göstermez, eski panelin loading.tsx davranışı). */
export function useEkranVerisi<T>(ekran: string, params: Params = {}): VeriDurumu<T> {
  return useVeri<T>(ekran, params);
}

/** Veri gelene kadar iskelet, loader notFound() ederse eski panelin 404'ü, hata olursa uyarı; sonra ekran. */
export function Ekran<T>({
  v, children, header = false, stats = false,
}: { v: VeriDurumu<T>; children: (data: T) => ReactNode; header?: boolean; stats?: boolean }) {
  if (v.notFound) return <NotFound />;
  if (v.error && !v.data) {
    return (
      <Notice tone="danger">
        <Text className="text-sm text-danger">{v.error}</Text>
      </Notice>
    );
  }
  if (!v.data) return <PageSkeleton header={header} stats={stats} />;
  return <>{children(v.data)}</>;
}

/** Uygulama içi bağlantı (eski: next/link). Düz metin çocuk `textClassName` ile Text'e sarılır. */
export function Bag({
  href, className, textClassName, children, "aria-label": label, "aria-current": current,
}: {
  href: string;
  className?: string;
  textClassName?: string;
  children: ReactNode;
  "aria-label"?: string;
  "aria-current"?: "page" | "true";
}) {
  return (
    <Link href={href as Href} asChild>
      <LinkPressable className={className} aria-label={label} aria-current={current as "page" | undefined}>
        {typeof children === "string" || typeof children === "number" ? <Text className={textClassName}>{children}</Text> : children}
      </LinkPressable>
    </Link>
  );
}

/** Yatay sıra (eski: inline-flex / flex items-center). */
export function Sira({ children, className }: { children: ReactNode; className?: string }) {
  return <View className={className ? `flex-row ${className}` : "flex-row"}>{children}</View>;
}

/** Proje düzeni (başlık + sekmeler) verisini yeniler: eski panelde revalidatePath layout'u da yenilerdi. */
const ProjeYenile = createContext<() => void>(() => {});
export const ProjeYenileSaglayici = ProjeYenile.Provider;
export const useProjeYenile = () => useContext(ProjeYenile);
