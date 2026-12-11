/**
 * Operasyon ekranlarının (devriye, izinler, risk analizi, mesajlar, iş planlama, formlar, eğitimler, denetimler,
 * ziyaretçiler, vardiya, savunmalar, profil, panel, bildirimler, ara) ortak parçaları:
 * arama parametreleri, yükleme / 404 durumu, uygulama içi bağlantı, eylem düğmesi, belge indirme / silme.
 */
import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { Link, useLocalSearchParams, type Href } from "expo-router";
import { Alert, Platform, Pressable, Text, View } from "react-native";
import { Download, Loader2, Trash2 } from "lucide-react-native";
import { NotFound } from "~/components/not-found";
import { PageSkeleton } from "~/components/skeletons";
import { Notice, cn } from "~/components/ui";
import { Ikon } from "~/components/icon";
import { DisLink } from "~/components/dis-link";
import { ViewButton } from "~/components/doc-viewer";
import { ConfirmDialog, type ConfirmText } from "~/components/confirm-dialog";
import { Yonlendirme, eylem, form } from "~/lib/api";
import { git } from "~/lib/gezinme";
import type { VeriDurumu } from "~/lib/use-veri";
import { LinkPressable } from "~/components/link-pressable";

const web = Platform.OS === "web";

export type SP = Record<string, string | string[] | undefined>;

/* ------------------------------------------------------------------ */
/* Adres                                                               */
/* ------------------------------------------------------------------ */
/**
 * Sayfanın arama parametreleri (eski paneldeki `searchParams`). expo-router yerel parametreleri adresin dinamik
 * parçalarını da içerir (`id`); `dinamik` ile verilenler çıkarılır.
 */
