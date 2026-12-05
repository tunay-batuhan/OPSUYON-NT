/**
 * Form içi takvimli tarih alanları (eski panel src/components/forms/date-fields.tsx): tek tarih (`DateField`) ve
 * başlangıç–bitiş aralığı (`DateRangeFormField`). Değerler formda YYYY-AA-GG. Tetikleyici kutunun erişilebilir adı
 * alan etiketidir; açılan takvim role="dialog" ("Tarih seçin" / "Başlangıç ve bitiş seçin").
 */
import { useEffect, useId, useRef, useState, type ComponentRef, type ReactNode } from "react";
import { Modal, Platform, Pressable, Text, View, useWindowDimensions } from "react-native";
import { useFormContext, useFormState, useWatch } from "react-hook-form";
import { CalendarDays, ChevronDown } from "lucide-react-native";
import { Calendar, fmtDay, toStr } from "~/components/calendar";
import { Shell, control } from "~/components/forms/form";
import { Ikon } from "~/components/icon";
import { cn } from "~/components/ui";

const web = Platform.OS === "web";
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const opts = { shouldDirty: true, shouldValidate: true } as const;

/** Tetikleyici kutu + açılır takvim; dışarı tıklayınca veya Esc ile kapanır (telefonda pencere). */
function CalendarPopover({
  id, label, text, placeholder, invalid, describedBy, open, setOpen, align = "left", children,
}: {
  id: string; label: string; text: string; placeholder: string; invalid: boolean; describedBy?: string;
  open: boolean; setOpen: (v: boolean) => void; align?: "left" | "right"; children: ReactNode;
}) {
  const box = useRef<ComponentRef<typeof View>>(null);
  useEffect(() => {
    if (!open || !web) return;
    const onDown = (e: PointerEvent) => {
      const el = box.current as unknown as HTMLElement | null;
      if (!el?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, setOpen]);

  const panel = (
    <View
      role="dialog"
      aria-label={placeholder}
      className={cn(
        "z-40 max-w-[calc(100vw-2rem)] rounded-2xl border border-border bg-surface p-3 shadow-lg",
        web && "absolute top-full mt-2",
        web && (align === "right" ? "right-0" : "left-0"),
      )}
    >
      {children}
    </View>
  );

  return (
    <View ref={box} className={cn("relative", open && "z-40")}>
      <Pressable
        nativeID={id}
        role="button"
        aria-label={label}
        onPress={() => setOpen(!open)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-describedby={describedBy}
        className={cn(control, "flex h-10 flex-row items-center gap-2 pr-2 text-left", invalid && "border-danger bg-danger-soft/40")}
      >
        <Ikon icon={CalendarDays} className="size-4 shrink-0 text-muted" />
        <Text numberOfLines={1} className={cn("flex-1 truncate text-sm tabular-nums", text ? "text-fg" : "text-muted/60")}>{text || placeholder}</Text>
        <Ikon icon={ChevronDown} className="size-4 shrink-0 text-muted" />
      </Pressable>
      {open &&
        (web ? (
          panel
        ) : (
          <Modal visible transparent animationType="fade" onRequestClose={() => setOpen(false)}>
            <View className="flex-1 items-center justify-center p-4">
              <Pressable aria-hidden onPress={() => setOpen(false)} className="absolute inset-0 bg-slate-950/45" />
              {panel}
            </View>
          </Modal>
        ))}
    </View>
  );
}

/** Form içi tek tarih alanı (YYYY-AA-GG), takvimden seçilir. */
export function DateField({
  name, label, hint, required, className, align, clearable,
}: {
  name: string; label: string; hint?: string; required?: boolean; className?: string; align?: "left" | "right";
  /** isteğe bağlı tarih: seçiliyken altında "Tarihi temizle" çıkar */
  clearable?: boolean;
}) {
  const { control: ctl, setValue } = useFormContext();
  const { errors } = useFormState({ name });
  const value = (useWatch({ control: ctl, name }) as string) ?? "";
  const [open, setOpenState] = useState(false);
  const ok = ISO.test(value);
  const [month, setMonth] = useState(ok ? value : toStr(new Date()));
  const id = useId();
  const error = errors[name]?.message as string | undefined;
  const setOpen = (v: boolean) => {
    if (v) setMonth(ok ? value : toStr(new Date()));
    setOpenState(v);
  };
  return (
    <Shell id={id} label={label} hint={hint} required={required} error={error} className={cn(className, open && "z-40")}>
      <CalendarPopover
        id={id} label={label} text={ok ? fmtDay(value) : ""} placeholder="Tarih seçin" invalid={Boolean(error)}
        describedBy={error ? `${id}-err` : hint ? `${id}-hint` : undefined}
        open={open} setOpen={setOpen} align={align}
      >
        <Calendar
          month={month}
          onMonthChange={setMonth}
          today={toStr(new Date())}
          from={ok ? value : undefined}
          to={ok ? value : undefined}
          onPick={(day) => {
            setValue(name, day, opts);
            setOpen(false);
          }}
        />
      </CalendarPopover>
      {clearable && ok && (
        <Pressable role="button" onPress={() => setValue(name, "", opts)} className="mt-1 self-start">
          <Text className="text-xs text-muted underline hover:text-fg">Tarihi temizle</Text>
        </Pressable>
      )}
    </Shell>
  );
}

/**
 * Form içi tarih aralığı: takvimde başlangıç gününe, sonra bitiş gününe tıklanır; iki alan (`name`, `nameTo`)
 * birlikte dolar. `onRange` seçim bitince çağrılır (ör. gün sayısını güncellemek için).
 */
export function DateRangeFormField({
  name, nameTo, label, hint, required, className, align, onRange,
}: {
  name: string; nameTo: string; label: string; hint?: string; required?: boolean; className?: string; align?: "left" | "right";
  onRange?: (from: string, to: string) => void;
}) {
  const { control: ctl, setValue } = useFormContext();
  const { errors } = useFormState({ name: [name, nameTo] });
  const [from, to] = useWatch({ control: ctl, name: [name, nameTo] }) as string[];
  const { width } = useWindowDimensions();
  const [open, setOpenState] = useState(false);
  const [anchor, setAnchor] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [months, setMonths] = useState(1);
  const has = ISO.test(from ?? "") && ISO.test(to ?? "");
  const [month, setMonth] = useState(has ? from : toStr(new Date()));
  const id = useId();
  const error = (errors[name]?.message ?? errors[nameTo]?.message) as string | undefined;

  const setOpen = (v: boolean) => {
    if (v) {
      setMonths(width >= 768 ? 2 : 1);
      setMonth(has ? from : toStr(new Date()));
    }
    setOpenState(v);
    setAnchor(null);
    setHover(null);
  };

  function pick(d: string) {
    if (!anchor) {
      setAnchor(d);
      setHover(d);
      return;
    }
    const [f, t] = anchor <= d ? [anchor, d] : [d, anchor];
    setValue(name, f, opts);
    setValue(nameTo, t, opts);
    onRange?.(f, t);
    setOpen(false);
  }

  const shown = anchor
    ? (() => {
        const other = hover ?? anchor;
        return anchor <= other ? { from: anchor, to: other } : { from: other, to: anchor };
      })()
    : has
      ? { from, to }
      : { from: undefined, to: undefined };
  const text = has ? (from === to ? fmtDay(from) : `${fmtDay(from)} – ${fmtDay(to)}`) : "";

  return (
    <Shell id={id} label={label} hint={hint} required={required} error={error} className={cn(className, open && "z-40")}>
      <CalendarPopover
        id={id} label={label} text={text} placeholder="Başlangıç ve bitiş seçin" invalid={Boolean(error)}
        describedBy={error ? `${id}-err` : hint ? `${id}-hint` : undefined}
        open={open} setOpen={setOpen} align={align}
      >
        <Calendar
          month={month}
          onMonthChange={setMonth}
          numberOfMonths={months}
          today={toStr(new Date())}
          from={shown.from}
          to={shown.to}
          onPick={pick}
          onHover={(d) => anchor && setHover(d)}
        />
        <Text className="mt-2 px-1 text-xs text-muted">
          {anchor ? `Başlangıç ${fmtDay(anchor)} — şimdi son günü seçin.` : "Önce izin başlangıcına, sonra son güne tıklayın."}
        </Text>
      </CalendarPopover>
    </Shell>
  );
}
