/**
 * Personel evrakı yükleme formu (eski panel src/app/(app)/merkez/personel/(sekme)/evrak-ekle/personnel-doc-form.tsx).
 * Akış aynı: documents.prepareUpload (imzalı adres) → dosya Supabase Storage'a PUT → personnel-docs.registerPersonnelDocument.
 * Evrak durumu paneli personnel-docs.personnelDocStatus ile. Dosya seçimi web'de <input type="file">, telefonda sistem
 * dosya seçicisi (dosyaSec; seçilen { uri, name, type, size } FormData'ya dosya olarak eklenir).
 */
import { createElement, useEffect, useId, useState } from "react";
import { Platform, Pressable, Text, View } from "react-native";
import { useController, useFormContext, useFormState, useWatch } from "react-hook-form";
import { Check, CheckCircle2, CircleAlert, FileUp, Loader2 } from "lucide-react-native";
import type { ActionState } from "@/lib/action-types";
import { MONTHS } from "@/lib/format";
import { FILE_SECTIONS, requiredCodes } from "@/lib/personnel-file";
import { personnelDocumentSchema } from "@/lib/schemas-personnel";
import { Form, FormGrid, SelectField, SubmitButton, TextField } from "~/components/forms/form";
import { Ikon } from "~/components/icon";
import { btnText, cn } from "~/components/ui";
import { eylem } from "~/lib/api";
import { dosyaSec } from "~/lib/dosya";

/** Aktif ataması olan personel; belge bu atamanın projesine bağlanır. */
export type DocPerson = { id: string; label: string; projectId: string };
export type DocCategory = { code: string; name: string; requires_period: boolean };
type Prepared = { error: string } | { path: string; signedUrl: string; anonKey: string };

const web = Platform.OS === "web";
const MAX = 50 * 1024 * 1024;
const REQUIRED = new Set(requiredCodes(FILE_SECTIONS));
const FILE_FIELDS = ["storage_path", "file_name", "mime_type", "size_bytes"] as const;

/** Dosyayı imzalı URL ile doğrudan Storage'a yükler; gizli form alanlarını doldurur. */
function FileArea() {
  const { control, getValues, setValue, setError, clearErrors } = useFormContext();
  const { errors: fileErrors } = useFormState({ control, name: "storage_path" });
  const fileName = useWatch({ control, name: "file_name" }) as string;
  const [busy, setBusy] = useState(false);
  const [key, setKey] = useState(0);
  const error = fileErrors.storage_path?.message as string | undefined;

  async function onFile(file: File | undefined) {
    for (const f of FILE_FIELDS) setValue(f, "");
    if (!file) return;
    const projectId = getValues("project_id") as string;
    const category = getValues("category_code") as string;
    if (!projectId || !category) {
      setKey((k) => k + 1);
      return setError("storage_path", { message: "Önce personeli ve kategoriyi seçin" });
    }
    if (file.size > MAX) return setError("storage_path", { message: "Dosya 50 MB'tan büyük olamaz" });
    clearErrors("storage_path");
    setBusy(true);
    try {
      const prep = await eylem<Prepared>("documents.prepareUpload", { projectId, category, fileName: file.name });
      if ("error" in prep) throw new Error(prep.error);
      const body = new FormData();
      body.append("cacheControl", "3600");
      body.append("", file);
      const res = await fetch(prep.signedUrl, { method: "PUT", body, headers: { apikey: prep.anonKey, "x-upsert": "false" } });
      if (!res.ok) throw new Error("Dosya yüklenemedi");
      setValue("storage_path", prep.path, { shouldValidate: true });
      setValue("file_name", file.name);
      setValue("mime_type", file.type);
      setValue("size_bytes", String(file.size));
    } catch (e) {
      setError("storage_path", { message: e instanceof Error ? e.message : "Dosya yüklenemedi" });
      setKey((k) => k + 1);
    } finally {
      setBusy(false);
    }
  }

  const text = busy ? "Yükleniyor…" : fileName ? `${fileName} yüklendi` : "Dosya seçmek için tıklayın (PDF, Excel, Word, görsel — en fazla 50 MB)";
  const icon = busy ? (
    <Ikon key="i" icon={Loader2} className="size-5 animate-spin text-muted" />
  ) : fileName ? (
    <Ikon key="i" icon={CheckCircle2} className="size-5 text-success" />
  ) : (
    <Ikon key="i" icon={FileUp} className="size-5 text-muted" />
  );

  return (
    <View className="sm:col-span-6">
      <Text className="mb-1.5 block text-sm font-medium text-fg">
        Dosya<Text aria-hidden className="ml-0.5 text-danger">*</Text>
      </Text>
      {web ? (
        createElement(
          "label",
          {
            className: cn(
              "flex cursor-pointer flex-row items-center gap-3 rounded-lg border border-dashed px-4 py-4 text-sm transition-colors hover:bg-surface-2",
              error ? "border-danger bg-danger-soft/40" : "border-border",
            ),
          },
          icon,
          <Text key="t" numberOfLines={1} className="min-w-0 flex-1 truncate text-sm text-fg">{text}</Text>,
          createElement("input", {
            key,
            id: "pdoc-file",
            type: "file",
            "aria-label": "Dosya",
            className: "sr-only",
            onChange: (e: { target: { files?: FileList | null } }) => void onFile(e.target.files?.[0] ?? undefined),
          }),
        )
      ) : (
        <Pressable
          role="button"
          aria-label="Dosya"
          disabled={busy}
          onPress={() => void dosyaSec().then((f) => f && onFile(f))}
          className={cn(
            "flex flex-row items-center gap-3 rounded-lg border border-dashed px-4 py-4",
            error ? "border-danger bg-danger-soft/40" : "border-border",
          )}
        >
          {icon}
          <Text className="min-w-0 flex-1 text-sm text-fg">
            {busy || fileName ? text : "Dosya seçmek için dokunun (PDF, Excel, Word, görsel — en fazla 50 MB)"}
          </Text>
        </Pressable>
      )}
      {error && <Text role="alert" className="mt-1.5 text-xs text-danger">{error}</Text>}
    </View>
  );
}

