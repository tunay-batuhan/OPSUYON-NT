/**
 * Takvim (eski panelde react-day-picker + src/components/calendar-styles.ts görünümü). Aralık seçici
 * (date-range-field) ve form tarih alanları ortak kullanır.
 *  - Hafta pazartesi başlar, Türkçe ay / gün adları.
 *  - Gün düğmesinin adı react-day-picker'daki gibi uzun tarihtir: "4 Aralık 2026 Cuma" (bugün: "Bugün, …").
 *  - Ay geçişi: "Önceki aya git" / "Sonraki aya git"; yıl geçişi (geçmiş yıl izinleri için): "Önceki yıla git" / "Sonraki yıla git".
 */
import { Pressable, Text, View, type Role } from "react-native";
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react-native";
import { cn } from "./cn";
import { Ikon } from "./icon";

export const TR_MONTHS = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
const TR_DAYS_LONG = ["Pazar", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"];
const TR_DAYS_SHORT = ["Pt", "Sa", "Ça", "Pe", "Cu", "Ct", "Pz"];

/** "YYYY-AA-GG" ↔ yerel gece yarısı (yalnızca takvim günü; saat dilimi önemsiz). Eski panel calendar-styles.ts ile aynı. */
export const toDate = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};
export const toStr = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const fmtDay = (s: string) => s.split("-").reverse().join(".");
export const addDays = (s: string, n: number) => {
  const d = toDate(s);
  d.setDate(d.getDate() + n);
  return toStr(d);
};
/** Ayın ilk günü (YYYY-AA-01), `n` ay ileri/geri. */
export const addMonths = (month: string, n: number) => {
  const d = toDate(month.slice(0, 8) + "01");
  d.setMonth(d.getMonth() + n);
  return toStr(d);
};

const dayName = (s: string, today: string) => {
  const d = toDate(s);
  const name = `${d.getDate()} ${TR_MONTHS[d.getMonth()]} ${d.getFullYear()} ${TR_DAYS_LONG[d.getDay()]}`;
  return s === today ? `Bugün, ${name}` : name;
};

/** Bir ayın haftaları (pazartesi başlangıçlı); ay dışı günler null. */
function weeks(month: string): (string | null)[][] {
  const first = toDate(month.slice(0, 8) + "01");
  const lead = (first.getDay() + 6) % 7;
  const days = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const cells: (string | null)[] = Array.from({ length: lead }, () => null);
  for (let i = 1; i <= days; i++) cells.push(toStr(new Date(first.getFullYear(), first.getMonth(), i)));
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
}

export function Calendar({
  month, onMonthChange, numberOfMonths = 1, min, max, today, from, to, onPick, onHover,
}: {
  /** Gösterilen ilk ay (YYYY-AA-GG; gün önemsiz) */
  month: string;
  onMonthChange: (month: string) => void;
  numberOfMonths?: number;
  /** Seçilebilecek en erken / en geç gün */
  min?: string;
  max?: string;
  /** Bugün (YYYY-AA-GG) */
  today: string;
  /** Seçili aralık (tek gün: from = to) */
  from?: string;
  to?: string;
  onPick: (day: string) => void;
  onHover?: (day: string) => void;
}) {
  const months = Array.from({ length: numberOfMonths }, (_, i) => addMonths(month, i));
  const canPrev = !min || addMonths(month, -1).slice(0, 7) >= min.slice(0, 7);
  const canNext = !max || addMonths(month, numberOfMonths).slice(0, 7) <= max.slice(0, 7);
  const canPrevYear = !min || addMonths(month, -12).slice(0, 7) >= min.slice(0, 7);
  const canNextYear = !max || addMonths(month, numberOfMonths + 11).slice(0, 7) <= max.slice(0, 7);
  const navBtn = (ok: boolean) => cn("flex size-8 items-center justify-center rounded-lg text-fg hover:bg-surface-2", !ok && "opacity-30");
  return (
    <View className="relative">
      <View className="absolute right-0 top-0 z-10 flex flex-row gap-1">
        <Pressable role="button" aria-label="Önceki yıla git" disabled={!canPrevYear} onPress={() => onMonthChange(addMonths(month, -12))} className={navBtn(canPrevYear)}>
          <Ikon icon={ChevronsLeft} className="size-4 text-fg" />
        </Pressable>
        <Pressable
          role="button"
          aria-label="Önceki aya git"
          disabled={!canPrev}
          onPress={() => onMonthChange(addMonths(month, -1))}
          className={cn("flex size-8 items-center justify-center rounded-lg text-fg hover:bg-surface-2", !canPrev && "opacity-30")}
        >
          <Ikon icon={ChevronLeft} className="size-4 text-fg" />
        </Pressable>
        <Pressable
          role="button"
          aria-label="Sonraki aya git"
          disabled={!canNext}
          onPress={() => onMonthChange(addMonths(month, 1))}
          className={cn("flex size-8 items-center justify-center rounded-lg text-fg hover:bg-surface-2", !canNext && "opacity-30")}
        >
          <Ikon icon={ChevronRight} className="size-4 text-fg" />
        </Pressable>
        <Pressable role="button" aria-label="Sonraki yıla git" disabled={!canNextYear} onPress={() => onMonthChange(addMonths(month, 12))} className={navBtn(canNextYear)}>
          <Ikon icon={ChevronsRight} className="size-4 text-fg" />
        </Pressable>
      </View>
      <View className="flex flex-col gap-4 md:flex-row">
        {months.map((m) => {
          const d = toDate(m);
          return (
            <View key={m} className="gap-2">
              <View className="flex h-8 flex-row items-center px-1">
                <Text className="text-sm font-semibold capitalize text-fg">{`${TR_MONTHS[d.getMonth()]} ${d.getFullYear()}`}</Text>
              </View>
              <View role="grid" aria-label={`${TR_MONTHS[d.getMonth()]} ${d.getFullYear()}`}>
                <View role="row" className="flex-row">
                  {TR_DAYS_SHORT.map((w) => (
                    <Text key={w} role="columnheader" className="w-9 pb-1 text-center text-xs font-medium text-muted">{w}</Text>
                  ))}
                </View>
                {weeks(m).map((week, wi) => (
                  <View key={wi} role="row" className="flex-row">
                    {week.map((day, di) => {
                      if (!day) return <View key={di} className="size-9" />;
                      const disabled = Boolean((min && day < min) || (max && day > max));
                      const inRange = Boolean(from && to && day >= from && day <= to);
                      const start = day === from;
                      const end = day === to;
                      const edge = start || end;
                      return (
                        <View
                          key={day}
                          role={"gridcell" as Role}
                          className={cn(
                            "size-9",
                            inRange && "bg-brand-soft",
                            start && "rounded-l-lg",
                            end && "rounded-r-lg",
                          )}
                        >
                          <Pressable
                            role="button"
                            aria-label={dayName(day, today)}
                            disabled={disabled}
                            onPress={() => onPick(day)}
                            onHoverIn={() => onHover?.(day)}
                            className={cn(
                              "flex size-9 items-center justify-center",
                              edge ? "rounded-lg bg-brand" : inRange ? "rounded-none" : "rounded-lg hover:bg-surface-2",
                              disabled && "opacity-40",
                            )}
                          >
                            <Text
                              className={cn(
                                "text-sm tabular-nums",
                                edge ? "text-white" : inRange ? "text-brand" : day === today ? "font-semibold text-brand" : "text-fg",
                                disabled && "text-muted",
                              )}
                            >
                              {toDate(day).getDate()}
                            </Text>
                          </Pressable>
                        </View>
                      );
                    })}
                  </View>
                ))}
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
}
