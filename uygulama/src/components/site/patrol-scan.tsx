/**
 * QR etiketinin açtığı devriye ekranı (eski src/components/patrol-scan.tsx; metinler, roller ve akış aynı). Sunucu
 * işlemleri eskisiyle AYNI action'lar, eylem köprüsünden: patrol.checkPatrolPin, patrol-tour.tourScan / tourStart /
 * tourEnd / tourResume. Tur anahtarı eskisi gibi hem çerezde (opsuyon_devriye, sunucu yazar) hem yerel depoda durur.
 *  - "Devriye başlat / bitir" etiketi: tur yoksa PIN + ad → başlar; tur açıksa durum + "Devriyeyi bitir".
 *  - Nokta etiketi: tur bulunursa hiçbir şey sormadan kaydeder; birden fazla açık turda PIN + adla seçilir.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from "react";
import { Platform, Pressable, Text, TextInput, View } from "react-native";
import {
  AlertTriangle, CheckCircle2, ChevronLeft, CircleDot, Flag, Loader2, MapPin, MapPinOff, Play, Repeat, Search, UserRound,
} from "lucide-react-native";
import type { PinResult } from "@/app/actions/patrol";
import type { ScanLocation, TourInfo, TourResult } from "@/app/actions/patrol-tour";
import { fmtClock } from "@/lib/patrol";
import { cn } from "../cn";
import { Ikon } from "../icon";
import { btn, btnText, inputCls } from "../ui";
import { eylem } from "~/lib/api";

type Person = { id: string; name: string };
const LAST_KEY = "opsuyon:devriye:son";
const CONNECTION = "Bağlantı hatası. İnternetinizi kontrol edip tekrar deneyin.";
const web = Platform.OS === "web";

const vibrate = (p: number[]) => {
  try {
    (globalThis.navigator as Navigator | undefined)?.vibrate?.(p);
  } catch {
    /* titreşim yoksa sorun değil */
  }
};

/**
 * Konum isteğe bağlıdır: izin verilmezse ya da süre dolunca kayıt eldekiyle (ya da konumsuz) yapılır.
 * Telefon önce kaba (Wi-Fi/baz) konum verir, GPS birkaç saniyede oturur: `waitMs` boyunca gelenlerin en
 * isabetlisi alınır; `goodM` metre ya da daha iyisi gelirse beklenmez.
 */
function getLocation(waitMs: number, goodM: number): Promise<ScanLocation> {
  return new Promise((resolve) => {
    const geo = typeof navigator === "undefined" ? undefined : navigator.geolocation;
    if (!geo || typeof geo.watchPosition !== "function") return resolve(null);
    let best: ScanLocation = null;
    let watch: number | null = null;
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (watch != null) geo.clearWatch(watch);
      resolve(best);
    };
    const timer = setTimeout(finish, waitMs);
    try {
      watch = geo.watchPosition(
        (p) => {
          const accuracy = Number.isFinite(p.coords.accuracy) ? p.coords.accuracy : null;
          if (!best || best.accuracy == null || (accuracy != null && accuracy < best.accuracy)) best = { lat: p.coords.latitude, lng: p.coords.longitude, accuracy };
          if (accuracy != null && accuracy <= goodM) finish();
        },
        (e) => {
          if (e.code === e.PERMISSION_DENIED) finish(); // izin yok: beklemeye gerek yok
        },
        { enableHighAccuracy: true, timeout: waitMs, maximumAge: 0 },
      );
    } catch {
      finish();
    }
  });
}
/** Tur başlatma / bitirme: konum için biraz daha beklenir. Nokta okutmada görevli yürüyüştedir: kısa tutulur. */
const locSlow = () => getLocation(8000, 15);
const locFast = () => getLocation(4000, 25);

const readLast = () => {
  try {
    return localStorage.getItem(LAST_KEY);
  } catch {
    return null;
  }
};
const writeLast = (id: string) => {
  try {
    localStorage.setItem(LAST_KEY, id);
  } catch {
    /* kolaylık: saklanamazsa sorun değil */
  }
};

