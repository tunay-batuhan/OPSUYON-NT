/**
 * Form altyapısı (eski panel src/components/forms/form.tsx): react-hook-form + zod + server action, aynı adlar,
 * aynı sınıflar ve metinler. Expo'da action eylem köprüsünü çağırır:
 *
 *   <Form schema={staffUserSchema} defaultValues={…} action={(v) => eylem<ActionState>("users.createStaffUser", v)}>
 *     <FormGrid><TextField name="full_name" label="Ad Soyad" required /></FormGrid>
 *     <SubmitButton>Kaydet</SubmitButton>
 *   </Form>
 *
 * Erişilebilir ad: her kutu etiketini `aria-label` olarak taşır (eski panelde <label htmlFor>); zorunlu "*" gizlidir.
 * Klavye: tek satırlı kutuda Enter formu gönderir (HTML formu gibi).
 */
import { createContext, createElement, useContext, useEffect, useId, useMemo, useRef, useState, type ComponentRef, type ReactNode } from "react";
import { Modal, Platform, Pressable, ScrollView, Text, TextInput, View, type Role, type TextInputProps } from "react-native";
import {
  FormProvider, useController, useForm, useFormContext, useFormState,
  type DefaultValues, type FieldValues, type Path,
} from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { AlertCircle, CalendarDays, Check, CheckCircle2, ChevronDown, Eye, EyeOff, Loader2, Search, X, type LucideIcon } from "lucide-react-native";
import type { ActionState } from "@/lib/action-types";
import { toTitleCase } from "@/lib/format";
import { matches } from "@/lib/text";
import { Yonlendirme } from "~/lib/api";
import { git } from "~/lib/gezinme";
import { btn, btnText, cn } from "~/components/ui";
import { Calendar, toStr } from "~/components/calendar";
import { Ikon } from "~/components/icon";
import { Select } from "~/components/select";

const web = Platform.OS === "web";

/* ------------------------------------------------------------------ */
/* <Form>: react-hook-form + zod resolver + server action             */
/* ------------------------------------------------------------------ */
const AutoCompleteContext = createContext<"on" | "off" | undefined>(undefined);
/** Formun otomatik tamamlama ayarı (eski panelle aynı ad; telefonda etkisiz). */
export function useFormAutoComplete() {
  return useContext(AutoCompleteContext);
}

/** Formu gönderir (Enter tuşu, SubmitButton, ConfirmSubmit) ve gönderim sürüyor mu. */
const SubmitContext = createContext<{ submit: () => void; busy: boolean } | null>(null);
export function useFormSubmit() {
  return useContext(SubmitContext)?.submit ?? null;
}
/** Çevreleyen <Form> gönderiliyor mu (form dışında false). */
export function useFormBusy() {
  return useContext(SubmitContext)?.busy ?? false;
}

export function Form<V extends FieldValues>({
  schema,
  defaultValues,
  action,
  children,
  className,
  resetOnSuccess = true,
  onSuccess,
  autoComplete,
}: {
  schema: z.ZodType<V, V>;
  defaultValues: DefaultValues<V>;
  action: (values: V) => Promise<ActionState>;
  children: ReactNode;
  className?: string;
  resetOnSuccess?: boolean;
  onSuccess?: (result: NonNullable<ActionState>) => void;
  /** "off": tarayıcı önceki girişleri önermez */
  autoComplete?: "on" | "off";
}) {
  const form = useForm<V>({ resolver: zodResolver(schema), defaultValues, mode: "onTouched" });
  const [result, setResult] = useState<ActionState>(null);

  const submit = form.handleSubmit(async (values) => {
    setResult(null);
    let res: ActionState;
    try {
      res = await action(values);
    } catch (e) {
      // action redirect() ettiyse (eylem köprüsü → Yonlendirme) gezinme başlar; hata gösterilmez
      if (e instanceof Yonlendirme) return git(e.yol);
      res = { error: e instanceof Error ? e.message : "İşlem tamamlanamadı. Lütfen tekrar deneyin." };
    }
    if (res?.fieldErrors) {
      for (const [name, message] of Object.entries(res.fieldErrors)) form.setError(name as Path<V>, { type: "server", message });
    }
    setResult(res);
    if (res?.ok) {
      if (resetOnSuccess) form.reset(defaultValues);
      onSuccess?.(res);
    }
  });

  return (
    <FormProvider {...form}>
      <AutoCompleteContext.Provider value={autoComplete}>
        <SubmitContext.Provider value={{ submit: () => void submit(), busy: form.formState.isSubmitting }}>
          <View role="form" className={className}>
            {children}
            {result?.error && (
              <View role="alert" className="mt-4 flex flex-row items-start gap-2 rounded-lg bg-danger-soft px-3 py-2.5 text-sm text-danger sm:col-span-full">
                <Ikon icon={AlertCircle} className="mt-0.5 size-4 shrink-0 text-danger" />
                <Text className="shrink text-sm text-danger">{result.error}</Text>
              </View>
            )}
            {result?.ok && result.message && (
              <View role="status" className="mt-4 flex flex-row items-start gap-2 rounded-lg bg-success-soft px-3 py-2.5 text-sm text-success sm:col-span-full">
                <Ikon icon={CheckCircle2} className="mt-0.5 size-4 shrink-0 text-success" />
                <Text selectable className="shrink select-all whitespace-pre-line text-sm text-success">{result.message}</Text>
              </View>
            )}
          </View>
        </SubmitContext.Provider>
      </AutoCompleteContext.Provider>
    </FormProvider>
  );
}

