/**
 * Kayıp ve Buluntu formları (eski panel src/components/lost-items/forms.tsx): bulunan eşya kaydı (fotoğraf: imzalı
 * adrese doğrudan yükleme) ve sahibine teslim. Aynı server action'lar: lost-items.saveLostItem / deliverLostItem.
 */
import { createElement, useState } from "react";
import { Image, Platform, Pressable, Text, View } from "react-native";
import { useFormContext, useFormState, useWatch } from "react-hook-form";
import { Camera, CheckCircle2, Loader2, PackageCheck, X } from "lucide-react-native";
import type { ActionState } from "@/lib/action-types";
import { lostDeliverSchema, lostItemSchema, type LostDeliverValues, type LostItemValues } from "@/lib/schemas-kayip";
import { Form, FormGrid, SelectField, SubmitButton, TextField, TextareaField } from "~/components/forms/form";
import { Ikon } from "~/components/icon";
import { btnText, cn } from "~/components/ui";
import { DosyaSec, imzaliYukle, type SecilenDosya } from "~/components/operasyon/dosya";
import { eylem } from "~/lib/api";

const web = Platform.OS === "web";

type Option = { value: string; label: string };
type Prepared = { error: string } | { path: string; signedUrl: string; anonKey: string };

/** Seçilen dosyanın önizleme adresi (web: nesne adresi, telefon: yerel dosya adresi). */
function onizleme(f: SecilenDosya): string | null {
  if (web) return typeof URL !== "undefined" && f.body instanceof Blob ? URL.createObjectURL(f.body) : null;
  return "uri" in f.body ? f.body.uri : null;
}

/**
 * Fotoğraf: seçilince (telefonda "Fotoğraf çek / Galeriden seç / Dosya seç") imzalı adresle Storage'a yüklenir, yol
 * gizli `photo_path` alanına yazılır. Proje seçilmeden yüklenmez; proje değişince fotoğraf temizlenir.
 */
function PhotoField({ currentUrl }: { currentUrl?: string | null }) {
  const { control, setValue, setError, clearErrors } = useFormContext();
  const { errors } = useFormState({ control, name: "photo_path" });
  const projectId = (useWatch({ control, name: "project_id" }) as string) ?? "";
  const path = (useWatch({ control, name: "photo_path" }) as string) ?? "";
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [inputKey, setInputKey] = useState(0);
  const ready = /^[0-9a-f-]{36}$/i.test(projectId);
  const error = errors.photo_path?.message as string | undefined;
  const shown = path ? (preview ?? currentUrl ?? null) : null;

  async function onFile(file: SecilenDosya | undefined) {
    if (!file) return;
    if (!ready) return setError("photo_path", { message: "Önce projeyi seçin" });
    clearErrors("photo_path");
    setBusy(true);
    try {
      const prep = await eylem<Prepared>("lost-items.prepareLostPhoto", { projectId, fileName: file.name, size: file.size, type: file.type });
      if ("error" in prep) throw new Error(prep.error);
      await imzaliYukle(prep.signedUrl, prep.anonKey, file);
      setValue("photo_path", prep.path, { shouldDirty: true });
      setPreview(onizleme(file));
    } catch (e) {
      setError("photo_path", { message: e instanceof Error ? e.message : "Fotoğraf yüklenemedi" });
    } finally {
      setBusy(false);
      setInputKey((k) => k + 1);
    }
  }

  const label = busy ? "Yükleniyor…" : !ready ? "Önce projeyi seçin" : shown ? "Fotoğrafı değiştir" : "Fotoğraf çek veya seç (en fazla 15 MB)";
  return (
    <View className="sm:col-span-6">
      <Text className="mb-1.5 block text-sm font-medium text-fg">Fotoğraf</Text>
      <View className="flex flex-row flex-wrap items-center gap-4">
        {shown && (
          <View className="relative">
            {web ? (
              createElement("img", { src: shown, alt: "Eşyanın fotoğrafı", className: "h-28 w-28 rounded-lg border border-border object-cover" })
            ) : (
              <Image source={{ uri: shown }} accessibilityLabel="Eşyanın fotoğrafı" resizeMode="cover" className="h-28 w-28 rounded-lg border border-border" />
            )}
            <Pressable
              role="button"
              aria-label="Fotoğrafı kaldır"
              onPress={() => {
                setValue("photo_path", "", { shouldDirty: true });
                setPreview(null);
              }}
              className="absolute -right-2 -top-2 size-7 items-center justify-center rounded-full border border-border bg-surface"
            >
              <Ikon icon={X} className="size-4 text-danger" />
            </Pressable>
          </View>
        )}
        <DosyaSec
          label="Fotoğraf"
          accept="image/*"
          disabled={!ready || busy}
          resetKey={inputKey}
          onFile={(f) => void onFile(f)}
          className={cn(
            "flex flex-row items-center gap-3 rounded-lg border border-dashed px-4 py-3",
            !web && "min-w-0 flex-1",
            ready && !busy ? "cursor-pointer hover:bg-surface-2" : "cursor-not-allowed opacity-60",
            error ? "border-danger bg-danger-soft/40" : "border-border",
          )}
        >
          {busy ? (
            <Ikon icon={Loader2} className="size-5 animate-spin text-muted" />
          ) : shown ? (
            <Ikon icon={CheckCircle2} className="size-5 text-success" />
          ) : (
            <Ikon icon={Camera} className="size-5 text-muted" />
          )}
          <Text className="min-w-0 shrink text-sm text-fg">{label}</Text>
        </DosyaSec>
      </View>
      {error && <Text role="alert" className="mt-1.5 text-xs text-danger">{error}</Text>}
    </View>
  );
}

