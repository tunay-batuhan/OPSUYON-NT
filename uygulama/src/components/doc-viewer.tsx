/**
 * Belge görüntüleyici (eski panel src/components/doc-viewer.tsx). Sayfadaki her "Görüntüle" düğmesi belgeyi
 * indirmeden sayfanın en altındaki görüntüleyicide açar ve oraya kaydırır. Sayfa değişince görüntüleyici kendiliğinden
 * kapanır. Sağlayıcı ve görüntüleyici kabukta (app-shell) sayfa içeriğini sarar; sayfalar yalnızca `ViewButton` kullanır.
 *  - Web: <iframe> (eski panelle aynı), başlıkta "PDF indir" bağlantısı ve "Kapat" düğmesi ("Görüntüleyiciyi kapat").
 *  - Telefon: gömülü görüntüleyici yok. "Görüntüle" belgeyi sistem görüntüleyicisinde / tarayıcıda açar.
 *  - Sağlayıcı dışında (eski: yeni sekmede açan <a>): web'de yeni sekme bağlantısı.
 * Erişilebilir adlar eski panelle aynı: düğme "<başlık> — görüntüle" (aria-pressed), "PDF indir", "Görüntüleyiciyi kapat".
 */
import { createContext, createElement, useContext, useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from "react";
import { Platform, Pressable, Text, View } from "react-native";
import { usePathname } from "expo-router";
import { Download, Eye, X } from "lucide-react-native";
import { cn } from "./cn";
import { DisLink } from "./dis-link";
import { Ikon } from "./icon";
import { dosyaGoster } from "~/lib/dosya";

const web = Platform.OS === "web";

export type ViewDoc = { src: string; title: string; downloadHref?: string };
type Ctx = { current: ViewDoc | null; open: (d: ViewDoc) => void; close: () => void };

const ViewerCtx = createContext<Ctx | null>(null);

export function DocViewerProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [state, setState] = useState<{ path: string; doc: ViewDoc } | null>(null);
  const value = useMemo<Ctx>(
    () => ({
      // başka sayfaya geçilince (yol değişince) açık belge düşer
      current: state && state.path === pathname ? state.doc : null,
      open: (doc) => setState({ path: pathname, doc }),
      close: () => setState(null),
    }),
    [state, pathname],
  );
  return <ViewerCtx.Provider value={value}>{children}</ViewerCtx.Provider>;
}

/** Web'de <iframe>; telefonda çizilmez (belge sistem görüntüleyicisinde açılır). */
function Frame({ src, title }: { src: string; title: string }) {
  if (!web) return null;
  return createElement("iframe", { key: src, src, title, className: "h-[75vh] min-h-96 w-full bg-white" });
}

const smallBtn = "inline-flex flex-row items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-sm font-medium";

/** Sayfa içeriğinin altına konur; açık belge varsa onu gösterir. */
export function DocViewerHost() {
  const ctx = useContext(ViewerCtx);
  const ref = useRef<ComponentRef<typeof View>>(null);
  const current = ctx?.current ?? null;

  useEffect(() => {
    if (current && web) (ref.current as unknown as HTMLElement | null)?.scrollIntoView?.({ behavior: "smooth", block: "start" });
  }, [current]);

  if (!ctx || !current || !web) return null;
  return (
    <View ref={ref} nativeID="belge-goruntuleyici" className="mt-6 scroll-mt-20 overflow-hidden rounded-2xl border border-border bg-surface shadow-card print:hidden">
      <View className="flex flex-row flex-wrap items-center justify-between gap-3 border-b border-border bg-surface-2/60 px-5 py-3">
        <View className="flex min-w-0 shrink flex-row items-center gap-2">
          <Ikon icon={Eye} className="size-4 shrink-0 text-brand" />
          <Text numberOfLines={1} className="truncate font-semibold text-fg">{current.title}</Text>
        </View>
        <View className="flex flex-row items-center gap-2">
          {current.downloadHref && (
            <DisLink href={current.downloadHref} className={cn(smallBtn, "text-brand hover:bg-brand-soft")}>
              <Ikon icon={Download} className="size-4 text-brand" />
              <Text className="text-sm font-medium text-brand">PDF indir</Text>
            </DisLink>
          )}
          <Pressable role="button" onPress={ctx.close} aria-label="Görüntüleyiciyi kapat" className={cn(smallBtn, "hover:bg-surface-2")}>
            <Ikon icon={X} className="size-4 text-fg" />
            <Text className="text-sm font-medium text-fg">Kapat</Text>
          </Pressable>
        </View>
      </View>
      <Frame src={current.src} title={current.title} />
    </View>
  );
}

/** "Görüntüle": belgeyi sayfanın altında açar (görüntüleyici yoksa yeni sekmede; telefonda sistem görüntüleyicisinde). */
export function ViewButton({
  src, title, downloadHref, label = "Görüntüle", className,
}: { src: string; title: string; downloadHref?: string; label?: string; className?: string }) {
  const ctx = useContext(ViewerCtx);
  const cls = cn(smallBtn, "text-fg hover:bg-surface-2");
  if (!ctx && web) {
    return (
      <DisLink href={src} target="_blank" rel="noreferrer" className={cn(cls, className)}>
        <Ikon icon={Eye} className="size-4 text-fg" />
        <Text className="text-sm font-medium text-fg">{label}</Text>
      </DisLink>
    );
  }
  const name = `${title} — ${label.toLowerCase()}`;
  if (!web) {
    return (
      <Pressable role="button" aria-label={name} onPress={() => dosyaGoster(src, title)} className={cn(cls, className)}>
        <Ikon icon={Eye} className="size-4 text-fg" />
        <Text className="text-sm font-medium text-fg">{label}</Text>
      </Pressable>
    );
  }
  const active = ctx?.current?.src === src;
  return (
    <Pressable
      role="button"
      onPress={() => ctx?.open({ src, title, downloadHref })}
      aria-label={name}
      aria-pressed={active}
      className={cn(cls, active && "border-brand bg-brand-soft text-brand", className)}
    >
      <Ikon icon={Eye} className={cn("size-4", active ? "text-brand" : "text-fg")} />
      <Text className={cn("text-sm font-medium", active ? "text-brand" : "text-fg")}>{label}</Text>
    </Pressable>
  );
}
