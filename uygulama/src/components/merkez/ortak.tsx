/**
 * Merkez ekranlarının ortak yardımcıları (yalnız bu alan; ~/components'teki ortak bileşenlerde olmayanlar):
 *  - useMerkezVeri: useVeri + eylemden sonra açık olan tüm merkez ekranlarını/layout'larını yenileme (eski: revalidatePath)
 *  - useArama: adresteki arama parametreleri (dinamik parçalar hariç)
 *  - useBaslik: sekme başlığı ("%s · OPSUYON", eski paneldeki metadata.title)
 *  - Ekran: yükleniyor / bulunamadı / hata durumları
 *  - Lnk: uygulama içi bağlantı (eski: next/link)
 *  - EylemDugmesi: eski paneldeki `<form action={serverAction}>` + gizli alanlar + düğme
 *  - Acilir: eski paneldeki <details>/<summary>
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useLocalSearchParams, type Href } from "expo-router";
import { Platform, Pressable, Text, View } from "react-native";
import { Notice } from "~/components/ui";
import { NotFound } from "~/components/not-found";
import { PageSkeleton } from "~/components/skeletons";
import { Yonlendirme, eylem, form } from "~/lib/api";
import { git } from "~/lib/gezinme";
import { useVeri, type VeriDurumu } from "~/lib/use-veri";
import { cn } from "~/components/cn";
import { LinkPressable } from "~/components/link-pressable";

/* ---------------------------------------------------------------- veri */

const listeners = new Set<() => void>();
/** Açık olan tüm merkez ekranlarının verisini yeniden yükler (eski paneldeki revalidatePath + yenileme). */
export function yenile() {
  listeners.forEach((f) => f());
}

export function useMerkezVeri<T>(ekran: string | null, params: Record<string, string | string[] | undefined> = {}): VeriDurumu<T> {
  const v = useVeri<T>(ekran, params);
  const reload = useRef(v.reload);
  reload.current = v.reload;
  useEffect(() => {
    const f = () => void reload.current();
    listeners.add(f);
    return () => {
      listeners.delete(f);
    };
  }, []);
  return v;
}

/** Adresteki arama parametreleri (Next sayfasının searchParams'ı); dinamik parçalar (ör. id) çıkarılır. */
export function useArama(omit: string[] = ["id"]): Record<string, string | string[] | undefined> {
  const all = useLocalSearchParams<Record<string, string | string[]>>();
  const out: Record<string, string | string[] | undefined> = {};
  for (const [k, v] of Object.entries(all)) if (!omit.includes(k)) out[k] = v;
  return out;
}

/** Dinamik parça (ör. [id]). */
export function useParca(name = "id"): string {
  const all = useLocalSearchParams<Record<string, string | string[]>>();
  const v = all[name];
  return Array.isArray(v) ? (v[0] ?? "") : (v ?? "");
}

/** Sekme başlığı: ~/lib/baslik (ekrandan çıkınca varsayılana döner). */
export { useBaslik } from "~/lib/baslik";

/** Yükleniyor → iskelet, notFound → 404, hata → uyarı; veri gelince içerik. */
export function Ekran<T>({ v, children, header = false }: { v: VeriDurumu<T>; children: (data: T) => ReactNode; header?: boolean }) {
  if (v.notFound) return <NotFound />;
  if (v.error) {
    return (
      <Notice tone="danger">
        <Text className="text-sm text-danger">{v.error}</Text>
      </Notice>
    );
  }
  if (v.data === undefined) return <PageSkeleton header={header} stats={false} />;
  return <>{children(v.data)}</>;
}

/* ---------------------------------------------------------------- bağlantı / düğme */

/** Uygulama içi bağlantı (eski: <Link href className>); düz metin çocuk `textClassName` ile Text'e sarılır. */
export function Lnk({
  href, className, textClassName, children, "aria-label": label,
}: { href: string; className?: string; textClassName?: string; children: ReactNode; "aria-label"?: string }) {
  return (
    <Link href={href as Href} asChild>
      <LinkPressable aria-label={label} className={className}>
        {typeof children === "string" || typeof children === "number" ? <Text className={textClassName}>{children}</Text> : children}
      </LinkPressable>
    </Link>
  );
}

/**
 * Eski paneldeki `<form action={fn}><input type="hidden" …/><button name value>…</button></form>`: düğmeye basınca aynı
 * server action FormData ile çağrılır, sonra açık merkez ekranları yenilenir. Action yönlendirirse oraya gidilir.
 */
export function EylemDugmesi({
  ad, alanlar, className, textClassName, children, disabled, "aria-label": label, "aria-pressed": pressed, onDone,
}: {
  ad: string;
  alanlar: Record<string, string | string[] | null | undefined>;
  className?: string;
  textClassName?: string;
  children: ReactNode;
  disabled?: boolean;
  "aria-label"?: string;
  "aria-pressed"?: boolean;
  onDone?: () => void;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <Pressable
      role="button"
      aria-label={label}
      aria-pressed={pressed}
      disabled={disabled || busy}
      aria-disabled={disabled || undefined}
      onPress={async () => {
        setBusy(true);
        try {
          await eylem(ad, form(alanlar));
          yenile();
          onDone?.();
        } catch (e) {
          if (e instanceof Yonlendirme) git(e.yol);
        } finally {
          setBusy(false);
        }
      }}
      className={className}
    >
      {typeof children === "string" ? <Text className={textClassName}>{children}</Text> : children}
    </Pressable>
  );
}

/** <details open={…}><summary>…</summary>…</details> */
export function Acilir({
  open: initial = false, summary, summaryClassName, className, children,
}: { open?: boolean; summary: ReactNode; summaryClassName?: string; className?: string; children: ReactNode }) {
  const [open, setOpen] = useState(initial);
  // veri değişip varsayılan açıklık değişirse (eski: sunucu yeniden çizer) izle
  const last = useRef(initial);
  if (last.current !== initial) {
    last.current = initial;
    if (open !== initial) setOpen(initial);
  }
  return (
    <View className={className}>
      <Pressable aria-expanded={open} onPress={() => setOpen((o) => !o)} className={cn("cursor-pointer", summaryClassName)}>
        {summary}
      </Pressable>
      {/* <details> gibi: kapalıyken içerik sayfada kalır ama gizlidir (testler gizli öğeleri de arayabilir) */}
      <View style={open ? undefined : { display: "none" }}>{children}</View>
    </View>
  );
}

/** Sayfa gövdesi: alt alta bloklar (eski: <> … </> ya da space-y-6). */
export function Dikey({ children, className }: { children: ReactNode; className?: string }) {
  return <View className={className}>{children}</View>;
}
