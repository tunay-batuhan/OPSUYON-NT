/**
 * Merkez: yeni form şablonu ekler (eski panel src/components/forms/form-template-upload.tsx).
 * Dosya imzalı adresle doğrudan Storage'a yüklenir (forms.prepareFormUpload → PUT), sonra forms.registerFormTemplate.
 */
import { useState } from "react";
import { Platform, Text, View } from "react-native";
import { useFormContext, useFormState, useWatch } from "react-hook-form";
import { CheckCircle2, FileUp, Loader2 } from "lucide-react-native";
import type { ActionState } from "@/lib/action-types";
import { formTemplateSchema, type FormTemplateValues } from "@/lib/schemas";
import { Form, FormGrid, SubmitButton, TextField } from "~/components/forms/form";
import { Ikon } from "~/components/icon";
import { cn } from "~/components/ui";
import { eylem } from "~/lib/api";
import { DosyaSec, imzaliYukle, type SecilenDosya } from "~/components/operasyon/dosya";

const MAX = 20 * 1024 * 1024;

type Prepared = { error: string } | { path: string; signedUrl: string; anonKey: string };

/** Dosya seçici: imzalı adresle doğrudan Storage'a yükler ve gizli form alanlarını doldurur. */
function FileArea() {
  const { setValue, setError, clearErrors, control } = useFormContext();
  // hata kutusu: setError (dosya seçiminde) yalnızca abone olunan alanda yeniden çizer
  const { errors } = useFormState({ control, name: "storage_path" });
  const fileName = useWatch({ control, name: "file_name" }) as string;
  const [busy, setBusy] = useState(false);
  const [key, setKey] = useState(0);
  const error = errors.storage_path?.message as string | undefined;

  async function onFile(file: SecilenDosya | undefined) {
    setValue("storage_path", "");
    setValue("file_name", "");
    if (!file) return;
    if (file.size > MAX) return setError("storage_path", { message: "Dosya 20 MB'tan büyük olamaz" });
    clearErrors("storage_path");
    setBusy(true);
    try {
      const prep = await eylem<Prepared>("forms.prepareFormUpload", { fileName: file.name });
      if ("error" in prep) throw new Error(prep.error);
      await imzaliYukle(prep.signedUrl, prep.anonKey, file);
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

  return (
    <View className="sm:col-span-2">
      <Text className="mb-1.5 block text-sm font-medium text-fg">
        Dosya<Text aria-hidden className="ml-0.5 text-danger">{Platform.OS === "web" ? "*" : " *"}</Text>
      </Text>
      <DosyaSec
        label="Form dosyası"
        resetKey={key}
        onFile={(f) => void onFile(f)}
        className={cn(
          "flex cursor-pointer flex-row items-center gap-3 rounded-lg border border-dashed px-4 py-4 text-sm transition-colors hover:bg-surface-2",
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
          {busy ? "Yükleniyor…" : fileName ? `${fileName} yüklendi` : "Form dosyasını seçmek için tıklayın (PDF, Word, Excel — en fazla 20 MB)"}
        </Text>
      </DosyaSec>
      {error && <Text role="alert" className="mt-1.5 text-xs text-danger">{error}</Text>}
    </View>
  );
}

export function FormTemplateUpload() {
  const [reset, setReset] = useState(0);
  return (
    <Form<FormTemplateValues>
      schema={formTemplateSchema}
      defaultValues={{ title: "", description: "", storage_path: "", file_name: "", mime_type: "", size_bytes: "" }}
      action={(v) => eylem<ActionState>("forms.registerFormTemplate", v)}
      onSuccess={() => setReset((k) => k + 1)}
      className="gap-4 p-5"
    >
      <FormGrid cols={2}>
        <TextField name="title" label="Form adı" required placeholder="Örn. Yıllık İzin Talep Formu" titleCase />
        <TextField name="description" label="Açıklama" placeholder="İsteğe bağlı kısa not" />
        <FileArea key={reset} />
      </FormGrid>
      <SubmitButton className="self-start">Formu ekle</SubmitButton>
    </Form>
  );
}
