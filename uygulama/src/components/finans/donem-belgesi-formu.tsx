/**
 * Bordro ekle / Puantaj ekle formu (eski panel src/components/forms/ops-upload-forms.tsx → PeriodUploadForm):
 * proje + ay + yıl + dosya + "Müşteri görebilsin". Dosya seçilince imzalı adresle doğrudan Storage'a yüklenir
 * (documents.prepareUpload), kayıt ops-docs.addPayrollDocument / addTimesheetDocument ile yapılır.
 */
import { createElement, useId, useRef, useState } from "react";
import { Platform, Pressable, Text, View } from "react-native";
import { useFormContext, useFormState, useWatch } from "react-hook-form";
import { CheckCircle2, FileUp, Loader2 } from "lucide-react-native";
import type { ActionState } from "@/lib/action-types";
import { MONTHS } from "@/lib/format";
import { EMPTY_FILE, timesheetDocSchema, type TimesheetDocValues } from "@/lib/schemas-ops";
import { CheckboxField, Form, FormGrid, SelectField, SubmitButton } from "~/components/forms/form";
import { Ikon } from "~/components/icon";
import { btnText, cn } from "~/components/ui";
import { eylem } from "~/lib/api";
import { DosyaSecici, imzaliAdreseYukle, type DosyaSeciciRef } from "./dosya-secici";

type Option = { value: string; label: string };

const MAX = 50 * 1024 * 1024;
const FILE_FIELDS = Object.keys(EMPTY_FILE) as (keyof typeof EMPTY_FILE)[];
const UUID = /^[0-9a-f-]{36}$/i;
const web = Platform.OS === "web";

/** Proje seçimi: değişince yüklenmiş dosya temizlenir (dosya seçilen projenin klasörüne yüklenir). */
function OwnerSelect({ name, label, options, onReset, className }: { name: string; label: string; options: Option[]; onReset: () => void; className?: string }) {
  const { getValues, setValue, clearErrors } = useFormContext();
  return (
    <SelectField
      name={name} label={label} options={options} required searchable className={className}
      onValueChange={() => {
        clearErrors("storage_path");
        if (!getValues("storage_path")) return;
        FILE_FIELDS.forEach((f) => setValue(f, ""));
        onReset();
      }}
    />
  );
}

/** Dosya kutusu: seçilince yükler ve gizli alanları (storage_path, file_name, mime_type, size_bytes) doldurur. */
function FileArea({ category, accept, hint, className = "sm:col-span-6" }: { category: string; accept: string; hint: string; className?: string }) {
  const { control, setValue, setError, clearErrors } = useFormContext();
  const { errors } = useFormState({ control, name: "storage_path" });
  const projectId = (useWatch({ control, name: "project_id" }) as string | undefined) ?? "";
  const fileName = useWatch({ control, name: "file_name" }) as string;
  const ready = UUID.test(projectId);
  const [busy, setBusy] = useState(false);
  const [inputKey, setInputKey] = useState(0);
  const id = useId();
  const secici = useRef<DosyaSeciciRef>(null);
  const error = errors.storage_path?.message as string | undefined;

  async function onFile(file: File | undefined) {
    FILE_FIELDS.forEach((f) => setValue(f, ""));
    if (!file) return;
    if (!ready) return setError("storage_path", { message: "Önce projeyi seçin" });
    if (file.size > MAX) return setError("storage_path", { message: "Dosya 50 MB'tan büyük olamaz" });
    clearErrors("storage_path");
    setBusy(true);
    // dosya adı yükleme bitmeden yazılır: storage_path boşken kaydetme engellenir (şemadaki kural)
    setValue("file_name", file.name);
    try {
      const prep = await eylem<{ error: string } | { path: string; signedUrl: string; anonKey: string }>("documents.prepareUpload", { projectId, category, fileName: file.name });
      if ("error" in prep) throw new Error(prep.error);
      await imzaliAdreseYukle(prep.signedUrl, prep.anonKey, file);
      setValue("mime_type", file.type);
      setValue("size_bytes", String(file.size));
      setValue("storage_path", prep.path, { shouldValidate: true });
    } catch (e) {
      setValue("file_name", "");
      setError("storage_path", { message: e instanceof Error ? e.message : "Dosya yüklenemedi" });
      setInputKey((k) => k + 1);
    } finally {
      setBusy(false);
    }
  }

  const idle = ready ? hint : "Önce projeyi seçin";
  const kutuCls = cn(
    "relative flex flex-row items-center gap-3 rounded-lg border border-dashed px-4 py-4 text-sm transition-colors",
    ready ? "cursor-pointer hover:bg-surface-2" : "cursor-not-allowed opacity-60",
    error ? "border-danger bg-danger-soft/40" : "border-border",
  );
  const icerik = (
    <>
      {busy ? <Ikon icon={Loader2} className="size-5 animate-spin text-muted" /> : fileName ? <Ikon icon={CheckCircle2} className="size-5 text-success" /> : <Ikon icon={FileUp} className="size-5 text-muted" />}
      <Text numberOfLines={1} className="min-w-0 flex-1 truncate text-sm text-fg">{busy ? "Yükleniyor…" : fileName ? `${fileName} yüklendi` : idle}</Text>
      {!busy && ready && <Text className="shrink-0 rounded-md border border-border bg-surface px-2.5 py-1 text-xs font-medium text-fg">Gözat</Text>}
      {/* web: kutunun tamamı dosya seçicidir (eski panelde <label> içinde <input type="file">) */}
      {web && (
        <View className={cn("absolute inset-0", ready && !busy ? "cursor-pointer" : "cursor-not-allowed")}>
          {createElement("label", { htmlFor: id, className: "block h-full w-full", style: { cursor: "inherit" } })}
        </View>
      )}
      <DosyaSecici ref={secici} key={inputKey} id={id} label="Dosya" accept={accept} disabled={!ready || busy} onFile={onFile} />
    </>
  );

  return (
    <View className={className}>
      <Text className="mb-1.5 block text-sm font-medium text-fg">
        Dosya
        <Text aria-hidden className="ml-0.5 text-danger">{web ? "*" : " *"}</Text>
      </Text>
      {web ? (
        <View className={kutuCls}>{icerik}</View>
      ) : (
        // telefon: kutuya dokununca sistem dosya seçicisi açılır (DosyaSecici.open → dosyaSec)
        <Pressable role="button" aria-label="Dosya" disabled={!ready || busy} onPress={() => secici.current?.open()} className={kutuCls}>
          {icerik}
        </Pressable>
      )}
      {error && <Text role="alert" className="mt-1.5 text-xs text-danger">{error}</Text>}
    </View>
  );
}

