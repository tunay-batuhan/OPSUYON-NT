/**
 * Açılır liste (eski panelde <select>): role="combobox", seçenekler eski paneldeki metinlerle.
 *
 * Web: tarayıcının kendi <select> öğesi çizilir (eski panelle aynı görünüm, klavye ve erişilebilirlik; testlerin
 *      `selectOption` adımı yalnız gerçek <select>'te çalışır). Sınıflar aynen CSS olarak uygulanır.
 * Telefon: kutuya dokununca seçenek listesi pencerede açılır (role="listbox" / "option").
 *
 *   <Select aria-label="Durum" value={v} onValueChange={setV} options={[{ value: "", label: "Tümü" }, …]} className={inputCls} />
 */
import { createElement, useState } from "react";
import { Modal, Platform, Pressable, ScrollView, Text, View, type Role } from "react-native";
import { Check, ChevronDown } from "lucide-react-native";
import { cn } from "./cn";
import { Ikon } from "./icon";

export type SelectOption = { value: string; label: string; disabled?: boolean };

export function Select({
  value,
  onValueChange,
  options,
  placeholder,
  className,
  disabled,
  "aria-label": label,
  "aria-invalid": invalid,
  "aria-describedby": describedBy,
  id,
  name,
  onBlur,
  showChevron = false,
}: {
  value: string;
  onValueChange: (v: string) => void;
  options: SelectOption[];
  /** Boş değerli ilk seçenek (eski: <option value="">{placeholder}</option>) */
  placeholder?: string;
  className?: string;
  disabled?: boolean;
  "aria-label"?: string;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
  id?: string;
  name?: string;
  onBlur?: () => void;
  /** Sağda aşağı ok (form alanlarındaki gibi; web'de <select> appearance-none ise gerekir) */
  showChevron?: boolean;
}) {
  const all: SelectOption[] = placeholder !== undefined ? [{ value: "", label: placeholder }, ...options] : options;

  if (Platform.OS === "web") {
    return createElement(
      "select",
      {
        id,
        name,
        value,
        disabled,
        "aria-label": label,
        "aria-invalid": invalid || undefined,
        "aria-describedby": describedBy,
        className,
        onChange: (e: { target: { value: string } }) => onValueChange(e.target.value),
        onBlur,
      },
      all.map((o) => createElement("option", { key: o.value, value: o.value, disabled: o.disabled }, o.label)),
    );
  }
  return <NativeSelect {...{ value, onValueChange, all, className, disabled, label, invalid, onBlur, showChevron }} />;
}

function NativeSelect({
  value, onValueChange, all, className, disabled, label, invalid, onBlur, showChevron,
}: {
  value: string;
  onValueChange: (v: string) => void;
  all: SelectOption[];
  className?: string;
  disabled?: boolean;
  label?: string;
  invalid?: boolean;
  onBlur?: () => void;
  showChevron?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const current = all.find((o) => o.value === value);
  const close = () => {
    setOpen(false);
    onBlur?.();
  };
  return (
    <>
      <Pressable
        role="combobox"
        aria-label={label}
        aria-expanded={open}
        aria-invalid={invalid}
        disabled={disabled}
        onPress={() => setOpen(true)}
        className={cn("flex-row items-center justify-between", className)}
      >
        <Text numberOfLines={1} className={cn("shrink text-sm", current?.value ? "text-fg" : "text-muted")}>
          {current?.label ?? ""}
        </Text>
        {showChevron && <Ikon icon={ChevronDown} className="size-4 text-muted" />}
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={close}>
        <View className="flex-1 justify-end">
          <Pressable aria-hidden onPress={close} className="absolute inset-0 bg-slate-950/45" />
          <View className="max-h-[70%] rounded-t-2xl bg-surface pb-6 pt-2">
            {label && <Text className="px-5 py-3 text-sm font-semibold text-fg">{label}</Text>}
            <ScrollView role={"listbox" as Role} aria-label={label}>
              {all.map((o) => {
                const on = o.value === value;
                return (
                  <Pressable
                    key={o.value}
                    role="option"
                    aria-selected={on}
                    disabled={o.disabled}
                    onPress={() => {
                      onValueChange(o.value);
                      close();
                    }}
                    className={cn("flex-row items-center justify-between gap-2 px-5 py-3", on && "bg-brand-soft")}
                  >
                    <Text className={cn("text-base", on ? "font-medium text-brand" : "text-fg", o.disabled && "opacity-40")}>{o.label}</Text>
                    {on && <Ikon icon={Check} className="size-4 text-brand" />}
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  );
}