/* ------------------------------------------------------------------ */
/* Field shell                                                         */
/* ------------------------------------------------------------------ */
type Common = { name: string; label: string; hint?: string; required?: boolean; className?: string; disabled?: boolean };

// py-0: Android TextInput kendi iç dikey boşluğunu ekler; 40 px kutuda yazıya kalan yer daralır ve üstü kırpılırdı
// ("İ"nin noktası görünmüyordu)
export const control =
  "w-full rounded-lg border border-border bg-surface px-3 py-0 text-sm text-fg placeholder:text-muted/60 " +
  "transition-colors focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 " +
  "disabled:cursor-not-allowed disabled:opacity-60 aria-invalid:border-danger aria-invalid:bg-danger-soft/40 aria-invalid:focus:ring-danger/20";

/** Büyük kutu (giriş formu): `control`un yerine geçer (çakışan sınıflar eklenmez, değiştirilir). */
const largeControl =
  control.replace("rounded-lg", "rounded-xl").replace("bg-surface ", "bg-surface-2/70 focus:bg-surface ").replace("text-sm", "text-[0.95rem]") + " h-12";

/** Hatalı kutu (telefonda aria-invalid: seçicisi yok; aynı görünüm sınıfla verilir). */
const invalidCls = (invalid: boolean) => (invalid && !web ? "border-danger bg-danger-soft/40" : undefined);

export function Shell({
  id, label, hint, required, error, className, children,
}: { id: string; label: string; hint?: string; required?: boolean; error?: string; className?: string; children: ReactNode }) {
  return (
    <View className={className}>
      <Text nativeID={`${id}-label`} className="mb-1.5 block text-sm font-medium text-fg">
        {label}
        {required && <Text aria-hidden className="ml-0.5 text-danger">{web ? "*" : " *"}</Text>}
      </Text>
      {children}
      {error ? (
        <View nativeID={`${id}-err`} role="alert" className="mt-1.5 flex flex-row items-center gap-1 text-xs text-danger">
          <Ikon icon={AlertCircle} className="size-3.5 shrink-0 text-danger" />
          <Text className="shrink text-xs text-danger"> {error}</Text>
        </View>
      ) : hint ? (
        <Text nativeID={`${id}-hint`} className="mt-1.5 text-xs text-muted">{hint}</Text>
      ) : null}
    </View>
  );
}

function useField(name: string) {
  const { errors } = useFormState({ name });
  const id = useId();
  const error = (errors[name]?.message as string | undefined) ?? undefined;
  return { id, error, invalid: Boolean(error) };
}

const describedBy = (id: string, error?: string, hint?: string) => (error ? `${id}-err` : hint ? `${id}-hint` : undefined);