/** Otomatik üretilecek başlığın önizlemesi. */
function TitlePreview({ build }: { build: (v: Record<string, string>) => string | null }) {
  const { control } = useFormContext();
  const values = useWatch({ control }) as Record<string, string>;
  const title = build(values);
  return (
    <Text className="text-sm text-muted sm:col-span-6">
      Başlık (otomatik): <Text className="font-medium text-fg">{title ?? "alanlar doldurulunca oluşur"}</Text>
    </Text>
  );
}

const PERIOD_DOCS = {
  puantaj: {
    label: "Puantaj",
    action: "ops-docs.addTimesheetDocument",
    accept: ".pdf,.xls,.xlsx,.csv,image/*",
    hint: "Puantaj dosyasını seçin (PDF, Excel veya görsel — en fazla 50 MB)",
    visible: "İşaretliyse müşteri Puantaj ekranında bu dosyayı görür (yetkisi varsa).",
    submit: "Ekle",
  },
  bordro: {
    label: "Bordro",
    action: "ops-docs.addPayrollDocument",
    accept: ".pdf,.xls,.xlsx,image/*",
    hint: "Bordro dosyasını seçin (PDF, Excel veya görsel — en fazla 50 MB)",
    visible: "İşaretliyse müşteri Bordrolar ekranında bu dosyayı görür (yetkisi varsa).",
    submit: "Bordroyu ekle",
  },
} as const;

export type DonemFormProps = { projects: Option[]; years: Option[]; month: number; year: number };

export function DonemBelgesiFormu({ kind, projects, years, month, year }: DonemFormProps & { kind: keyof typeof PERIOD_DOCS }) {
  const cfg = PERIOD_DOCS[kind];
  const [fileKey, setFileKey] = useState(0);
  const reset = () => setFileKey((k) => k + 1);
  const nameOf = new Map(projects.map((p) => [p.value, p.label]));

  return (
    <Form<TimesheetDocValues>
      schema={timesheetDocSchema}
      defaultValues={{ project_id: "", period_month: String(month), period_year: String(year), customer_visible: true, ...EMPTY_FILE }}
      action={(v) => eylem<ActionState>(cfg.action, v)}
      onSuccess={reset}
      className="gap-4 p-5"
    >
      <FormGrid cols={6}>
        <OwnerSelect name="project_id" label="Proje adı" options={projects} onReset={reset} className="sm:col-span-2" />
        <SelectField name="period_month" label="Ay" placeholder="" required className="sm:col-span-2" options={MONTHS.map((m, i) => ({ value: String(i + 1), label: m }))} />
        <SelectField name="period_year" label="Yıl" placeholder="" required className="sm:col-span-2" options={years} />
        <FileArea key={fileKey} category={kind} accept={cfg.accept} hint={cfg.hint} />
        <CheckboxField name="customer_visible" label="Müşteri görebilsin" hint={cfg.visible} className="sm:col-span-6" />
        <TitlePreview
          build={(v) => {
            const name = nameOf.get(v.project_id);
            return name && v.period_month && v.period_year ? `${cfg.label} ${v.period_month.padStart(2, "0")}/${v.period_year} – ${name}` : null;
          }}
        />
      </FormGrid>
      <SubmitButton className="self-start">
        <Ikon icon={FileUp} className="size-4 text-brand-fg" />
        <Text className={btnText("primary", "md")}>{cfg.submit}</Text>
      </SubmitButton>
    </Form>
  );
}