const minutesBetween = (a: string, b: string) => Math.max(0, Math.round((Date.parse(b) - Date.parse(a)) / 60000));
const duration = (min: number) => (min < 60 ? `${min} dk` : `${Math.floor(min / 60)} sa ${min % 60} dk`);

const focusEl = (el: unknown) => (el as { focus?: () => void } | null)?.focus?.();

function ErrorBox({ children }: { children: ReactNode }) {
  return (
    <View role="alert" className="flex flex-row items-start gap-2 rounded-lg bg-danger-soft px-3 py-2.5">
      <Ikon icon={AlertTriangle} className="mt-0.5 size-4 shrink-0 text-danger" />
      <Text className="shrink text-sm text-danger">{children}</Text>
    </View>
  );
}

function Strong({ children, className }: { children: ReactNode; className?: string }) {
  return <Text className={cn("font-semibold", className)}>{children}</Text>;
}

/** Büyük durum kutusu (eski: ortalanmış ikon + başlık + saat). */
function Card({ tone, role, className, children }: { tone: "success" | "warning" | "brand"; role: "status" | "alert"; className?: string; children: ReactNode }) {
  return (
    <View
      role={role}
      className={cn(
        "items-center rounded-xl p-5",
        tone === "success" ? "bg-success-soft" : tone === "warning" ? "bg-warning-soft" : "bg-brand-soft",
        className,
      )}
    >
      {children}
    </View>
  );
}
const cardTitle = "mt-3 text-center text-lg font-semibold text-fg";
const bigClock = "mt-1 text-center text-4xl font-semibold tabular-nums tracking-tight text-fg";

/** "3 / 8 nokta" çubuğu + kalan noktaların adları */
function Progress({ tour, title = "Kalan noktalar" }: { tour: TourInfo; title?: string }) {
  const total = tour.done + tour.missing.length;
  const pct = total ? Math.round((tour.done / total) * 100) : 100;
  return (
    <View className="mt-4 w-full">
      <View className="flex flex-row items-baseline justify-between gap-2">
        <Text className="text-sm font-medium text-fg">{tour.done} / {total} nokta okutuldu</Text>
        <Text className="text-xs text-muted">{tour.person}</Text>
      </View>
      <View className="mt-1.5 h-2 overflow-hidden rounded-full bg-black/10" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={tour.done}>
        <View className="h-full rounded-full bg-success transition-[width]" style={{ width: `${pct}%` }} />
      </View>
      {tour.missing.length > 0 && (
        <View className="mt-3">
          <Text className="text-xs font-medium uppercase tracking-wide text-muted">{title} ({tour.missing.length})</Text>
          <View role="list" className="mt-1.5 flex flex-row flex-wrap gap-1.5">
            {tour.missing.map((m) => (
              <View role="listitem" key={m} className="rounded-full border border-border bg-surface px-2.5 py-1">
                <Text className="text-xs text-fg">{m}</Text>
              </View>
            ))}
          </View>
        </View>
      )}
    </View>
  );
}

/** Metin düğmesi (eski <button className="… text-muted hover:text-fg">‹ PIN / Geri). */
function BackButton({ label, onPress, className }: { label: string; onPress: () => void; className?: string }) {
  return (
    <Pressable role="button" onPress={onPress} className={cn("group flex flex-row items-center gap-1", className)}>
      <Ikon icon={ChevronLeft} className="size-4 text-muted group-hover:text-fg" />
      <Text className="text-sm text-muted group-hover:text-fg">{label}</Text>
    </Pressable>
  );
}

/**
 * Proje PIN'i → personel listesinden ad. Yalnızca tur BAŞLATILIRKEN (ve projede birden fazla açık devriye varken
 * noktanın kimin devriyesine yazılacağını seçmek için) sorulur; nokta okutmalarında sorulmaz. Son seçilen ad bu telefonda hatırlanır.
 */
