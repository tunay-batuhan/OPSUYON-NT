/**
 * Ana sayfa hero'sundaki panel çizimi (eski src/components/site/panel-preview.tsx): portalın görünüşünü anlatan SÜS
 * (gerçek veri değil, ekran okuyucuya kapalı). Görsel dosyası yok.
 */
import { Platform, Text, View } from "react-native";
import { BadgeCheck, CalendarCheck, CalendarOff, FileText, FolderOpen, LayoutDashboard, QrCode, ShieldCheck, Users, type LucideIcon } from "lucide-react-native";
import { cn } from "../cn";
import { Ikon } from "../icon";
import { LogoMark } from "../logo";
import { toneColor, type AccentTone } from "../ui";

const web = Platform.OS === "web";

const menu: { icon: LucideIcon; label: string; active?: boolean }[] = [
  { icon: LayoutDashboard, label: "Genel bakış", active: true },
  { icon: Users, label: "Personel" },
  { icon: CalendarCheck, label: "Puantaj" },
  { icon: CalendarOff, label: "İzinler" },
  { icon: QrCode, label: "Devriye" },
  { icon: FolderOpen, label: "Cari hesap" },
];

const bars = [38, 52, 46, 64, 58, 72, 66, 80, 74, 88, 82, 94];

const stats: { icon: LucideIcon; label: string; value: string; tone: AccentTone }[] = [
  { icon: Users, label: "Aktif personel", value: "128", tone: "blue" },
  { icon: CalendarCheck, label: "Puantaj", value: "%96", tone: "emerald" },
  { icon: CalendarOff, label: "İzin talebi", value: "4", tone: "amber" },
];

const rows: { icon: LucideIcon; title: string; meta: string; tone: AccentTone }[] = [
  { icon: QrCode, title: "Devriye turu · B Blok", meta: "12/12 nokta", tone: "emerald" },
  { icon: CalendarCheck, title: "Puantaj · Kasım", meta: "Yüklendi", tone: "blue" },
  { icon: FileText, title: "Bordro · Güvenlik", meta: "Paylaşıldı", tone: "violet" },
];

function ToneIcon({ icon, tone }: { icon: LucideIcon; tone: AccentTone }) {
  return (
    <View className="flex size-6 items-center justify-center rounded-md" style={{ backgroundColor: toneColor(tone, true) }}>
      <Ikon icon={icon} className="size-3.5" color={toneColor(tone)} />
    </View>
  );
}

