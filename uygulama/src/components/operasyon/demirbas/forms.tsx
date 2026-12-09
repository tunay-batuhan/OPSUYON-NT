/**
 * Demirbaş formu (eski panel src/components/assets/forms.tsx): proje, tanım, zimmet (projede görevli personel), bakım
 * ve ömür. Aynı server action: assets.saveAsset (yeni kayıtta kayda gidilir).
 */
import { View } from "react-native";
import { useFormContext, useWatch } from "react-hook-form";
import type { ActionState } from "@/lib/action-types";
import { ASSET_CATEGORIES, ASSET_STATUS, assetSchema, type AssetValues } from "@/lib/schemas-demirbas";
import { Form, FormGrid, SelectField, SubmitButton, TextField, TextareaField } from "~/components/forms/form";
import { eylem } from "~/lib/api";

type Option = { value: string; label: string };

/** Proje değişince zimmetli personel temizlenir (personel projeye göre listelenir). */
function ProjectSelect({ projects }: { projects: Option[] }) {
  const { setValue } = useFormContext();
  return (
    <SelectField
      name="project_id" label="Proje" options={projects} required searchable className="sm:col-span-2"
      onValueChange={() => setValue("personnel_id", "")}
    />
  );
}

/** Zimmet: seçili projenin görevli personeli; personel seçilince zimmet tarihi alanı açılır. */
function AssignmentFields({ personnel }: { personnel: Record<string, Option[]> }) {
  const { control } = useFormContext();
  const projectId = (useWatch({ control, name: "project_id" }) as string) ?? "";
  const personnelId = (useWatch({ control, name: "personnel_id" }) as string) ?? "";
  const options = personnel[projectId] ?? [];
  return (
    <>
      <SelectField
        name="personnel_id" label="Zimmetli personel" options={options} placeholder={projectId ? "Zimmet yok" : "Önce projeyi seçin"}
        disabled={!projectId} hint={projectId && !options.length ? "Bu projede görevli personel yok" : "Boş bırakılırsa zimmetsiz"} className="sm:col-span-2"
      />
      {personnelId ? (
        <TextField name="assigned_at" type="date" label="Zimmet tarihi" hint="Boşsa bugün" className="sm:col-span-2" />
      ) : (
        <View className="hidden sm:col-span-2 sm:flex" />
      )}
    </>
  );
}

export function AssetForm({
  projects, personnel, initial, onSaved,
}: { projects: Option[]; personnel: Record<string, Option[]>; initial: AssetValues; onSaved?: () => void }) {
  return (
    <Form<AssetValues>
      schema={assetSchema}
      defaultValues={initial}
      action={(v) => eylem<ActionState>("assets.saveAsset", v)}
      onSuccess={() => onSaved?.()}
      resetOnSuccess={false}
      className="gap-6 p-5"
    >
      <FormGrid cols={6}>
        <ProjectSelect projects={projects} />
        <TextField name="name" label="Demirbaş adı" required placeholder="Örn. Ofis masası, Dell dizüstü" className="sm:col-span-2" />
        <SelectField name="category" label="Türü" required placeholder="" options={ASSET_CATEGORIES.map((c) => ({ value: c.value, label: c.label }))} className="sm:col-span-2" />
        <TextField name="asset_code" label="Demirbaş / seri no" placeholder="Örn. DMR-0042" className="sm:col-span-2" />
        <TextField name="location" label="Konum" placeholder="Örn. A blok güvenlik kulübesi" className="sm:col-span-2" />
        <SelectField name="status" label="Durum" required placeholder="" options={ASSET_STATUS.map((s) => ({ value: s.value, label: s.label }))} className="sm:col-span-2" />
        <AssignmentFields personnel={personnel} />
        <TextField name="purchase_date" type="date" label="Alış / giriş tarihi" className="sm:col-span-2" />
        <TextField name="useful_life_years" label="Kullanım ömrü" inputMode="numeric" suffix="yıl" placeholder="Örn. 5" className="sm:col-span-2" />
        <TextField name="last_maintenance_date" type="date" label="Son bakım" className="sm:col-span-3" />
        <TextField name="next_maintenance_date" type="date" label="Sonraki bakım" hint="30 gün kala listede “Bakımı yaklaşan” olarak görünür" className="sm:col-span-3" />
        <TextareaField name="note" label="Not" rows={2} className="sm:col-span-6" />
      </FormGrid>
      <SubmitButton className="self-start">{initial.id ? "Kaydet" : "Demirbaşı ekle"}</SubmitButton>
    </Form>
  );
}