function PinAndName({
  code, busy, onPick, onBack, error, setError,
}: {
  code: string; busy: boolean; onPick: (pin: string, person: Person) => void; onBack?: () => void;
  error: string | null; setError: (e: string | null) => void;
}) {
  const [pin, setPin] = useState("");
  const [people, setPeople] = useState<Person[] | null>(null);
  const [filter, setFilter] = useState("");
  const [checking, setChecking] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const [last] = useState(readLast);

  const ordered = useMemo(() => {
    if (!people) return [];
    const q = filter.trim().toLocaleLowerCase("tr");
    const list = q ? people.filter((p) => p.name.toLocaleLowerCase("tr").includes(q)) : people;
    const mine = list.find((p) => p.id === last);
    return mine ? [mine, ...list.filter((p) => p !== mine)] : list;
  }, [people, filter, last]);

  async function sendPin() {
    if (checking || !/^\d{4}$/.test(pin)) return;
    setChecking(true);
    setError(null);
    try {
      const res = await eylem<PinResult>("patrol.checkPatrolPin", code, pin);
      if (res.ok) {
        if (res.people.length === 0) setError("Bu projede bugün görevli personel bulunamadı. Merkez ile iletişime geçin.");
        else setPeople(res.people);
      } else {
        vibrate([60, 40, 60]);
        setError(res.error);
        setPin("");
        focusEl(inputRef.current);
      }
    } catch {
      setError(CONNECTION);
    } finally {
      setChecking(false);
    }
  }

  if (people) {
    return (
      <View className="mt-5 gap-3">
        <View className="flex flex-row items-center justify-between gap-3">
          <Text className="text-sm font-medium text-fg">Adınızı seçin</Text>
          <BackButton
            label="PIN"
            onPress={() => {
              setPeople(null);
              setPin("");
              setError(null);
              setFilter("");
            }}
          />
        </View>
        {people.length > 8 && (
          <View className="relative">
            <Ikon icon={Search} className="pointer-events-none absolute left-3 top-3 size-4 text-muted" />
            <TextInput
              value={filter}
              onChangeText={setFilter}
              placeholder="Adınızı yazın…"
              autoComplete="off"
              aria-label="Ad ara"
              className={cn(inputCls, "pl-9")}
            />
          </View>
        )}
        {error && <ErrorBox>{error}</ErrorBox>}
        <View role="list" className="gap-2">
          {ordered.map((p) => (
            <View role="listitem" key={p.id}>
              <Pressable
                role="button"
                disabled={busy}
                aria-disabled={busy}
                onPress={() => {
                  setPicked(p.id);
                  writeLast(p.id);
                  onPick(pin, p);
                }}
                className={cn(
                  "flex min-h-14 w-full flex-row items-center gap-3 rounded-xl border px-4 transition-colors disabled:opacity-60",
                  busy && "opacity-60",
                  p.id === last ? "border-brand bg-brand-soft" : "border-border bg-surface hover:bg-surface-2",
                )}
              >
                {busy && picked === p.id ? (
                  <Ikon icon={Loader2} className="size-5 shrink-0 animate-spin text-brand" />
                ) : (
                  <Ikon icon={UserRound} className="size-5 shrink-0 text-muted" />
                )}
                <Text className="flex-1 text-left text-base font-medium text-fg">{p.name}</Text>
                {p.id === last && <Text className="text-xs font-normal text-brand">Son seçiminiz</Text>}
              </Pressable>
            </View>
          ))}
          {ordered.length === 0 && (
            <View role="listitem" className="py-4">
              <Text className="text-center text-sm text-muted">Bu adla personel yok.</Text>
            </View>
          )}
        </View>
        {busy && <Text role="status" className="text-center text-xs text-muted">Konum alınıyor, birkaç saniye sürebilir…</Text>}
      </View>
    );
  }

  const disabled = checking || pin.length !== 4;
  return (
    <View className="mt-5 gap-4">
      <View>
        <Text className="mb-1.5 text-sm font-medium text-fg">Proje PIN kodu</Text>
        <TextInput
          ref={inputRef}
          value={pin}
          onChangeText={(v) => setPin(v.replace(/\D/g, "").slice(0, 4))}
          onSubmitEditing={() => void sendPin()}
          inputMode="numeric"
          keyboardType="number-pad"
          autoComplete="off"
          autoFocus
          maxLength={4}
          placeholder="••••"
          aria-label="Proje PIN kodu"
          aria-describedby="pin-help"
          className={cn(inputCls, "h-16 text-center text-3xl tracking-[0.6em] tabular-nums")}
          {...(web ? ({ pattern: "[0-9]{4}" } as object) : null)}
        />
        <Text nativeID="pin-help" className="mt-1.5 text-xs text-muted">
          Merkezin verdiği 4 haneli PIN. Sonra listeden adınızı seçeceksiniz; noktalarda tekrar sorulmaz.
        </Text>
      </View>
      {error && <ErrorBox>{error}</ErrorBox>}
      <Pressable
        role="button"
        disabled={disabled}
        aria-disabled={disabled}
        onPress={() => void sendPin()}
        className={btn("primary", "md", cn("h-12 w-full", disabled && "opacity-60"))}
      >
        {checking ? (
          <>
            <Ikon icon={Loader2} className={cn("size-5 animate-spin", btnText("primary", "md"))} />
            <Text className={btnText("primary", "md", "text-base")}>Kontrol ediliyor…</Text>
          </>
        ) : (
          <Text className={btnText("primary", "md", "text-base")}>Devam</Text>
        )}
      </Pressable>
      {onBack && <BackButton label="Geri" onPress={onBack} className="mx-auto" />}
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Tur anahtarı: çerezin yanında telefonun yerel hafızasında da durur  */
/* ------------------------------------------------------------------ */
const TOKEN_KEY = "opsuyon:devriye:anahtar";
const TOKEN_MAX_AGE_MS = 12 * 60 * 60 * 1000;
function readStoredToken(): string | null {
  try {
    const raw = localStorage.getItem(TOKEN_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as { token?: string; at?: number };
    if (!v.token || !v.at || Date.now() - v.at > TOKEN_MAX_AGE_MS) return null;
    return v.token;
  } catch {
    return null;
  }
}
function storeToken(token: string | null) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, JSON.stringify({ token, at: Date.now() }));
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* saklanamazsa çerez ve sunucudaki "tek açık tur" kuralı yeter */
  }
}