/** Web'de tarayıcının kendi tarih / saat / sayı kutusu (eski paneldeki <input type="date"> ile aynı). */
function WebInput(props: {
  id: string; type: string; value: string; onChange: (v: string) => void; onBlur: () => void; className: string;
  label: string; placeholder?: string; disabled?: boolean; invalid: boolean; describedBy?: string; maxLength?: number;
  inputMode?: string; autoComplete?: string; onEnter?: () => void;
}) {
  return createElement("input", {
    id: props.id,
    type: props.type,
    value: props.value,
    placeholder: props.placeholder,
    disabled: props.disabled,
    maxLength: props.maxLength,
    inputMode: props.inputMode,
    autoComplete: props.autoComplete,
    "aria-label": props.label,
    "aria-invalid": props.invalid || undefined,
    "aria-describedby": props.describedBy,
    className: props.className,
    onChange: (e: { target: { value: string } }) => props.onChange(e.target.value),
    onBlur: props.onBlur,
    onKeyDown: (e: { key: string; preventDefault: () => void }) => {
      if (e.key === "Enter" && props.onEnter) {
        e.preventDefault();
        props.onEnter();
      }
    },
  });
}

// telefon: tarih / saat metin olarak yazılır (YYYY-AA-GG, SS:DD); iOS'ta rakam + noktalama klavyesi ("-", ":"),
// Android'in sayı klavyesinde ":" olmadığı için orada varsayılan klavye
const RAKAM_NOKTALAMA: TextInputProps["keyboardType"] = Platform.OS === "ios" ? "numbers-and-punctuation" : undefined;
const KEYBOARD: Record<string, TextInputProps["keyboardType"]> = {
  email: "email-address", tel: "phone-pad", number: "numeric", date: RAKAM_NOKTALAMA, time: RAKAM_NOKTALAMA,
};
/** Telefonda tarih / saat kutusunun varsayılan yer tutucusu (web'de tarayıcının kendi kutusu). */
const NATIVE_PLACEHOLDER: Record<string, string> = { date: "YYYY-AA-GG", time: "SS:DD" };
const ISO_GUN = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Telefonda tarih kutusunun sağındaki takvim düğmesi (web'de tarayıcının <input type="date"> takvimi var): dokununca
 * pencerede takvim açılır, gün seçilince kutuya YYYY-AA-GG yazılır. Kutu yine elle de yazılabilir (ör. doğum tarihi).
 */
function NativeDatePicker({ value, label, disabled, onPick }: { value: string; label: string; disabled?: boolean; onPick: (day: string) => void }) {
  const [open, setOpen] = useState(false);
  const ok = ISO_GUN.test(value);
  const [month, setMonth] = useState(ok ? value : toStr(new Date()));
  const close = () => setOpen(false);
  return (
    <>
      <Pressable
        role="button"
        aria-label={`${label}: takvimden seç`}
        disabled={disabled}
        onPress={() => {
          setMonth(ok ? value : toStr(new Date()));
          setOpen(true);
        }}
        // telefonda auto kenar boşluğu ortalamaz: düğme kutunun boyunca uzar, simge içinde ortalanır
        className={web ? "absolute inset-y-0 right-1.5 z-10 my-auto flex size-8 items-center justify-center rounded-md" : "absolute inset-y-0 right-1.5 z-10 w-8 items-center justify-center rounded-md"}
      >
        <Ikon icon={CalendarDays} className="size-4 text-muted" />
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={close}>
        <View className="flex-1 items-center justify-center p-4">
          <Pressable aria-hidden onPress={close} className="absolute inset-0 bg-slate-950/45" />
          <View role="dialog" aria-label="Tarih seçin" className="rounded-2xl border border-border bg-surface p-3 shadow-lg">
            <Calendar
              month={month}
              onMonthChange={setMonth}
              today={toStr(new Date())}
              from={ok ? value : undefined}
              to={ok ? value : undefined}
              onPick={(day) => {
                onPick(day);
                close();
              }}
            />
            <View className="mt-2 flex flex-row items-center justify-between gap-3 px-1">
              <Pressable
                role="button"
                onPress={() => {
                  onPick(toStr(new Date()));
                  close();
                }}
              >
                <Text className="text-sm font-medium text-brand">Bugün</Text>
              </Pressable>
              {value ? (
                <Pressable
                  role="button"
                  onPress={() => {
                    onPick("");
                    close();
                  }}
                >
                  <Text className="text-sm text-muted underline">Tarihi temizle</Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

export function TextField({
  name, label, hint, required, className, disabled,
  type = "text", placeholder, autoComplete, inputMode, prefix, suffix, maxLength, titleCase, icon: Icon, large,
}: Common & {
  /** Her kelimenin ilk harfini büyütür (alandan çıkınca; telefon klavyesi de kelime başlarını büyük yazar). */
  titleCase?: boolean;
  /** Kutunun solunda simge (ör. giriş formu). */
  icon?: LucideIcon;
  /** Büyük kutu (h-12, yuvarlak): giriş formu gibi tek başına duran formlar. */
  large?: boolean;
  type?: "text" | "email" | "tel" | "date" | "number" | "time";
  placeholder?: string;
  autoComplete?: string;
  inputMode?: "text" | "numeric" | "decimal" | "email" | "tel";
  prefix?: string;
  suffix?: string;
  maxLength?: number;
}) {
  const { id, error, invalid } = useField(name);
  const { setValue } = useFormContext();
  const { field } = useController({ name });
  const formAutoComplete = useFormAutoComplete();
  const submit = useFormSubmit();
  const value = field.value === undefined || field.value === null ? "" : String(field.value);
  const nativeDate = !web && type === "date";
  const cls = cn(large ? largeControl : cn(control, "h-10"), prefix && "pl-8", Icon && "pl-11", (suffix || nativeDate) && "pr-9", invalidCls(invalid));
  const onBlur = () => {
    if (titleCase && value) {
      const t = toTitleCase(value);
      if (t !== value) setValue(name, t, { shouldDirty: true, shouldValidate: true });
    }
    field.onBlur();
  };
  return (
    <Shell id={id} label={label} hint={hint} required={required} error={error} className={className}>
      <View className="relative">
        {prefix && (
          <View pointerEvents="none" className="absolute inset-y-0 left-3 z-10 justify-center">
            <Text className="text-sm text-muted">{prefix}</Text>
          </View>
        )}
        {Icon && <Ikon icon={Icon} className="pointer-events-none absolute inset-y-0 left-3.5 z-10 my-auto size-[1.15rem] text-muted" />}
        {web && (type === "date" || type === "time" || type === "number") ? (
          <WebInput
            id={id} type={type} value={value} onChange={field.onChange} onBlur={onBlur} className={cls} label={label}
            placeholder={placeholder} disabled={disabled} invalid={invalid} describedBy={describedBy(id, error, hint)}
            maxLength={maxLength} inputMode={inputMode} autoComplete={autoComplete ?? formAutoComplete} onEnter={submit ?? undefined}
          />
        ) : (
          <TextInput
            ref={field.ref}
            nativeID={id}
            value={value}
            onChangeText={field.onChange}
            onBlur={onBlur}
            onSubmitEditing={() => submit?.()}
            placeholder={placeholder ?? (web ? undefined : NATIVE_PLACEHOLDER[type])}
            editable={!disabled}
            maxLength={maxLength}
            inputMode={inputMode ?? (type === "email" ? "email" : type === "tel" ? "tel" : undefined)}
            keyboardType={KEYBOARD[type]}
            autoCapitalize={titleCase ? "words" : type === "email" || autoComplete === "username" ? "none" : undefined}
            autoCorrect={type === "email" || autoComplete === "username" ? false : undefined}
            autoComplete={(autoComplete ?? formAutoComplete) as TextInputProps["autoComplete"]}
            aria-label={label}
            aria-invalid={invalid || undefined}
            aria-describedby={describedBy(id, error, hint)}
            aria-disabled={disabled}
            className={cls}
          />
        )}
        {nativeDate && (
          <NativeDatePicker
            value={value}
            label={label}
            disabled={disabled}
            onPick={(day) => setValue(name, day, { shouldDirty: true, shouldValidate: true, shouldTouch: true })}
          />
        )}
        {suffix && !nativeDate && (
          <View pointerEvents="none" className="absolute inset-y-0 right-3 z-10 justify-center">
            <Text className="text-sm text-muted">{suffix}</Text>
          </View>
        )}
      </View>
    </Shell>
  );
}

export function PasswordField({
  name, label, hint, required, className, autoComplete = "current-password", placeholder, icon: Icon, large,
}: Common & { autoComplete?: string; placeholder?: string; icon?: LucideIcon; large?: boolean }) {
  const { id, error, invalid } = useField(name);
  const { field } = useController({ name });
  const submit = useFormSubmit();
  const [show, setShow] = useState(false);
  return (
    <Shell id={id} label={label} hint={hint} required={required} error={error} className={className}>
      <View className="relative">
        {Icon && <Ikon icon={Icon} className="pointer-events-none absolute inset-y-0 left-3.5 z-10 my-auto size-[1.15rem] text-muted" />}
        <TextInput
          ref={field.ref}
          nativeID={id}
          value={(field.value as string | undefined) ?? ""}
          onChangeText={field.onChange}
          onBlur={field.onBlur}
          onSubmitEditing={() => submit?.()}
          secureTextEntry={!show}
          // web: react-native-web type'ı yalnız inputMode'dan kurar; yoksa parola gösterilince type özniteliği hiç olmaz
          // (eski panelde type="text"). Gizliyken secureTextEntry yine type="password" yapar.
          inputMode="text"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete={autoComplete as TextInputProps["autoComplete"]}
          placeholder={placeholder}
          aria-label={label}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy(id, error, hint)}
          className={cn(large ? largeControl : cn(control, "h-10"), "pr-10", Icon && "pl-11", invalidCls(invalid))}
        />
        <Pressable
          role="button"
          onPress={() => setShow((s) => !s)}
          className={
            web
              ? "absolute inset-y-0 right-1.5 my-auto flex size-8 items-center justify-center rounded-md text-muted hover:bg-surface-2 hover:text-fg"
              : "absolute inset-y-0 right-1.5 w-8 items-center justify-center rounded-md"
          }
          aria-label={show ? "Parolayı gizle" : "Parolayı göster"}
        >
          <Ikon icon={show ? EyeOff : Eye} className={cn("size-4", !web && "text-muted")} />
        </Pressable>
      </View>
    </Shell>
  );
}

export function SelectField({
  name, label, hint, required, className, disabled, options, placeholder = "Seçin…", onValueChange, searchable,
}: Common & {
  options: { value: string; label: string }[];
  placeholder?: string;
  onValueChange?: (v: string) => void;
  /** Yazarak aranabilir seçim kutusu (ör. personel adı: "fatma" yazınca eşleşenler altta listelenir). */
  searchable?: boolean;
}) {
  const { id, error, invalid } = useField(name);
  if (searchable) {
    return (
      <Shell id={id} label={label} hint={hint} required={required} error={error} className={className}>
        <SearchSelect
          id={id} name={name} label={label} options={options} disabled={disabled} invalid={invalid} onValueChange={onValueChange}
          placeholder={placeholder === "Seçin…" || placeholder === "" ? "Yazarak arayın veya seçin…" : placeholder}
          describedBy={describedBy(id, error, hint)}
        />
      </Shell>
    );
  }
  return (
    <Shell id={id} label={label} hint={hint} required={required} error={error} className={className}>
      <PlainSelect
        id={id} name={name} label={label} options={options} disabled={disabled} invalid={invalid} onValueChange={onValueChange}
        placeholder={placeholder} describedBy={describedBy(id, error, hint)}
      />
    </Shell>
  );
}

function PlainSelect({
  id, name, label, options, disabled, invalid, onValueChange, placeholder, describedBy: desc,
}: {
  id: string; name: string; label: string; options: { value: string; label: string }[]; disabled?: boolean; invalid: boolean;
  onValueChange?: (v: string) => void; placeholder: string; describedBy?: string;
}) {
  const { field } = useController({ name });
  return (
    <View className="relative">
      <Select
        id={id}
        name={name}
        value={(field.value as string | undefined) ?? ""}
        onValueChange={(v) => {
          field.onChange(v);
          onValueChange?.(v);
        }}
        onBlur={field.onBlur}
        options={options}
        placeholder={placeholder !== "" ? placeholder : undefined}
        disabled={disabled}
        aria-label={label}
        aria-invalid={invalid}
        aria-describedby={desc}
        className={cn(control, "h-10 appearance-none pr-9", invalidCls(invalid))}
      />
      <Ikon icon={ChevronDown} className="pointer-events-none absolute inset-y-0 right-3 my-auto size-4 text-muted" />
    </View>
  );
}

const MAX_RESULTS = 50;

/** Web'e özgü fare/klavye olayları (react-native-web View/TextInput iletir; RN tiplerinde yok). */
const webOnly = (props: Record<string, unknown>) => (web ? (props as object) : null);

/**
 * Hem arama kutusu hem seçim kutusu: yazdıkça eşleşen seçenekler altta listelenir (Türkçe harf farkı
 * gözetilmez: "ozturk" → "Öztürk"). Fare / dokunma veya ↑ ↓ Enter ile seçilir; Esc kapatır. Formda seçenek
 * değeri (id) tutulur; yazı bir seçeneğe karşılık gelmiyorsa değer boştur ("zorunlu" hatası çıkar).
 */
function SearchSelect({
  id, name, label, options, placeholder, disabled, invalid, describedBy: desc, onValueChange,
}: {
  id: string;
  name: string;
  label: string;
  options: { value: string; label: string }[];
  placeholder: string;
  disabled?: boolean;
  invalid: boolean;
  describedBy?: string;
  onValueChange?: (v: string) => void;
}) {
  const { field: { value: raw, onChange: setField, onBlur: touch, ref: fieldRef } } = useController({ name });
  const value = (raw as string | undefined) ?? "";
  const selected = options.find((o) => o.value === value);
  const [text, setText] = useState(selected?.label ?? "");
  const [query, setQuery] = useState(""); // kullanıcının yazdığı (seçimden sonra boş: tüm liste)
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  // Değer dışarıdan değişirse (form sıfırlandı, varsayılan geldi) kutudaki yazıyı eşitle
  const [synced, setSynced] = useState(value);
  if (value !== synced) {
    setSynced(value);
    setText(selected?.label ?? "");
    setQuery("");
  }

  const all = useMemo(() => (query ? options.filter((o) => matches(o.label, query)) : options), [options, query]);
  const shown = all.slice(0, MAX_RESULTS);
  const listId = `${id}-list`;
  const optId = (i: number) => `${id}-opt-${i}`;

  useEffect(() => {
    if (web && open) document.getElementById(optId(active))?.scrollIntoView({ block: "nearest" });
  });

  const choose = (o: { value: string; label: string }) => {
    setSynced(o.value);
    setText(o.label);
    setQuery("");
    setOpen(false);
    if (o.value !== value) {
      setField(o.value);
      onValueChange?.(o.value);
    }
  };
  const clear = () => {
    setSynced("");
    setText("");
    setQuery("");
    setActive(0);
    if (value) {
      setField("");
      onValueChange?.("");
    }
  };
  const keepFocus = webOnly({ onMouseDown: (e: { preventDefault: () => void }) => e.preventDefault() });

  const kutu = (
    <>
      <Ikon icon={Search} className="pointer-events-none absolute inset-y-0 left-3 z-10 my-auto size-4 text-muted" />
      <TextInput
        ref={(r) => {
          input.current = r;
          fieldRef(r);
        }}
        nativeID={id}
        role="combobox"
        autoComplete="off"
        autoCorrect={false}
        spellCheck={false}
        aria-label={label}
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open && shown[active] ? optId(active) : undefined}
        aria-invalid={invalid || undefined}
        aria-describedby={desc}
        editable={!disabled}
        placeholder={placeholder}
        value={text}
        className={cn(control, "h-10 pl-9 pr-16", invalidCls(invalid))}
        onChangeText={(t) => {
          setText(t);
          setQuery(t);
          setActive(0);
          setOpen(true);
          if (value) {
            setSynced("");
            setField("");
            onValueChange?.("");
          }
        }}
        onFocus={() => setOpen(true)}
        onPress={() => setOpen(true)}
        // web: seçimden sonra odak kutuda kalır (keepFocus); ikinci tıklamada onFocus gelmez, liste onClick ile açılır
        {...webOnly({ onClick: () => setOpen(true) })}
        onBlur={() => {
          setOpen(false);
          setQuery("");
          if (selected) setText(selected.label); // yarım bırakılan yazı seçili kişinin adına döner
          touch();
        }}
        onKeyPress={(e) => {
          const key = e.nativeEvent.key;
          if (key === "ArrowDown") {
            e.preventDefault();
            if (!open) setOpen(true);
            else setActive((a) => Math.min(a + 1, shown.length - 1));
          } else if (key === "ArrowUp") {
            e.preventDefault();
            setActive((a) => Math.max(a - 1, 0));
          } else if (key === "Escape" && open) {
            e.preventDefault();
            setOpen(false);
            setQuery("");
            setText(selected?.label ?? text);
          }
        }}
        // Enter: listeden seç, formu göndermesin
        onSubmitEditing={() => {
          if (open && shown[active]) choose(shown[active]);
        }}
        submitBehavior="submit"
      />
      <View className="absolute inset-y-0 right-1.5 z-10 flex flex-row items-center gap-0.5">
        {(text || value) && !disabled && (
          <Pressable
            role="button" aria-label="Seçimi temizle" focusable={false} tabIndex={-1}
            {...keepFocus}
            onPress={() => { clear(); input.current?.focus(); }}
            className="flex size-7 items-center justify-center rounded-md text-muted hover:bg-surface-2 hover:text-fg"
          >
            <Ikon icon={X} className={cn("size-4", !web && "text-muted")} />
          </Pressable>
        )}
        <Pressable
          role="button" aria-label="Listeyi aç" disabled={disabled} focusable={false} tabIndex={-1}
          {...keepFocus}
          onPress={() => { setOpen((o) => !o); input.current?.focus(); }}
          className="flex size-7 items-center justify-center rounded-md text-muted hover:bg-surface-2 hover:text-fg"
        >
          <Ikon icon={ChevronDown} className={cn("size-4 transition-transform", open && "rotate-180", !web && "text-muted")} />
        </Pressable>
      </View>
    </>
  );
  const list = open && (
    <ScrollView
      nativeID={listId}
      role={"listbox" as Role}
      aria-label="Seçenekler"
      keyboardShouldPersistTaps="handled"
      nestedScrollEnabled
      {...keepFocus}
      // telefon: liste kutunun altında akışta (mutlak konumlu liste sonraki alanların altında kalır, dokunulamaz)
      className={cn(
        web ? "absolute inset-x-0 top-full z-30 overflow-auto" : "self-stretch",
        "mt-1 max-h-64 rounded-lg border border-border bg-surface py-1 text-sm shadow-lg",
      )}
    >
      {shown.length === 0 ? (
        <Text className="px-3 py-2 text-sm text-muted">{options.length ? `"${query}" ile eşleşen yok` : "Seçenek yok"}</Text>
      ) : (
        shown.map((o, i) => (
          <Pressable
            key={o.value}
            nativeID={optId(i)}
            role="option"
            aria-selected={o.value === value}
            onHoverIn={() => setActive(i)}
            onPress={() => choose(o)}
            className={cn(
              "flex flex-row cursor-pointer items-center justify-between gap-2 px-3 py-2",
              i === active && "bg-brand-soft",
              o.value === value && "font-medium text-brand",
            )}
          >
            <Text numberOfLines={1} className={cn("min-w-0 shrink truncate text-sm", o.value === value ? "font-medium text-brand" : "text-fg")}>{o.label}</Text>
            {o.value === value && <Ikon icon={Check} className="size-4 shrink-0 text-brand" />}
          </Pressable>
        ))
      )}
      {all.length > MAX_RESULTS && (
        <Text className="border-t border-border px-3 py-2 text-xs text-muted">{all.length - MAX_RESULTS} kişi daha; yazarak daraltın.</Text>
      )}
    </ScrollView>
  );

  if (web) {
    return (
      <View className="relative z-20">
        {kutu}
        {list}
      </View>
    );
  }
  return (
    <View>
      <View className="relative">{kutu}</View>
      {list}
    </View>
  );
}

export function TextareaField({ name, label, hint, required, className, disabled, placeholder, rows = 3 }: Common & { placeholder?: string; rows?: number }) {
  const { id, error, invalid } = useField(name);
  const { field } = useController({ name });
  const formAutoComplete = useFormAutoComplete();
  return (
    <Shell id={id} label={label} hint={hint} required={required} error={error} className={className}>
      <TextInput
        ref={field.ref}
        nativeID={id}
        multiline
        numberOfLines={rows}
        value={(field.value as string | undefined) ?? ""}
        onChangeText={field.onChange}
        onBlur={field.onBlur}
        placeholder={placeholder}
        editable={!disabled}
        autoComplete={formAutoComplete as TextInputProps["autoComplete"]}
        aria-label={label}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy(id, error, hint)}
        textAlignVertical="top"
        className={cn(control.replace("py-0 ", ""), "py-2", invalidCls(invalid))}
        style={web ? undefined : { minHeight: rows * 20 + 16 }}
      />
    </Shell>
  );
}

/** Onay kutusunun görünümü (eski: <input type="checkbox" className="size-4 accent-[var(--brand)]">). */
function Box({ checked, className }: { checked: boolean; className?: string }) {
  return (
    <View
      aria-hidden
      className={cn(
        "size-4 items-center justify-center rounded-[3px] border",
        checked ? "border-brand bg-brand" : "border-[#767676] bg-white",
        className,
      )}
    >
      {checked && <Ikon icon={Check} className="size-3 text-white" strokeWidth={3.5} />}
    </View>
  );
}

export function CheckboxField({ name, label, hint, className }: Omit<Common, "required">) {
  const { id, error } = useField(name);
  const { field } = useController({ name });
  const checked = Boolean(field.value);
  return (
    <View className={className}>
      <Pressable
        ref={field.ref}
        nativeID={id}
        role="checkbox"
        aria-checked={checked}
        aria-label={hint ? `${label} ${hint}` : label}
        onPress={() => {
          field.onChange(!checked);
          field.onBlur();
        }}
        className="flex cursor-pointer flex-row items-start gap-2.5 text-sm"
      >
        <Box checked={checked} className="mt-0.5" />
        <View className="shrink">
          <Text className="text-sm text-fg">{label}</Text>
          {hint && <Text className="mt-0.5 block text-xs text-muted">{hint}</Text>}
        </View>
      </Pressable>
      {error && <Text role="alert" className="mt-1.5 text-xs text-danger">{error}</Text>}
    </View>
  );
}

export function CheckboxGroupField({
  name, label, options, emptyText, className,
}: { name: string; label: string; options: { value: string; label: string }[]; emptyText?: ReactNode; className?: string }) {
  const { errors } = useFormState({ name });
  const { field } = useController({ name });
  const error = errors[name]?.message as string | undefined;
  const values: string[] = Array.isArray(field.value) ? (field.value as string[]) : [];
  const legendId = useId();
  return (
    <View role="group" aria-labelledby={legendId} className={className}>
      <Text nativeID={legendId} className="mb-1.5 text-sm font-medium text-fg">{label}</Text>
      {options.length === 0 ? (
        <View className="rounded-lg bg-surface-2 px-3 py-2">
          {typeof emptyText === "string" ? <Text className="text-sm text-muted">{emptyText}</Text> : emptyText}
        </View>
      ) : (
        <View className={cn("gap-2", web && "grid sm:grid-cols-2")}>
          {options.map((o) => {
            const checked = values.includes(o.value);
            return (
              <Pressable
                key={o.value}
                role="checkbox"
                aria-checked={checked}
                aria-label={o.label}
                onPress={() => {
                  field.onChange(checked ? values.filter((v) => v !== o.value) : [...values, o.value]);
                  field.onBlur();
                }}
                className="flex cursor-pointer flex-row items-center gap-2.5 rounded-lg border border-border px-3 py-2 text-sm hover:bg-surface-2"
              >
                <Box checked={checked} />
                <Text className="shrink text-sm text-fg">{o.label}</Text>
              </Pressable>
            );
          })}
        </View>
      )}
      {error && <Text role="alert" className="mt-1.5 text-xs text-danger">{error}</Text>}
    </View>
  );
}

export function SubmitButton({
  children,
  variant = "primary",
  size = "md",
  className,
}: { children: ReactNode; variant?: "primary" | "secondary" | "danger"; size?: "sm" | "md" | "lg"; className?: string }) {
  const formState = useFormState();
  const submit = useFormSubmit();
  return (
    <Pressable role="button" disabled={formState.isSubmitting} aria-disabled={formState.isSubmitting} onPress={() => submit?.()} className={btn(variant, size, className)}>
      {formState.isSubmitting && <Ikon icon={Loader2} className={cn("size-4 animate-spin", btnText(variant, size))} />}
      {typeof children === "string" ? <Text className={btnText(variant, size)}>{children}</Text> : children}
    </Pressable>
  );
}

/** Responsive 2/6-column grid that fields can span (web: CSS grid; telefonda tek sütun). */
export function FormGrid({ children, cols = 2, className }: { children: ReactNode; cols?: 2 | 3 | 6; className?: string }) {
  return (
    <View
      className={cn(
        "gap-4",
        web && "grid",
        cols === 2 && "sm:grid-cols-2",
        cols === 3 && "sm:grid-cols-3",
        cols === 6 && "sm:grid-cols-6",
        className,
      )}
    >
      {children}
    </View>
  );
}
