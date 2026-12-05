/**
 * Ana sayfadaki "QR devriye" bölümü (eski src/components/site/patrol-showcase.tsx): solda anlatım, sağda hareketli
 * telefon çizimi (kamerada QR, tarama çizgisi, "Nokta okutuldu" bildirimi, tur ilerlemesi) ve arkasında kesikli rota.
 * Çizim SÜS (aria-hidden).
 */
import { Platform, Text, View, type Role } from "react-native";
import Svg, { Circle, G, Path, Rect } from "react-native-svg";
import { BadgeCheck, CheckCircle2, Circle as CircleIcon, Clock3, FileDown, MapPin, QrCode, Smartphone, type LucideIcon } from "lucide-react-native";
import { cn } from "../cn";
import { Ikon } from "../icon";

const web = Platform.OS === "web";
const NAVY = "#0a2a63";
const BRAND = "#1f6fe5";
const SUCCESS = "#159447";

/** QR görünümlü desen: üç köşe kare + sabit (her çizimde aynı) noktalar. */
function FakeQr() {
  const N = 21;
  const cells: [number, number][] = [];
  let seed = 7;
  const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  const inFinder = (x: number, y: number) => (x < 8 && y < 8) || (x > N - 9 && y < 8) || (x < 8 && y > N - 9);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (!inFinder(x, y) && rnd() > 0.52) cells.push([x, y]);
  const finder = (x: number, y: number) => (
    <G key={`${x}-${y}`}>
      <Rect x={x} y={y} width="7" height="7" rx="1.2" fill={NAVY} />
      <Rect x={x + 1} y={y + 1} width="5" height="5" rx="0.8" fill="white" />
      <Rect x={x + 2} y={y + 2} width="3" height="3" rx="0.6" fill={NAVY} />
    </G>
  );
  return (
    <Svg viewBox={`-1 -1 ${N + 2} ${N + 2}`} width="100%" height="100%">
      <Rect x="-1" y="-1" width={N + 2} height={N + 2} rx="2" fill="white" />
      {cells.map(([x, y]) => <Rect key={`${x}.${y}`} x={x + 0.1} y={y + 0.1} width="0.8" height="0.8" rx="0.2" fill={NAVY} />)}
      {finder(0, 0)}
      {finder(N - 7, 0)}
      {finder(0, N - 7)}
    </Svg>
  );
}

/** Arka plandaki kesikli rota + nokta işaretleri. */
function Route() {
  const marks: [number, number][] = [[40, 400], [90, 220], [140, 60], [360, 140], [370, 380]];
  return (
    <View className="pointer-events-none absolute inset-0">
      <Svg viewBox="0 0 400 460" width="100%" height="100%">
        <Path
          d="M40 400 C 20 300, 120 300, 90 220 S 30 90, 140 60 S 330 40, 360 140 S 300 300, 370 380"
          fill="none"
          stroke={BRAND}
          strokeOpacity={0.4}
          strokeWidth="3"
          strokeDasharray="10 14"
          strokeLinecap="round"
          {...(web ? ({ className: "site-dash" } as object) : null)}
        />
        {marks.map(([x, y], i) => (
          <G key={i}>
            <Circle cx={x} cy={y} r="14" fill={i < 3 ? SUCCESS : BRAND} fillOpacity={i < 3 ? 0.2 : 0.15} />
            <Circle cx={x} cy={y} r="6" fill={i < 3 ? SUCCESS : BRAND} fillOpacity={i < 3 ? 1 : 0.6} />
          </G>
        ))}
      </Svg>
    </View>
  );
}

const points = [
  { name: "Otopark girişi", time: "14:32", done: true },
  { name: "B Blok lobi", time: "14:41", done: true },
  { name: "Jeneratör odası", time: "14:50", done: true },
  { name: "Çatı kapısı", time: "", done: false },
  { name: "Arka bahçe", time: "", done: false },
];

const bullets: { icon: LucideIcon; text: string }[] = [
  { icon: Smartphone, text: "Uygulama yok: görevli kendi telefonunun kamerasıyla okutur." },
  { icon: QrCode, text: "Tur, “Devriye başlat / bitir” etiketi ve proje PIN’iyle başlar." },
  { icon: MapPin, text: "Tarayıcı izin verirse okutma konumu da kaydedilir." },
  { icon: FileDown, text: "Atlanan noktalar ve günlük rapor tek tıkla PDF." },
];

const corners = [
  "left-0 top-0 border-l-4 border-t-4 rounded-tl-xl",
  "right-0 top-0 border-r-4 border-t-4 rounded-tr-xl",
  "left-0 bottom-0 border-l-4 border-b-4 rounded-bl-xl",
  "right-0 bottom-0 border-r-4 border-b-4 rounded-br-xl",
];

