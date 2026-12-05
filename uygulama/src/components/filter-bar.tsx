/**
 * Filtre çubuğu (eski panel src/components/filter-bar.tsx): seçilen filtreler adreste durur (sayfa paylaşılabilir).
 * "Filtrele" ya da Enter → `<action>?<alanlar>` adresine uygulama içinde gidilir (eski: next/form GET).
 */
import { useEffect, useState, type ReactNode } from "react";
import { Platform, Pressable, Text, TextInput, View } from "react-native";
import { Filter } from "lucide-react-native";
import { DateRangeField } from "./date-range-field";
import { FilterCombo } from "./filter-combo";
import { FilterForm, useFilterForm } from "./filter-form";
import { Ikon } from "./icon";
import { Select } from "./select";
import { btn, btnText, cn, inputCls, inputClsOto } from "./ui";

const web = Platform.OS === "web";

export type FilterField = {
  name: string;
  label: string;
  value?: string;
  /** "text": serbest arama kutusu; "daterange": takvimden tarih aralığı (name → başlangıç, nameTo → bitiş); varsayılan açılır liste. */
  kind?: "select" | "text" | "daterange";
  /** "daterange": bitiş alanının adı ve değeri (YYYY-AA-GG) */
  nameTo?: string;
  valueTo?: string;
  /** "daterange": seçilebilecek en erken / en geç gün (YYYY-AA-GG) */
  min?: string;
  max?: string;
  placeholder?: string;
  options?: { value: string; label: string }[];
  /** Label for the "everything" choice; omit to force a selection. */
  all?: string;
  /** Açılır liste yerine yazarak aranabilir kutu (çok seçenekli listeler, ör. firma); seçilince form gönderilir. */
  searchable?: boolean;
};

/** Serbest arama kutusu (eski: <input type="search">; erişilebilir ad = etiket). */
function SearchInput({ f }: { f: FilterField }) {
  const form = useFilterForm();
  const [v, setV] = useState(f.value ?? "");
  useEffect(() => form?.set(f.name, v), [form, f.name, v]);
  return (
    <TextInput
      aria-label={f.label}
      inputMode="search"
      value={v}
      onChangeText={setV}
      onSubmitEditing={() => form?.submit()}
      placeholder={f.placeholder}
      autoComplete="off"
      maxLength={60}
      className={cn(inputCls, web ? "h-9 w-48" : "h-10 w-full")}
    />
  );
}

/** Açılır liste (eski: <select name defaultValue>). */
function SelectInput({ f }: { f: FilterField }) {
  const form = useFilterForm();
  // seçenekte olmayan değer tarayıcıda ilk seçeneğe düşer (eski <select defaultValue> davranışı)
  const opts = [...(f.all !== undefined ? [{ value: "", label: f.all }] : []), ...(f.options ?? [])];
  const initial = opts.some((o) => o.value === (f.value ?? "")) ? (f.value ?? "") : (opts[0]?.value ?? "");
  const [v, setV] = useState(initial);
  useEffect(() => form?.set(f.name, v), [form, f.name, v]);
  return <Select aria-label={f.label} name={f.name} value={v} onValueChange={setV} options={opts} showChevron={!web} className={cn(web ? inputClsOto : inputCls, web ? "h-9 min-w-36 pr-8" : "h-10 pr-8")} />;
}

/**
 * Telefonda süzgeç kutusu: arama, tarih aralığı, aranabilir liste ve Filtrele tam satır; açılır listeler iki sütun.
 * (Web'deki sabit genişlikler dar ekranda düzensiz bir ızgara ve sağda boşluk bırakıyordu.)
 */
const TAM = { flexBasis: "100%", flexGrow: 1 } as const;
const YARIM = { flexBasis: "45%", flexGrow: 1 } as const;

export function FilterBar({ action, fields, children }: { action: string; fields: FilterField[]; children?: ReactNode }) {
  return (
    // key: adres değişince (geri tuşu, bağlantı) kutular yeni değerlerle yeniden çizilir
    <FilterForm key={fields.map((f) => `${f.name}=${f.value ?? ""}${f.valueTo ? `~${f.valueTo}` : ""}`).join("&")} action={action}>
      <View className="mb-5 flex flex-row flex-wrap items-end gap-3 rounded-2xl border border-border bg-surface p-4 shadow-card">
        {fields.map((f) =>
          f.kind === "daterange" ? (
            <View key={f.name} className="z-30 text-sm" style={web ? undefined : TAM}>
              <Text className="mb-1 block text-xs font-medium text-muted">{f.label}</Text>
              <DateRangeField name={f.name} nameTo={f.nameTo ?? `${f.name}_bitis`} from={f.value ?? ""} to={f.valueTo ?? f.value ?? ""} min={f.min} max={f.max} />
            </View>
          ) : f.searchable && f.kind !== "text" ? (
            <View key={f.name} className="z-20 text-sm" style={web ? undefined : TAM}>
              <Text className="mb-1 block text-xs font-medium text-muted">{f.label}</Text>
              <FilterCombo name={f.name} label={f.label} value={f.value ?? ""} options={f.options ?? []} all={f.all} placeholder={f.placeholder} />
            </View>
          ) : (
            <View key={f.name} className="block text-sm" style={web ? undefined : f.kind === "text" ? TAM : YARIM}>
              <Text className="mb-1 block text-xs font-medium text-muted">{f.label}</Text>
              {f.kind === "text" ? <SearchInput f={f} /> : <SelectInput f={f} />}
            </View>
          ),
        )}
        <SubmitFilter />
        {children}
      </View>
    </FilterForm>
  );
}

function SubmitFilter() {
  const form = useFilterForm();
  return (
    <Pressable role="button" onPress={() => form?.submit()} className={btn("primary", "sm", web ? "h-9" : "h-10")} style={web ? undefined : TAM}>
      <Ikon icon={Filter} className="size-4 text-brand-fg" />
      <Text className={btnText("primary", "sm")}>Filtrele</Text>
    </Pressable>
  );
}

export const yearOptions = (span = 3) => {
  const y = new Date().getFullYear();
  return Array.from({ length: span + 1 }, (_, i) => y + 1 - i).map((v) => ({ value: String(v), label: String(v) }));
};
