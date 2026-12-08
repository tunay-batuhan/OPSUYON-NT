"use client";

import { ConfirmDialog } from "@/components/confirm-dialog";
import { createOrganization, createProject, updateOrganization, updateProject } from "@/app/actions/projects";
import { useEffect, useState, type ReactNode } from "react";
import { useFormContext, useWatch } from "react-hook-form";
import { Loader2, Printer, Trash2 } from "lucide-react";
import { assignPersonnel, createPersonnel, deletePersonnel, updatePersonnel } from "@/app/actions/personnel";
import {
  assignSchema, organizationSchema, organizationUpdateSchema, projectCreateSchema, projectUpdateSchema,
} from "@/lib/schemas";
import { MARITAL_OPTIONS, personnelCreateSchema, personnelEditSchema } from "@/lib/schemas-personnel";
import { accruedAnnualLeave, ageOf, legalAnnualLeaveDays, tenureLabel } from "@/lib/leave-law";
import type { Personnel } from "@/lib/types";
import { Form, FormGrid, SelectField, SubmitButton, TextField, TextareaField } from "@/components/forms/form";
import { btn } from "@/components/ui";

type Option = { value: string; label: string };

const LOGO_MAX = 500 * 1024;

/**
 * Firma logosu (PNG/JPG, en fazla 500 KB). Personele basılan formların (yemek kartı teslim formu, belge süresi
 * bildirimi) sol üstünde çıkar. Seçilen dosya formun "logo" alanına data URL olarak yazılır; kayıtta yüklenir.
 */
function LogoField({ current }: { current?: string | null }) {
  const { control, setValue, setError, clearErrors, formState } = useFormContext();
  const value = (useWatch({ control, name: "logo" }) as string) ?? "";
  const [key, setKey] = useState(0);
  const error = formState.errors.logo?.message as string | undefined;
  const preview = value.startsWith("data:") ? value : value === "remove" ? null : current ?? null;
  // Kayıttan sonra logo değişince alan yeniden kurulur (key); yüklenen dosya formda kalıp ikinci kez gönderilmesin.
  useEffect(() => {
    setValue("logo", "");
  }, [setValue]);

  function onFile(file: File | undefined) {
    if (!file) return;
    if (!["image/png", "image/jpeg"].includes(file.type)) {
      setKey((k) => k + 1);
      return setError("logo", { message: "Logo PNG veya JPG olmalı" });
    }
    if (file.size > LOGO_MAX) {
      setKey((k) => k + 1);
      return setError("logo", { message: "Logo en fazla 500 KB olabilir" });
    }
    const r = new FileReader();
    r.onload = () => {
      clearErrors("logo");
      setValue("logo", String(r.result), { shouldDirty: true, shouldValidate: true });
    };
    r.readAsDataURL(file);
  }

  return (
    <div className="sm:col-span-2">
      <span className="mb-1.5 block text-sm font-medium">Firma logosu</span>
      <div className="flex flex-wrap items-center gap-4">
        <div className="grid h-20 w-44 place-items-center overflow-hidden rounded-lg border border-dashed border-border bg-white p-2">
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element -- yerel önizleme (data URL) ya da korumalı API görseli
            <img src={preview} alt="Firma logosu önizleme" className="max-h-full max-w-full object-contain" />
          ) : (
            <span className="text-xs text-muted">Logo yok</span>
          )}
        </div>
        <div className="space-y-1.5">
          <label className={btn("secondary", "sm", "cursor-pointer")}>
            {preview ? "Logoyu değiştir" : "Logo seç"}
            <input key={key} type="file" accept="image/png,image/jpeg" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} />
          </label>
          {preview && (
            <button
              type="button"
              onClick={() => { setValue("logo", current ? "remove" : "", { shouldDirty: true }); setKey((k) => k + 1); }}
              className="block text-xs text-muted underline hover:text-fg"
            >
              Logoyu kaldır
            </button>
          )}
        </div>
      </div>
      <p className={`mt-1.5 text-xs ${error ? "text-danger" : "text-muted"}`} role={error ? "alert" : undefined}>
        {error ?? "PNG veya JPG, en fazla 500 KB. Personele basılan formların sol üstünde çıkar; şeffaf arka planlı yatay logo en iyi sonucu verir."}
      </p>
    </div>
  );
}

