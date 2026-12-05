/**
 * Belge yükleme formu (eski panel src/app/(app)/projeler/[id]/belgeler/upload-form.tsx).
 * Akış aynı: prepareUpload (imzalı adres) → dosya Supabase Storage'a PUT → registerDocument.
 * Dosya seçimi: web'de <input type="file">, telefonda sistem dosya seçicisi (~/lib/dosya dosyaSec).
 */
import { createElement, useState } from "react";
import { Platform, Pressable, Text, View } from "react-native";
import { useFormContext, useFormState, useWatch } from "react-hook-form";
import { CheckCircle2, FileUp, Loader2 } from "lucide-react-native";
import type { ActionState } from "@/lib/action-types";
import { MONTHS } from "@/lib/format";
import { documentSchema } from "@/lib/schemas";
import { CheckboxField, Form, FormGrid, SelectField, SubmitButton, TextField } from "~/components/forms/form";
import { Ikon } from "~/components/icon";
import { btnText, cn } from "~/components/ui";
import { eylem } from "~/lib/api";
import { dosyaSec } from "~/lib/dosya";

type Category = { code: string; name: string; scope: "personnel" | "project"; requires_period: boolean };
type Person = { id: string; full_name: string };
type Prepared = { error: string } | { path: string; signedUrl: string; anonKey: string };

const MAX = 50 * 1024 * 1024;

function FileArea({ projectId }: { projectId: string }) {
  const { control, setValue, setError, clearErrors } = useFormContext();
  const { errors } = useFormState({ control, name: "storage_path" });
  const category = useWatch({ control, name: "category_code" }) as string;
  const fileName = useWatch({ control, name: "file_name" }) as string;
  const [busy, setBusy] = useState(false);
  const [key, setKey] = useState(0);
  const error = errors.storage_path?.message as string | undefined;

  async function onFile(file: File | undefined) {
    setValue("storage_path", "");
    setValue("file_name", "");
    if (!file) return;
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

  const text = busy
    ? "Yükleniyor…"
    : fileName
      ? `${fileName} yüklendi`
      : `Dosya seçmek için ${Platform.OS === "web" ? "tıklayın" : "dokunun"} (PDF, Excel, Word, görsel — en fazla 50 MB)`;
  const icon = busy ? (
    <Ikon icon={Loader2} className="size-5 animate-spin text-muted" />
  ) : fileName ? (
    <Ikon icon={CheckCircle2} className="size-5 text-success" />
  ) : (
    <Ikon icon={FileUp} className="size-5 text-muted" />
  );

  return (
    <View className="sm:col-span-6">
      <Text className="mb-1.5 block text-sm font-medium text-fg">
        Dosya<Text aria-hidden className="ml-0.5 text-danger">*</Text>
      </Text>
      {Platform.OS === "web" ? (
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
            type: "file",
            "aria-label": "Dosya",
            className: "sr-only",
            onChange: (e: { target: { files?: FileList | null } }) => void onFile(e.target.files?.[0]),
          }),
        )
      ) : (
        // telefon: kutuya dokununca sistem dosya seçicisi açılır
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
          <Text numberOfLines={1} className="min-w-0 flex-1 text-sm text-fg">{text}</Text>
        </Pressable>
      )}
      {error && <Text role="alert" className="mt-1.5 text-xs text-danger">{error}</Text>}
    </View>
  );
}

export function UploadForm({
  projectId, categories, people, defaultCategory, onSaved,
}: { projectId: string; categories: Category[]; people: Person[]; defaultCategory?: string; onSaved?: () => unknown }) {
  const now = new Date();
  const first = defaultCategory ?? categories[0]?.code ?? "";
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  const [category, setCategory] = useState(first);
  const [fileReset, setFileReset] = useState(0);
  const cat = categories.find((c) => c.code === category);

  return (
    <Form
      schema={documentSchema}
      defaultValues={{
        project_id: projectId, category_code: first, title: "", personnel_id: "", period_month: String(month), period_year: String(year),
        description: "", customer_visible: false, storage_path: "", file_name: "", mime_type: "", size_bytes: "",
        inspection_date: "", inspection_shift: "",
      }}
      action={async (v) => {
        // eski: revalidatePath; sonuç mesajı göründüğünde liste güncel olsun
        const res = await eylem<ActionState>("documents.registerDocument", v);
        if (res?.ok) await onSaved?.();
        return res;
      }}
      onSuccess={() => setFileReset((k) => k + 1)}
      className="space-y-4 p-5"
    >
      <FormGrid cols={6}>
        <SelectField
          name="category_code" label="Kategori" placeholder="" required className="sm:col-span-2"
          options={categories.map((c) => ({ value: c.code, label: c.name }))}
          onValueChange={setCategory}
        />
        <TextField name="title" label="Başlık" required placeholder="Örn. Eylül 2026 Bordrosu" titleCase className="sm:col-span-4" />
        {cat?.scope === "personnel" && (
          <SelectField name="personnel_id" label="Personel" required searchable className="sm:col-span-3" options={people.map((p) => ({ value: p.id, label: p.full_name }))} />
        )}
        {category === "denetim" && (
          <>
            <TextField name="inspection_date" label="Denetim tarihi" type="date" required className="sm:col-span-3" />
            <SelectField
              name="inspection_shift" label="Vardiya" required className="sm:col-span-3"
              options={[{ value: "gece", label: "Gece" }, { value: "gunduz", label: "Gündüz" }]}
            />
          </>
        )}
        {cat?.requires_period && category !== "denetim" && (
          <>
            <SelectField name="period_month" label="Ay" placeholder="" className="sm:col-span-2" options={MONTHS.map((m, i) => ({ value: String(i + 1), label: m }))} />
            <TextField name="period_year" label="Yıl" inputMode="numeric" className="sm:col-span-1" />
          </>
        )}
        <FileArea key={fileReset} projectId={projectId} />
        <CheckboxField name="customer_visible" label="Müşteri bu belgeyi görebilsin (yetkisi varsa)" className="sm:col-span-6" />
      </FormGrid>
      <SubmitButton className="self-start">
        <Ikon icon={FileUp} className="size-4 text-brand-fg" />
        <Text className={btnText("primary", "md")}>Belgeyi kaydet</Text>
      </SubmitButton>
    </Form>
  );
}