/**
 * Seçilen personelin evrak durumu: yüklenmiş türler yeşil, eksikler kırmızı. Eksik türe tıklanınca kategori seçilir.
 */
function DocStatus({ categories }: { categories: DocCategory[] }) {
  const { control, setValue } = useFormContext();
  const personId = useWatch({ control, name: "personnel_id" }) as string;
  const [state, setState] = useState<{ id: string; codes: Set<string> } | null>(null);

  useEffect(() => {
    if (!personId) return;
    let live = true;
    eylem<string[]>("personnel-docs.personnelDocStatus", personId)
      .then((codes) => live && setState({ id: personId, codes: new Set(codes) }))
      .catch(() => live && setState(null));
    return () => {
      live = false;
    };
  }, [personId]);

  if (!personId) return null;
  // Kategori listesindeki TÜM türler: önce zorunlu özlük evrakları (eksikse kırmızı), sonra diğerleri (eksikse gri)
  const expected = categories.filter((c) => REQUIRED.has(c.code));
  const shown = [...expected, ...categories.filter((c) => !REQUIRED.has(c.code))];
  if (shown.length === 0) return null;
  const ready = state?.id === personId;
  const done = ready ? expected.filter((c) => state.codes.has(c.code)).length : 0;
  const uploaded = ready ? shown.filter((c) => state.codes.has(c.code)).length : 0;
  return (
    <View className="rounded-xl border border-border p-3 sm:col-span-6">
      <View className="mb-2 flex flex-row flex-wrap items-center gap-2">
        <Text className="text-sm font-medium text-fg">Evrak durumu</Text>
        {ready ? (
          <Text className="text-sm text-muted">zorunlu {done} / {expected.length} · toplam {uploaded} / {shown.length} tür yüklü · türe tıklayınca kategori seçilir</Text>
        ) : (
          <Ikon icon={Loader2} className="size-4 animate-spin text-muted" />
        )}
      </View>
      {ready && (
        <View role="list" className={cn("gap-1.5", web && "grid sm:grid-cols-2")}>
          {shown.map((c) => {
            const ok = state.codes.has(c.code);
            const req = REQUIRED.has(c.code);
            return (
              <View role="listitem" key={c.code}>
                <Pressable
                  role="button"
                  onPress={() => setValue("category_code", c.code, { shouldValidate: true, shouldDirty: true })}
                  className={cn(
                    "flex w-full flex-row items-center gap-2 rounded-lg border-l-4 px-3 py-2 text-left text-sm",
                    ok ? "border-success bg-success-soft/70" : req ? "border-danger bg-danger-soft/70 font-medium text-danger" : "border-border bg-surface-2 text-muted",
                  )}
                >
                  <Ikon icon={ok ? CheckCircle2 : CircleAlert} className={cn("size-4 shrink-0", ok ? "text-success" : req ? "text-danger" : "text-muted")} />
                  <Text numberOfLines={1} className={cn("min-w-0 flex-1 truncate text-sm", ok ? "text-fg" : req ? "font-medium text-danger" : "text-muted")}>{c.name}</Text>
                  <Text className={cn("shrink-0 text-xs", ok ? "text-fg" : req ? "font-medium text-danger" : "text-muted")}>{ok ? "Yüklendi" : req ? "Yüklenmemiş" : "Yok"}</Text>
                </Pressable>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}

/**
 * Onay kutusu + açıklama. Ortak CheckboxField açıklamayı erişilebilir ada ekliyor ("Etiket Açıklama…"); testler ve eski
 * panel etiketle eşler (getByLabel "Müşteri bu belgeyi görebilsin"), bu yüzden açıklama ayrı (aria-describedby).
 */
function VisibleCheckbox({ name, label, hint, className }: { name: string; label: string; hint: string; className?: string }) {
  const { field } = useController({ name });
  const { errors } = useFormState({ name });
  const error = errors[name]?.message as string | undefined;
  const hintId = useId();
  const checked = Boolean(field.value);
  return (
    <View className={className}>
      <Pressable
        role="checkbox"
        aria-checked={checked}
        aria-label={label}
        aria-describedby={hintId}
        onPress={() => {
          field.onChange(!checked);
          field.onBlur();
        }}
        className="flex cursor-pointer flex-row items-start gap-2.5 text-sm"
      >
        <View
          aria-hidden
          className={cn("mt-0.5 size-4 items-center justify-center rounded-[3px] border", checked ? "border-brand bg-brand" : "border-[#767676] bg-white")}
        >
          {checked && <Ikon icon={Check} className="size-3 text-white" strokeWidth={3.5} />}
        </View>
        <View className="shrink">
          <Text className="text-sm text-fg">{label}</Text>
          <Text nativeID={hintId} className="mt-0.5 block text-xs text-muted">{hint}</Text>
        </View>
      </Pressable>
      {error && <Text role="alert" className="mt-1.5 text-xs text-danger">{error}</Text>}
    </View>
  );
}

function Fields({ people, categories }: { people: DocPerson[]; categories: DocCategory[] }) {
  const { control, getValues, setValue, setError } = useFormContext();
  const category = useWatch({ control, name: "category_code" }) as string;
  const [fileKey, setFileKey] = useState(0);
  const cat = categories.find((c) => c.code === category);

  // Personel seçilince belge onun aktif atamasının projesine bağlanır. Dosya başka projenin klasörüne
  // yüklenmişse kayıt reddedileceği için dosya yeniden seçtirilir.
  function onPerson(id: string) {
    const projectId = people.find((p) => p.id === id)?.projectId ?? "";
    setValue("project_id", projectId);
    const path = getValues("storage_path") as string;
    if (path && !path.startsWith(`${projectId}/`)) {
      for (const f of FILE_FIELDS) setValue(f, "");
      setFileKey((k) => k + 1);
      if (projectId) setError("storage_path", { message: "Personel değişti; dosyayı yeniden seçin" });
    }
  }

  return (
    <FormGrid cols={6}>
      <SelectField
        name="personnel_id" label="Personel" required searchable className="sm:col-span-3"
        options={people.map((p) => ({ value: p.id, label: p.label }))}
        onValueChange={onPerson}
      />
      <SelectField
        name="category_code" label="Kategori" required className="sm:col-span-3"
        options={categories.map((c) => ({ value: c.code, label: c.name }))}
      />
      <DocStatus categories={categories} />
      <TextField name="title" label="Başlık" required placeholder="Örn. Sağlık Raporu 2026" titleCase className="sm:col-span-6" />
      {cat?.requires_period && (
        <>
          <SelectField name="period_month" label="Ay" placeholder="" className="sm:col-span-2" options={MONTHS.map((m, i) => ({ value: String(i + 1), label: m }))} />
          <TextField name="period_year" label="Yıl" inputMode="numeric" className="sm:col-span-1" />
        </>
      )}
      <FileArea key={fileKey} />
      <VisibleCheckbox
        name="customer_visible"
        label="Müşteri bu belgeyi görebilsin"
        hint="Müşteri, personelin çalıştığı projede bu evrak türünü görme yetkisi varsa görür."
        className="sm:col-span-6"
      />
    </FormGrid>
  );
}

export function PersonnelDocForm({
  people, categories, defaultPerson, defaultCategory, onSaved,
}: { people: DocPerson[]; categories: DocCategory[]; defaultPerson?: string; defaultCategory?: string; onSaved?: () => void }) {
  const [resetKey, setResetKey] = useState(0);
  const now = new Date();
  const pre = people.find((p) => p.id === defaultPerson);
  return (
    <Form
      schema={personnelDocumentSchema}
      defaultValues={{
        personnel_id: pre?.id ?? "", project_id: pre?.projectId ?? "", category_code: defaultCategory ?? "", title: "",
        period_month: String(now.getMonth() + 1), period_year: String(now.getFullYear()), description: "", customer_visible: true,
        storage_path: "", file_name: "", mime_type: "", size_bytes: "", inspection_date: "", inspection_shift: "",
      }}
      action={(v) => eylem<ActionState>("personnel-docs.registerPersonnelDocument", v)}
      onSuccess={() => {
        setResetKey((k) => k + 1);
        onSaved?.();
      }}
      className="space-y-4 p-5"
    >
      <View className="gap-4">
        <Fields key={resetKey} people={people} categories={categories} />
        <View className="flex-row">
          <SubmitButton>
            <Ikon icon={FileUp} className="size-4 text-brand-fg" />
            <Text className={btnText("primary", "md")}>Evrakı kaydet</Text>
          </SubmitButton>
        </View>
      </View>
    </Form>
  );
}
