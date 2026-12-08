"use client";

import { useId, useState } from "react";
import { useFormContext, useWatch } from "react-hook-form";
import { Camera, CheckCircle2, Loader2, PackageCheck, X } from "lucide-react";
import { deliverLostItem, prepareLostPhoto, saveLostItem } from "@/app/actions/lost-items";
import { lostDeliverSchema, lostItemSchema } from "@/lib/schemas-kayip";
import { Form, FormGrid, SelectField, SubmitButton, TextField, TextareaField } from "@/components/forms/form";
import { cn } from "@/components/ui";

type Option = { value: string; label: string };

/**
 * Fotoğraf: seçilince imzalı adresle doğrudan Storage'a yüklenir, yol gizli `photo_path` alanına yazılır.
 * Proje seçilmeden yüklenmez (fotoğraf projenin klasörüne gider); proje değişince fotoğraf temizlenir.
 */
function PhotoField({ currentUrl }: { currentUrl?: string | null }) {
  const { control, setValue, setError, clearErrors, formState } = useFormContext();
  const projectId = (useWatch({ control, name: "project_id" }) as string) ?? "";
  const path = (useWatch({ control, name: "photo_path" }) as string) ?? "";
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [inputKey, setInputKey] = useState(0);
  const id = useId();
  const ready = /^[0-9a-f-]{36}$/i.test(projectId);
  const error = formState.errors.photo_path?.message as string | undefined;
  const shown = preview ?? (path && currentUrl ? currentUrl : null);

  async function onFile(file: File | undefined) {
    if (!file) return;
    if (!ready) return setError("photo_path", { message: "Önce projeyi seçin" });
    clearErrors("photo_path");
    setBusy(true);
    try {
      const prep = await prepareLostPhoto({ projectId, fileName: file.name, size: file.size, type: file.type });
      if ("error" in prep) throw new Error(prep.error);
      const body = new FormData();
      body.append("cacheControl", "3600");
      body.append("", file);
      const res = await fetch(prep.signedUrl!, { method: "PUT", body, headers: { apikey: prep.anonKey!, "x-upsert": "false" } });
      if (!res.ok) throw new Error("Fotoğraf yüklenemedi");
      setValue("photo_path", prep.path!, { shouldDirty: true });
      setPreview(URL.createObjectURL(file));
    } catch (e) {
      setError("photo_path", { message: e instanceof Error ? e.message : "Fotoğraf yüklenemedi" });
    } finally {
      setBusy(false);
      setInputKey((k) => k + 1);
    }
  }

  return (
    <div className="sm:col-span-6">
      <p className="mb-1.5 block text-sm font-medium">Fotoğraf</p>
      <div className="flex flex-wrap items-center gap-4">
        {shown ? (
          <div className="relative">
            {/* eslint-disable-next-line @next/next/no-img-element -- imzalı / yerel adres */}
            <img src={shown} alt="Eşyanın fotoğrafı" className="h-28 w-28 rounded-lg border border-border object-cover" />
            <button
              type="button"
              onClick={() => { setValue("photo_path", "", { shouldDirty: true }); setPreview(null); }}
              aria-label="Fotoğrafı kaldır"
              className="absolute -right-2 -top-2 grid size-7 place-items-center rounded-full bg-surface text-danger shadow ring-1 ring-border hover:bg-danger-soft"
            >
              <X className="size-4" aria-hidden />
            </button>
          </div>
        ) : null}
        <label
          htmlFor={id}
          className={cn(
            "flex items-center gap-3 rounded-lg border border-dashed px-4 py-3 text-sm transition-colors",
            ready && !busy ? "cursor-pointer hover:bg-surface-2" : "cursor-not-allowed opacity-60",
            error ? "border-danger bg-danger-soft/40" : "border-border",
          )}
        >
          {busy ? <Loader2 className="size-5 animate-spin text-muted" aria-hidden /> : shown ? <CheckCircle2 className="size-5 text-success" aria-hidden /> : <Camera className="size-5 text-muted" aria-hidden />}
          <span>{busy ? "Yükleniyor…" : !ready ? "Önce projeyi seçin" : shown ? "Fotoğrafı değiştir" : "Fotoğraf çek veya seç (en fazla 15 MB)"}</span>
          <input id={id} key={inputKey} type="file" accept="image/*" capture="environment" disabled={!ready || busy} className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} />
        </label>
      </div>
      {error && <p role="alert" className="mt-1.5 text-xs text-danger">{error}</p>}
    </div>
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

export type LostItemInitial = {
  id: string; project_id: string; found_date: string; found_time: string; item: string; location: string;
  found_by: string; owner_name: string; note: string; photo_path: string;
};

/** Bulunan eşya: yeni kayıt (kayda gider) ya da düzenleme. */
export function LostItemForm({ projects, initial, photoUrl }: { projects: Option[]; initial: LostItemInitial; photoUrl?: string | null }) {
  const edit = Boolean(initial.id);
  return (
    <Form schema={lostItemSchema} defaultValues={initial} action={saveLostItem} resetOnSuccess={false} className="space-y-4 p-5">
      <FormGrid cols={6}>
        <ProjectSelect projects={projects} />
        <TextField name="found_date" type="date" label="Bulunma tarihi" required className="sm:col-span-2" />
        <TextField name="found_time" type="time" label="Saat" className="sm:col-span-2" />
        <TextField name="item" label="Eşya" required placeholder="Örn. Siyah sırt çantası, içinde laptop" className="sm:col-span-3" />
        <TextField name="location" label="Bulunduğu yer" required placeholder="Örn. B blok otopark girişi" className="sm:col-span-3" />
        <TextField name="found_by" label="Bulan kişi" titleCase placeholder="Örn. Güvenlik görevlisi Ali Yılmaz" className="sm:col-span-3" />
        <TextField name="owner_name" label="Sahibi (biliniyorsa)" titleCase className="sm:col-span-3" />
        <TextareaField name="note" label="Not" rows={2} placeholder="Örn. Güvenlik kulübesinde, 3 numaralı dolapta" className="sm:col-span-6" />
        <PhotoField currentUrl={photoUrl} />
      </FormGrid>
      <SubmitButton>{edit ? "Kaydet" : "Kaydı ekle"}</SubmitButton>
    </Form>
  );
}

/** Sahibine teslim: teslim alan, telefonu, tarih / saat, teslim eden görevli. */
export function DeliverForm({ id, ownerName, today, me }: { id: string; ownerName: string; today: string; me: string }) {
  const now = new Date().toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Istanbul" });
  return (
    <Form
      schema={lostDeliverSchema}
      defaultValues={{ id, owner_name: ownerName, receiver_name: "", receiver_phone: "", delivered_date: today, delivered_time: now, delivered_by: me }}
      action={deliverLostItem}
      resetOnSuccess={false}
      className="space-y-4 p-5"
    >
      <FormGrid cols={6}>
        <TextField name="receiver_name" label="Teslim alan" required titleCase className="sm:col-span-3" />
        <TextField name="receiver_phone" type="tel" label="Telefonu" placeholder="0532 000 00 00" className="sm:col-span-3" />
        <TextField name="owner_name" label="Eşyanın sahibi" titleCase hint="Teslim alan sahibinin kendisi değilse" className="sm:col-span-2" />
        <TextField name="delivered_date" type="date" label="Teslim tarihi" required className="sm:col-span-2" />
        <TextField name="delivered_time" type="time" label="Saat" className="sm:col-span-2" />
        <TextField name="delivered_by" label="Teslim eden" titleCase className="sm:col-span-3" />
      </FormGrid>
      <SubmitButton>
        <PackageCheck className="size-4" aria-hidden /> Teslim edildi olarak kaydet
      </SubmitButton>
    </Form>
  );
}