export function PanelPreview() {
  return (
    <View aria-hidden className="relative select-none">
      {/* arka plan parıltısı */}
      {web && (
        <View className="pointer-events-none absolute -inset-6 rounded-[2rem] bg-[radial-gradient(closest-side,color-mix(in_oklab,var(--brand)_22%,transparent),transparent)]" />
      )}

      <View className="relative overflow-hidden rounded-2xl border border-border bg-surface shadow-[0_2px_4px_rgb(12_31_69/0.06),0_30px_60px_-12px_rgb(12_31_69/0.28)]">
        {/* tarayıcı çubuğu */}
        <View className="flex flex-row items-center gap-2 border-b border-border bg-surface-2 px-4 py-2.5">
          <View className="size-2.5 rounded-full bg-[#f87171]" />
          <View className="size-2.5 rounded-full bg-[#fbbf24]" />
          <View className="size-2.5 rounded-full bg-[#34d399]" />
          <View className="ml-3 flex h-6 flex-1 flex-row items-center gap-1.5 rounded-md bg-surface px-2.5">
            <Ikon icon={ShieldCheck} className="size-3 text-success" />
            <Text className="text-[11px] text-muted">opsuyon.com/merkez</Text>
          </View>
        </View>

        <View className={web ? "grid grid-cols-[8.5rem_1fr]" : "flex flex-row"}>
          {/* yan menü */}
          <View className={cn("flex flex-col gap-1 bg-navy px-2.5 py-3", !web && "w-[8.5rem]")}>
            <View className="mb-2 flex flex-row items-center gap-1.5 px-1.5">
              <View className="flex size-6 items-center justify-center rounded-full bg-white">
                <LogoMark gradientId="lm-ring-pv" className="size-6" />
              </View>
              <Text className="text-xs font-extrabold tracking-tight text-white">PSUYON</Text>
            </View>
            {menu.map(({ icon, label, active }) => (
              <View key={label} className={cn("flex flex-row items-center gap-2 rounded-md px-2 py-1.5", active && "bg-brand")}>
                <Ikon icon={icon} className={cn("size-3.5", active ? "text-white" : "text-[#bcd0f2]")} />
                <Text className={cn("text-[11px] font-medium", active ? "text-white" : "text-[#bcd0f2]")}>{label}</Text>
              </View>
            ))}
          </View>

          {/* içerik */}
          <View className={cn("gap-3 bg-bg/60 p-3.5", !web && "flex-1")}>
            <View className="flex flex-row items-center justify-between">
              <Text className="text-sm font-bold text-navy">Genel bakış</Text>
              <Text className="rounded-full bg-brand-soft px-2 py-0.5 text-[10px] font-semibold text-brand-hover">Kasım</Text>
            </View>

            <View className={web ? "grid grid-cols-3 gap-2" : "flex flex-row gap-2"}>
              {stats.map(({ icon, label, value, tone }) => (
                <View key={label} className={cn("rounded-lg border border-border bg-surface p-2", !web && "flex-1")}>
                  <ToneIcon icon={icon} tone={tone} />
                  <Text className="mt-1.5 text-base font-bold leading-none text-navy">{value}</Text>
                  <Text className="mt-1 text-[10px] text-muted">{label}</Text>
                </View>
              ))}
            </View>

            <View className="rounded-lg border border-border bg-surface p-2.5">
              <View className="flex flex-row items-center justify-between">
                <Text className="text-[11px] font-semibold text-navy">Devriye tamamlama</Text>
                <Text className="text-[10px] text-muted">son 12 gün</Text>
              </View>
              <View className="mt-2 flex h-14 flex-row items-end gap-1">
                {bars.map((h, i) => (
                  <View
                    key={i}
                    // web: renk sınıfla (react-native-web satır içi color-mix() değerini düşürür)
                    className={cn(
                      "flex-1 rounded-t-sm",
                      web && (i === bars.length - 1 ? "bg-brand" : "bg-[color-mix(in_oklab,var(--brand)_32%,var(--surface))]"),
                    )}
                    style={{ height: `${h}%`, ...(web ? null : { backgroundColor: i === bars.length - 1 ? "#1f6fe5" : "#a9c6f5" }) }}
                  />
                ))}
              </View>
            </View>

            <View className="gap-1.5">
              {rows.map(({ icon, title, meta, tone }) => (
                <View key={title} className="flex flex-row items-center gap-2 rounded-lg border border-border bg-surface px-2 py-1.5">
                  <ToneIcon icon={icon} tone={tone} />
                  <Text numberOfLines={1} className="flex-1 text-[11px] font-medium text-navy">{title}</Text>
                  <Text className="text-[10px] text-muted">{meta}</Text>
                </View>
              ))}
            </View>
          </View>
        </View>
      </View>

      {/* yüzen bildirim kartları */}
      <View className="site-float absolute -bottom-5 -left-6 hidden flex-row items-center gap-2.5 rounded-xl border border-border bg-surface px-3.5 py-2.5 shadow-card lg:flex">
        <View className="flex size-8 items-center justify-center rounded-lg bg-success-soft">
          <Ikon icon={QrCode} className="size-4 text-success" />
        </View>
        <View>
          <Text className="text-xs font-semibold text-navy">Nokta okutuldu</Text>
          <Text className="text-[11px] text-muted">Otopark girişi · 14:32</Text>
        </View>
      </View>
      <View className="site-float-slow absolute -right-4 -top-5 hidden flex-row items-center gap-2 rounded-xl border border-border bg-surface px-3 py-2 shadow-card lg:flex">
        <Ikon icon={BadgeCheck} className="size-5 text-brand" />
        <Text className="text-xs font-semibold text-navy">İzin onaylandı</Text>
      </View>
    </View>
  );
}