/** Proje değişince yüklenmiş fotoğraf temizlenir (fotoğraf eski projenin klasöründe). */
function ProjectSelect({ projects }: { projects: Option[] }) {
  const { setValue } = useFormContext();
  return (
    <SelectField
      name="project_id" label="Proje" options={projects} required searchable className="sm:col-span-2"
      onValueChange={() => setValue("photo_path", "")}
    />
  );
}

export type LostItemInitial = LostItemValues;

/** Bulunan eşya: yeni kayıt (kayda gider) ya da düzenleme (`onSaved`: ekranın reload'u). */
export function LostItemForm({
  projects, initial, photoUrl, onSaved,
}: { projects: Option[]; initial: LostItemInitial; photoUrl?: string | null; onSaved?: () => void }) {
  const edit = Boolean(initial.id);
  return (
    <Form<LostItemValues>
      schema={lostItemSchema}
      defaultValues={initial}
      action={(v) => eylem<ActionState>("lost-items.saveLostItem", v)}
      onSuccess={() => onSaved?.()}
      resetOnSuccess={false}
      className="gap-4 p-5"
    >
      <FormGrid cols={6}>
        <ProjectSelect projects={projects} />
        <TextField name="found_date" type="date" label="Bulunma tarihi" required className="sm:col-span-2" />
        <TextField name="found_time" type="time" label="Saat" placeholder="SS:DD" className="sm:col-span-2" />
        <TextField name="item" label="Eşya" required placeholder="Örn. Siyah sırt çantası, içinde laptop" className="sm:col-span-3" />
        <TextField name="location" label="Bulunduğu yer" required placeholder="Örn. B blok otopark girişi" className="sm:col-span-3" />
        <TextField name="found_by" label="Bulan kişi" titleCase placeholder="Örn. Güvenlik görevlisi Ali Yılmaz" className="sm:col-span-3" />
        <TextField name="owner_name" label="Sahibi (biliniyorsa)" titleCase className="sm:col-span-3" />
        <TextareaField name="note" label="Not" rows={2} placeholder="Örn. Güvenlik kulübesinde, 3 numaralı dolapta" className="sm:col-span-6" />
        <PhotoField currentUrl={photoUrl} />
      </FormGrid>
      <SubmitButton className="self-start">{edit ? "Kaydet" : "Kaydı ekle"}</SubmitButton>
    </Form>
  );
}

/** Sahibine teslim: teslim alan, telefonu, tarih / saat, teslim eden görevli. */
export function DeliverForm({ id, ownerName, today, me, onSaved }: { id: string; ownerName: string; today: string; me: string; onSaved?: () => void }) {
  const now = new Date().toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Istanbul" });
  return (
    <Form<LostDeliverValues>
      schema={lostDeliverSchema}
      defaultValues={{ id, owner_name: ownerName, receiver_name: "", receiver_phone: "", delivered_date: today, delivered_time: now, delivered_by: me }}
      action={(v) => eylem<ActionState>("lost-items.deliverLostItem", v)}
      onSuccess={() => onSaved?.()}
      resetOnSuccess={false}
      className="gap-4 p-5"
    >
      <FormGrid cols={6}>
        <TextField name="receiver_name" label="Teslim alan" required titleCase className="sm:col-span-3" />
        <TextField name="receiver_phone" type="tel" label="Telefonu" placeholder="0532 000 00 00" className="sm:col-span-3" />
        <TextField name="owner_name" label="Eşyanın sahibi" titleCase hint="Teslim alan sahibinin kendisi değilse" className="sm:col-span-2" />
        <TextField name="delivered_date" type="date" label="Teslim tarihi" required className="sm:col-span-2" />
        <TextField name="delivered_time" type="time" label="Saat" placeholder="SS:DD" className="sm:col-span-2" />
        <TextField name="delivered_by" label="Teslim eden" titleCase className="sm:col-span-3" />
      </FormGrid>
      <SubmitButton className="self-start">
        <Ikon icon={PackageCheck} className={cn("size-4", btnText("primary", "md"))} />
        <Text className={btnText("primary", "md")}>Teslim edildi olarak kaydet</Text>
      </SubmitButton>
    </Form>
  );
}