export function OrganizationForm() {
  return (
    <Form
      schema={organizationSchema}
      defaultValues={{ name: "", legal_name: "", contact_name: "", tax_office: "", tax_no: "", email: "", phone: "", address: "", logo: "" }}
      action={createOrganization}
      className="space-y-4 p-5"
    >
      <FormGrid>
        <TextField name="name" label="Firma adı" required placeholder="Örn. Atlas Plaza" />
        <TextField name="legal_name" label="Ticari unvan" placeholder="Örn. Atlas Plaza Yönetimi A.Ş." />
        <TextField name="contact_name" label="Yetkili adı soyadı" required titleCase autoComplete="off" placeholder="Örn. Ahmet Yılmaz" className="sm:col-span-2" />
        <TextField name="tax_office" label="Vergi dairesi" required />
        <TextField name="tax_no" label="Vergi no / TC" required inputMode="numeric" maxLength={11} hint="10 haneli vergi no veya 11 haneli TC kimlik no" />
        <TextField name="email" type="email" label="E-posta" autoComplete="off" placeholder="ornek@firma.com" />
        <TextField name="phone" type="tel" label="Telefon" required placeholder="0532 000 00 00" />
        <TextField name="address" label="Adres" required className="sm:col-span-2" />
        <LogoField />
      </FormGrid>
      <SubmitButton>Firmayı kaydet</SubmitButton>
    </Form>
  );
}

export function OrganizationEditForm({
  org,
}: { org: { id: string; name: string; legal_name: string | null; contact_name: string | null; tax_office: string | null; tax_no: string | null; address: string | null; phone: string | null; email: string | null; logo_path?: string | null; updated_at?: string } }) {
  return (
    <Form
      schema={organizationUpdateSchema}
      defaultValues={{
        id: org.id, name: org.name, legal_name: org.legal_name ?? "", contact_name: org.contact_name ?? "", tax_office: org.tax_office ?? "", tax_no: org.tax_no ?? "",
        email: org.email ?? "", phone: org.phone ?? "", address: org.address ?? "", logo: "",
      }}
      action={updateOrganization}
      resetOnSuccess={false}
      className="space-y-4 p-5"
    >
      <FormGrid>
        <TextField name="name" label="Firma adı" required />
        <TextField name="legal_name" label="Ticari unvan" />
        <TextField name="contact_name" label="Yetkili adı soyadı" required titleCase autoComplete="off" className="sm:col-span-2" />
        <TextField name="tax_office" label="Vergi dairesi" required />
        <TextField name="tax_no" label="Vergi no / TC" required inputMode="numeric" maxLength={11} />
        <TextField name="email" type="email" label="E-posta" autoComplete="off" />
        <TextField name="phone" type="tel" label="Telefon" required />
        <TextField name="address" label="Adres" required className="sm:col-span-2" />
        <LogoField key={org.logo_path ?? "none"} current={org.logo_path ? `/api/firma-logo/${org.id}?v=${encodeURIComponent(org.logo_path.slice(-12))}` : null} />
      </FormGrid>
      <SubmitButton>Değişiklikleri kaydet</SubmitButton>
    </Form>
  );
}

/** Bitiş tarihi geçmişse: proje otomatik "Pasif" olur ve müşteri erişimi kapanır. */
function PastEndDateWarning() {
  const { control } = useFormContext();
  const end = useWatch({ control, name: "end_date" }) as string | undefined;
  if (!end || end >= new Date().toLocaleDateString("sv-SE")) return null;
  return (
    <p role="status" className="rounded-lg bg-warning-soft px-3 py-2.5 text-sm text-warning sm:col-span-full">
      Bitiş tarihi geçmişte. Bu proje kaydedilince (ve her gece) otomatik <strong>Pasif</strong> olur; müşteri hesapları projeyi göremez. Yeni bir dönem için bitiş tarihini ileri bir tarih yapın.
    </p>
  );
}

