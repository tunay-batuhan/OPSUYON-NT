/**
 * Tanıtım sitesi form alanları (iletişim formu ve tazminat hesaplayıcısı; eski contact-form.tsx / severance-calculator.tsx
 * Field/FieldBox + `control` sınıfı). Erişilebilir ad, eski <label htmlFor>'un tarayıcıdaki adıyla aynıdır:
 * zorunlu "*" gizli, "(isteğe bağlı)" etiketin parçası (satır içi, boşluksuz birleşir).
 */
import { createElement, forwardRef, type ComponentRef, type ReactNode } from "react";
import { Platform, Pressable, Text, TextInput, View, type TextInputProps } from "react-native";
import { AlertCircle, Check } from "lucide-react-native";
import { cn } from "../cn";
import { Ikon } from "../icon";

const web = Platform.OS === "web";

/** Eski `control` sınıfı (components/forms/form.tsx'teki alan görünümü, mobilde 16px yazı). */
export const control =
  "w-full rounded-lg border border-border bg-surface px-3 text-base sm:text-sm text-fg placeholder:text-muted/60 " +
  "transition-colors focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 " +
  "disabled:cursor-not-allowed disabled:opacity-60 aria-invalid:border-danger aria-invalid:bg-danger-soft/40 aria-invalid:focus:ring-danger/20";
/** Telefonda aria-invalid seçicisi yok: aynı görünüm sınıfla. */
export const invalidCls = (invalid: boolean) => (invalid && !web ? "border-danger bg-danger-soft/40" : undefined);

/** Alanın erişilebilir adı (eski <label> metni). */
export const alanAdi = (label: string, optional?: boolean) => (optional ? `${label}(isteğe bağlı)` : label);

export function Alan({
  id, label, required, optional, error, hint, className, children,
}: { id: string; label: string; required?: boolean; optional?: boolean; error?: string; hint?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <View className={cn("min-w-0", className)}>
      <Text nativeID={`${id}-label`} className="mb-1.5 text-sm font-medium text-fg">
        {label}
        {required ? <Text aria-hidden className="ml-0.5 text-danger">*</Text> : null}
        {optional ? <Text className="ml-1 font-normal text-muted">(isteğe bağlı)</Text> : null}
      </Text>
      {children}
      {error ? (
        <View nativeID={`${id}-err`} className="mt-1.5 flex flex-row items-center gap-1">
          <Ikon icon={AlertCircle} className="size-3.5 shrink-0 text-danger" />
          <Text className="shrink text-xs font-medium text-danger"> {error}</Text>
        </View>
      ) : hint ? (
        <Text nativeID={`${id}-hint`} className="mt-1.5 text-xs text-muted">{hint}</Text>
      ) : null}
    </View>
  );
}

/** Tek satırlı / çok satırlı metin kutusu. */
export const Kutu = forwardRef<ComponentRef<typeof TextInput>, TextInputProps & { className?: string; invalid?: boolean }>(function Kutu({ className, invalid, ...rest }, ref) {
  return <TextInput ref={ref} aria-invalid={invalid || undefined} className={cn(control, invalidCls(Boolean(invalid)), className)} {...rest} />;
});

/** Tarih kutusu: web'de tarayıcının kendi <input type="date"> öğesi (eski sayfayla aynı), telefonda metin (YYYY-AA-GG). */
export function TarihKutusu({
  id, label, value, onChange, onBlur, min, invalid, describedBy, className,
}: { id: string; label: string; value: string; onChange: (v: string) => void; onBlur?: () => void; min?: string; invalid?: boolean; describedBy?: string; className?: string }) {
  if (web) {
    return createElement("input", {
      id,
      type: "date",
      value,
      min,
      "aria-label": label,
      "aria-invalid": invalid || undefined,
      "aria-describedby": describedBy,
      className: cn(control, className),
      onChange: (e: { target: { value: string } }) => onChange(e.target.value),
      onBlur,
    });
  }
  return (
    <Kutu nativeID={id} value={value} onChangeText={onChange} onBlur={onBlur} placeholder="YYYY-AA-GG" aria-label={label} invalid={invalid} aria-describedby={describedBy} className={className} />
  );
}

/** Onay kutusu (eski <input type="checkbox" className="size-5 accent-…">): role="checkbox", ad = etiket. */
export function OnayKutusu({
  id, checked, onChange, label, invalid, describedBy, className,
}: { id: string; checked: boolean; onChange: (v: boolean) => void; label: string; invalid?: boolean; describedBy?: string; className?: string }) {
  return (
    <Pressable
      nativeID={id}
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      aria-invalid={invalid || undefined}
      aria-describedby={describedBy}
      onPress={() => onChange(!checked)}
      className={cn(
        "size-5 shrink-0 items-center justify-center rounded-[4px] border",
        checked ? "border-brand bg-brand" : invalid ? "border-danger bg-danger-soft/40" : "border-[#767676] bg-white",
        className,
      )}
    >
      {checked && <Ikon icon={Check} className="size-3.5 text-white" strokeWidth={3.5} />}
    </Pressable>
  );
}