export function PatrolScan({ code, kind, point, project }: { code: string; kind: "nokta" | "tur"; point: string; project: string | null }) {
  const [res, setRes] = useState<TourResult | null>(null);
  const [located, setLocated] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resume, setResume] = useState(false); // birden fazla açık tur → PIN + ad ile seç
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [newTour, setNewTour] = useState(false); // "bu devriye benim değil" → yeni devriye başlat
  const token = useRef<string | null>(null);
  const sent = useRef(false);

  const remember = (r: TourResult) => {
    if (!r.ok) return;
    if ("token" in r && r.token) {
      token.current = r.token;
      storeToken(r.token);
    }
    if (r.state === "ended") {
      token.current = null;
      storeToken(null);
    }
  };

  /** Sayfa açılınca: nokta ise (kısa konum beklemesiyle) kaydet; başlat/bitir ise durumu sor. */
  const scan = useCallback(async () => {
    setRes(null);
    setError(null);
    setResume(false);
    setConfirmEnd(false);
    setNewTour(false);
    try {
      const loc = kind === "tur" ? null : await locFast();
      const r = await eylem<TourResult>("patrol-tour.tourScan", code, loc, token.current);
      if (r.ok && r.state === "scanned") {
        setLocated(Boolean(loc));
        vibrate([90]);
      }
      if (r.ok && r.state === "no_tour") vibrate([60, 40, 60]);
      remember(r);
      setRes(r);
    } catch {
      setRes({ ok: false, error: CONNECTION });
    }
  }, [code, kind]);

  useEffect(() => {
    if (sent.current) return; // geliştirmede çift çalışmaya karşı
    sent.current = true;
    token.current = readStoredToken();
    void scan();
  }, [scan]);

  async function run(action: (loc: ScanLocation) => Promise<TourResult>, locate: () => Promise<ScanLocation>) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const loc = await locate();
      const r = await action(loc);
      if (r.ok) {
        vibrate([90]);
        setLocated(Boolean(loc));
        setResume(false);
        setConfirmEnd(false);
        setNewTour(false);
        remember(r);
        setRes(r);
      } else {
        vibrate([60, 40, 60]);
        setError(r.error);
      }
    } catch {
      setError(CONNECTION);
    } finally {
      setBusy(false);
    }
  }

  const header = (
    <>
      <View className="flex flex-row items-center gap-1.5">
        <Ikon icon={kind === "tur" ? Repeat : MapPin} className="size-3.5 text-muted" />
        <Text className="text-xs font-medium uppercase tracking-wide text-muted">{kind === "tur" ? "Devriye turu" : "Devriye noktası"}</Text>
      </View>
      <Text role="heading" aria-level={1} className="mt-1 text-2xl font-semibold tracking-tight text-fg">{point}</Text>
      {project && <Text className="mt-0.5 text-sm text-muted">{project}</Text>}
    </>
  );

  const noLoc = !located && (
    <View className="mt-3 flex flex-row items-center gap-1.5">
      <Ikon icon={MapPinOff} className="size-3.5 text-muted" />
      <Text className="text-xs text-muted">Konum alınamadı; kayıt konumsuz yapıldı.</Text>
    </View>
  );

  const startForm = (note: string, onBack?: () => void) => (
    <View className="mt-5">
      <View className="flex flex-row items-start gap-2 rounded-lg bg-brand-soft px-3 py-2.5">
        <Ikon icon={Play} className="mt-0.5 size-4 shrink-0 text-brand" />
        <Text className="shrink text-sm text-brand">{note}</Text>
      </View>
      <PinAndName
        code={code} busy={busy} error={error} setError={setError} onBack={onBack}
        onPick={(pin, p) => void run((loc) => eylem<TourResult>("patrol-tour.tourStart", code, pin, p.id, loc), locSlow)}
      />
    </View>
  );

  const body = (() => {
    if (!res) {
      return (
        <View role="status" className="mt-6 items-center gap-3 py-6">
          <Ikon icon={Loader2} className="size-10 animate-spin text-brand" />
          <Text className="text-center text-sm text-muted">{kind === "nokta" ? "Okutma kaydediliyor…" : "Devriye durumu alınıyor…"}</Text>
        </View>
      );
    }

    if (!res.ok) {
      return (
        <View className="mt-6 gap-4">
          <ErrorBox>{res.error}</ErrorBox>
          <Pressable role="button" onPress={() => void scan()} className={btn("secondary", "md", "h-12 w-full")}>
            <Text className={btnText("secondary", "md")}>Tekrar dene</Text>
          </Pressable>
        </View>
      );
    }

    // --- Projede birden fazla açık devriye: PIN + ad ile kendi devriyesini seç ---
    if (resume) {
      return (
        <View className="mt-5">
          <View className="rounded-lg bg-surface-2 px-3 py-2.5">
            <Text className="text-sm text-muted">PIN ve adınızla devam edin; bu nokta sizin devriyenize kaydedilir.</Text>
          </View>
          <PinAndName
            code={code} busy={busy} error={error} setError={setError}
            onBack={() => {
              setResume(false);
              setError(null);
            }}
            onPick={(pin, p) => void run((loc) => eylem<TourResult>("patrol-tour.tourResume", code, pin, p.id, loc), locFast)}
          />
        </View>
      );
    }

    switch (res.state) {
      // --- Başlat / bitir etiketi, tur bulunamadı: PIN + ad → başlat (kişinin açık turu varsa ona devam) ---
      case "start":
        return startForm(
          res.openTours > 0
            ? `Bu projede şu an ${res.openTours} devriye sürüyor. Kendi devriyenize devam etmek ya da yeni devriye başlatmak için PIN'i girip adınızı seçin.`
            : "Devriyeyi başlatmak için PIN'i girip adınızı seçin. Sonra noktalardaki QR kodlarını telefonunuzun kamerasıyla okutun.",
        );

      case "started":
        return (
          <View className="mt-6 gap-4">
            <Card tone="success" role="status">
              <Ikon icon={Play} className="size-12 text-success" />
              <Text className={cardTitle}>Devriye başladı</Text>
              <Text className={bigClock}>{fmtClock(res.scannedAt)}</Text>
              <Text className="mt-2 text-center text-sm text-fg">{res.tour.person}</Text>
              {noLoc}
              <Progress tour={res.tour} title="Okutulacak noktalar" />
            </Card>
            <Text className="text-center text-sm text-muted">
              Şimdi noktalardaki QR kodlarını telefonunuzun kamerasıyla okutun (sıra serbest). Bitirirken bu QR&apos;ı tekrar okutun.
            </Text>
          </View>
        );

      // --- Nokta okutuldu ama tur bulunamadı: kayıt yapılmadı ---
      case "no_tour":
        if (res.openTours > 0) {
          return (
            <View className="mt-6 gap-4">
              <Card tone="warning" role="alert">
                <Ikon icon={UserRound} className="size-12 text-warning" />
                <Text className={cardTitle}>Hangi devriye?</Text>
                <Text className="mt-1 text-center text-sm text-fg">
                  Bu projede şu an {res.openTours} devriye sürüyor. Bu nokta henüz <Strong>kaydedilmedi</Strong>; PIN ve adınızla kendi devriyenize kaydedin.
                </Text>
              </Card>
              <Pressable
                role="button"
                onPress={() => {
                  setResume(true);
                  setError(null);
                }}
                className={btn("primary", "md", "h-12 w-full")}
              >
                <Text className={btnText("primary", "md", "text-base")}>PIN ve adımla kaydet</Text>
              </Pressable>
            </View>
          );
        }
        return (
          <Card tone="warning" role="alert" className="mt-6">
            <Ikon icon={AlertTriangle} className="size-12 text-warning" />
            <Text className={cardTitle}>Devriye başlatılmamış</Text>
            <Text className="mt-1 text-center text-sm text-fg">
              Bu nokta <Strong>kaydedilmedi</Strong>. Önce <Strong>“Devriye başlat / bitir”</Strong> QR kodunu okutup devriyeyi başlatın.
            </Text>
            <Text className="mt-2 text-center text-xs text-muted">1 saatten uzun okutma yapılmadıysa devriye kendiliğinden kapanmış olabilir.</Text>
          </Card>
        );

      // --- Nokta kaydedildi ---
      case "scanned": {
        const allDone = res.tour.missing.length === 0;
        return (
          <Card tone="success" role="status" className="mt-6">
            <Ikon icon={CheckCircle2} className="size-12 text-success" />
            <Text className={cardTitle}>{res.duplicate ? "Zaten kaydedildi" : "Nokta okutuldu"}</Text>
            <Text className={bigClock}>{fmtClock(res.scannedAt)}</Text>
            {res.repeat && !res.duplicate && (
              <Text className="mt-2 text-center text-xs text-muted">Bu nokta bu turda daha önce de okutulmuştu; yeniden kaydedildi.</Text>
            )}
            {noLoc}
            <Progress tour={res.tour} />
            <Text className="mt-4 text-center text-sm font-medium text-fg">
              {allDone ? (
                <>
                  Tüm noktalar okutuldu. Şimdi <Strong>“Devriye başlat / bitir”</Strong> QR kodunu okutup devriyeyi bitirin.
                </>
              ) : (
                "Sonraki noktanın QR kodunu okutun."
              )}
            </Text>
          </Card>
        );
      }

      // --- Başlat / bitir etiketi, tur açık: durum + bitir (kendiliğinden bitmez) ---
      case "active": {
        if (newTour) {
          return startForm("Yeni devriye başlatmak için PIN'i girip adınızı seçin. Açık olan diğer devriye kapanmaz.", () => {
            setNewTour(false);
            setError(null);
          });
        }
        const missing = res.tour.missing.length;
        const tourId = res.tourId;
        const end = () => void run((loc) => eylem<TourResult>("patrol-tour.tourEnd", code, tourId, loc, token.current), locSlow);
        return (
          <View className="mt-6 gap-4">
            <Card tone="brand" role="status">
              <Ikon icon={CircleDot} className="size-10 text-brand" />
              <Text className={cardTitle}>Devriye devam ediyor</Text>
              <Text className="mt-1 text-center text-sm text-muted">
                Başlangıç {fmtClock(res.tour.startedAt, false)} · {duration(minutesBetween(res.tour.startedAt, new Date().toISOString()))}
              </Text>
              <Progress tour={res.tour} title="Okutulmayan noktalar" />
            </Card>
            {error && <ErrorBox>{error}</ErrorBox>}
            {confirmEnd ? (
              <View className="rounded-xl border border-warning/40 bg-warning-soft p-4">
                <Text className="text-sm font-medium text-fg">{missing} nokta okutulmadı. Devriye yine de bitirilsin mi?</Text>
                <Text className="mt-0.5 text-xs text-muted">Okutulmayan noktalar raporda “atlandı” olarak görünür.</Text>
                <View className="mt-3 flex flex-row gap-2">
                  <Pressable role="button" disabled={busy} aria-disabled={busy} onPress={() => setConfirmEnd(false)} className={btn("secondary", "md", "h-12 flex-1")}>
                    <Text className={btnText("secondary", "md")}>Vazgeç</Text>
                  </Pressable>
                  <Pressable role="button" disabled={busy} aria-disabled={busy} onPress={end} className={btn("danger", "md", "h-12 flex-1")}>
                    <Ikon icon={busy ? Loader2 : Flag} className={cn("size-5", btnText("danger", "md"), busy && "animate-spin")} />
                    <Text className={btnText("danger", "md")}>Yine de bitir</Text>
                  </Pressable>
                </View>
              </View>
            ) : (
              <>
                <Pressable
                  role="button"
                  disabled={busy}
                  aria-disabled={busy}
                  onPress={() => (missing > 0 ? setConfirmEnd(true) : end())}
                  className={btn("primary", "md", "h-14 w-full")}
                >
                  <Ikon icon={busy ? Loader2 : Flag} className={cn("size-5", btnText("primary", "md"), busy && "animate-spin")} />
                  <Text className={btnText("primary", "md", "text-base")}>Devriyeyi bitir</Text>
                </Pressable>
                <Text className="text-center text-sm text-muted">Devam edecekseniz bu sayfayı kapatıp noktaları okutmaya devam edin.</Text>
              </>
            )}
            {busy && <Text role="status" className="text-center text-xs text-muted">Konum alınıyor, birkaç saniye sürebilir…</Text>}
            {!res.mine && !busy && (
              <View className="border-t border-border pt-3">
                <Text className="text-center text-sm text-muted">
                  Bu devriye <Strong className="text-fg">{res.tour.person}</Strong> adına.{" "}
                  <Text
                    role="button"
                    onPress={() => {
                      setNewTour(true);
                      setError(null);
                    }}
                    className="font-medium text-brand underline-offset-2 hover:underline"
                  >
                    Siz başka biriyseniz yeni devriye başlatın
                  </Text>
                </Text>
              </View>
            )}
          </View>
        );
      }

      case "ended": {
        const missing = res.tour.missing.length;
        return (
          <Card tone={missing ? "warning" : "success"} role="status" className="mt-6">
            <Ikon icon={Flag} className={cn("size-12", missing ? "text-warning" : "text-success")} />
            <Text className={cardTitle}>{missing ? "Devriye bitti — eksik nokta var" : "Devriye tamamlandı"}</Text>
            <Text className={bigClock}>{fmtClock(res.scannedAt)}</Text>
            <Text className="mt-2 text-center text-sm text-fg">
              {res.tour.person} · süre {duration(minutesBetween(res.tour.startedAt, res.tour.endedAt ?? res.scannedAt))}
            </Text>
            {noLoc}
            <Progress tour={res.tour} title="Atlanan noktalar" />
            <Text className="mt-4 text-center text-sm text-muted">{missing ? "Atlanan noktalar raporda görünür." : "Tüm noktalar okutuldu. Kolay gelsin."}</Text>
          </Card>
        );
      }
    }
  })();

  return (
    <>
      {header}
      {body}
    </>
  );
}