export function ProjectCreateForm({ orgs, lines, defaultOrg }: { orgs: Option[]; lines: Option[]; defaultOrg?: string }) {
  return (
    <Form
      schema={projectCreateSchema}
      defaultValues={{ organization_id: defaultOrg ?? "", service_line: "", name: "", code: "", address: "", start_date: "", end_date: "" }}
      action={createProject}
      className="space-y-4 p-5"
    >
      <FormGrid>
        <SelectField name="organization_id" label="Firma" options={orgs} required />
        <SelectField name="service_line" label="Hizmet alanı" options={lines} required />
        <TextField name="name" label="Proje adı" required titleCase placeholder="Örn. Atlas Plaza Güvenlik" />
        <TextField name="code" label="Proje kodu" hint="İsteğe bağlı; benzersiz olmalı" />
        <TextField name="address" label="Adres" titleCase className="sm:col-span-2" />
        <TextField name="start_date" type="date" label="Başlangıç" />
        <TextField name="end_date" type="date" label="Bitiş" />
        <PastEndDateWarning />
      </FormGrid>
      <p className="text-xs text-muted">Firmanın mevcut “Firma Yöneticisi” hesaplarına bu projeye erişim otomatik verilir; diğer hesaplara Kullanıcılar sayfasından erişim verin.</p>
      <SubmitButton>Projeyi oluştur</SubmitButton>
    </Form>
  );
}

export function ProjectEditForm({
  project,
}: {
  project: { id: string; name: string; code: string | null; status: "active" | "paused" | "closed"; address: string | null; start_date: string | null; end_date: string | null; notes: string | null };
}) {
  return (
    <Form
      schema={projectUpdateSchema}
      defaultValues={{
        id: project.id,
        name: project.name,
        code: project.code ?? "",
        status: project.status,
        address: project.address ?? "",
        start_date: project.start_date ?? "",
        end_date: project.end_date ?? "",
        notes: project.notes ?? "",
      }}
      action={updateProject}
      resetOnSuccess={false}
      className="space-y-4 p-5"
    >
      <FormGrid>
        <TextField name="name" label="Proje adı" required titleCase />
        <TextField name="code" label="Proje kodu" />
        <SelectField
          name="status"
          label="Durum"
          placeholder=""
          options={[
            { value: "active", label: "Aktif" },
            { value: "paused", label: "Duraklatıldı" },
            { value: "closed", label: "Pasif (proje bitti; müşteri erişimi kapanır)" },
          ]}
        />
        <TextField name="address" label="Adres" titleCase />
        <TextField name="start_date" type="date" label="Başlangıç" />
        <TextField name="end_date" type="date" label="Bitiş" />
        <TextareaField name="notes" label="Notlar" className="sm:col-span-2" />
        <PastEndDateWarning />
      </FormGrid>
      <SubmitButton>Kaydet</SubmitButton>
    </Form>
  );
}

const isIsoDate = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);

/** İşe giriş ve doğum tarihinden canlı özet: yaş, çalışma süresi, yasal yıllık izin hakkı (İş K. md. 53). */
function PersonnelSummary() {
  const { control } = useFormContext();
  const [hire, birth] = useWatch({ control, name: ["hire_date", "birth_date"] }) as unknown[];
  const h = isIsoDate(hire) ? hire : null;
  const b = isIsoDate(birth) ? birth : null;
  const age = ageOf(b);
  const leave = legalAnnualLeaveDays(h, b);
  const acc = accruedAnnualLeave(h, b);
  // bugünün tarihine bağlı değerler: sunucu/tarayıcı gün farkında uyarı vermesin
  return (
    <div role="status" aria-live="polite" className="grid gap-3 rounded-xl border border-border bg-surface-2/60 px-4 py-3 text-sm sm:grid-cols-3">
      <div>
        <p className="text-xs text-muted">Yaş</p>
        <p className="mt-0.5 font-semibold" suppressHydrationWarning>{age === null ? "—" : age}</p>
      </div>
      <div>
        <p className="text-xs text-muted">Çalışma süresi</p>
        <p className="mt-0.5 font-semibold" suppressHydrationWarning>{tenureLabel(h) ?? "—"}</p>
      </div>
      <div>
        <p className="text-xs text-muted">Yasal yıllık izin hakkı</p>
        <p className="mt-0.5 font-semibold" suppressHydrationWarning>{h ? `${leave.days} gün / yıl` : "—"}</p>
        <p className="mt-0.5 text-xs text-muted" suppressHydrationWarning>{leave.reason}</p>
        {h && acc.years > 0 && (
          <p className="mt-1 text-xs font-medium" suppressHydrationWarning>
            İşe girişten bu yana: {acc.total} gün ({acc.detail})
          </p>
        )}
      </div>
    </div>
  );
}

function FormSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset>
      <legend className="text-sm font-semibold">{title}</legend>
      <div className="mt-3 space-y-4">{children}</div>
    </fieldset>
  );
}

/** Personel kartı alanları (ekle ve düzenle formlarında ortak). Sicil no arayüzden kalktı. */
/**
 * Düzenlemede "Çalıştığı firma" alanının durumu:
 *  free   — hiç ataması yok, değiştirilebilir
 *  active — aktif görevi var: önce görevden alınmalı (kilitli)
 *  super  — geçmiş ataması var, kullanıcı Süper Yönetici: değiştirebilir (firmalar arası geçiş)
 *  locked — geçmiş ataması var, kullanıcı Süper Yönetici değil (kilitli)
 */
export type OrgChange = "free" | "active" | "super" | "locked";
const ORG_HINT: Record<OrgChange, string> = {
  free: "Henüz projeye atanmadı; firmayı değiştirebilirsiniz.",
  active: "Aktif görevi var. Başka firmaya geçirmek için önce görevden alın.",
  super: "Başka firmaya geçirebilirsiniz (Süper Yönetici). Eski firmadaki geçmiş görev ve evrak kayıtları yerinde kalır.",
  locked: "Daha önce projede çalıştığı için firmasını yalnızca Süper Yönetici değiştirebilir.",
};

/**
 * "Yemek kartı teslim formu bas": formdaki (henüz kaydedilmemiş olsa da) kart numarasıyla PDF'i yeni sekmede açar.
 * Form, personelin kadrosundaki firmanın logosu ve bilgileriyle basılır.
 */
function MealCardFormLink({ personnelId }: { personnelId: string }) {
  const { control } = useFormContext();
  const no = ((useWatch({ control, name: "meal_card_no" }) as string) ?? "").trim();
  const href = `/api/personel/${personnelId}/form/yemek-karti${no ? `?no=${encodeURIComponent(no)}` : ""}`;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener"
      aria-disabled={!no}
      onClick={(e) => { if (!no) e.preventDefault(); }}
      className={`mt-1.5 inline-flex items-center gap-1.5 text-xs font-medium ${no ? "text-brand hover:underline" : "cursor-not-allowed text-muted"}`}
    >
      <Printer className="size-3.5" aria-hidden /> Yemek kartı teslim formu bas
    </a>
  );
}

/** Durum "Ayrıldı" seçilince: ayrılış tarihi ve açıklaması (Kadir, 4 Aralık). */
function TerminationFields() {
  const { control } = useFormContext();
  const status = useWatch({ control, name: "status" }) as string | undefined;
  if (status !== "terminated") return null;
  return (
    <>
      <TextField name="termination_date" type="date" label="Ayrılış tarihi" hint="Boş bırakılırsa bugünün tarihi yazılır" />
      <TextareaField name="termination_note" label="Ayrılış açıklaması" rows={2} placeholder="Örn. Kendi isteğiyle ayrıldı" className="sm:col-span-2" />
    </>
  );
}

