/**
 * Ana sayfa panosu (eski panel src/components/dashboard.tsx; merkez ve müşteri ortak). Veri: GET /api/v1/veri/merkez/_pano
 * (src/lib/loaders/merkez-pano.ts). Aynı metinler ve sınıflar.
 */
import { Platform, Text, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { ArrowRight, Building2, CalendarClock, FolderKanban, MessageSquare, Users } from "lucide-react-native";
import type { Pano } from "@/lib/loaders/merkez-pano";
import { Card, CardHeader, EmptyState, LineIcon, Stat, cn, lineColor } from "~/components/ui";
import { Ikon } from "~/components/icon";
import { Lnk } from "./ortak";

const web = Platform.OS === "web";

type Slice = { label: string; value: number; color: string };

/** Halka grafik (eski: src/components/donut.tsx, saf SVG). */
function Donut({ slices, centerLabel }: { slices: Slice[]; centerLabel: string }) {
  const total = slices.reduce((a, s) => a + s.value, 0);
  const r = 15.915;
  let offset = 25;
  return (
    <View className="flex flex-row flex-wrap items-center gap-6">
      <View role="figure" aria-label={`${centerLabel}: ${total}`} className="relative size-40 shrink-0">
        <Svg viewBox="0 0 42 42" width="100%" height="100%">
          <Circle cx="21" cy="21" r={r} fill="none" stroke={web ? "var(--border)" : "#e3e8f0"} strokeWidth="6" />
          {total > 0 &&
            slices.map((s) => {
              const pct = (s.value / total) * 100;
              const el = (
                <Circle
                  key={s.label}
                  cx="21" cy="21" r={r} fill="none" stroke={s.color} strokeWidth="6"
                  strokeDasharray={`${pct} ${100 - pct}`} strokeDashoffset={offset}
                />
              );
              offset -= pct;
              return el;
            })}
        </Svg>
        <View className="absolute inset-0 items-center justify-center">
          <Text className="block text-center text-2xl font-bold tabular-nums text-fg">{total}</Text>
          <Text className="block text-center text-[11px] text-muted">{centerLabel}</Text>
        </View>
      </View>
      <View role="list" className="min-w-40 flex-1 gap-2.5">
        {slices.map((s) => (
          <View role="listitem" key={s.label} className="flex flex-row items-center gap-2.5">
            <View aria-hidden className="size-2.5 rounded-full" style={{ backgroundColor: s.color }} />
            <Text className="flex-1 text-sm text-fg">{s.label}</Text>
            <Text className="text-sm font-semibold tabular-nums text-fg">{s.value}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

export function Dashboard({ data }: { data: Pano }) {
  const { staff } = data;
  return (
    <View className="gap-6">
      {/* service line cards */}
      <View className={cn("gap-4", web ? "grid" : "")} style={web ? ({ gridTemplateColumns: "repeat(auto-fit, minmax(16rem, 1fr))" } as object) : undefined}>
        {data.lines.map((l) => (
          <Lnk
            key={l.code}
            href={staff ? `/merkez/projeler?hat=${l.code}` : `/personel?hat=${l.code}`}
            className="group relative flex min-h-36 flex-col justify-between overflow-hidden rounded-2xl p-5 shadow-card transition hover:-translate-y-0.5"
          >
            <View
              aria-hidden
              className="absolute inset-0"
              style={
                web
                  ? ({ backgroundImage: `linear-gradient(135deg, ${lineColor(l.code)}, color-mix(in oklab, ${lineColor(l.code)} 78%, black))` } as object)
                  : { backgroundColor: lineColor(l.code) }
              }
            />
            <LineIcon name={l.icon} className="size-10 text-white opacity-95" />
            <View>
              <Text className="text-lg font-semibold text-white">{l.title}</Text>
              <Text className="mt-0.5 text-sm text-white/85">{l.projects} aktif proje · {l.people} personel</Text>
              {!staff && l.names.length > 0 && (
                <Text numberOfLines={2} className="mt-1 line-clamp-2 text-xs text-white/75">{l.names.join(" · ")}</Text>
              )}
            </View>
            <Ikon icon={ArrowRight} className="absolute bottom-5 right-5 size-6 text-white transition-transform group-hover:translate-x-1" />
            <View aria-hidden className="pointer-events-none absolute -right-6 -top-6 size-28 rounded-full bg-white/10" />
          </Lnk>
        ))}
        {data.lines.length === 0 && (
          <Card className="col-span-full">
            <EmptyState title="Henüz size atanmış bir hizmet alanı yok" description="Merkez projenizi tanımladığında burada görünür." />
          </Card>
        )}
      </View>

      {/* stat tiles */}
      <View className={cn("gap-4", web ? "grid sm:grid-cols-2 xl:grid-cols-4" : "")}>
        {data.orgCount !== null && <Stat label="Toplam Müşteri" value={data.orgCount} icon={Building2} tone="blue" />}
        <Stat label="Aktif Proje" value={data.liveProjects} icon={FolderKanban} tone="emerald" />
        <Stat label="Personel Sayısı" value={data.totalPeople} icon={Users} tone="violet" />
        {data.expiring !== null && <Stat label="Yaklaşan Sözleşme" value={data.expiring} hint="60 gün içinde biten projeler" icon={CalendarClock} tone="amber" />}
        {data.unreadThreads !== null && <Stat label="Okunmamış Mesaj" value={data.unreadThreads} icon={MessageSquare} tone="blue" />}
      </View>

      <View className={cn("gap-6", web ? "grid lg:grid-cols-2" : "")}>
        <Card>
          <CardHeader title="Proje Bazlı Personel Dağılımı" description="Hizmet alanına göre aktif personel" />
          <View className="p-5">
            {data.totalPeople === 0 ? (
              <EmptyState title="Henüz atanmış personel yok" />
            ) : (
              <Donut centerLabel="personel" slices={data.slices.map((s) => ({ label: s.label, value: s.value, color: lineColor(s.code) }))} />
            )}
          </View>
        </Card>

        <Card>
          <CardHeader title="Son Mesajlar" action={<Lnk href="/mesajlar" textClassName="text-sm font-medium text-brand">Tümü</Lnk>} />
          {data.recent.length === 0 ? (
            <EmptyState title="Henüz mesaj yok" />
          ) : (
            <View role="list" className="divide-y divide-border">
              {data.recent.map((m) => (
                <View role="listitem" key={m.id}>
                  <Lnk href={`/mesajlar/${m.thread_id}`} className="flex flex-row items-start gap-3 px-5 py-3 hover:bg-surface-2">
                    <View
                      aria-hidden
                      className="mt-0.5 size-9 shrink-0 items-center justify-center rounded-full"
                      style={{ backgroundColor: web ? (m.staffSender ? "var(--navy)" : "var(--brand)") : m.staffSender ? "#0c1f45" : "#1f6fe5" }}
                    >
                      <Text className="text-xs font-bold text-white">{m.initials}</Text>
                    </View>
                    <View className="min-w-0 flex-1">
                      <View className="flex flex-row items-baseline justify-between gap-3">
                        <Text numberOfLines={1} className="shrink truncate font-medium text-fg">{m.from}</Text>
                        <Text className="shrink-0 text-xs text-muted">{m.at}</Text>
                      </View>
                      <Text numberOfLines={1} className="block truncate text-sm text-muted">{m.text}</Text>
                    </View>
                  </Lnk>
                </View>
              ))}
            </View>
          )}
        </Card>
      </View>
    </View>
  );
}
