/**
 * Risk analizi / denetim raporu / acil durum belgesi yükleme formları (eski panel src/components/forms/ops-upload-forms.tsx):
 * proje seçimi, imzalı adrese doğrudan yükleme (prepare → PUT → register), otomatik başlık önizlemesi.
 */
import { useState } from "react";
import { Platform, Text, View } from "react-native";
import { useFormContext, useFormState, useWatch } from "react-hook-form";
import { CheckCircle2, FileUp, Loader2 } from "lucide-react-native";
import type { ActionState } from "@/lib/action-types";
import {
  EMERGENCY_DOC_TYPES, EMPTY_FILE, emergencyDocSchema, inspectionDocSchema, timesheetDocSchema,
  type EmergencyDocValues, type InspectionDocValues, type TimesheetDocValues,
} from "@/lib/schemas-ops";
import { MONTHS } from "@/lib/format";
import { CheckboxField, Form, FormGrid, SelectField, SubmitButton, TextField } from "~/components/forms/form";
import { Ikon } from "~/components/icon";
import { btnText, cn } from "~/components/ui";
import { eylem } from "~/lib/api";
import { DosyaSec, imzaliYukle, type SecilenDosya } from "~/components/operasyon/dosya";

type Option = { value: string; label: string };

const MAX = 50 * 1024 * 1024;
const FILE_FIELDS = Object.keys(EMPTY_FILE) as (keyof typeof EMPTY_FILE)[];
const UUID = /^[0-9a-f-]{36}$/i;

type Prepared = { error: string } | { path: string; signedUrl: string; anonKey: string };

/** Proje seçimi: değişince yüklenmiş dosya temizlenir (dosya seçilen projenin klasörüne yüklenir). */
export function OwnerSelect({
  name, label, options, onReset, className, hint,
}: { name: string; label: string; options: Option[]; onReset: () => void; className?: string; hint?: string }) {
  const { getValues, setValue, clearErrors } = useFormContext();
  return (
    <SelectField
      name={name} label={label} options={options} required searchable className={className} hint={hint}
      onValueChange={() => {
        clearErrors("storage_path");
        if (!getValues("storage_path")) return;
        FILE_FIELDS.forEach((f) => setValue(f, ""));
        onReset();
      }}
    />
  );
}