function PersonnelFields({
  lines, orgs, canSensitive, edit, orgChange = "free", personnelId,
}: { lines: Option[]; orgs: Option[]; canSensitive: boolean; edit?: boolean; orgChange?: OrgChange; personnelId?: string }) {
  return (
    <>
      <FormSection title="İş bilgileri">
        <FormGrid cols={3}>
          <TextField name="first_name" label="Ad" required titleCase />
          <TextField name="last_name" label="Soyad" required titleCase />
          <TextField name="title" label="Ünvan" placeholder="Örn. Güvenlik Görevlisi" titleCase />
          <SelectField name="service_line" label="Hizmet alanı" options={lines} />
          <SelectField
            name="organization_id" label="Çalıştığı firma" options={orgs}
            disabled={edit && (orgChange === "active" || orgChange === "locked")}
            hint={edit ? ORG_HINT[orgChange] : "Personelin kadrosunda olduğu müşteri. Boşsa ilk atandığı projenin firması yazılır."}
          />
          <TextField name="hire_date" type="date" label="İşe giriş" />
          {edit && (
            <SelectField
              name="status" label="Durum" placeholder=""
              options={[{ value: "active", label: "Aktif" }, { value: "passive", label: "Pasif" }, { value: "terminated", label: "Ayrıldı" }]}
            />
          )}
          {edit && <TerminationFields />}
        </FormGrid>
      </FormSection>

      <FormSection title="Kişisel bilgiler">
        <FormGrid cols={3}>
          <TextField name="birth_date" type="date" label="Doğum tarihi" />
          <TextField name="birth_place" label="Doğum yeri" titleCase />
          <TextField name="hometown" label="Memleketi" titleCase />
          <SelectField name="marital_status" label="Medeni hali" options={MARITAL_OPTIONS} />
          <TextField name="phone" type="tel" label="Telefon" placeholder="0532 000 00 00" />
          <TextField name="email" type="email" label="E-posta" autoComplete="off" />
          <TextField name="emergency_phone" type="tel" label="Yedek telefon" placeholder="0532 000 00 00" />
          <TextField name="emergency_contact_name" label="Yedek telefon kime ait" placeholder="Örn. Eşi Ayşe Yılmaz" titleCase className="sm:col-span-2" />
          <TextareaField name="address" label="Adres" rows={2} className="sm:col-span-3" />
          {canSensitive && (
            <>
              <TextField name="national_id" label="TC kimlik no" inputMode="numeric" maxLength={11} hint="Algoritma ile doğrulanır; yalnızca yetkili merkez kullanıcıları görür" />
              <TextField name="iban" label="IBAN" placeholder="TR00 0000 0000 0000 0000 0000 00" className="sm:col-span-2" />
            </>
          )}
        </FormGrid>
        <PersonnelSummary />
      </FormSection>

      <FormSection title="Kartlar ve süreli belgeler">
        <FormGrid cols={3}>
          <div>
            <TextField name="meal_card_no" label="Yemek kartı no" inputMode="numeric" autoComplete="off" placeholder="Örn. 6036 8190 7668 5328 184" />
            {personnelId ? <MealCardFormLink personnelId={personnelId} /> : <p className="mt-1.5 text-xs text-muted">Kart kaydedilince teslim formu basılabilir.</p>}
          </div>
          <TextField name="health_report_until" type="date" label="Sağlık raporu geçerlilik bitişi" hint="Bitişe 6 ay kala her gün uyarı verilir" />
          <TextField name="security_card_until" type="date" label="Güvenlik kimlik kartı geçerlilik bitişi" hint="Bitişe 6 ay kala her gün uyarı verilir" />
        </FormGrid>
      </FormSection>

      <FormSection title="Beden ölçüleri">
        <FormGrid cols={6}>
          <TextField name="height_cm" label="Boy" inputMode="numeric" suffix="cm" maxLength={3} />
          <TextField name="weight_kg" label="Kilo" inputMode="numeric" suffix="kg" maxLength={3} />
          <TextField name="pants_size" label="Pantolon ölçüsü" placeholder="Örn. 42" maxLength={10} />
          <TextField name="shirt_size" label="Gömlek ölçüsü" placeholder="Örn. L" maxLength={10} />
          <TextField name="coat_size" label="Mont ölçüsü" placeholder="Örn. XL" maxLength={10} />
          <TextField name="shoe_size" label="Ayakkabı no" inputMode="numeric" placeholder="Örn. 43" maxLength={10} />
        </FormGrid>
      </FormSection>
    </>
  );
}

const emptyCard = {
  first_name: "", last_name: "", title: "", service_line: "", organization_id: "", hire_date: "", phone: "", email: "", national_id: "", iban: "",
  birth_date: "", birth_place: "", hometown: "", address: "", marital_status: "", height_cm: "", weight_kg: "",
  pants_size: "", shirt_size: "", coat_size: "", shoe_size: "", emergency_phone: "", emergency_contact_name: "",
  meal_card_no: "", health_report_until: "", security_card_until: "",
};

export function PersonnelForm({ lines, orgs, canSensitive }: { lines: Option[]; orgs: Option[]; canSensitive: boolean }) {
  return (
    <Form schema={personnelCreateSchema} defaultValues={emptyCard} action={createPersonnel} className="space-y-6 p-5">
      <PersonnelFields lines={lines} orgs={orgs} canSensitive={canSensitive} />
      <SubmitButton>Personeli kaydet</SubmitButton>
    </Form>
  );
}