export function PatrolShowcase() {
  return (
    <View
      nativeID="devriye"
      role={"region" as Role}
      aria-labelledby="devriye-baslik"
      className="relative scroll-mt-6 overflow-hidden border-y border-border bg-surface"
    >
      {web && <View aria-hidden className="site-grid pointer-events-none absolute inset-0 opacity-70" />}
      <View className={cn("relative mx-auto w-full max-w-6xl items-center gap-14 px-6 py-16 lg:py-24", web ? "grid lg:grid-cols-2" : "flex flex-col")}>
        {/* anlatım */}
        <View className="site-reveal w-full">
          <View className="flex flex-row">
            <View className="flex flex-row items-center gap-2 rounded-full bg-success-soft px-3 py-1">
              <Ikon icon={QrCode} className="size-4 text-[#0f7a3a]" />
              <Text className="text-sm font-semibold text-[#0f7a3a]">QR devriye sistemi</Text>
            </View>
          </View>
          <Text nativeID="devriye-baslik" role="heading" aria-level={2} className="mt-4 text-3xl font-bold tracking-tight text-navy sm:text-4xl">
            Devriye turları artık <Text className="site-mark">kayıt altında</Text>
          </Text>
          <Text className="mt-4 max-w-lg text-fg/80">
            Noktalara asılan QR etiketlerini görevli okutur; hangi noktanın ne zaman okutulduğu, hangisinin atlandığı anında
            panelinize düşer.
          </Text>
          <View role="list" className="mt-8 gap-4">
            {bullets.map(({ icon, text }) => (
              <View role="listitem" key={text} className="flex flex-row items-start gap-3">
                <View aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-navy shadow-card">
                  <Ikon icon={icon} className="size-5 text-white" />
                </View>
                <Text className="shrink pt-2 text-fg/85">{text}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* çizim */}
        <View aria-hidden className="site-reveal relative mx-auto w-full max-w-md select-none">
          <Route />

          {/* telefon */}
          <View className="site-float relative mx-auto w-[15.5rem] rounded-[2.6rem] border-[10px] border-navy bg-navy shadow-[0_30px_60px_-15px_rgb(12_31_69/0.45)] sm:w-[17rem]">
            <View className="absolute left-1/2 top-1.5 z-20 h-4 w-20 -translate-x-1/2 rounded-full bg-navy" />
            <View className="relative overflow-hidden rounded-[2rem] bg-[#0b1324]">
              {/* kamera görüntüsü */}
              <View className="relative aspect-[4/5] items-center justify-center bg-[radial-gradient(circle_at_50%_40%,#2a3a5c,#0b1324_70%)]">
                <View className="relative size-40 rounded-2xl bg-white p-2.5 shadow-lg">
                  <FakeQr />
                  {/* köşe çerçeveleri */}
                  {corners.map((c) => (
                    <View key={c} className={cn("absolute -m-3 size-8 border-accent", c)} />
                  ))}
                  {/* tarama çizgisi */}
                  <View className="site-scan absolute inset-x-1 h-0.5 rounded-full bg-accent shadow-[0_0_14px_4px_color-mix(in_oklab,var(--accent)_70%,transparent)]" />
                </View>
                <Text className="absolute bottom-3 text-[11px] font-medium text-white/70">QR kodu çerçeveye hizalayın</Text>
                {/* okutuldu bildirimi */}
                <View className="site-toast absolute inset-x-3 top-5 flex flex-row items-center gap-2.5 rounded-xl bg-white/95 px-3 py-2.5 shadow-lg">
                  <View className="relative flex size-8 shrink-0 items-center justify-center rounded-full bg-success">
                    <View className="site-pulse-ring absolute inset-0 rounded-full bg-success" />
                    <Ikon icon={BadgeCheck} className="relative size-4 text-white" />
                  </View>
                  <View className="min-w-0 shrink">
                    <Text className="text-xs font-bold text-navy">Nokta okutuldu</Text>
                    <Text numberOfLines={1} className="text-[11px] text-muted">Otopark girişi · 14:32</Text>
                  </View>
                </View>
              </View>
              {/* tur ilerlemesi */}
              <View className="gap-2 bg-surface px-3.5 pb-5 pt-3">
                <View className="flex flex-row items-center justify-between">
                  <Text className="text-[11px] font-semibold text-navy">Akşam turu</Text>
                  <Text className="text-[11px] font-semibold text-muted">3 / 5 nokta</Text>
                </View>
                <View className="h-1.5 overflow-hidden rounded-full bg-surface-2">
                  <View className="site-fill h-full w-3/5 rounded-full bg-gradient-to-r from-success to-brand" />
                </View>
                <View className="gap-1.5 pt-1">
                  {points.map((pt) => (
                    <View key={pt.name} className="flex flex-row items-center gap-2">
                      {pt.done ? <Ikon icon={CheckCircle2} className="size-3.5 text-success" /> : <Ikon icon={CircleIcon} className="size-3.5 text-border" />}
                      <Text className={cn("flex-1 text-[11px]", pt.done ? "font-medium text-navy" : "text-muted")}>{pt.name}</Text>
                      {pt.time ? <Text className="text-[11px] text-muted">{pt.time}</Text> : <Ikon icon={Clock3} className="size-3 text-muted/60" />}
                    </View>
                  ))}
                </View>
              </View>
            </View>
          </View>

          {/* yan kart: günlük rapor */}
          <View className="site-float-slow absolute -right-2 bottom-16 hidden flex-row items-center gap-2.5 rounded-xl border border-border bg-surface px-3.5 py-2.5 shadow-card sm:flex">
            <View className="flex size-8 items-center justify-center rounded-lg bg-danger-soft">
              <Ikon icon={FileDown} className="size-4 text-danger" />
            </View>
            <View>
              <Text className="text-xs font-semibold text-navy">Günlük rapor</Text>
              <Text className="text-[11px] text-muted">PDF · 1 nokta atlandı</Text>
            </View>
          </View>
        </View>
      </View>
    </View>
  );
}
