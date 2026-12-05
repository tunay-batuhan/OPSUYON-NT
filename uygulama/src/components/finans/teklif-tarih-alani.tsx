/**
 * Form içi tek tarih alanı (eski panel src/components/forms/date-fields.tsx → DateField): değer YYYY-AA-GG,
 * takvimden seçilir. Kutunun erişilebilir adı alan etiketi, metni seçili gün ("GG.AA.YYYY").
 * Web: kutunun altında açılır takvim (dışarı tıklayınca / Esc ile kapanır). Telefon: ortada pencere.
 * (Ortak bileşenlerde tek tarihli form alanı olmadığı için teklif formuna özel yazıldı.)
 */
import { useEffect, useId, useRef, useState, type ComponentRef } from "react";
import { Modal, Platform, Pressable, Text, View } from "react-native";
import { useFormContext, useFormState, useWatch } from "react-hook-form";
import { CalendarDays, ChevronDown } from "lucide-react-native";
import { Calendar, fmtDay, toStr } from "~/components/calendar";
import { Shell, control } from "~/components/forms/form";
import { Ikon } from "~/components/icon";
import { cn } from "~/components/ui";

const web = Platform.OS === "web";
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const opts = { shouldDirty: true, shouldValidate: true } as const;

export function TeklifTarihAlani({
  name, label, hint, required, className,
}: { name: string; label: string; hint?: string; required?: boolean; className?: string }) {
  const { control: ctl, setValue } = useFormContext();
  const value = ((useWatch({ control: ctl, name }) as string | undefined) ?? "");
  const { errors } = useFormState({ name });
  const error = errors[name]?.message as string | undefined;
  const id = useId();
  const ok = ISO.test(value);
  const today = toStr(new Date());
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(ok ? value : today);
  const box = useRef<ComponentRef<typeof View>>(null);

  // web: dışarı tıklayınca / Esc ile kapanır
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
  }, [open]);

  const pick = (d: string) => {
    setValue(name, d, opts);
    setOpen(false);
  };

  const panel = (
    <View
      role="dialog"
      aria-label="Tarih seçin"
      className={cn("z-40 rounded-2xl border border-border bg-surface p-3 shadow-lg", web && "absolute left-0 top-full mt-2 max-w-[calc(100vw-2rem)]")}
    >
      <Calendar month={month} onMonthChange={setMonth} today={today} from={ok ? value : undefined} to={ok ? value : undefined} onPick={pick} />
    </View>
  );

  return (
    <Shell id={id} label={label} hint={hint} required={required} error={error} className={cn(open && "z-30", className)}>
      <View ref={box} className="relative">
        <Pressable
          role="button"
          nativeID={id}
          aria-label={label}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-describedby={error ? `${id}-err` : hint ? `${id}-hint` : undefined}
          onPress={() => {
            if (!open) setMonth(ok ? value : today);
            setOpen(!open);
          }}
          className={cn(control, "flex h-10 flex-row items-center gap-2 pr-2 text-left", error && "border-danger bg-danger-soft/40")}
        >
          <Ikon icon={CalendarDays} className="size-4 shrink-0 text-muted" />
          <Text numberOfLines={1} className={cn("flex-1 text-sm tabular-nums", ok ? "text-fg" : "text-muted/60")}>{ok ? fmtDay(value) : "Tarih seçin"}</Text>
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
    </Shell>
  );
}