export function AssignForm({ projectId, candidates }: { projectId: string; candidates: Option[] }) {
  return (
    <Form schema={assignSchema} defaultValues={{ project_id: projectId, personnel_id: "", position: "", start_date: "" }} action={assignPersonnel} className="space-y-4 p-5">
      <FormGrid cols={3}>
        <SelectField name="personnel_id" label="Personel" options={candidates} required searchable />
        <TextField name="position" label="Görev" placeholder="Örn. Güvenlik görevlisi" />
        <TextField name="start_date" type="date" label="Başlangıç" hint="Boşsa bugün" />
      </FormGrid>
      <SubmitButton>Ata</SubmitButton>
    </Form>
  );
}

type CardKey =
  | "id" | "first_name" | "last_name" | "title" | "service_line" | "organization_id" | "hire_date" | "phone" | "email" | "status"
  | "birth_date" | "birth_place" | "hometown" | "address" | "marital_status" | "height_cm" | "weight_kg"
  | "pants_size" | "shirt_size" | "coat_size" | "shoe_size" | "emergency_phone" | "emergency_contact_name"
  | "meal_card_no" | "health_report_until" | "security_card_until" | "termination_date" | "termination_note";

export function PersonnelEditForm({
  person, lines, orgs, canSensitive, orgChange,
}: {
  person: Pick<Personnel, CardKey> & { national_id: string | null; iban: string | null };
  lines: Option[];
  orgs: Option[];
  canSensitive: boolean;
  orgChange: OrgChange;
}) {
  const s = (v: string | number | null | undefined) => (v === null || v === undefined ? "" : String(v));
  return (
    <Form
      schema={personnelEditSchema}
      defaultValues={{
        id: person.id, status: person.status,
        first_name: person.first_name, last_name: person.last_name, title: s(person.title), service_line: s(person.service_line),
        organization_id: s(person.organization_id), hire_date: s(person.hire_date), phone: s(person.phone), email: s(person.email),
        national_id: s(person.national_id), iban: s(person.iban),
        birth_date: s(person.birth_date), birth_place: s(person.birth_place), hometown: s(person.hometown), address: s(person.address),
        marital_status: s(person.marital_status), height_cm: s(person.height_cm), weight_kg: s(person.weight_kg),
        pants_size: s(person.pants_size), shirt_size: s(person.shirt_size), coat_size: s(person.coat_size), shoe_size: s(person.shoe_size),
        emergency_phone: s(person.emergency_phone), emergency_contact_name: s(person.emergency_contact_name),
        meal_card_no: s(person.meal_card_no), health_report_until: s(person.health_report_until), security_card_until: s(person.security_card_until),
        termination_date: s(person.termination_date), termination_note: s(person.termination_note),
      }}
      action={updatePersonnel}
      resetOnSuccess={false}
      className="space-y-6 p-5"
    >
      <PersonnelFields lines={lines} orgs={orgs} canSensitive={canSensitive} edit orgChange={orgChange} personnelId={person.id} />
      <SubmitButton>Kartı kaydet</SubmitButton>
    </Form>
  );
}

export function DeletePersonnelButton({ id, name }: { id: string; name: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <div>
      <ConfirmDialog
        title={`${name} personel kartı silinsin mi?`}
        description="Kart, proje atamaları ve izin bakiyesiyle birlikte kalıcı olarak silinir; geri alınamaz. Puantaj, izin kaydı, vardiya, belge veya maaş kaydı olan personel silinmez; onun durumunu “Ayrıldı” yapın."
        confirmLabel="Kartı sil"
        onConfirm={async () => {
          setBusy(true);
          setError(null);
          try {
            const res = await deletePersonnel({ id });
            if (res?.error) setError(res.error);
          } catch (e) {
            const digest = (e as { digest?: unknown })?.digest;
            if (!(typeof digest === "string" && digest.startsWith("NEXT_REDIRECT"))) setError(e instanceof Error ? e.message : "Silinemedi.");
          } finally {
            setBusy(false);
          }
        }}
      >
        <button
          type="button"
          disabled={busy}
          className="inline-flex h-10 items-center gap-2 rounded-lg bg-danger-soft px-4 text-sm font-medium text-danger hover:brightness-95 disabled:opacity-50"
        >
          {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Trash2 className="size-4" aria-hidden />} Personel kartını sil
        </button>
      </ConfirmDialog>
      {error && <p role="alert" className="mt-3 rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p>}
    </div>
  );
}