/** Dosya seçilince imzalı adresle Storage'a yükler ve gizli alanları (storage_path, file_name, mime_type, size_bytes) doldurur. */
export function FileArea({
  category, label = "Dosya", required = true, accept, hint, className = "sm:col-span-6",
}: { category: string; label?: string; required?: boolean; accept?: string; hint?: string; className?: string }) {
  const { control, setValue, setError, clearErrors } = useFormContext();
  // hata kutusu: setError (dosya seçiminde) yalnızca abone olunan alanda yeniden çizer
  const { errors } = useFormState({ control, name: "storage_path" });
  const projectId = (useWatch({ control, name: "project_id" }) as string | undefined) ?? "";
  const fileName = useWatch({ control, name: "file_name" }) as string;
  const ready = UUID.test(projectId);
  const [busy, setBusy] = useState(false);
  const [inputKey, setInputKey] = useState(0);
  const error = errors.storage_path?.message as string | undefined;

  async function onFile(file: SecilenDosya | undefined) {
    FILE_FIELDS.forEach((f) => setValue(f, ""));
    if (!file) return;
    if (!ready) return setError("storage_path", { message: "Önce projeyi seçin" });
    if (file.size > MAX) return setError("storage_path", { message: "Dosya 50 MB'tan büyük olamaz" });
    clearErrors("storage_path");
    setBusy(true);
    // dosya adı yükleme bitmeden yazılır: storage_path boşken kaydetme engellenir (şemadaki kural)
    setValue("file_name", file.name);
    try {
      const prep = await eylem<Prepared>("documents.prepareUpload", { projectId, category, fileName: file.name });
      if ("error" in prep) throw new Error(prep.error);
      await imzaliYukle(prep.signedUrl, prep.anonKey, file);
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

  const idle = ready ? hint ?? "Dosya seçmek için tıklayın (en fazla 50 MB)" : "Önce projeyi seçin";

  return (
    <View className={className}>
      <Text className="mb-1.5 block text-sm font-medium text-fg">
        {label}
        {required && <Text aria-hidden className="ml-0.5 text-danger">{Platform.OS === "web" ? "*" : " *"}</Text>}
      </Text>
      <DosyaSec
        label={label}
        accept={accept}
        disabled={!ready || busy}
        resetKey={inputKey}
        onFile={(f) => void onFile(f)}
        className={cn(
          "flex flex-row items-center gap-3 rounded-lg border border-dashed px-4 py-4 text-sm transition-colors",
          ready ? "cursor-pointer hover:bg-surface-2" : "cursor-not-allowed opacity-60",
          error ? "border-danger bg-danger-soft/40" : "border-border",
        )}
      >
        {busy ? (
          <Ikon icon={Loader2} className="size-5 animate-spin text-muted" />
        ) : fileName ? (
          <Ikon icon={CheckCircle2} className="size-5 text-success" />
        ) : (
          <Ikon icon={FileUp} className="size-5 text-muted" />
        )}
        <Text numberOfLines={1} className="min-w-0 flex-1 truncate text-sm text-fg">
          {busy ? "Yükleniyor…" : fileName ? `${fileName} yüklendi` : idle}
        </Text>
        {!busy && ready && (
          <Text className="shrink-0 rounded-md border border-border bg-surface px-2.5 py-1 text-xs font-medium text-fg">Gözat</Text>
        )}
      </DosyaSec>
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

function SubmitLabel({ children }: { children: string }) {
  return (
    <>
      <Ikon icon={FileUp} className={cn("size-4", btnText("primary", "md"))} />
      <Text className={btnText("primary", "md")}>{children}</Text>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Risk analizi ekle (proje + dönem + dosya)                            */
/* ------------------------------------------------------------------ */
const RISK = {
  label: "Risk Analizi",
  accept: ".pdf,image/*",
  hint: "Risk analizi raporunu seçin (PDF veya görsel — en fazla 50 MB)",
  visible: "İşaretliyse müşteri Risk Analizi ekranında bu raporu görür (yetkisi varsa).",
  submit: "Risk analizini ekle",
};

export function RiskUploadForm({ projects, years, month, year }: { projects: Option[]; years: Option[]; month: number; year: number }) {
  const [fileKey, setFileKey] = useState(0);
  const reset = () => setFileKey((k) => k + 1);
  const nameOf = new Map(projects.map((p) => [p.value, p.label]));

  return (
    <Form<TimesheetDocValues>
      schema={timesheetDocSchema}
      defaultValues={{ project_id: "", period_month: String(month), period_year: String(year), customer_visible: true, ...EMPTY_FILE }}
      action={(v) => eylem<ActionState>("ops-docs.addRiskDocument", v)}
      onSuccess={reset}
      className="gap-4 p-5"
    >
      <FormGrid cols={6}>
        <OwnerSelect name="project_id" label="Proje adı" options={projects} onReset={reset} className="sm:col-span-2" />
        <SelectField name="period_month" label="Ay" placeholder="" required className="sm:col-span-2" options={MONTHS.map((m, i) => ({ value: String(i + 1), label: m }))} />
        <SelectField name="period_year" label="Yıl" placeholder="" required className="sm:col-span-2" options={years} />
        <FileArea key={fileKey} category="risk_analizi" accept={RISK.accept} hint={RISK.hint} />
        <CheckboxField name="customer_visible" label="Müşteri görebilsin" hint={RISK.visible} className="sm:col-span-6" />
        <TitlePreview
          build={(v) => {
            const name = nameOf.get(v.project_id);
            return name && v.period_month && v.period_year ? `${RISK.label} ${v.period_month.padStart(2, "0")}/${v.period_year} – ${name}` : null;
          }}
        />
      </FormGrid>
      <SubmitButton className="self-start">
        <SubmitLabel>{RISK.submit}</SubmitLabel>
      </SubmitButton>
    </Form>
  );
}

/* ------------------------------------------------------------------ */
/* Yeni denetim ekle                                                    */
/* ------------------------------------------------------------------ */
const SHIFTS = [{ value: "gece", label: "Gece" }, { value: "gunduz", label: "Gündüz" }];

export function InspectionUploadForm({ projects }: { projects: Option[] }) {
  const [fileKey, setFileKey] = useState(0);
  const reset = () => setFileKey((k) => k + 1);
  const nameOf = new Map(projects.map((p) => [p.value, p.label]));

  return (
    <Form<InspectionDocValues>
      schema={inspectionDocSchema}
      defaultValues={{ project_id: "", inspection_date: "", inspection_shift: "", customer_visible: true, ...EMPTY_FILE }}
      action={(v) => eylem<ActionState>("ops-docs.addInspectionDocument", v)}
      onSuccess={reset}
      className="gap-4 p-5"
    >
      <FormGrid cols={6}>
        <OwnerSelect name="project_id" label="Proje adı" options={projects} onReset={reset} className="sm:col-span-2" />
        <TextField name="inspection_date" type="date" label="Denetim tarihi" required className="sm:col-span-2" />
        <SelectField name="inspection_shift" label="Vardiya" required className="sm:col-span-2" options={SHIFTS} />
        <FileArea key={fileKey} category="denetim" accept=".pdf,image/*" hint="Denetim raporunu seçin (PDF veya görsel — en fazla 50 MB)" />
        <CheckboxField name="customer_visible" label="Müşteri görebilsin" hint="İşaretliyse müşteri Denetimler ekranında bu raporu görür (yetkisi varsa)." className="sm:col-span-6" />
        <TitlePreview
          build={(v) => {
            const name = nameOf.get(v.project_id);
            const shift = SHIFTS.find((s) => s.value === v.inspection_shift)?.label;
            if (!name || !shift || !/^\d{4}-\d{2}-\d{2}$/.test(v.inspection_date ?? "")) return null;
            const [y, m, d] = v.inspection_date.split("-");
            return `Denetim Raporu ${d}.${m}.${y} ${shift} – ${name}`;
          }}
        />
      </FormGrid>
      <SubmitButton className="self-start">
        <SubmitLabel>Denetimi ekle</SubmitLabel>
      </SubmitButton>
    </Form>
  );
}

/* ------------------------------------------------------------------ */
/* Acil durum ve tahliye belgesi (proje + tür + tarih + dosya)          */
/* ------------------------------------------------------------------ */
export function EmergencyUploadForm({ projects }: { projects: Option[] }) {
  const [fileKey, setFileKey] = useState(0);
  const reset = () => setFileKey((k) => k + 1);
  const nameOf = new Map(projects.map((p) => [p.value, p.label]));

  return (
    <Form<EmergencyDocValues>
      schema={emergencyDocSchema}
      defaultValues={{ project_id: "", doc_type: "", doc_date: "", customer_visible: true, ...EMPTY_FILE }}
      action={(v) => eylem<ActionState>("ops-docs.addEmergencyDocument", v)}
      onSuccess={reset}
      className="gap-4 p-5"
    >
      <FormGrid cols={6}>
        <OwnerSelect name="project_id" label="Proje adı" options={projects} onReset={reset} className="sm:col-span-2" />
        <SelectField name="doc_type" label="Belge türü" required className="sm:col-span-2" options={EMERGENCY_DOC_TYPES.map((t) => ({ value: t.value, label: t.label }))} />
        <TextField name="doc_date" type="date" label="Belge / tatbikat tarihi" required className="sm:col-span-2" />
        <FileArea key={fileKey} category="acil_durum" accept=".pdf,image/*" hint="Belgeyi seçin (PDF veya görsel — en fazla 50 MB)" />
        <CheckboxField name="customer_visible" label="Müşteri görebilsin" hint="İşaretliyse müşteri Acil Durum ve Tahliye ekranında bu belgeyi görür (yetkisi varsa)." className="sm:col-span-6" />
        <TitlePreview
          build={(v) => {
            const name = nameOf.get(v.project_id);
            const type = EMERGENCY_DOC_TYPES.find((t) => t.value === v.doc_type)?.label;
            if (!name || !type || !/^\d{4}-\d{2}-\d{2}$/.test(v.doc_date ?? "")) return null;
            const [y, m, d] = v.doc_date.split("-");
            return `${type} ${d}.${m}.${y} – ${name}`;
          }}
        />
      </FormGrid>
      <SubmitButton className="self-start">
        <SubmitLabel>Belgeyi ekle</SubmitLabel>
      </SubmitButton>
    </Form>
  );
}