export function useArama(dinamik: string[] = []): SP {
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
export function useParca(ad = "id"): string {
  const v = useLocalSearchParams()[ad];
  return Array.isArray(v) ? (v[0] ?? "") : (v ?? "");
}

/** Sekme başlığı: ~/lib/baslik (ekrandan çıkınca varsayılana döner). */
export { useBaslik } from "~/lib/baslik";

/* ------------------------------------------------------------------ */
/* Yükleme durumu                                                      */
/* ------------------------------------------------------------------ */
/** Veri gelene kadar iskelet, loader notFound() ederse eski panelin 404'ü, hata olursa uyarı; sonra ekran. */
export function Ekran<T>({
  v, children, header = false, stats = false,
}: { v: VeriDurumu<T>; children: (data: T) => ReactNode; header?: boolean; stats?: boolean }) {
  if (v.notFound) return <NotFound />;
  if (v.error && v.data === undefined) {
    return (
      <Notice tone="danger">
        <Text className="text-sm text-danger">{v.error}</Text>
      </Notice>
    );
  }
  if (v.data === undefined) return <PageSkeleton header={header} stats={stats} />;
  return <>{children(v.data)}</>;
}

/**
 * Bölüm düzeni ↔ sayfa: sayfadaki eylem bölüm verisini de değiştiriyorsa (eski panelde revalidatePath layout'u da
 * yenilerdi) düzenin yeniden yüklenmesi için.
 */
const Yenile = createContext<() => void>(() => {});
export const YenileSaglayici = Yenile.Provider;
export const useDuzenYenile = () => useContext(Yenile);

/* ------------------------------------------------------------------ */
/* Bağlantı / düğme                                                    */
/* ------------------------------------------------------------------ */
/** Uygulama içi bağlantı (eski: next/link). Düz metin çocuk `textClassName` ile Text'e sarılır. */
export function Bag({
  href, className, textClassName, children, "aria-label": label, "aria-current": current, title, onPress,
}: {
  href: string;
  className?: string;
  textClassName?: string;
  children: ReactNode;
  "aria-label"?: string;
  "aria-current"?: "page" | "true";
  title?: string;
  /** Gezinmeyle birlikte (ör. capaya ile karta kaydırma) */
  onPress?: () => void;
}) {
  const webTitle = web && title ? ({ title } as object) : null;
  return (
    <Link href={href as Href} onPress={onPress} asChild>
      <LinkPressable className={className} aria-label={label} aria-current={current as "page" | undefined} {...webTitle}>
        {typeof children === "string" || typeof children === "number" ? <Text className={textClassName}>{children}</Text> : children}
      </LinkPressable>
    </Link>
  );
}

/** Yatay sıra (eski: inline-flex / flex items-center). */
export function Sira({ children, className }: { children: ReactNode; className?: string }) {
  return <View className={cn("flex-row", className)}>{children}</View>;
}

/**
 * Eski paneldeki `<form action={fn}><input type="hidden" …/><button>…</button></form>`: düğmeye basınca aynı server
 * action FormData ile çağrılır (`alanlar`), sonra `onDone` (genelde ekranın `reload`'u). Action yönlendirirse oraya gidilir.
 * `args` verilirse FormData yerine bu argümanlar gönderilir (ör. `{ id }` nesnesi alan action'lar).
 */
export function EylemDugmesi({
  ad, alanlar, args, className, textClassName, children, disabled, onDone, "aria-label": label, "aria-pressed": pressed, title,
}: {
  ad: string;
  alanlar?: Record<string, string | string[] | null | undefined>;
  args?: unknown[];
  className?: string;
  textClassName?: string;
  children: ReactNode;
  disabled?: boolean;
  onDone?: () => void;
  "aria-label"?: string;
  "aria-pressed"?: boolean;
  title?: string;
}) {
  const [busy, setBusy] = useState(false);
  const run = useEylem();
  const webTitle = web && title ? ({ title } as object) : null;
  return (
    <Pressable
      role="button"
      aria-label={label}
      aria-pressed={pressed}
      disabled={disabled || busy}
      aria-disabled={disabled || busy || undefined}
      className={className}
      {...webTitle}
      onPress={async () => {
        setBusy(true);
        try {
          await run(ad, ...(args ?? [form(alanlar ?? {})]));
          onDone?.();
        } finally {
          setBusy(false);
        }
      }}
    >
      {typeof children === "string" ? <Text className={textClassName}>{children}</Text> : children}
    </Pressable>
  );
}

/**
 * Eylem çağırıcı: action redirect() ederse oraya gidilir (undefined döner); hata fırlatırsa web'de eski paneldeki
 * gibi hata ekranı yok, uyarı penceresi (alert) gösterilir; telefonda Alert.alert.
 */
export function useEylem() {
  return async function run<T = unknown>(ad: string, ...args: unknown[]): Promise<T | undefined> {
    try {
      return await eylem<T>(ad, ...args);
    } catch (e) {
      if (e instanceof Yonlendirme) {
        git(e.yol);
        return undefined;
      }
      const msg = e instanceof Error ? e.message : "İşlem tamamlanamadı. Lütfen tekrar deneyin.";
      if (web) {
        if (typeof window !== "undefined") window.alert(msg);
      } else Alert.alert("İşlem tamamlanamadı", msg);
      return undefined;
    }
  };
}

/* ------------------------------------------------------------------ */
/* Belgeler (eski panel src/components/doc-ui.tsx, delete-doc-button.tsx) */
/* ------------------------------------------------------------------ */
/** PDF indir bağlantısı (+ yanında "Görüntüle"). */
export function DownloadLink({
  id, label = "PDF indir", icon = true, className, view = true, title, base = "/api/documents",
}: {
  id: string; label?: string; icon?: boolean; className?: string; view?: boolean; title?: string; base?: string;
}) {
  const link = (
    <DisLink
      href={`${base}/${id}`}
      title={label}
      className={cn("inline-flex flex-row items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-sm font-medium text-brand hover:bg-brand-soft", className)}
    >
      {icon && <Ikon icon={Download} className="size-4 text-brand" />}
      <Text className="text-sm font-medium text-brand">{label}</Text>
    </DisLink>
  );
  if (!view) return link;
  return (
    <View className="inline-flex flex-row items-center justify-end gap-2 whitespace-nowrap">
      {link}
      <ViewButton src={`${base}/${id}/view`} title={title ?? "Belge"} downloadHref={`${base}/${id}`} />
    </View>
  );
}

/** Kırmızı PDF rozeti + indirme (Denetimler listesindeki PDF ikonu gibi). */
export function PdfIcon({ id, title }: { id: string; title: string }) {
  return (
    <View className="inline-flex flex-row items-center gap-1.5">
      <DisLink
        href={`/api/documents/${id}`}
        title={`${title} — indir`}
        aria-label={`${title} PDF indir`}
        className="inline-flex items-center justify-center rounded-lg p-1.5 hover:bg-danger-soft"
      >
        <View className="grid size-8 place-items-center items-center justify-center rounded-md bg-danger">
          <Text className="text-[10px] font-bold text-white">PDF</Text>
        </View>
      </DisLink>
      <ViewButton src={`/api/documents/${id}/view`} title={title} downloadHref={`/api/documents/${id}`} />
    </View>
  );
}

/**
 * Listedeki "Sil" (eski DeleteDocButton): onay penceresi açar, belgeyi siler (`documents.deleteDocument` ya da `ad`),
 * sonra `onDone` (ekranın reload'u).
 */
export function DeleteDocButton({
  id, title, back, className, ad = "documents.deleteDocument", confirm, extra, onDone, compact = false,
}: {
  id: string; title: string; back: string; className?: string;
  /** Dar tablo hücresi için yalnız çöp kutusu simgesi */
  compact?: boolean;
  /** eylem adı ("<dosya>.<fonksiyon>") */
  ad?: string;
  confirm?: Partial<ConfirmText>;
  extra?: Record<string, string>;
  onDone?: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const run = useEylem();
  return (
    <View className={cn("inline", className)}>
      <ConfirmDialog
        title={`“${title}” silinsin mi?`}
        description="Kayıt ve yüklenen dosya kalıcı olarak silinir. Bu işlem geri alınamaz."
        {...confirm}
        onConfirm={async () => {
          setBusy(true);
          try {
            await run(ad, form({ id, back, ...extra }));
            onDone?.();
          } finally {
            setBusy(false);
          }
        }}
      >
        <Pressable
          role="button"
          disabled={busy}
          aria-label={`${title} — sil`}
          className={
            compact
              ? "inline-flex flex-row items-center rounded-lg p-1.5 hover:bg-danger-soft disabled:opacity-60"
              : "inline-flex flex-row items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-sm font-medium text-danger hover:bg-danger-soft disabled:opacity-60"
          }
        >
          <Ikon icon={busy ? Loader2 : Trash2} className={cn("size-4", compact ? "text-muted" : "text-danger", busy && "animate-spin")} />
          {!compact && <Text className="text-sm font-medium text-danger">Sil</Text>}
        </Pressable>
      </ConfirmDialog>
    </View>
  );
}
