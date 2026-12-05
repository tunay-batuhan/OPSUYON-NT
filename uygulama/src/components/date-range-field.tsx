/**
 * Filtre çubuğu için tarih aralığı (eski panel src/components/date-range-field.tsx): takvimde başlangıç ve bitiş
 * gününe tıklanır (ya da hazır aralık seçilir), seçim bitince filtre kendiliğinden gönderilir. Değerler filtre
 * formunda `name` / `nameTo` (YYYY-AA-GG) adıyla gider.
 */
import { useEffect, useRef, useState, type ComponentRef } from "react";
import { Modal, Platform, Pressable, Text, View, useWindowDimensions } from "react-native";
import { CalendarDays, ChevronDown } from "lucide-react-native";
import { Calendar, addDays, fmtDay, toStr } from "./calendar";
import { cn } from "./cn";
import { useFilterForm } from "./filter-form";
import { Ikon } from "./icon";
import { inputClsOto } from "./ui";

const web = Platform.OS === "web";
const fmt = fmtDay;

export function DateRangeField({
  name, nameTo, from, to, min, max,
}: { name: string; nameTo: string; from: string; to: string; min?: string; max?: string }) {
  const form = useFilterForm();
  const { width } = useWindowDimensions();
  const [range, setRange] = useState({ from, to });
  const [open, setOpen] = useState(false);
  const [anchor, setAnchor] = useState<string | null>(null); // ilk tıklanan gün (bitiş bekleniyor)
  const [hover, setHover] = useState<string | null>(null);
  const [months, setMonths] = useState(1);
  const [month, setMonth] = useState(to);
  const box = useRef<ComponentRef<typeof View>>(null);

  // filtre formuna değerleri bildir (Filtrele düğmesi de bunları gönderir)
  useEffect(() => {
    form?.set(name, range.from);
    form?.set(nameTo, range.to);
  }, [form, name, nameTo, range]);

  const close = () => {
    setOpen(false);
    setAnchor(null);
    setHover(null);
  };

  // web: dışarı tıklayınca / Esc ile kapanır (yarım kalan seçim bırakılır)
  useEffect(() => {
    if (!open || !web) return;
    const onDown = (e: PointerEvent) => {
      const el = box.current as unknown as HTMLElement | null;
      if (!el?.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function commit(a: string, b: string) {
    const [f, t] = a <= b ? [a, b] : [b, a];
    setRange({ from: f, to: t });
    close();
    form?.set(name, f);
    form?.set(nameTo, t);
    form?.submit();
  }

  function pick(d: string) {
    if (!anchor) {
      setAnchor(d);
      setHover(d);
    } else commit(anchor, d);
  }

  // takvimde gösterilen aralık: seçim sürerken başlangıç ile imlecin üstündeki gün arası
  const shown = anchor
    ? (() => {
        const other = hover ?? anchor;
        return anchor <= other ? { from: anchor, to: other } : { from: other, to: anchor };
      })()
    : range;

  const today = max ?? toStr(new Date());
  const presets = [
    { label: "Bugün", from: today, to: today },
    { label: "Dün", from: addDays(today, -1), to: addDays(today, -1) },
    { label: "Son 7 gün", from: addDays(today, -6), to: today },
  ];
  const monthStart = `${today.slice(0, 8)}01`;
  presets.push({ label: "Bu ay", from: min && min > monthStart ? min : monthStart, to: today });
  presets.push({ label: min ? "Son 1 ay" : "Son 30 gün", from: min ?? addDays(today, -29), to: today });

  const label = range.from === range.to ? fmt(range.from) : `${fmt(range.from)} – ${fmt(range.to)}`;

  const panel = (
    <View
      role="dialog"
      aria-label="Tarih aralığı seçin"
      className={cn(
        "z-40 flex flex-col gap-3 rounded-2xl border border-border bg-surface p-3 shadow-lg sm:flex-row",
        web && "absolute left-0 top-full mt-2 max-w-[calc(100vw-2rem)]",
      )}
    >
      <View className="flex flex-row flex-wrap gap-1.5 sm:w-32 sm:flex-col sm:flex-nowrap sm:border-r sm:border-border sm:pr-3">
        {presets.map((p) => {
          const on = !anchor && p.from === range.from && p.to === range.to;
          return (
            <Pressable
              key={p.label}
              role="button"
              onPress={() => commit(p.from, p.to)}
              className={cn("rounded-lg px-2.5 py-1.5", on ? "bg-brand-soft" : "hover:bg-surface-2")}
            >
              <Text className={cn("text-left text-sm", on ? "font-medium text-brand" : "text-fg")}>{p.label}</Text>
            </Pressable>
          );
        })}
      </View>
      <View>
        <Calendar
          month={month}
          onMonthChange={setMonth}
          numberOfMonths={months}
          min={min}
          max={today}
          today={toStr(new Date())}
          from={shown.from}
          to={shown.to}
          onPick={pick}
          onHover={(d) => anchor && setHover(d)}
        />
        <Text className="mt-2 px-1 text-xs text-muted">
          {anchor ? `Başlangıç ${fmt(anchor)} — şimdi bitiş gününü seçin.` : "Başlangıç gününe, sonra bitiş gününe tıklayın."}
        </Text>
      </View>
    </View>
  );

  return (
    <View ref={box} className="relative">
      <Pressable
        role="button"
        onPress={() => {
          if (!open) {
            const two = width >= 768;
            setMonths(two ? 2 : 1);
            setMonth(two ? addDays(range.to, -31) : range.to);
          }
          setOpen((o) => !o);
          setAnchor(null);
        }}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={cn(inputClsOto, "flex h-9 min-w-56 flex-row items-center gap-2 pr-2 text-left")}
      >
        <Ikon icon={CalendarDays} className="size-4 shrink-0 text-muted" />
        <Text className="flex-1 text-sm tabular-nums text-fg">{label}</Text>
        <Ikon icon={ChevronDown} className="size-4 shrink-0 text-muted" />
      </Pressable>

      {open &&
        (web ? (
          panel
        ) : (
          <Modal visible transparent animationType="fade" onRequestClose={close}>
            <View className="flex-1 items-center justify-center p-4">
              <Pressable aria-hidden onPress={close} className="absolute inset-0 bg-slate-950/45" />
              {panel}
            </View>
          </Modal>
        ))}
    </View>
  );
}
