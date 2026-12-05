/**
 * Filtre çubuğu için yazarak aranabilir seçim kutusu (eski panel src/components/filter-combo.tsx; ör. firma):
 * yazdıkça eşleşenler altta listelenir (Türkçe harf farkı gözetilmez). Seçilince ya da temizlenince filtre
 * kendiliğinden gönderilir; değer filtre formunda `name` adıyla gider.
 */
import { useEffect, useMemo, useRef, useState, type ComponentRef } from "react";
import { Platform, Pressable, ScrollView, Text, TextInput, View, type Role } from "react-native";
import { Check, ChevronDown, Search, X } from "lucide-react-native";
import { matches } from "@/lib/text";
import { cn } from "./cn";
import { useFilterForm } from "./filter-form";
import { Ikon } from "./icon";
import { inputCls } from "./ui";

const MAX_RESULTS = 50;
const web = Platform.OS === "web";
/** Web'e özgü fare olayı (react-native-web iletir; RN tiplerinde yok): tıklarken kutu odağı kaybetmesin. */
const keepFocus = web ? ({ onMouseDown: (e: { preventDefault: () => void }) => e.preventDefault() } as object) : null;

export function FilterCombo({
  name, label: fieldLabel, value, options, all, placeholder = "Yazarak arayın…",
}: { name: string; label: string; value: string; options: { value: string; label: string }[]; all?: string; placeholder?: string }) {
  const form = useFilterForm();
  const [selected, setSelected] = useState(value);
  const label = options.find((o) => o.value === selected)?.label ?? "";
  const [text, setText] = useState(label);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const submitNext = useRef(false);
  const listId = `${name}-combo-list`;

  // seçim değişince filtre formuna yaz; seçimle değiştiyse formu gönder
  useEffect(() => {
    form?.set(name, selected);
    if (!submitNext.current) return;
    submitNext.current = false;
    form?.submit();
  }, [form, name, selected]);

  const shown = useMemo(() => (query ? options.filter((o) => matches(o.label, query)) : options), [options, query]);
  const choose = (v: string) => {
    const l = options.find((o) => o.value === v)?.label ?? "";
    setText(l);
    setQuery("");
    setOpen(false);
    if (v !== selected) {
      submitNext.current = true;
      setSelected(v);
    }
  };

  return (
    <View className="relative z-20 w-64 max-w-full">
      <Ikon icon={Search} className="pointer-events-none absolute inset-y-0 left-3 z-10 my-auto size-4 text-muted" />
      <TextInput
        ref={input}
        role="combobox"
        autoComplete="off"
        autoCorrect={false}
        spellCheck={false}
        aria-label={fieldLabel}
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={listId}
        value={text}
        placeholder={selected ? placeholder : (all ?? placeholder)}
        className={cn(inputCls, "h-9 pl-9 pr-14")}
        onChangeText={(t) => {
          setText(t);
          setQuery(t);
          setActive(0);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onPress={() => setOpen(true)}
        onBlur={() => {
          setOpen(false);
          setQuery("");
          setText(label);
        }}
        onKeyPress={(e) => {
          const key = e.nativeEvent.key;
          if (key === "ArrowDown") {
            e.preventDefault();
            if (!open) setOpen(true);
            else setActive((a) => Math.min(a + 1, Math.min(shown.length, MAX_RESULTS) - 1));
          } else if (key === "ArrowUp") {
            e.preventDefault();
            setActive((a) => Math.max(a - 1, 0));
          } else if (key === "Escape" && open) {
            e.preventDefault();
            setOpen(false);
            setQuery("");
            setText(label);
          }
        }}
        // Enter: yarım yazıyla formu göndermesin; listede etkin seçenek varsa onu seçer
        onSubmitEditing={() => {
          if (open && shown[active]) choose(shown[active].value);
        }}
        submitBehavior="submit"
      />
      <View className="absolute inset-y-0 right-1 z-10 flex flex-row items-center">
        {selected ? (
          <Pressable
            role="button" aria-label="Seçimi temizle" focusable={false} tabIndex={-1}
            {...keepFocus}
            onPress={() => choose("")}
            className="flex size-7 items-center justify-center rounded-md text-muted hover:bg-surface-2 hover:text-fg"
          >
            <Ikon icon={X} className={cn("size-4", !web && "text-muted")} />
          </Pressable>
        ) : null}
        <Ikon icon={ChevronDown} className="pointer-events-none mx-1 size-4 text-muted" />
      </View>
      {open && (
        <ScrollView
          nativeID={listId}
          role={"listbox" as Role}
          aria-label="Seçenekler"
          keyboardShouldPersistTaps="handled"
          {...keepFocus}
          className="absolute inset-x-0 top-full z-30 mt-1 max-h-64 overflow-auto rounded-lg border border-border bg-surface py-1 text-sm shadow-lg"
        >
          {all !== undefined && !query && (
            <Pressable
              role="option"
              aria-selected={!selected}
              onPress={() => choose("")}
              className={cn("cursor-pointer px-3 py-2 hover:bg-surface-2")}
            >
              <Text className={cn("text-sm", !selected ? "font-medium text-brand" : "text-muted")}>{all}</Text>
            </Pressable>
          )}
          {shown.length === 0 ? (
            <Text className="px-3 py-2 text-sm text-muted">{`"${query}" ile eşleşen yok`}</Text>
          ) : (
            shown.slice(0, MAX_RESULTS).map((o, i) => (
              <Pressable
                key={o.value}
                role="option"
                aria-selected={o.value === selected}
                onHoverIn={() => setActive(i)}
                onPress={() => choose(o.value)}
                className={cn(
                  "flex flex-row cursor-pointer items-center justify-between gap-2 px-3 py-2",
                  i === active && "bg-brand-soft",
                )}
              >
                <Text numberOfLines={1} className={cn("min-w-0 shrink truncate text-sm", o.value === selected ? "font-medium text-brand" : "text-fg")}>{o.label}</Text>
                {o.value === selected && <Ikon icon={Check} className="size-4 shrink-0 text-brand" />}
              </Pressable>
            ))
          )}
          {shown.length > MAX_RESULTS && (
            <Text className="border-t border-border px-3 py-2 text-xs text-muted">{shown.length - MAX_RESULTS} kayıt daha; yazarak daraltın.</Text>
          )}
        </ScrollView>
      )}
    </View>
  );
}
