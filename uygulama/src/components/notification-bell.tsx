/**
 * Canlı bildirim sayacı (eski panel src/components/notification-bell.tsx ile aynı kurallar).
 * /api/notifications/count yoklanır:
 *   - sekme görünürken 25 sn'de bir, sekmeye dönünce / pencere odaklanınca hemen (olaylar arası en az 2 sn),
 *     sayfa değişince 1.5 sn sonra (ilk açılışta değil);
 *   - sekme gizliyken (telefonda uygulama arka plandayken) yoklama durur.
 * Toplam artınca zil sallanır, rozet "pop" yapar ve ekran okuyucuya kibarca duyurulur. İlk çizimde animasyon yok.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Platform, Text, View } from "react-native";
import { Bell } from "lucide-react-native";
import { apiUrl } from "~/lib/api";
import { cn } from "./cn";
import { Ikon } from "./icon";

const POLL_MS = 25_000;
const AFTER_NAV_MS = 1_500;
const EVENT_GAP_MS = 2_000;

const web = Platform.OS === "web";

type Counts = { total: number; unread: number };
type Live = Counts & { ringTotal: number; ringUnread: number; announce: string };

function advance(s: Live, next: Counts): Live {
  if (next.total === s.total && next.unread === s.unread) return s;
  const moreTotal = next.total > s.total;
  return {
    ...next,
    ringTotal: moreTotal ? s.ringTotal + 1 : s.ringTotal,
    ringUnread: next.unread > s.unread ? s.ringUnread + 1 : s.ringUnread,
    announce: moreTotal ? `Yeni bildirim var. Toplam ${next.total} bildirim.` : s.announce,
  };
}

/** Sekme / uygulama görünür mü (web: document.visibilityState, telefon: AppState). */
function isVisible() {
  if (web) return typeof document === "undefined" || document.visibilityState === "visible";
  return AppState.currentState === "active";
}

/**
 * Görünürlük değişimini ve (web) pencere odağını dinler. Dönen fonksiyon dinleyicileri kaldırır.
 */
function subscribeVisibility(onChange: (visible: boolean) => void, onFocus: () => void): () => void {
  if (web) {
    const onVis = () => onChange(document.visibilityState === "visible");
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("focus", onFocus);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("focus", onFocus);
    };
  }
  const sub = AppState.addEventListener("change", (s) => onChange(s === "active"));
  return () => sub.remove();
}

export function useLiveNotifications(serverTotal: number, serverUnread: number, pathname: string, hazir = true): Live {
  const [live, setLive] = useState<Live>({ total: serverTotal, unread: serverUnread, ringTotal: 0, ringUnread: 0, announce: "" });

  // Kabuk verisi yeniden yüklenip yeni sayılar gelirse (ör. eylem sonrası) onları da al.
  // hazir=false: kabuk verisi henüz gelmedi (yer tutucu sayılar); ilk gerçek sayılar zil çaldırmadan yerleşir.
  const [server, setServer] = useState<Counts & { hazir: boolean }>({ total: serverTotal, unread: serverUnread, hazir });
  if (server.total !== serverTotal || server.unread !== serverUnread || server.hazir !== hazir) {
    setServer({ total: serverTotal, unread: serverUnread, hazir });
    if (server.hazir) setLive((s) => advance(s, { total: serverTotal, unread: serverUnread }));
    else setLive({ total: serverTotal, unread: serverUnread, ringTotal: 0, ringUnread: 0, announce: "" });
  }

  const inflight = useRef<AbortController | null>(null);
  const lastEventLoad = useRef(0);

  const load = useCallback(async () => {
    inflight.current?.abort();
    const ctrl = new AbortController();
    inflight.current = ctrl;
    try {
      const res = await fetch(apiUrl("/api/notifications/count"), { cache: "no-store", credentials: "include", signal: ctrl.signal });
      if (!res.ok) return;
      const d = (await res.json()) as { total?: unknown; unread_threads?: unknown };
      if (typeof d.total !== "number" || typeof d.unread_threads !== "number") return;
      const next = { total: d.total, unread: d.unread_threads };
      setLive((s) => advance(s, next));
    } catch {
      // ağ hatası / iptal: bir sonraki yoklamada yeniden denenir
    } finally {
      if (inflight.current === ctrl) inflight.current = null;
    }
  }, []);

  // Periyodik yoklama; sekme gizliyken durur.
  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined;
    const start = () => {
      if (timer === undefined) timer = setInterval(() => void load(), POLL_MS);
    };
    const stop = () => {
      if (timer !== undefined) clearInterval(timer);
      timer = undefined;
    };
    const onEvent = () => {
      if (!isVisible()) return;
      const now = Date.now();
      if (now - lastEventLoad.current < EVENT_GAP_MS) return;
      lastEventLoad.current = now;
      void load();
    };
    if (isVisible()) start();
    const unsubscribe = subscribeVisibility((visible) => {
      if (visible) {
        start();
        onEvent();
      } else {
        stop();
      }
    }, onEvent);
    return () => {
      stop();
      unsubscribe();
      inflight.current?.abort();
    };
  }, [load]);

  // Sayfa değişince (ör. konu açıldı → okundu) kısa gecikmeyle tazele; ilk açılışta değil.
  const firstPath = useRef(true);
  useEffect(() => {
    if (firstPath.current) {
      firstPath.current = false;
      return;
    }
    const t = setTimeout(() => void load(), AFTER_NAV_MS);
    return () => clearTimeout(t);
  }, [pathname, load]);

  return live;
}

/** Zil simgesi; `ring` artınca yeniden takılıp sallanma animasyonunu oynatır (0 → animasyon yok). */
export function RingingBell({ ring, className }: { ring: number; className?: string }) {
  return (
    <View key={ring} className={cn("block", ring > 0 && "notif-ring")} aria-hidden>
      <Ikon icon={Bell} className={className} />
    </View>
  );
}

/** Sayaç rozeti; `pop` artınca "pop" animasyonu oynar. */
export function NotifBadge({ n, pop }: { n: number; pop: number }) {
  if (!n) return null;
  return (
    <View
      key={pop}
      className={cn(
        "absolute flex items-center justify-center rounded-full bg-[var(--tone-amber)] px-1",
        // telefonda çerçeve (ring yok) rozeti büyütür: simgenin üstünü örtmesin diye sağa kaydırılır
        web ? "-right-1 -top-1 min-w-5 ring-2 ring-white" : "-right-3.5 -top-1.5 min-w-[18px] border-[1.5px] border-white",
        pop > 0 && "notif-pop",
      )}
    >
      <Text className={cn("font-bold text-white", web ? "text-[11px] leading-5" : "text-[10px] leading-4")}>{n > 99 ? "99+" : n}</Text>
    </View>
  );
}

/** Ekran okuyucular için kibar duyuru (yalnızca yeni bildirim gelince dolar). */
export function NotifAnnouncer({ text }: { text: string }) {
  return (
    <Text className="sr-only" role="status" aria-live="polite" aria-atomic>
      {text}
    </Text>
  );
}
