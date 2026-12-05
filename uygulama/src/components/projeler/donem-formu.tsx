/**
 * Dönem seçimi (eski panelde <NavForm> içinde Ay / Yıl <select> + "Göster"): seçilenler adrese yazılır.
 * Puantaj (ay + yıl) ve Yıllık izin (yalnız yıl) sekmelerinde.
 */
import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { usePathname } from "expo-router";
import { MONTHS } from "@/lib/format";
import { FilterForm, useFilterForm } from "~/components/filter-form";
import { Select } from "~/components/select";
import { cn, inputClsOto } from "~/components/ui";

function Alan({ name, label, value, options }: { name: string; label: string; value: string; options: { value: string; label: string }[] }) {
  const form = useFilterForm();
  const [v, setV] = useState(value);
  useEffect(() => form?.set(name, v), [form, name, v]);
  return <Select aria-label={label} name={name} value={v} onValueChange={setV} options={options} className={cn(inputClsOto, "h-9")} />;
}

function Goster() {
  const form = useFilterForm();
  return (
    <Pressable role="button" onPress={() => form?.submit()} className="h-9 justify-center rounded-lg border border-border px-3 text-sm hover:bg-surface-2">
      <Text className="text-sm text-fg">Göster</Text>
    </Pressable>
  );
}

export function DonemFormu({ month, year, years }: { month?: number; year: number; years: number[] }) {
  const path = usePathname();
  return (
    <FilterForm key={`${month ?? ""}-${year}`} action={path}>
      <View className="flex flex-row items-center gap-2">
        {month !== undefined && (
          <Alan name="ay" label="Ay" value={String(month)} options={MONTHS.map((m, i) => ({ value: String(i + 1), label: m }))} />
        )}
        <Alan name="yil" label="Yıl" value={String(year)} options={years.map((y) => ({ value: String(y), label: String(y) }))} />
        <Goster />
      </View>
    </FilterForm>
  );
}
